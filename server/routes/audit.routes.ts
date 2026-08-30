import { Router, Response } from 'express';
import { queryAll } from '../db.js';
import { requireAuth, AuthenticatedRequest } from '../auth.js';

export const auditRouter = Router();

// GET /api/audit-logs
auditRouter.get('/', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { entity_type, action, limit = 50 } = req.query;

  let sql = 'SELECT * FROM audit_logs WHERE 1=1';
  const params: any[] = [];

  if (entity_type && entity_type !== 'all') {
    sql += ' AND entity_type = ?';
    params.push(entity_type);
  }
  if (action && action !== 'all') {
    sql += ' AND action = ?';
    params.push(action);
  }

  sql += ' ORDER BY created_at DESC LIMIT ?';
  params.push(Number(limit));

  const logs = queryAll(sql, params).map((l: any) => {
    let meta = null;
    try {
      meta = l.metadata ? JSON.parse(l.metadata) : null;
    } catch {
      meta = l.metadata;
    }
    return { ...l, metadata: meta };
  });

  res.json({ logs });
});
