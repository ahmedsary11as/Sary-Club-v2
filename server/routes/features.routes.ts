import { Router, Response } from 'express';
import { queryAll, queryOne, execute } from '../db.js';
import { requireAuth, requireRole, optionalAuth, AuthenticatedRequest, logAudit } from '../auth.js';

export const featuresRouter = Router();

// GET /api/features (Fetch all module feature flags)
featuresRouter.get('/', optionalAuth, (req: AuthenticatedRequest, res: Response): void => {
  const features = queryAll('SELECT * FROM features ORDER BY locked DESC, category ASC, key ASC');
  const flagsMap: Record<string, boolean> = {};
  for (const f of features) {
    flagsMap[f.key] = f.enabled === 1;
  }
  res.json({ features, flags: flagsMap });
});

// PUT /api/features/:key (Toggle or set module status - Admin only)
featuresRouter.put('/:key', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res: Response): void => {
  const { key } = req.params;
  const { enabled } = req.body;

  const feature = queryOne<any>('SELECT * FROM features WHERE key = ?', [key]);
  if (!feature) {
    res.status(404).json({ error: 'Feature flag not found.' });
    return;
  }

  if (feature.locked === 1 && !enabled) {
    res.status(400).json({ error: 'Core system modules cannot be deactivated.' });
    return;
  }

  const newStatus = enabled ? 1 : 0;
  const now = new Date().toISOString();

  execute('UPDATE features SET enabled = ?, updated_at = ? WHERE key = ?', [newStatus, now, key]);

  logAudit(req.user?.id, req.user?.name, 'TOGGLE_FEATURE', 'feature', key, { enabled: newStatus === 1 });

  res.json({ message: `Feature '${feature.name}' ${newStatus ? 'enabled' : 'disabled'}.` });
});

// POST /api/features (Create new custom feature flag - Admin only)
featuresRouter.post('/', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res: Response): void => {
  const { key, name, name_ar, description, category, enabled } = req.body;
  if (!key || !name) {
    res.status(400).json({ error: 'Feature key and name are required.' });
    return;
  }

  const existing = queryOne('SELECT key FROM features WHERE key = ?', [key]);
  if (existing) {
    res.status(409).json({ error: 'A feature with this key already exists.' });
    return;
  }

  const now = new Date().toISOString();
  execute(
    `INSERT INTO features (key, name, name_ar, description, category, enabled, locked, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    [key, name, name_ar || name, description || '', category || 'custom', enabled ? 1 : 0, now]
  );

  logAudit(req.user?.id, req.user?.name, 'CREATE_FEATURE', 'feature', key);

  res.status(201).json({ message: `Feature '${name}' created successfully.` });
});

// DELETE /api/features/:key (Delete feature flag - Admin only)
featuresRouter.delete('/:key', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res: Response): void => {
  const { key } = req.params;
  const feature = queryOne<any>('SELECT * FROM features WHERE key = ?', [key]);
  if (!feature) {
    res.status(404).json({ error: 'Feature flag not found.' });
    return;
  }

  if (feature.locked === 1) {
    res.status(400).json({ error: 'Core system modules cannot be deleted.' });
    return;
  }

  execute('DELETE FROM features WHERE key = ?', [key]);
  logAudit(req.user?.id, req.user?.name, 'DELETE_FEATURE', 'feature', key);

  res.json({ message: `Feature '${feature.name}' deleted successfully.` });
});
