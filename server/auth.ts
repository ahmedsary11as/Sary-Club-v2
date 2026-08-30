import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { queryOne, execute } from './db.js';

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim() === '' || secret === 'REPLACE_WITH_A_LONG_RANDOM_SECRET' || secret === 'sarys_club_jwt_secret_key_change_in_production') {
    throw new Error('FATAL SECURITY ERROR: JWT_SECRET environment variable is missing, empty, or set to placeholder. A secure random JWT_SECRET is required.');
  }
  return secret;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'coach' | 'parent' | 'player';
  phone?: string;
  status: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export interface AuthParent {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: 'parent';
  status: string;
}

export interface AuthenticatedParentRequest extends Request {
  parent?: AuthParent;
}

// In-Memory Rate Limiting for Login Security (5 failed attempts per IP per 15 minutes)
interface RateLimitRecord {
  attempts: number;
  firstAttemptAt: number;
}

const loginAttempts = new Map<string, RateLimitRecord>();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

export function checkLoginRateLimit(ip: string, scope = 'default'): { allowed: boolean; retryAfterMinutes?: number } {
  const key = `${scope}:${ip}`;
  const now = Date.now();
  const record = loginAttempts.get(key);

  if (!record) {
    return { allowed: true };
  }

  // If window expired, clear
  if (now - record.firstAttemptAt > RATE_LIMIT_WINDOW_MS) {
    loginAttempts.delete(key);
    return { allowed: true };
  }

  if (record.attempts >= MAX_FAILED_ATTEMPTS) {
    const remainingMs = RATE_LIMIT_WINDOW_MS - (now - record.firstAttemptAt);
    const retryAfterMinutes = Math.ceil(remainingMs / (60 * 1000));
    return { allowed: false, retryAfterMinutes };
  }

  return { allowed: true };
}

export function recordFailedLoginAttempt(ip: string, scope = 'default'): void {
  const key = `${scope}:${ip}`;
  const now = Date.now();
  const record = loginAttempts.get(key);

  if (!record || (now - record.firstAttemptAt > RATE_LIMIT_WINDOW_MS)) {
    loginAttempts.set(key, { attempts: 1, firstAttemptAt: now });
  } else {
    record.attempts += 1;
  }
}

export function clearLoginAttempts(ip: string, scope = 'default'): void {
  const key = `${scope}:${ip}`;
  loginAttempts.delete(key);
}

export function generateToken(user: AuthUser): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: '30d' }
  );
}

export function generateParentToken(parent: { id: string; email?: string; name: string }): string {
  return jwt.sign(
    {
      id: parent.id,
      email: parent.email || '',
      name: parent.name,
      role: 'parent',
    },
    getJwtSecret(),
    { expiresIn: '30d' }
  );
}

export function hashPassword(plainText: string): string {
  const salt = bcrypt.genSaltSync(10);
  return bcrypt.hashSync(plainText, salt);
}

export function comparePassword(plainText: string, hashed: string): boolean {
  if (!plainText || !hashed) return false;
  // Strictly require valid bcrypt hash format
  if (hashed.startsWith('$2a$') || hashed.startsWith('$2b$') || hashed.startsWith('$2y$')) {
    try {
      return bcrypt.compareSync(plainText, hashed);
    } catch {
      return false;
    }
  }
  return false;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as any;
    const user = queryOne<AuthUser>(
      'SELECT id, email, name, role, phone, status FROM users WHERE id = ? AND status = "active"',
      [decoded.id]
    );

    if (!user) {
      return res.status(401).json({ error: 'User not found or inactive.' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

export function requireRole(...allowedRoles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied: insufficient permissions.' });
    }
    next();
  };
}

export const requireAdmin = requireRole('admin');

export function requireParentAuth(req: AuthenticatedParentRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Parent authentication required. Please log in.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as any;
    if (decoded.role !== 'parent') {
      return res.status(403).json({ error: 'Access denied: Parent session required.' });
    }

    const parent = queryOne<any>(
      'SELECT id, name, phone, email, status FROM parents WHERE id = ?',
      [decoded.id]
    );

    if (!parent || (parent.status && parent.status !== 'active')) {
      return res.status(401).json({ error: 'Parent account not found or deactivated.' });
    }

    req.parent = {
      id: parent.id,
      name: parent.name,
      phone: parent.phone,
      email: parent.email || '',
      role: 'parent',
      status: parent.status || 'active',
    };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired parent session token.' });
  }
}

export function optionalAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as any;
    const user = queryOne<AuthUser>(
      'SELECT id, email, name, role, phone, status FROM users WHERE id = ? AND status = "active"',
      [decoded.id]
    );

    if (user) {
      req.user = user;
    }
  } catch (err) {
    // Ignore error in optional auth
  }
  next();
}

export function logAudit(
  userId: string | undefined,
  userName: string | undefined,
  action: string,
  entityType: string,
  entityId?: string,
  metadata?: any
) {
  try {
    const id = 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const now = new Date().toISOString();
    execute(
      `INSERT INTO audit_logs (id, user_id, user_name, action, entity_type, entity_id, metadata, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        userId || 'system',
        userName || 'System',
        action,
        entityType,
        entityId || null,
        metadata ? JSON.stringify(metadata) : null,
        now,
      ]
    );
  } catch (err) {
    console.error('Audit log failed:', err);
  }
}
