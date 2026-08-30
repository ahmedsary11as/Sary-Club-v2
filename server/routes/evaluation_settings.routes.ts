import { Router, Response } from 'express';
import { queryAll, queryOne, execute } from '../db.js';
import { requireAuth, AuthenticatedRequest, logAudit } from '../auth.js';

export const evaluationSettingsRouter = Router();

// GET /api/evaluation-settings (Fetch full configurable structure)
evaluationSettingsRouter.get('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const categories = queryAll(
    'SELECT * FROM evaluation_categories ORDER BY display_order ASC, created_at ASC'
  );

  const criteria = queryAll(
    'SELECT * FROM evaluation_criteria ORDER BY display_order ASC, created_at ASC'
  );

  const ratingScales = queryAll(
    'SELECT * FROM evaluation_rating_scales WHERE active = 1 ORDER BY display_order ASC'
  );

  // Group criteria under categories
  const categoriesWithCriteria = categories.map((cat: any) => {
    const catCriteria = criteria.filter((c: any) => c.category_id === cat.id);
    return {
      ...cat,
      criteria_count: catCriteria.length,
      criteria: catCriteria,
    };
  });

  res.json({
    categories: categoriesWithCriteria,
    totalCriteria: criteria.length,
    ratingScales,
  });
});

// POST /api/evaluation-settings/categories
evaluationSettingsRouter.post('/categories', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { name, name_ar, description = '', display_order = 1 } = req.body;
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }

  const id = 'cat_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const now = new Date().toISOString();

  execute(
    `INSERT INTO evaluation_categories (id, name, name_ar, description, display_order, active, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`,
    [id, name.trim(), name_ar ? name_ar.trim() : name.trim(), description, Number(display_order), now]
  );

  logAudit(req.user?.id, req.user?.name, 'CREATE_EVALUATION_CATEGORY', 'evaluation_category', id, { name });

  res.status(201).json({ message: 'Category created successfully', categoryId: id });
});

// PUT /api/evaluation-settings/categories/:id
evaluationSettingsRouter.put('/categories/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const existing = queryOne<any>('SELECT * FROM evaluation_categories WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }

  const { name, name_ar, description, display_order, active } = req.body;

  execute(
    `UPDATE evaluation_categories SET
      name = ?,
      name_ar = ?,
      description = ?,
      display_order = ?,
      active = ?
    WHERE id = ?`,
    [
      name !== undefined ? name.trim() : existing.name,
      name_ar !== undefined ? name_ar.trim() : existing.name_ar,
      description !== undefined ? description : existing.description,
      display_order !== undefined ? Number(display_order) : existing.display_order,
      active !== undefined ? (active ? 1 : 0) : existing.active,
      id,
    ]
  );

  logAudit(req.user?.id, req.user?.name, 'UPDATE_EVALUATION_CATEGORY', 'evaluation_category', id);

  res.json({ message: 'Category updated successfully' });
});

// DELETE /api/evaluation-settings/categories/:id
evaluationSettingsRouter.delete('/categories/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  // Check if safe to delete
  const criteriaCount = queryOne<{ count: number }>(
    'SELECT COUNT(*) as count FROM evaluation_criteria WHERE category_id = ?',
    [id]
  )?.count || 0;

  if (criteriaCount > 0) {
    execute('DELETE FROM evaluation_criteria WHERE category_id = ?', [id]);
  }
  execute('DELETE FROM evaluation_categories WHERE id = ?', [id]);

  logAudit(req.user?.id, req.user?.name, 'DELETE_EVALUATION_CATEGORY', 'evaluation_category', id);

  res.json({ message: 'Category and associated criteria deleted.' });
});

// POST /api/evaluation-settings/criteria
evaluationSettingsRouter.post('/criteria', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const {
    category_id,
    name,
    name_ar,
    description = '',
    scoring_type = '1-10',
    min_score = 1,
    max_score = 10,
    weight = 1.0,
    required = 1,
    active = 1,
    display_order = 1,
  } = req.body;

  if (!category_id || !name) {
    res.status(400).json({ error: 'Category ID and Criterion name are required.' });
    return;
  }

  const id = 'crit_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const now = new Date().toISOString();

  execute(
    `INSERT INTO evaluation_criteria (
      id, category_id, name, name_ar, description, scoring_type,
      min_score, max_score, weight, required, active, display_order, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      category_id,
      name.trim(),
      name_ar ? name_ar.trim() : name.trim(),
      description,
      scoring_type,
      Number(min_score),
      Number(max_score),
      Number(weight),
      required ? 1 : 0,
      active ? 1 : 0,
      Number(display_order),
      now,
    ]
  );

  logAudit(req.user?.id, req.user?.name, 'CREATE_EVALUATION_CRITERION', 'evaluation_criterion', id, { name });

  res.status(201).json({ message: 'Criterion created successfully', criterionId: id });
});

// PUT /api/evaluation-settings/criteria/:id
evaluationSettingsRouter.put('/criteria/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const existing = queryOne<any>('SELECT * FROM evaluation_criteria WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Criterion not found.' });
    return;
  }

  const {
    category_id,
    name,
    name_ar,
    description,
    scoring_type,
    min_score,
    max_score,
    weight,
    required,
    active,
    display_order,
  } = req.body;

  execute(
    `UPDATE evaluation_criteria SET
      category_id = ?,
      name = ?,
      name_ar = ?,
      description = ?,
      scoring_type = ?,
      min_score = ?,
      max_score = ?,
      weight = ?,
      required = ?,
      active = ?,
      display_order = ?
    WHERE id = ?`,
    [
      category_id !== undefined ? category_id : existing.category_id,
      name !== undefined ? name.trim() : existing.name,
      name_ar !== undefined ? name_ar.trim() : existing.name_ar,
      description !== undefined ? description : existing.description,
      scoring_type !== undefined ? scoring_type : existing.scoring_type,
      min_score !== undefined ? Number(min_score) : existing.min_score,
      max_score !== undefined ? Number(max_score) : existing.max_score,
      weight !== undefined ? Number(weight) : existing.weight,
      required !== undefined ? (required ? 1 : 0) : existing.required,
      active !== undefined ? (active ? 1 : 0) : existing.active,
      display_order !== undefined ? Number(display_order) : existing.display_order,
      id,
    ]
  );

  logAudit(req.user?.id, req.user?.name, 'UPDATE_EVALUATION_CRITERION', 'evaluation_criterion', id);

  res.json({ message: 'Criterion updated successfully' });
});

// DELETE /api/evaluation-settings/criteria/:id
evaluationSettingsRouter.delete('/criteria/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  execute('DELETE FROM evaluation_criteria WHERE id = ?', [id]);
  logAudit(req.user?.id, req.user?.name, 'DELETE_EVALUATION_CRITERION', 'evaluation_criterion', id);
  res.json({ message: 'Criterion deleted successfully' });
});
