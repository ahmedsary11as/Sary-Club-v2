import { Router, Request, Response } from 'express';
import { queryOne, queryAll, execute } from '../db.js';
import {
  generateParentToken,
  comparePassword,
  requireParentAuth,
  AuthenticatedParentRequest,
  checkLoginRateLimit,
  recordFailedLoginAttempt,
  clearLoginAttempts,
  logAudit,
} from '../auth.js';

export const parentAuthRouter = Router();

// POST /api/parent-auth/login
parentAuthRouter.post('/login', (req: Request, res: Response): void => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown-ip';

  // Check rate limit: 5 failed attempts per IP per 15 minutes
  const rateLimit = checkLoginRateLimit(ip, 'parent_login');
  if (!rateLimit.allowed) {
    res.status(429).json({
      error: `Too many failed login attempts. Please try again in ${rateLimit.retryAfterMinutes || 15} minutes.`,
    });
    return;
  }

  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: 'Email/Phone and password are required.' });
    return;
  }

  const cleanIdentifier = String(email).trim().toLowerCase();

  // Search by email or phone
  const parent = queryOne<any>(
    'SELECT * FROM parents WHERE LOWER(email) = ? OR phone = ? OR whatsapp = ?',
    [cleanIdentifier, cleanIdentifier, cleanIdentifier]
  );

  if (!parent) {
    recordFailedLoginAttempt(ip, 'parent_login');
    res.status(401).json({ error: 'Invalid email/phone or password.' });
    return;
  }

  // Check if parent has portal access configured
  if (!parent.password_hash) {
    recordFailedLoginAttempt(ip, 'parent_login');
    res.status(401).json({
      error: 'Parent portal access is not yet activated for this account. Please contact academy administration to set up your password.',
    });
    return;
  }

  if (parent.status && parent.status !== 'active') {
    res.status(403).json({ error: 'This parent account has been deactivated.' });
    return;
  }

  const isValid = comparePassword(String(password), parent.password_hash);
  if (!isValid) {
    recordFailedLoginAttempt(ip, 'parent_login');
    res.status(401).json({ error: 'Invalid email/phone or password.' });
    return;
  }

  // Clear failed rate limit attempts on success
  clearLoginAttempts(ip, 'parent_login');

  const now = new Date().toISOString();
  execute('UPDATE parents SET last_login_at = ?, updated_at = ? WHERE id = ?', [now, now, parent.id]);

  const token = generateParentToken({
    id: parent.id,
    email: parent.email || '',
    name: parent.name,
  });

  // Query linked children
  const children = queryAll(
    `SELECT 
      id, player_code, first_name, last_name, full_name, 
      date_of_birth, primary_position, secondary_position, 
      current_level, profile_photo, status, joining_date
    FROM players 
    WHERE parent_id = ? AND status != 'archived'
    ORDER BY first_name ASC`,
    [parent.id]
  );

  logAudit(parent.id, parent.name, 'PARENT_LOGIN', 'parent', parent.id);

  res.json({
    token,
    parent: {
      id: parent.id,
      name: parent.name,
      email: parent.email,
      phone: parent.phone,
      whatsapp: parent.whatsapp,
      last_login_at: now,
    },
    children,
  });
});

// GET /api/parent-auth/me
parentAuthRouter.get('/me', requireParentAuth, (req: AuthenticatedParentRequest, res: Response): void => {
  if (!req.parent) {
    res.status(401).json({ error: 'Unauthorized.' });
    return;
  }

  const parent = queryOne<any>(
    'SELECT id, name, phone, whatsapp, email, status, last_login_at, address FROM parents WHERE id = ?',
    [req.parent.id]
  );

  if (!parent) {
    res.status(404).json({ error: 'Parent record not found.' });
    return;
  }

  const children = queryAll(
    `SELECT 
      id, player_code, first_name, last_name, full_name, 
      date_of_birth, primary_position, secondary_position, 
      current_level, profile_photo, status, joining_date
    FROM players 
    WHERE parent_id = ? AND status != 'archived'
    ORDER BY first_name ASC`,
    [parent.id]
  );

  res.json({
    parent: {
      id: parent.id,
      name: parent.name,
      email: parent.email,
      phone: parent.phone,
      whatsapp: parent.whatsapp,
      status: parent.status || 'active',
      last_login_at: parent.last_login_at,
    },
    children,
  });
});
