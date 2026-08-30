import { Router, Response } from 'express';
import { queryAll, queryOne, execute, resolveActiveSubscriptionForPlayer } from '../db.js';
import { requireAuth, AuthenticatedRequest, logAudit } from '../auth.js';

export const attendanceRouter = Router();

// GET /api/attendance/session/:sessionId
attendanceRouter.get('/session/:sessionId', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { sessionId } = req.params;

  const session = queryOne<any>('SELECT * FROM sessions WHERE id = ?', [sessionId]);
  if (!session) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  const attendance = queryAll(
    `SELECT 
      a.*,
      p.player_code,
      p.full_name,
      p.primary_position,
      p.current_level,
      p.profile_photo,
      p.status as player_status,
      pr.phone as parent_phone
    FROM attendance a
    JOIN players p ON a.player_id = p.id
    LEFT JOIN parents pr ON p.parent_id = pr.id
    WHERE a.session_id = ?
    ORDER BY p.full_name ASC`,
    [sessionId]
  );

  res.json({ session, attendance });
});

// POST /api/attendance/session/:sessionId (Batch update / submit attendance for a session)
attendanceRouter.post('/session/:sessionId', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { sessionId } = req.params;
  const { records, updateSessionStatus = true } = req.body;

  const session = queryOne<any>('SELECT * FROM sessions WHERE id = ?', [sessionId]);
  if (!session) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  if (!Array.isArray(records)) {
    res.status(400).json({ error: 'Attendance records must be an array.' });
    return;
  }

  const now = new Date().toISOString();

  for (const item of records) {
    const { player_id, status = 'present', arrival_time, notes = '' } = item;
    if (!player_id) continue;

    const existing = queryOne<any>(
      'SELECT id, subscription_id FROM attendance WHERE session_id = ? AND player_id = ?',
      [sessionId, player_id]
    );

    // Only 'present' status consumes a session from a package. Resolve which
    // subscription to deduct from (oldest active one with sessions left).
    // Any other status (absent/excused/late/scheduled) never consumes a session.
    const subscriptionId = status === 'present' ? resolveActiveSubscriptionForPlayer(player_id) : null;

    if (existing) {
      execute(
        `UPDATE attendance SET
          status = ?,
          arrival_time = ?,
          notes = ?,
          subscription_id = ?,
          updated_at = ?
        WHERE id = ?`,
        [status, arrival_time || null, notes, subscriptionId, now, existing.id]
      );
    } else {
      const attId = 'att_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
      execute(
        `INSERT INTO attendance (id, session_id, player_id, status, arrival_time, notes, subscription_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [attId, sessionId, player_id, status, arrival_time || null, notes, subscriptionId, now, now]
      );
    }
  }

  // Auto-mark session completed if instructed and all players recorded
  if (updateSessionStatus && session.status === 'scheduled') {
    execute('UPDATE sessions SET status = "completed", updated_at = ? WHERE id = ?', [now, sessionId]);
  }

  logAudit(req.user?.id, req.user?.name, 'RECORD_ATTENDANCE', 'attendance', sessionId, { count: records.length });

  res.json({ message: 'Attendance records saved successfully.' });
});

// POST /api/attendance/quick-mark (1-tap single player mark)
attendanceRouter.post('/quick-mark', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { session_id, player_id, status } = req.body;
  if (!session_id || !player_id || !status) {
    res.status(400).json({ error: 'Session ID, Player ID, and status are required.' });
    return;
  }

  const now = new Date().toISOString();
  const subscriptionId = status === 'present' ? resolveActiveSubscriptionForPlayer(player_id) : null;
  const existing = queryOne<any>(
    'SELECT id FROM attendance WHERE session_id = ? AND player_id = ?',
    [session_id, player_id]
  );

  if (existing) {
    execute(
      'UPDATE attendance SET status = ?, subscription_id = ?, updated_at = ? WHERE id = ?',
      [status, subscriptionId, now, existing.id]
    );
  } else {
    const attId = 'att_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    execute(
      `INSERT INTO attendance (id, session_id, player_id, status, subscription_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [attId, session_id, player_id, status, subscriptionId, now, now]
    );
  }

  res.json({ message: 'Attendance status updated.' });
});

// GET /api/attendance/overview (Club-wide analytics)
attendanceRouter.get('/overview', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const totalRecords = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM attendance WHERE status != "scheduled"')?.count || 0;
  const presentCount = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM attendance WHERE status = "present"')?.count || 0;
  const absentCount = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM attendance WHERE status = "absent"')?.count || 0;
  const lateCount = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM attendance WHERE status = "late"')?.count || 0;
  const excusedCount = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM attendance WHERE status = "excused"')?.count || 0;

  const rate = totalRecords > 0 ? Math.round((presentCount / totalRecords) * 100) : 100;

  // Recent attendance logs
  const recentLogs = queryAll(
    `SELECT 
      a.*,
      p.player_code,
      p.full_name,
      s.date as session_date,
      s.session_type,
      s.location
    FROM attendance a
    JOIN players p ON a.player_id = p.id
    JOIN sessions s ON a.session_id = s.id
    ORDER BY s.date DESC, s.start_time DESC
    LIMIT 30`
  );

  res.json({
    stats: {
      total: totalRecords,
      present: presentCount,
      absent: absentCount,
      late: lateCount,
      excused: excusedCount,
      overall_rate: rate,
    },
    recentLogs,
  });
});
