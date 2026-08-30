import { Router, Response } from 'express';
import { queryAll, queryOne, execute } from '../db.js';
import { requireAuth, AuthenticatedRequest, logAudit } from '../auth.js';

export const paymentsRouter = Router();

// GET /api/payments (list payments with search, player filter, date filter)
paymentsRouter.get('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { player_id, status, method, startDate, endDate, search } = req.query;

  let sql = `
    SELECT 
      pm.*,
      p.player_code,
      p.full_name as player_name,
      p.primary_position,
      p.profile_photo,
      ps.custom_name as subscription_name
    FROM payments pm
    JOIN players p ON pm.player_id = p.id
    LEFT JOIN player_subscriptions ps ON pm.subscription_id = ps.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (player_id) {
    sql += ' AND pm.player_id = ?';
    params.push(player_id);
  }
  if (status && status !== 'all') {
    sql += ' AND pm.status = ?';
    params.push(status);
  }
  if (method && method !== 'all') {
    sql += ' AND pm.payment_method = ?';
    params.push(method);
  }
  if (startDate && endDate) {
    sql += ' AND pm.payment_date >= ? AND pm.payment_date <= ?';
    params.push(startDate, endDate);
  }
  if (search) {
    const s = `%${String(search).trim()}%`;
    sql += ' AND (p.full_name LIKE ? OR p.player_code LIKE ? OR pm.reference LIKE ? OR pm.notes LIKE ?)';
    params.push(s, s, s, s);
  }

  sql += ' ORDER BY pm.payment_date DESC, pm.created_at DESC';

  const payments = queryAll(sql, params);
  res.json({ payments });
});

// GET /api/payments/summary (Financial metrics)
paymentsRouter.get('/summary', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  // Total Revenue Paid
  const totalPaid = queryOne<{ total: number }>(
    'SELECT SUM(amount) as total FROM payments WHERE status = "paid"'
  )?.total || 0;

  // Total Subscribed Revenue
  const totalSubscribed = queryOne<{ total: number }>(
    'SELECT SUM(agreed_price) as total FROM player_subscriptions WHERE status != "cancelled"'
  )?.total || 0;

  // Outstanding Balance
  const outstandingBalance = Math.max(0, totalSubscribed - totalPaid);

  // Current Month Revenue
  const currentMonthPrefix = new Date().toISOString().substring(0, 7); // e.g. 2026-08
  const currentMonthPaid = queryOne<{ total: number }>(
    'SELECT SUM(amount) as total FROM payments WHERE status = "paid" AND payment_date LIKE ?',
    [`${currentMonthPrefix}%`]
  )?.total || 0;

  // Breakdown by Payment Method
  const methodBreakdown = queryAll(
    `SELECT payment_method, COUNT(*) as count, SUM(amount) as total_amount 
     FROM payments 
     WHERE status = "paid" 
     GROUP BY payment_method 
     ORDER BY total_amount DESC`
  );

  // Monthly Revenue Trend (Last 6 months)
  const monthlyTrends = queryAll(
    `SELECT substr(payment_date, 1, 7) as month, SUM(amount) as total
     FROM payments
     WHERE status = "paid"
     GROUP BY substr(payment_date, 1, 7)
     ORDER BY month ASC
     LIMIT 12`
  );

  // Players with Outstanding Balance
  const debtors = queryAll(
    `SELECT 
      p.id,
      p.player_code,
      p.full_name,
      p.profile_photo,
      (SELECT SUM(agreed_price) FROM player_subscriptions ps WHERE ps.player_id = p.id AND ps.status != 'cancelled') as total_subscribed,
      (SELECT SUM(amount) FROM payments pm WHERE pm.player_id = p.id AND pm.status = 'paid') as total_paid
    FROM players p
    WHERE p.status = 'active'
    GROUP BY p.id`
  )
    .map((d: any) => {
      const sub = Number(d.total_subscribed || 0);
      const paid = Number(d.total_paid || 0);
      const balance = sub - paid;
      return {
        ...d,
        total_subscribed: sub,
        total_paid: paid,
        balance,
      };
    })
    .filter((d) => d.balance > 0)
    .sort((a, b) => b.balance - a.balance);

  res.json({
    summary: {
      total_paid: totalPaid,
      total_subscribed: totalSubscribed,
      outstanding_balance: outstandingBalance,
      current_month_revenue: currentMonthPaid,
      methodBreakdown,
      monthlyTrends,
      debtorsCount: debtors.length,
      debtors: debtors.slice(0, 10),
    },
  });
});

// POST /api/payments (Record a payment)
paymentsRouter.post('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const {
    player_id,
    subscription_id,
    amount,
    payment_date,
    payment_method,
    payment_type = 'Package Enrollment',
    status = 'paid',
    reference = '',
    notes = '',
  } = req.body;

  if (!player_id || amount === undefined || Number(amount) <= 0 || !payment_date || !payment_method) {
    res.status(400).json({ error: 'Player ID, positive amount, payment date, and payment method are required.' });
    return;
  }

  const id = 'pay_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const now = new Date().toISOString();

  execute(
    `INSERT INTO payments (id, player_id, subscription_id, amount, payment_date, payment_method, payment_type, status, reference, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      player_id,
      subscription_id || null,
      Number(amount),
      payment_date,
      payment_method,
      payment_type,
      status,
      reference || '',
      notes || '',
      now,
      now,
    ]
  );

  const player = queryOne<any>('SELECT full_name FROM players WHERE id = ?', [player_id]);
  logAudit(req.user?.id, req.user?.name, 'RECORD_PAYMENT', 'payment', id, {
    player_name: player?.full_name,
    amount: Number(amount),
    payment_method,
  });

  res.status(201).json({ message: 'Payment recorded successfully', paymentId: id });
});

// PUT /api/payments/:id
paymentsRouter.put('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const existing = queryOne<any>('SELECT * FROM payments WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Payment not found.' });
    return;
  }

  const { amount, payment_date, payment_method, payment_type, status, reference, notes } = req.body;
  const now = new Date().toISOString();

  execute(
    `UPDATE payments SET
      amount = ?,
      payment_date = ?,
      payment_method = ?,
      payment_type = ?,
      status = ?,
      reference = ?,
      notes = ?,
      updated_at = ?
    WHERE id = ?`,
    [
      amount !== undefined ? Number(amount) : existing.amount,
      payment_date ?? existing.payment_date,
      payment_method ?? existing.payment_method,
      payment_type ?? existing.payment_type,
      status ?? existing.status,
      reference !== undefined ? reference : existing.reference,
      notes !== undefined ? notes : existing.notes,
      now,
      id,
    ]
  );

  logAudit(req.user?.id, req.user?.name, 'UPDATE_PAYMENT', 'payment', id);

  res.json({ message: 'Payment updated successfully' });
});

// DELETE /api/payments/:id
paymentsRouter.delete('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  execute('DELETE FROM payments WHERE id = ?', [id]);
  logAudit(req.user?.id, req.user?.name, 'DELETE_PAYMENT', 'payment', id);
  res.json({ message: 'Payment deleted successfully' });
});
