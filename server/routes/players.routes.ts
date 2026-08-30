import { Router, Response } from 'express';
import { queryAll, queryOne, execute } from '../db.js';
import { requireAuth, AuthenticatedRequest, hashPassword, logAudit } from '../auth.js';

export const playersRouter = Router();

// GET /api/players (search, filter by status, position, sort)
playersRouter.get('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { search, status, position, level, sort = 'created_at', order = 'DESC' } = req.query;

  let sql = `
    SELECT 
      p.*,
      pr.name as parent_name,
      pr.phone as parent_phone,
      pr.whatsapp as parent_whatsapp,
      pr.email as parent_email,
      (SELECT COUNT(*) FROM attendance a WHERE a.player_id = p.id AND a.status = 'present') as present_sessions,
      (SELECT COUNT(*) FROM attendance a WHERE a.player_id = p.id) as total_attended_sessions,
      (SELECT COUNT(*) FROM evaluations e WHERE e.player_id = p.id) as evaluations_count,
      (SELECT overall_score FROM evaluations e WHERE e.player_id = p.id ORDER BY e.evaluation_date DESC LIMIT 1) as latest_evaluation_score,
      (SELECT evaluation_date FROM evaluations e WHERE e.player_id = p.id ORDER BY e.evaluation_date DESC LIMIT 1) as latest_evaluation_date,
      (SELECT SUM(agreed_price) FROM player_subscriptions ps WHERE ps.player_id = p.id AND ps.status != 'cancelled') as total_subscribed_amount,
      (SELECT SUM(amount) FROM payments pm WHERE pm.player_id = p.id AND pm.status = 'paid') as total_paid_amount,
      (SELECT SUM(total_sessions) FROM player_subscriptions ps WHERE ps.player_id = p.id AND ps.status = 'active') as active_total_sessions
    FROM players p
    LEFT JOIN parents pr ON p.parent_id = pr.id
    WHERE 1=1
  `;

  const params: any[] = [];

  if (status && status !== 'all') {
    sql += ' AND p.status = ?';
    params.push(status);
  }

  if (position && position !== 'all') {
    sql += ' AND (p.primary_position = ? OR p.secondary_position = ?)';
    params.push(position, position);
  }

  if (level && level !== 'all') {
    sql += ' AND p.current_level = ?';
    params.push(level);
  }

  if (search) {
    const s = `%${String(search).trim()}%`;
    sql += ' AND (p.full_name LIKE ? OR p.player_code LIKE ? OR pr.name LIKE ? OR pr.phone LIKE ?)';
    params.push(s, s, s, s);
  }

  const validSortCols: Record<string, string> = {
    full_name: 'p.full_name',
    player_code: 'p.player_code',
    joining_date: 'p.joining_date',
    date_of_birth: 'p.date_of_birth',
    status: 'p.status',
    created_at: 'p.created_at',
  };

  const sortCol = validSortCols[String(sort)] || 'p.created_at';
  const sortOrder = String(order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  sql += ` ORDER BY ${sortCol} ${sortOrder}`;

  const players = queryAll(sql, params).map((p: any) => {
    let customFields = {};
    try {
      customFields = JSON.parse(p.custom_fields_data || '{}');
    } catch {
      customFields = {};
    }

    const totalSubscribed = Number(p.total_subscribed_amount || 0);
    const totalPaid = Number(p.total_paid_amount || 0);
    const balance = totalSubscribed - totalPaid;

    const totalAttended = Number(p.total_attended_sessions || 0);
    const presentCount = Number(p.present_sessions || 0);
    const attendanceRate = totalAttended > 0 ? Math.round((presentCount / totalAttended) * 100) : 100;

    return {
      ...p,
      custom_fields_data: customFields,
      total_subscribed_amount: totalSubscribed,
      total_paid_amount: totalPaid,
      outstanding_balance: balance,
      attendance_rate: attendanceRate,
    };
  });

  res.json({ players, total: players.length });
});

// GET /api/players/:id
playersRouter.get('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;

  const player = queryOne<any>(
    `SELECT 
      p.*,
      pr.name as parent_name,
      pr.phone as parent_phone,
      pr.whatsapp as parent_whatsapp,
      pr.email as parent_email,
      pr.address as parent_address,
      pr.emergency_contact as parent_emergency_contact,
      pr.last_login_at as parent_last_login_at,
      CASE WHEN pr.password_hash IS NOT NULL AND LENGTH(pr.password_hash) > 0 THEN 1 ELSE 0 END as parent_has_portal_access
    FROM players p
    LEFT JOIN parents pr ON p.parent_id = pr.id
    WHERE p.id = ?`,
    [id]
  );

  if (!player) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  let customFields = {};
  try {
    customFields = JSON.parse(player.custom_fields_data || '{}');
  } catch {
    customFields = {};
  }

  // Fetch active subscriptions
  const subscriptions = queryAll(
    `SELECT 
      ps.*,
      pkg.name as package_name,
      pkg.sessions_count as package_sessions_count
    FROM player_subscriptions ps
    LEFT JOIN packages pkg ON ps.package_id = pkg.id
    WHERE ps.player_id = ?
    ORDER BY ps.created_at DESC`,
    [id]
  );

  // Correct calculation: each active subscription's used sessions are counted
  // only from attendance rows actually linked to THAT subscription — not a
  // global lifetime count across every subscription the player has ever had.
  const activeSubs = subscriptions.filter((s: any) => s.status === 'active');
  const totalSessionsAllocated = activeSubs.reduce((sum: number, s: any) => sum + Number(s.total_sessions || 0), 0);
  const totalPresentSessions = activeSubs.reduce((sum: number, s: any) => {
    const used = queryOne<{ count: number }>(
      'SELECT COUNT(*) as count FROM attendance WHERE subscription_id = ? AND status = "present"',
      [s.id]
    )?.count || 0;
    return sum + used;
  }, 0);

  // Fetch recent attendance
  const recentAttendance = queryAll(
    `SELECT 
      a.*,
      s.date as session_date,
      s.start_time,
      s.end_time,
      s.location,
      s.session_type,
      s.training_focus
    FROM attendance a
    JOIN sessions s ON a.session_id = s.id
    WHERE a.player_id = ?
    ORDER BY s.date DESC, s.start_time DESC
    LIMIT 20`,
    [id]
  );

  // Fetch historical evaluations summary
  const evaluations = queryAll(
    `SELECT 
      e.*,
      u.name as coach_name
    FROM evaluations e
    LEFT JOIN users u ON e.coach_id = u.id
    WHERE e.player_id = ?
    ORDER BY e.evaluation_date DESC`,
    [id]
  );

  // Calculate history trend
  const historyTrend = [...evaluations]
    .reverse()
    .map((ev: any) => ({
      date: ev.evaluation_date,
      score: Number(ev.overall_score),
    }));

  // Calculate category averages from the latest evaluation or category scores
  let categoryAverages: any[] = [];
  if (evaluations.length > 0) {
    const latestEval = evaluations[0];
    const catScores = queryAll(
      `SELECT 
        COALESCE(cat.id, 'other') as category_id,
        COALESCE(cat.name, 'Category') as category_name,
        COALESCE(cat.name_ar, cat.name, 'الفئة') as category_name_ar,
        COALESCE(cat.display_order, 99) as display_order,
        AVG(es.score) as average_score,
        COUNT(es.id) as scores_count
      FROM evaluation_scores es
      LEFT JOIN evaluation_criteria ec ON es.criterion_id = ec.id
      LEFT JOIN evaluation_categories cat ON ec.category_id = cat.id
      WHERE es.evaluation_id = ?
      GROUP BY COALESCE(cat.id, 'other'), COALESCE(cat.name, 'Category'), COALESCE(cat.name_ar, cat.name, 'الفئة'), COALESCE(cat.display_order, 99)
      ORDER BY display_order ASC`,
      [latestEval.id]
    );

    if (catScores.length > 0) {
      categoryAverages = catScores.map((c: any) => ({
        category_id: c.category_id,
        category_name: c.category_name,
        category_name_ar: c.category_name_ar,
        average_score: Math.round(Number(c.average_score)),
        scores_count: Number(c.scores_count),
      }));
    } else {
      // Fallback to top-level category columns on evaluation record
      categoryAverages = [
        { category_name: 'Technical', category_name_ar: 'المهارات الفنية', average_score: latestEval.technical_score || latestEval.overall_score },
        { category_name: 'Physical', category_name_ar: 'القدرات البدنية', average_score: latestEval.physical_score || latestEval.overall_score },
        { category_name: 'Tactical', category_name_ar: 'الذكاء الخططي', average_score: latestEval.tactical_score || latestEval.overall_score },
        { category_name: 'Psychological', category_name_ar: 'السمات النفسية', average_score: latestEval.psychological_score || latestEval.overall_score },
      ];
    }
  }

  // Fetch payments
  const payments = queryAll(
    `SELECT * FROM payments WHERE player_id = ? ORDER BY payment_date DESC`,
    [id]
  );

  const totalSubscribed = subscriptions.reduce((sum: number, s: any) => sum + (s.status !== 'cancelled' ? Number(s.agreed_price || 0) : 0), 0);
  const totalPaid = payments.reduce((sum: number, p: any) => sum + (p.status === 'paid' ? Number(p.amount || 0) : 0), 0);
  const remainingSessions = Math.max(0, totalSessionsAllocated - totalPresentSessions);

  res.json({
    player: {
      ...player,
      custom_fields_data: customFields,
      subscriptions,
      recentAttendance,
      evaluations,
      payments,
      stats: {
        total_present_sessions: totalPresentSessions,
        total_attended_sessions: recentAttendance.length,
        total_subscribed_amount: totalSubscribed,
        total_paid_amount: totalPaid,
        outstanding_balance: totalSubscribed - totalPaid,
        total_sessions_allocated: totalSessionsAllocated,
        remaining_sessions: remainingSessions,
        evaluations_count: evaluations.length,
        latest_score: evaluations.length > 0 ? evaluations[0].overall_score : null,
      },
    },
    evaluations,
    categoryAverages,
    historyTrend,
  });
});

// POST /api/players (Create Player)
playersRouter.post('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const {
    first_name,
    last_name,
    date_of_birth,
    gender = 'male',
    preferred_foot = 'Right',
    primary_position,
    secondary_position,
    current_level = 'Intermediate',
    profile_photo = '',
    parent_id,
    parent_name,
    parent_phone,
    parent_whatsapp,
    parent_email,
    parent_relationship = 'Father',
    parent_portal_password,
    portal_password,
    joining_date,
    status = 'active',
    general_notes = '',
    custom_fields_data = {},
  } = req.body;

  if (!first_name || !last_name || !date_of_birth || !primary_position) {
    res.status(400).json({ error: 'First name, last name, date of birth, and primary position are required.' });
    return;
  }

  const now = new Date().toISOString();
  const id = 'ply_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);

  // Generate unique player code: e.g. SC-1001, SC-1002
  const countRow = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM players');
  const nextNumber = 1001 + (countRow?.count || 0);
  const player_code = `SC-${nextNumber}`;
  const full_name = `${first_name.trim()} ${last_name.trim()}`;

  let finalParentId = parent_id || null;

  // If parent info is provided directly, create or link parent
  if (!finalParentId && (parent_name || parent_phone)) {
    finalParentId = 'par_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    const rawPass = parent_portal_password || portal_password;
    const parentPasswordHash = rawPass && String(rawPass).trim().length >= 6
      ? hashPassword(String(rawPass).trim())
      : null;

    execute(
      `INSERT INTO parents (
        id, name, phone, whatsapp, email, password_hash, status, last_login_at,
        address, emergency_contact, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'active', NULL, '', '', '', ?, ?)`,
      [
        finalParentId,
        parent_name || `${first_name}'s Parent`,
        parent_phone || '',
        parent_whatsapp || parent_phone || '',
        parent_email || '',
        parentPasswordHash,
        now,
        now,
      ]
    );
  }

  execute(
    `INSERT INTO players (
      id, player_code, first_name, last_name, full_name, date_of_birth, gender,
      preferred_foot, primary_position, secondary_position, current_level, profile_photo,
      parent_id, parent_relationship, joining_date, status, general_notes, custom_fields_data,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      player_code,
      first_name.trim(),
      last_name.trim(),
      full_name,
      date_of_birth,
      gender,
      preferred_foot,
      primary_position,
      secondary_position || null,
      current_level,
      profile_photo || '',
      finalParentId,
      parent_relationship,
      joining_date || now.split('T')[0],
      status,
      general_notes || '',
      JSON.stringify(custom_fields_data || {}),
      now,
      now,
    ]
  );

  logAudit(req.user?.id, req.user?.name, 'CREATE_PLAYER', 'player', id, { full_name, player_code });

  res.status(201).json({
    message: 'Player created successfully',
    player: {
      id,
      player_code,
      full_name,
    },
  });
});

// PUT /api/players/:id (Update Player)
playersRouter.put('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const existing = queryOne<any>('SELECT * FROM players WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  const {
    first_name,
    last_name,
    date_of_birth,
    gender,
    preferred_foot,
    primary_position,
    secondary_position,
    current_level,
    profile_photo,
    parent_id,
    parent_name,
    parent_phone,
    parent_whatsapp,
    parent_email,
    parent_relationship,
    joining_date,
    status,
    general_notes,
    custom_fields_data,
  } = req.body;

  const now = new Date().toISOString();
  let finalParentId = parent_id !== undefined ? parent_id : existing.parent_id;

  if (finalParentId && (parent_name !== undefined || parent_phone !== undefined || parent_whatsapp !== undefined || parent_email !== undefined)) {
    // Player already has (or was just given) a linked parent — update that parent's contact info
    const existingParent = queryOne<any>('SELECT * FROM parents WHERE id = ?', [finalParentId]);
    if (existingParent) {
      execute(
        `UPDATE parents SET
          name = ?, phone = ?, whatsapp = ?, email = ?, updated_at = ?
        WHERE id = ?`,
        [
          parent_name !== undefined ? parent_name : existingParent.name,
          parent_phone !== undefined ? parent_phone : existingParent.phone,
          parent_whatsapp !== undefined ? parent_whatsapp : (parent_phone !== undefined ? parent_phone : existingParent.whatsapp),
          parent_email !== undefined ? parent_email : existingParent.email,
          now,
          finalParentId,
        ]
      );
    }
  } else if (!finalParentId && (parent_name || parent_phone)) {
    // No parent linked yet, but contact info was just entered — create a new parent record
    finalParentId = 'par_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    execute(
      `INSERT INTO parents (
        id, name, phone, whatsapp, email, password_hash, status, last_login_at,
        address, emergency_contact, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, NULL, 'active', NULL, '', '', '', ?, ?)`,
      [
        finalParentId,
        parent_name || `${first_name || existing.first_name}'s Parent`,
        parent_phone || '',
        parent_whatsapp || parent_phone || '',
        parent_email || '',
        now,
        now,
      ]
    );
  }

  const fn = first_name !== undefined ? first_name.trim() : existing.first_name;
  const ln = last_name !== undefined ? last_name.trim() : existing.last_name;
  const full_name = `${fn} ${ln}`;

  execute(
    `UPDATE players SET
      first_name = ?,
      last_name = ?,
      full_name = ?,
      date_of_birth = ?,
      gender = ?,
      preferred_foot = ?,
      primary_position = ?,
      secondary_position = ?,
      current_level = ?,
      profile_photo = ?,
      parent_id = ?,
      parent_relationship = ?,
      joining_date = ?,
      status = ?,
      general_notes = ?,
      custom_fields_data = ?,
      updated_at = ?
    WHERE id = ?`,
    [
      fn,
      ln,
      full_name,
      date_of_birth ?? existing.date_of_birth,
      gender ?? existing.gender,
      preferred_foot ?? existing.preferred_foot,
      primary_position ?? existing.primary_position,
      secondary_position !== undefined ? secondary_position : existing.secondary_position,
      current_level ?? existing.current_level,
      profile_photo ?? existing.profile_photo,
      finalParentId,
      parent_relationship ?? existing.parent_relationship,
      joining_date ?? existing.joining_date,
      status ?? existing.status,
      general_notes ?? existing.general_notes,
      custom_fields_data ? JSON.stringify(custom_fields_data) : existing.custom_fields_data,
      now,
      id,
    ]
  );

  logAudit(req.user?.id, req.user?.name, 'UPDATE_PLAYER', 'player', id, { full_name });

  res.json({ message: 'Player updated successfully' });
});

// DELETE /api/players/:id (Soft Archive / Delete)
playersRouter.delete('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const existing = queryOne<any>('SELECT * FROM players WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  // Soft archive to protect historical financial and evaluation data
  const now = new Date().toISOString();
  execute('UPDATE players SET status = "archived", updated_at = ? WHERE id = ?', [now, id]);

  logAudit(req.user?.id, req.user?.name, 'ARCHIVE_PLAYER', 'player', id, { name: existing.full_name });

  res.json({ message: 'Player archived successfully.' });
});
