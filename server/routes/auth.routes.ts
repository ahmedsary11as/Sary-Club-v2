import { Router, Response } from 'express';
import { queryOne, execute } from '../db.js';
import { generateToken, comparePassword, hashPassword, requireAuth, AuthenticatedRequest, logAudit } from '../auth.js';

export const authRouter = Router();

// POST /api/auth/login
authRouter.post('/login', (req, res): void => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = queryOne<any>('SELECT * FROM users WHERE email = ?', [email.trim().toLowerCase()]);
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (user.status !== 'active') {
    res.status(403).json({ error: 'This account has been deactivated.' });
    return;
  }

  const isValid = comparePassword(password, user.password_hash);
  if (!isValid) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = generateToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    phone: user.phone,
    status: user.status,
  });

  logAudit(user.id, user.name, 'USER_LOGIN', 'user', user.id);

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      phone: user.phone,
      profile_photo: user.profile_photo,
    },
  });
});

// POST /api/auth/setup (One-time initial bootstrap - ONLY permitted when users table is completely empty)
authRouter.post('/setup', (req, res): void => {
  const countRow = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM users');
  const count = countRow?.count || 0;
  if (count > 0) {
    res.status(403).json({ error: 'System is already initialized. Please log in.' });
    return;
  }

  const { email, password, name, phone } = req.body;
  if (!email || !password || typeof password !== 'string' || password.length < 8) {
    res.status(400).json({ error: 'Email and a strong password (minimum 8 characters) are required.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const now = new Date().toISOString();
  const userId = 'usr_admin_1';

  execute(
    `INSERT INTO users (id, email, password_hash, name, phone, role, profile_photo, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      email.trim().toLowerCase(),
      passwordHash,
      name?.trim() || 'Coach Sary',
      phone?.trim() || '+20 100 000 0000',
      'admin',
      '',
      'active',
      now,
      now,
    ]
  );

  logAudit(userId, name || 'Coach Sary', 'INITIAL_ADMIN_SETUP', 'user', userId);

  const token = generateToken({
    id: userId,
    email: email.trim().toLowerCase(),
    name: name?.trim() || 'Coach Sary',
    role: 'admin',
    phone: phone?.trim() || '+20 100 000 0000',
    status: 'active',
  });

  res.json({
    message: 'Admin account initialized successfully.',
    token,
    user: {
      id: userId,
      email: email.trim().toLowerCase(),
      name: name?.trim() || 'Coach Sary',
      role: 'admin',
      phone: phone?.trim() || '+20 100 000 0000',
      profile_photo: '',
    },
  });
});

// GET /api/auth/me
authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  res.json({ user: req.user });
});

// POST /api/auth/change-password
authRouter.post('/change-password', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    return;
  }

  const user = queryOne<any>('SELECT * FROM users WHERE id = ?', [req.user!.id]);
  if (!user || !comparePassword(currentPassword, user.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  const newHash = hashPassword(newPassword);
  const now = new Date().toISOString();
  execute('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [newHash, now, user.id]);

  logAudit(user.id, user.name, 'PASSWORD_CHANGE', 'user', user.id);

  res.json({ message: 'Password updated successfully.' });
});
