import { Router, Response } from 'express';
import { queryAll, queryOne, execute } from '../db.js';
import { requireAuth, AuthenticatedRequest, hashPassword, logAudit } from '../auth.js';

export const parentsRouter = Router();

// GET /api/parents
parentsRouter.get('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { search } = req.query;
  let sql = `
    SELECT 
      pr.id,
      pr.name,
      pr.phone,
      pr.whatsapp,
      pr.email,
      pr.address,
      pr.emergency_contact,
      pr.notes,
      pr.status,
      pr.last_login_at,
      pr.created_at,
      pr.updated_at,
      CASE WHEN pr.password_hash IS NOT NULL AND LENGTH(pr.password_hash) > 0 THEN 1 ELSE 0 END as has_portal_access,
      (SELECT COUNT(*) FROM players p WHERE p.parent_id = pr.id) as children_count
    FROM parents pr
    WHERE 1=1
  `;
  const params: any[] = [];
  if (search) {
    sql += ' AND (pr.name LIKE ? OR pr.phone LIKE ? OR pr.email LIKE ?)';
    const s = `%${String(search).trim()}%`;
    params.push(s, s, s);
  }
  sql += ' ORDER BY pr.created_at DESC';

  const parents = queryAll(sql, params).map((parent: any) => {
    const children = queryAll(
      'SELECT id, player_code, full_name, primary_position, status FROM players WHERE parent_id = ?',
      [parent.id]
    );
    return {
      ...parent,
      has_portal_access: Boolean(parent.has_portal_access),
      children,
    };
  });

  res.json({ parents });
});

// GET /api/parents/:id
parentsRouter.get('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const parent = queryOne<any>(
    `SELECT 
      pr.id, pr.name, pr.phone, pr.whatsapp, pr.email, pr.address,
      pr.emergency_contact, pr.notes, pr.status, pr.last_login_at, pr.created_at, pr.updated_at,
      CASE WHEN pr.password_hash IS NOT NULL AND LENGTH(pr.password_hash) > 0 THEN 1 ELSE 0 END as has_portal_access
     FROM parents pr WHERE pr.id = ?`,
    [id]
  );

  if (!parent) {
    res.status(404).json({ error: 'Parent record not found.' });
    return;
  }

  const children = queryAll(
    'SELECT id, player_code, full_name, primary_position, status FROM players WHERE parent_id = ?',
    [parent.id]
  );

  res.json({
    parent: {
      ...parent,
      has_portal_access: Boolean(parent.has_portal_access),
      children,
    },
  });
});

// POST /api/parents
parentsRouter.post('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { name, phone, whatsapp, email, address, emergency_contact, notes, portal_password, password } = req.body;
  if (!name || !phone) {
    res.status(400).json({ error: 'Parent name and phone number are required.' });
    return;
  }

  const id = 'par_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const now = new Date().toISOString();
  const rawPass = portal_password || password;
  const passwordHash = rawPass && String(rawPass).trim().length >= 6
    ? hashPassword(String(rawPass).trim())
    : null;

  execute(
    `INSERT INTO parents (
      id, name, phone, whatsapp, email, password_hash, status, last_login_at,
      address, emergency_contact, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'active', NULL, ?, ?, ?, ?, ?)`,
    [
      id,
      name.trim(),
      phone.trim(),
      whatsapp ? whatsapp.trim() : phone.trim(),
      email ? email.trim() : '',
      passwordHash,
      address || '',
      emergency_contact || '',
      notes || '',
      now,
      now,
    ]
  );

  logAudit(req.user?.id, req.user?.name, 'CREATE_PARENT', 'parent', id, {
    name,
    has_portal_access: !!passwordHash,
  });

  res.status(201).json({
    message: 'Parent created successfully',
    parentId: id,
    has_portal_access: !!passwordHash,
  });
});

// PUT /api/parents/:id
parentsRouter.put('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const existing = queryOne<any>('SELECT * FROM parents WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Parent record not found.' });
    return;
  }

  const { name, phone, whatsapp, email, address, emergency_contact, notes, status, portal_password, password } = req.body;
  const now = new Date().toISOString();

  let passwordHash = existing.password_hash;
  const rawPass = portal_password || password;
  if (rawPass && String(rawPass).trim().length >= 6) {
    passwordHash = hashPassword(String(rawPass).trim());
  }

  execute(
    `UPDATE parents SET
      name = ?,
      phone = ?,
      whatsapp = ?,
      email = ?,
      password_hash = ?,
      status = ?,
      address = ?,
      emergency_contact = ?,
      notes = ?,
      updated_at = ?
    WHERE id = ?`,
    [
      name !== undefined ? name.trim() : existing.name,
      phone !== undefined ? phone.trim() : existing.phone,
      whatsapp !== undefined ? whatsapp.trim() : existing.whatsapp,
      email !== undefined ? email.trim() : existing.email,
      passwordHash,
      status !== undefined ? status : existing.status || 'active',
      address !== undefined ? address : existing.address,
      emergency_contact !== undefined ? emergency_contact : existing.emergency_contact,
      notes !== undefined ? notes : existing.notes,
      now,
      id,
    ]
  );

  logAudit(req.user?.id, req.user?.name, 'UPDATE_PARENT', 'parent', id);

  res.json({ message: 'Parent updated successfully', has_portal_access: !!passwordHash });
});

// POST /api/parents/:id/reset-password
parentsRouter.post('/:id/reset-password', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { password } = req.body;

  if (!password || typeof password !== 'string' || password.trim().length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    return;
  }

  const parent = queryOne<any>('SELECT id, name, email, phone FROM parents WHERE id = ?', [id]);
  if (!parent) {
    res.status(404).json({ error: 'Parent record not found.' });
    return;
  }

  const passwordHash = hashPassword(password.trim());
  const now = new Date().toISOString();

  execute(
    'UPDATE parents SET password_hash = ?, updated_at = ? WHERE id = ?',
    [passwordHash, now, id]
  );

  logAudit(req.user?.id, req.user?.name, 'RESET_PARENT_PASSWORD', 'parent', id, {
    parent_name: parent.name,
  });

  res.json({
    message: `Parent portal password for ${parent.name} has been set successfully.`,
    has_portal_access: true,
  });
});

// DELETE /api/parents/:id
parentsRouter.delete('/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  // Unlink children first
  execute('UPDATE players SET parent_id = NULL WHERE parent_id = ?', [id]);
  execute('DELETE FROM parents WHERE id = ?', [id]);

  logAudit(req.user?.id, req.user?.name, 'DELETE_PARENT', 'parent', id);

  res.json({ message: 'Parent deleted successfully' });
});
