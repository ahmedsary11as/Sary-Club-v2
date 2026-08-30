import { Router, Response } from 'express';
import { queryAll, queryOne, execute } from '../db.js';
import { requireAuth, optionalAuth, AuthenticatedRequest, logAudit } from '../auth.js';

export const settingsRouter = Router();

// GET /api/settings
settingsRouter.get('/', optionalAuth, (req: AuthenticatedRequest, res: Response): void => {
  const rows = queryAll('SELECT * FROM settings');
  const settingsMap: Record<string, any> = {};

  for (const r of rows) {
    let parsedValue = r.value;
    try {
      if (r.value.startsWith('[') || r.value.startsWith('{')) {
        parsedValue = JSON.parse(r.value);
      }
    } catch {
      parsedValue = r.value;
    }
    settingsMap[r.key] = parsedValue;
  }

  res.json({ settings: settingsMap, raw: rows });
});

// PUT /api/settings (Update multiple settings)
settingsRouter.put('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { settings } = req.body;
  if (!settings || typeof settings !== 'object') {
    res.status(400).json({ error: 'Settings object is required.' });
    return;
  }

  const now = new Date().toISOString();

  for (const [key, value] of Object.entries(settings)) {
    const strValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
    const existing = queryOne('SELECT key FROM settings WHERE key = ?', [key]);

    if (existing) {
      execute('UPDATE settings SET value = ?, updated_at = ? WHERE key = ?', [strValue, now, key]);
    } else {
      execute(
        'INSERT INTO settings (key, value, category, description, updated_at) VALUES (?, ?, "general", "", ?)',
        [key, strValue, now]
      );
    }
  }

  logAudit(req.user?.id, req.user?.name, 'UPDATE_SETTINGS', 'settings', 'global', { keys: Object.keys(settings) });

  res.json({ message: 'Settings updated successfully.' });
});

// --- CUSTOM FIELDS ---

// GET /api/settings/custom-fields
settingsRouter.get('/custom-fields', optionalAuth, (req: AuthenticatedRequest, res: Response): void => {
  const fields = queryAll('SELECT * FROM custom_fields ORDER BY display_order ASC');
  const parsed = fields.map((f: any) => {
    let opts = [];
    try {
      opts = JSON.parse(f.options_json || '[]');
    } catch {
      opts = [];
    }
    return { ...f, options: opts };
  });
  res.json({ custom_fields: parsed });
});

// POST /api/settings/custom-fields
settingsRouter.post('/custom-fields', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const {
    entity_type = 'player',
    field_name,
    field_label,
    field_label_ar,
    field_type = 'text',
    options = [],
    required = 0,
    active = 1,
    display_order = 1,
  } = req.body;

  if (!field_name || !field_label) {
    res.status(400).json({ error: 'Field key and label are required.' });
    return;
  }

  const id = 'cf_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  execute(
    `INSERT INTO custom_fields (id, entity_type, field_name, field_label, field_label_ar, field_type, options_json, required, active, display_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      entity_type,
      field_name.trim().toLowerCase().replace(/\s+/g, '_'),
      field_label.trim(),
      field_label_ar ? field_label_ar.trim() : field_label.trim(),
      field_type,
      JSON.stringify(options || []),
      required ? 1 : 0,
      active ? 1 : 0,
      Number(display_order),
    ]
  );

  logAudit(req.user?.id, req.user?.name, 'CREATE_CUSTOM_FIELD', 'custom_field', id, { field_name });

  res.status(201).json({ message: 'Custom field created', fieldId: id });
});

// PUT /api/settings/custom-fields/:id
settingsRouter.put('/custom-fields/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const existing = queryOne<any>('SELECT * FROM custom_fields WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Custom field not found.' });
    return;
  }

  const { field_label, field_label_ar, field_type, options, required, active, display_order } = req.body;

  execute(
    `UPDATE custom_fields SET
      field_label = ?,
      field_label_ar = ?,
      field_type = ?,
      options_json = ?,
      required = ?,
      active = ?,
      display_order = ?
    WHERE id = ?`,
    [
      field_label ?? existing.field_label,
      field_label_ar ?? existing.field_label_ar,
      field_type ?? existing.field_type,
      options ? JSON.stringify(options) : existing.options_json,
      required !== undefined ? (required ? 1 : 0) : existing.required,
      active !== undefined ? (active ? 1 : 0) : existing.active,
      display_order !== undefined ? Number(display_order) : existing.display_order,
      id,
    ]
  );

  logAudit(req.user?.id, req.user?.name, 'UPDATE_CUSTOM_FIELD', 'custom_field', id);

  res.json({ message: 'Custom field updated.' });
});

// DELETE /api/settings/custom-fields/:id
settingsRouter.delete('/custom-fields/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  execute('DELETE FROM custom_fields WHERE id = ?', [id]);
  logAudit(req.user?.id, req.user?.name, 'DELETE_CUSTOM_FIELD', 'custom_field', id);
  res.json({ message: 'Custom field deleted.' });
});
