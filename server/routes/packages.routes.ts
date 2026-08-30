import { Router, Response } from 'express';
import { queryAll, queryOne, execute } from '../db.js';
import { requireAuth, AuthenticatedRequest, logAudit } from '../auth.js';

export const packagesRouter = Router();

// GET /api/packages
packagesRouter.get('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const packages = queryAll(
    `SELECT 
      pkg.*,
      (SELECT COUNT(*) FROM player_subscriptions ps WHERE ps.package_id = pkg.id AND ps.status = 'active') as active_subscribers
     FROM packages pkg
     ORDER BY pkg.sessions_count ASC`
  );
  res.json({ packages });
});

// POST /api/packages
packagesRouter.post('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { name, sessions_count, price, validity_days = 30, description = '' } = req.body;
  if (!name || !sessions_count || price === undefined) {
    res.status(400).json({ error: 'Name, sessions count, and price are required.' });
    return;
  }

  const id = 'pkg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const now = new Date().toISOString();

  execute(
    `INSERT INTO packages (id, name, sessions_count, price, validity_days, description, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    [id, name.trim(), Number(sessions_count), Number(price), Number(validity_days), description, now, now]
  );

  logAudit(req.user?.id, req.user?.name, 'CREATE_PACKAGE', 'package', id, { name, price });

  res.status(201).json({ message: 'Package created successfully', packageId: id });
});

// PUT /api/packages/:id
packagesRouter.put('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const existing = queryOne<any>('SELECT * FROM packages WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Package not found.' });
    return;
  }

  const { name, sessions_count, price, validity_days, description, status } = req.body;
  const now = new Date().toISOString();

  execute(
    `UPDATE packages SET
      name = ?,
      sessions_count = ?,
      price = ?,
      validity_days = ?,
      description = ?,
      status = ?,
      updated_at = ?
    WHERE id = ?`,
    [
      name !== undefined ? name.trim() : existing.name,
      sessions_count !== undefined ? Number(sessions_count) : existing.sessions_count,
      price !== undefined ? Number(price) : existing.price,
      validity_days !== undefined ? Number(validity_days) : existing.validity_days,
      description !== undefined ? description : existing.description,
      status !== undefined ? status : existing.status,
      now,
      id,
    ]
  );

  logAudit(req.user?.id, req.user?.name, 'UPDATE_PACKAGE', 'package', id);

  res.json({ message: 'Package updated successfully' });
});

// DELETE /api/packages/:id
packagesRouter.delete('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  execute('UPDATE packages SET status = "archived", updated_at = ? WHERE id = ?', [new Date().toISOString(), id]);
  logAudit(req.user?.id, req.user?.name, 'ARCHIVE_PACKAGE', 'package', id);
  res.json({ message: 'Package archived.' });
});

// --- SUBSCRIPTIONS ---

// GET /api/subscriptions/player/:playerId
packagesRouter.get('/subscriptions/player/:playerId', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { playerId } = req.params;

  const subscriptions = queryAll(
    `SELECT 
      ps.*,
      pkg.name as package_name,
      pkg.sessions_count as package_sessions_count
     FROM player_subscriptions ps
     LEFT JOIN packages pkg ON ps.package_id = pkg.id
     WHERE ps.player_id = ?
     ORDER BY ps.created_at DESC`,
    [playerId]
  );

  res.json({ subscriptions });
});

// POST /api/subscriptions (Enroll player in package or custom subscription)
packagesRouter.post('/subscriptions', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const {
    player_id,
    package_id,
    custom_name,
    agreed_price,
    total_sessions,
    start_date,
    expiry_date,
    notes = '',
    record_initial_payment = false,
    payment_method = 'Cash',
  } = req.body;

  if (!player_id || !agreed_price || !total_sessions || !start_date) {
    res.status(400).json({ error: 'Player, agreed price, total sessions, and start date are required.' });
    return;
  }

  const id = 'sub_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const now = new Date().toISOString();

  let name = custom_name;
  if (!name && package_id) {
    const pkg = queryOne<any>('SELECT name FROM packages WHERE id = ?', [package_id]);
    name = pkg ? pkg.name : 'Custom Plan';
  } else if (!name) {
    name = `${total_sessions} Sessions Custom Plan`;
  }

  execute(
    `INSERT INTO player_subscriptions (id, player_id, package_id, custom_name, agreed_price, total_sessions, start_date, expiry_date, status, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
    [id, player_id, package_id || null, name, Number(agreed_price), Number(total_sessions), start_date, expiry_date || null, notes, now, now]
  );

  // If initial payment was made during enrollment
  if (record_initial_payment) {
    const payId = 'pay_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    execute(
      `INSERT INTO payments (id, player_id, subscription_id, amount, payment_date, payment_method, payment_type, status, reference, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'Package Enrollment', 'paid', '', 'Initial payment upon enrollment', ?, ?)`,
      [payId, player_id, id, Number(agreed_price), start_date, payment_method, now, now]
    );
  }

  logAudit(req.user?.id, req.user?.name, 'ENROLL_SUBSCRIPTION', 'subscription', id, { player_id, plan: name, price: agreed_price });

  res.status(201).json({ message: 'Subscription created successfully', subscriptionId: id });
});

// PUT /api/subscriptions/:id/status
packagesRouter.put('/subscriptions/:id/status', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { status } = req.body;
  if (!status) {
    res.status(400).json({ error: 'Status is required.' });
    return;
  }

  execute('UPDATE player_subscriptions SET status = ?, updated_at = ? WHERE id = ?', [status, new Date().toISOString(), id]);
  res.json({ message: 'Subscription status updated' });
});
