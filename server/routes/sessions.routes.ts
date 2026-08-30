import { Router, Response } from 'express';
import { queryAll, queryOne, execute, executeBatch } from '../db.js';
import { requireAuth, AuthenticatedRequest, logAudit } from '../auth.js';

export const sessionsRouter = Router();

// GET /api/sessions (filter by date, range, status)
sessionsRouter.get('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { date, startDate, endDate, status } = req.query;

  let sql = `
    SELECT 
      s.*,
      u.name as coach_name,
      (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) as total_roster_count,
      (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'present') as present_count,
      (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'absent') as absent_count,
      (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'late') as late_count,
      (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'excused') as excused_count
    FROM sessions s
    LEFT JOIN users u ON s.coach_id = u.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (date) {
    sql += ' AND s.date = ?';
    params.push(date);
  }
  if (startDate && endDate) {
    sql += ' AND s.date >= ? AND s.date <= ?';
    params.push(startDate, endDate);
  }
  if (status && status !== 'all') {
    sql += ' AND s.status = ?';
    params.push(status);
  }

  sql += ' ORDER BY s.date DESC, s.start_time DESC';

  const sessions = queryAll(sql, params);
  res.json({ sessions });
});

// GET /api/sessions/:id
sessionsRouter.get('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;

  const session = queryOne<any>(
    `SELECT s.*, u.name as coach_name 
     FROM sessions s 
     LEFT JOIN users u ON s.coach_id = u.id 
     WHERE s.id = ?`,
    [id]
  );

  if (!session) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  // Fetch all players enrolled in this session with their attendance
  const attendanceList = queryAll(
    `SELECT 
      a.*,
      p.player_code,
      p.full_name,
      p.primary_position,
      p.current_level,
      p.profile_photo,
      p.status as player_status
     FROM attendance a
     JOIN players p ON a.player_id = p.id
     WHERE a.session_id = ?
     ORDER BY p.full_name ASC`,
    [id]
  );

  res.json({
    session,
    attendance: attendanceList,
  });
});

// POST /api/sessions (Create Session + optionally assign players roster)
sessionsRouter.post('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const {
    date,
    start_time,
    end_time,
    location,
    coach_id,
    session_type,
    training_focus = '',
    notes = '',
    player_ids = [],
  } = req.body;

  if (!date || !start_time || !end_time || !location || !session_type) {
    res.status(400).json({ error: 'Date, start time, end time, location, and session type are required.' });
    return;
  }

  const id = 'ses_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const now = new Date().toISOString();
  const coachId = coach_id || req.user?.id;

  execute(
    `INSERT INTO sessions (id, date, start_time, end_time, location, coach_id, session_type, training_focus, notes, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?)`,
    [id, date, start_time, end_time, location, coachId, session_type, training_focus, notes, now, now]
  );

  // If initial players provided, insert default attendance rows (present or pending)
  if (Array.isArray(player_ids) && player_ids.length > 0) {
    for (const pId of player_ids) {
      const attId = 'att_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
      execute(
        `INSERT INTO attendance (id, session_id, player_id, status, arrival_time, notes, created_at, updated_at)
         VALUES (?, ?, ?, 'scheduled', ?, '', ?, ?)`,
        [attId, id, pId, start_time, now, now]
      );
    }
  }

  logAudit(req.user?.id, req.user?.name, 'CREATE_SESSION', 'session', id, { date, session_type, location, players_count: player_ids.length });

  res.status(201).json({ message: 'Session created successfully', sessionId: id });
});

// PUT /api/sessions/:id
sessionsRouter.put('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const existing = queryOne<any>('SELECT * FROM sessions WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  const {
    date,
    start_time,
    end_time,
    location,
    coach_id,
    session_type,
    training_focus,
    notes,
    status,
    player_ids,
  } = req.body;

  const now = new Date().toISOString();

  execute(
    `UPDATE sessions SET
      date = ?,
      start_time = ?,
      end_time = ?,
      location = ?,
      coach_id = ?,
      session_type = ?,
      training_focus = ?,
      notes = ?,
      status = ?,
      updated_at = ?
    WHERE id = ?`,
    [
      date ?? existing.date,
      start_time ?? existing.start_time,
      end_time ?? existing.end_time,
      location ?? existing.location,
      coach_id ?? existing.coach_id,
      session_type ?? existing.session_type,
      training_focus ?? existing.training_focus,
      notes ?? existing.notes,
      status ?? existing.status,
      now,
      id,
    ]
  );

  // If player_ids array explicitly provided, sync roster
  if (Array.isArray(player_ids)) {
    const currentAtt = queryAll<any>('SELECT player_id FROM attendance WHERE session_id = ?', [id]);
    const currentPIds = currentAtt.map((a) => a.player_id);

    // Add newly added players
    for (const pId of player_ids) {
      if (!currentPIds.includes(pId)) {
        const attId = 'att_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
        execute(
          `INSERT INTO attendance (id, session_id, player_id, status, arrival_time, notes, created_at, updated_at)
           VALUES (?, ?, ?, 'scheduled', ?, '', ?, ?)`,
          [attId, id, pId, start_time || existing.start_time, now, now]
        );
      }
    }

    // Remove unselected players
    for (const curId of currentPIds) {
      if (!player_ids.includes(curId)) {
        execute('DELETE FROM attendance WHERE session_id = ? AND player_id = ?', [id, curId]);
      }
    }
  }

  logAudit(req.user?.id, req.user?.name, 'UPDATE_SESSION', 'session', id);

  res.json({ message: 'Session updated successfully' });
});

// DELETE /api/sessions/:id
sessionsRouter.delete('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  execute('DELETE FROM attendance WHERE session_id = ?', [id]);
  execute('DELETE FROM sessions WHERE id = ?', [id]);

  logAudit(req.user?.id, req.user?.name, 'DELETE_SESSION', 'session', id);

  res.json({ message: 'Session deleted successfully' });
});
