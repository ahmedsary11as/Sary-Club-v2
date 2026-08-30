import { Router, Response } from 'express';
import { queryAll, queryOne } from '../db.js';
import { requireAuth, AuthenticatedRequest } from '../auth.js';

export const dashboardRouter = Router();

// GET /api/dashboard/stats
dashboardRouter.get('/stats', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const today = new Date().toISOString().split('T')[0];
  const currentMonthPrefix = today.substring(0, 7);

  // 1. Total Active Players
  const totalActivePlayers = queryOne<{ count: number }>(
    'SELECT COUNT(*) as count FROM players WHERE status = "active"'
  )?.count || 0;

  const totalAllPlayers = queryOne<{ count: number }>(
    'SELECT COUNT(*) as count FROM players'
  )?.count || 0;

  // 2. Today's Sessions
  const todaySessions = queryAll(
    `SELECT 
      s.*,
      u.name as coach_name,
      (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) as roster_count,
      (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = 'present') as present_count
    FROM sessions s
    LEFT JOIN users u ON s.coach_id = u.id
    WHERE s.date = ?
    ORDER BY s.start_time ASC`,
    [today]
  );

  // 3. Upcoming 7-day Sessions
  const upcomingSessions = queryAll(
    `SELECT 
      s.*,
      u.name as coach_name,
      (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) as roster_count
    FROM sessions s
    LEFT JOIN users u ON s.coach_id = u.id
    WHERE s.date >= ?
    ORDER BY s.date ASC, s.start_time ASC
    LIMIT 6`,
    [today]
  );

  // 4. Attendance Rate
  const totalAttendanceRecords = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM attendance')?.count || 0;
  const presentAttendanceRecords = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM attendance WHERE status = "present"')?.count || 0;
  const overallAttendanceRate = totalAttendanceRecords > 0 ? Math.round((presentAttendanceRecords / totalAttendanceRecords) * 100) : 100;

  // 5. Financials
  const currentMonthRevenue = queryOne<{ total: number }>(
    'SELECT SUM(amount) as total FROM payments WHERE status = "paid" AND payment_date LIKE ?',
    [`${currentMonthPrefix}%`]
  )?.total || 0;

  const allTimeRevenue = queryOne<{ total: number }>(
    'SELECT SUM(amount) as total FROM payments WHERE status = "paid"'
  )?.total || 0;

  const allTimeSubscribed = queryOne<{ total: number }>(
    'SELECT SUM(agreed_price) as total FROM player_subscriptions WHERE status != "cancelled"'
  )?.total || 0;

  const totalOutstandingBalance = Math.max(0, allTimeSubscribed - allTimeRevenue);

  // 6. Evaluations Count
  const totalEvaluations = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM evaluations')?.count || 0;

  // 7. Players Requiring Attention (e.g. 1 or 0 remaining sessions, or outstanding debt)
  const playersWithDetails = queryAll(
    `SELECT 
      p.id,
      p.player_code,
      p.full_name,
      p.primary_position,
      p.current_level,
      p.profile_photo,
      (SELECT SUM(ps.total_sessions) FROM player_subscriptions ps WHERE ps.player_id = p.id AND ps.status = 'active') as active_sessions,
      (SELECT COUNT(*) FROM attendance a WHERE a.player_id = p.id AND a.status = 'present') as attended_sessions,
      (SELECT SUM(ps.agreed_price) FROM player_subscriptions ps WHERE ps.player_id = p.id AND ps.status != 'cancelled') as total_subscribed,
      (SELECT SUM(pm.amount) FROM payments pm WHERE pm.player_id = p.id AND pm.status = 'paid') as total_paid,
      (SELECT COUNT(*) FROM evaluations e WHERE e.player_id = p.id) as eval_count
    FROM players p
    WHERE p.status = 'active'`
  ).map((p: any) => {
    const activeTotal = Number(p.active_sessions || 0);
    const attended = Number(p.attended_sessions || 0);
    const remaining = Math.max(0, activeTotal - attended);
    const balance = Math.max(0, Number(p.total_subscribed || 0) - Number(p.total_paid || 0));
    return {
      ...p,
      remaining_sessions: remaining,
      outstanding_balance: balance,
      has_active_package: activeTotal > 0,
    };
  });

  const lowSessionPlayers = playersWithDetails
    .filter((p) => p.has_active_package && p.remaining_sessions <= 1)
    .slice(0, 5);

  const pendingPaymentPlayers = playersWithDetails
    .filter((p) => p.outstanding_balance > 0)
    .slice(0, 5);

  // 8. Recent Activity (Audit logs & recent evaluations)
  const recentLogs = queryAll(
    'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 10'
  );

  res.json({
    metrics: {
      active_players: totalActivePlayers,
      total_players: totalAllPlayers,
      today_sessions_count: todaySessions.length,
      attendance_rate: overallAttendanceRate,
      current_month_revenue: currentMonthRevenue,
      all_time_revenue: allTimeRevenue,
      outstanding_balance: totalOutstandingBalance,
      total_evaluations: totalEvaluations,
    },
    todaySessions,
    upcomingSessions,
    alerts: {
      low_sessions_count: lowSessionPlayers.length,
      low_sessions_players: lowSessionPlayers,
      pending_payments_count: pendingPaymentPlayers.length,
      pending_payments_players: pendingPaymentPlayers,
    },
    recentLogs,
  });
});
