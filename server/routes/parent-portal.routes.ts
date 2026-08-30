import { Router, Response } from 'express';
import { queryAll, queryOne } from '../db.js';
import { requireParentAuth, AuthenticatedParentRequest } from '../auth.js';

export const parentPortalRouter = Router();

// Apply parent authentication middleware to all portal routes
parentPortalRouter.use(requireParentAuth);

// GET /api/parent-portal/child/:playerId
parentPortalRouter.get('/child/:playerId', (req: AuthenticatedParentRequest, res: Response): void => {
  const { playerId } = req.params;
  const parentId = req.parent?.id;

  if (!parentId) {
    res.status(401).json({ error: 'Unauthorized parent session.' });
    return;
  }

  // 1. Fetch player record
  const player = queryOne<any>('SELECT * FROM players WHERE id = ?', [playerId]);

  if (!player) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  // 2. STRICT SECURITY VERIFICATION: Verify child belongs to the authenticated parent
  if (player.parent_id !== parentId) {
    res.status(403).json({ error: 'Access denied: You do not have permission to view this player.' });
    return;
  }

  // 3. Subscriptions & Session Balance
  const subscriptions = queryAll(
    `SELECT 
      ps.id, ps.package_id, ps.start_date, ps.expiry_date, ps.total_sessions,
      ps.agreed_price, ps.status, ps.created_at,
      pkg.name as package_name, pkg.validity_days
    FROM player_subscriptions ps
    LEFT JOIN packages pkg ON ps.package_id = pkg.id
    WHERE ps.player_id = ?
    ORDER BY ps.created_at DESC`,
    [playerId]
  );

  const activeSubscriptions = subscriptions.filter((s: any) => s.status === 'active');
  const totalSessionsAllocated = activeSubscriptions.reduce(
    (sum: number, s: any) => sum + (Number(s.total_sessions) || 0),
    0
  );

  // 4. Attendance history & statistics
  const attendanceRecords = queryAll(
    `SELECT 
      a.id, a.session_id, a.status, a.arrival_time, a.notes as attendance_notes,
      ts.date as session_date, ts.start_time, ts.end_time, ts.location, ts.session_type, ts.training_focus
    FROM attendance a
    JOIN sessions ts ON a.session_id = ts.id
    WHERE a.player_id = ?
    ORDER BY ts.date DESC, ts.start_time DESC`,
    [playerId]
  );

  const totalAttendedCount = attendanceRecords.length;
  const presentCount = attendanceRecords.filter((a: any) => a.status === 'present').length;
  const absentCount = attendanceRecords.filter((a: any) => a.status === 'absent').length;
  const excusedCount = attendanceRecords.filter((a: any) => a.status === 'excused').length;
  const lateCount = attendanceRecords.filter((a: any) => a.status === 'late').length;

  const attendanceRate = totalAttendedCount > 0
    ? Math.round(((presentCount + lateCount) / totalAttendedCount) * 100)
    : 100;

  const remainingSessions = Math.max(
    0,
    totalSessionsAllocated - activeSubscriptions.reduce((sum: number, s: any) => {
      const used = queryOne<{ count: number }>(
        'SELECT COUNT(*) as count FROM attendance WHERE subscription_id = ? AND status = "present"',
        [s.id]
      )?.count || 0;
      return sum + used;
    }, 0)
  );

  // 5. Payment summary for parent (is up to date, without internal private ledger notes)
  const payments = queryAll(
    `SELECT id, amount, payment_date, payment_method, status
     FROM payments
     WHERE player_id = ? AND status = 'paid'
     ORDER BY payment_date DESC`,
    [playerId]
  );

  const totalSubscribed = subscriptions
    .filter((s: any) => s.status !== 'cancelled')
    .reduce((sum: number, s: any) => sum + (Number(s.agreed_price) || 0), 0);

  const totalPaid = payments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);
  const outstandingBalance = Math.max(0, totalSubscribed - totalPaid);

  // 6. Evaluations
  const evaluations = queryAll(
    `SELECT 
      e.*,
      u.name as coach_name
    FROM evaluations e
    LEFT JOIN users u ON e.coach_id = u.id
    WHERE e.player_id = ?
    ORDER BY e.evaluation_date DESC, e.created_at DESC`,
    [playerId]
  );

  // Detailed latest evaluation data & radar chart
  let latestEvaluationDetail = null;
  let categoryAverages: any[] = [];
  let historyTrend: any[] = [];

  if (evaluations.length > 0) {
    const latest = evaluations[0];
    const scores = queryAll(
      `SELECT 
        es.criterion_id, es.score, es.comment,
        ec.name as criterion_name, ec.name_ar as criterion_name_ar,
        ec.category_id, ec.display_order,
        cat.name as category_name, cat.name_ar as category_name_ar
      FROM evaluation_scores es
      JOIN evaluation_criteria ec ON es.criterion_id = ec.id
      JOIN evaluation_categories cat ON ec.category_id = cat.id
      WHERE es.evaluation_id = ?
      ORDER BY cat.display_order ASC, ec.display_order ASC`,
      [latest.id]
    );

    const catScores = queryAll(
      `SELECT 
        COALESCE(cat.id, 'other') as category_id,
        COALESCE(cat.name, 'Category') as category_name,
        COALESCE(cat.name_ar, cat.name, 'الفئة') as category_name_ar,
        AVG(es.score) as average_score
      FROM evaluation_scores es
      LEFT JOIN evaluation_criteria ec ON es.criterion_id = ec.id
      LEFT JOIN evaluation_categories cat ON ec.category_id = cat.id
      WHERE es.evaluation_id = ?
      GROUP BY COALESCE(cat.id, 'other'), COALESCE(cat.name, 'Category'), COALESCE(cat.name_ar, cat.name, 'الفئة')
      ORDER BY cat.display_order ASC`,
      [latest.id]
    );

    if (catScores.length > 0) {
      categoryAverages = catScores.map((c: any) => ({
        category_name: c.category_name,
        category_name_ar: c.category_name_ar,
        average_score: Math.round(Number(c.average_score)),
      }));
    } else {
      categoryAverages = [
        { category_name: 'Technical', category_name_ar: 'المهارات الفنية', average_score: latest.technical_score || latest.overall_score },
        { category_name: 'Physical', category_name_ar: 'القدرات البدنية', average_score: latest.physical_score || latest.overall_score },
        { category_name: 'Tactical', category_name_ar: 'الذكاء الخططي', average_score: latest.tactical_score || latest.overall_score },
        { category_name: 'Psychological', category_name_ar: 'السمات النفسية', average_score: latest.psychological_score || latest.overall_score },
      ];
    }

    historyTrend = [...evaluations].reverse().map((ev: any) => ({
      date: ev.evaluation_date,
      score: Number(ev.overall_score),
    }));

    latestEvaluationDetail = {
      ...latest,
      scores,
      categoryAverages,
    };
  }

  // 7. Upcoming scheduled sessions for child
  const todayStr = new Date().toISOString().split('T')[0];
  const upcomingSessions = queryAll(
    `SELECT 
      ts.id, ts.date as session_date, ts.start_time, ts.end_time,
      ts.location, ts.session_type, ts.training_focus, ts.status,
      u.name as coach_name
    FROM sessions ts
    JOIN attendance a ON ts.id = a.session_id
    LEFT JOIN users u ON ts.coach_id = u.id
    WHERE a.player_id = ? AND ts.date >= ? AND ts.status != 'cancelled'
    ORDER BY ts.date ASC, ts.start_time ASC
    LIMIT 5`,
    [playerId, todayStr]
  );

  res.json({
    player: {
      id: player.id,
      player_code: player.player_code,
      first_name: player.first_name,
      last_name: player.last_name,
      full_name: player.full_name,
      date_of_birth: player.date_of_birth,
      gender: player.gender,
      preferred_foot: player.preferred_foot,
      primary_position: player.primary_position,
      secondary_position: player.secondary_position,
      current_level: player.current_level,
      profile_photo: player.profile_photo,
      joining_date: player.joining_date,
      status: player.status,
    },
    packages: {
      subscriptions,
      active: activeSubscriptions,
      total_sessions_allocated: totalSessionsAllocated,
      remaining_sessions: remainingSessions,
      is_up_to_date: outstandingBalance === 0,
      outstanding_balance: outstandingBalance,
    },
    attendance: {
      history: attendanceRecords.slice(0, 20),
      stats: {
        total_sessions: totalAttendedCount,
        present_count: presentCount,
        absent_count: absentCount,
        excused_count: excusedCount,
        late_count: lateCount,
        attendance_rate: attendanceRate,
      },
    },
    evaluations: {
      list: evaluations,
      latest: latestEvaluationDetail,
      categoryAverages,
      historyTrend,
    },
    upcomingSessions,
  });
});
