import fs from 'fs';
import path from 'path';
import initSqlJs, { Database } from 'sql.js';
import bcrypt from 'bcryptjs';

let dbInstance: Database | null = null;
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.cwd(), process.env.DATA_DIR)
  : path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'sarys_club.sqlite');

export async function getDb(): Promise<Database> {
  if (dbInstance) {
    return dbInstance;
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  // Enable foreign keys
  dbInstance.run('PRAGMA foreign_keys = ON;');
  
  await initSchemaAndSeed(dbInstance);
  persistDb();

  return dbInstance;
}

export function persistDb() {
  if (!dbInstance) return;
  try {
    const data = dbInstance.export();
    const buffer = Buffer.from(data);
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, buffer);
  } catch (err) {
    console.error('Failed to persist database:', err);
  }
}

// Database helper utilities for clean relational operations
export function queryAll<T = any>(sql: string, params: any[] = []): T[] {
  if (!dbInstance) throw new Error('Database not initialized');
  const stmt = dbInstance.prepare(sql);
  stmt.bind(params);
  const results: T[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as unknown as T);
  }
  stmt.free();
  return results;
}

export function queryOne<T = any>(sql: string, params: any[] = []): T | null {
  const rows = queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function execute(sql: string, params: any[] = []): { changes: number; lastInsertId: number } {
  if (!dbInstance) throw new Error('Database not initialized');
  dbInstance.run(sql, params);
  const result = queryOne<{ id: number }>('SELECT last_insert_rowid() as id');
  persistDb();
  return {
    changes: 1,
    lastInsertId: result?.id || 0,
  };
}

export function executeBatch(statements: { sql: string; params?: any[] }[]): void {
  if (!dbInstance) throw new Error('Database not initialized');
  for (const { sql, params } of statements) {
    dbInstance.run(sql, params || []);
  }
  persistDb();
}

// Returns the subscription that a newly-attended session should be deducted from:
// the oldest ACTIVE subscription for this player that still has unused sessions.
// This fixes the bug where attendance was deducted from a global lifetime count
// instead of being scoped to a specific package, causing balances to be wrong
// whenever a player had more than one subscription over time.
export function resolveActiveSubscriptionForPlayer(playerId: string): string | null {
  const activeSubs = queryAll<any>(
    `SELECT id, total_sessions FROM player_subscriptions
     WHERE player_id = ? AND status = 'active'
     ORDER BY start_date ASC, created_at ASC`,
    [playerId]
  );
  for (const sub of activeSubs) {
    const used = queryOne<{ count: number }>(
      `SELECT COUNT(*) as count FROM attendance WHERE subscription_id = ? AND status = 'present'`,
      [sub.id]
    )?.count || 0;
    if (used < sub.total_sessions) {
      return sub.id;
    }
  }
  return null;
}

// Correct remaining-sessions calculation: scoped per subscription via subscription_id,
// not a global lifetime count across every subscription the player has ever had.
export function getSubscriptionRemainingSessions(subscriptionId: string, totalSessions: number): number {
  const used = queryOne<{ count: number }>(
    `SELECT COUNT(*) as count FROM attendance WHERE subscription_id = ? AND status = 'present'`,
    [subscriptionId]
  )?.count || 0;
  return Math.max(0, totalSessions - used);
}

async function initSchemaAndSeed(db: Database) {
  // Create tables with relational constraints
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL DEFAULT 'admin',
      profile_photo TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      description TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS features (
      key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      description TEXT,
      category TEXT NOT NULL DEFAULT 'core',
      enabled INTEGER NOT NULL DEFAULT 1,
      locked INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parents (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp TEXT,
      email TEXT,
      password_hash TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      last_login_at TEXT,
      address TEXT,
      emergency_contact TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      player_code TEXT UNIQUE NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      full_name TEXT NOT NULL,
      date_of_birth TEXT NOT NULL,
      gender TEXT NOT NULL DEFAULT 'male',
      preferred_foot TEXT NOT NULL DEFAULT 'Right',
      primary_position TEXT NOT NULL,
      secondary_position TEXT,
      current_level TEXT NOT NULL DEFAULT 'Intermediate',
      profile_photo TEXT,
      parent_id TEXT,
      parent_relationship TEXT DEFAULT 'Father',
      joining_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      general_notes TEXT,
      custom_fields_data TEXT DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (parent_id) REFERENCES parents (id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS packages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      sessions_count INTEGER NOT NULL,
      price REAL NOT NULL,
      validity_days INTEGER NOT NULL DEFAULT 30,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS player_subscriptions (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      package_id TEXT,
      custom_name TEXT NOT NULL,
      agreed_price REAL NOT NULL,
      total_sessions INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      expiry_date TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (player_id) REFERENCES players (id) ON DELETE CASCADE,
      FOREIGN KEY (package_id) REFERENCES packages (id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      location TEXT NOT NULL,
      coach_id TEXT,
      session_type TEXT NOT NULL,
      training_focus TEXT,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'scheduled',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (coach_id) REFERENCES users (id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'scheduled',
      subscription_id TEXT,
      arrival_time TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(session_id, player_id),
      FOREIGN KEY (session_id) REFERENCES sessions (id) ON DELETE CASCADE,
      FOREIGN KEY (player_id) REFERENCES players (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      subscription_id TEXT,
      amount REAL NOT NULL,
      payment_date TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      payment_type TEXT NOT NULL DEFAULT 'Package Enrollment',
      status TEXT NOT NULL DEFAULT 'paid',
      reference TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (player_id) REFERENCES players (id) ON DELETE CASCADE,
      FOREIGN KEY (subscription_id) REFERENCES player_subscriptions (id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS evaluation_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      description TEXT,
      display_order INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS evaluation_criteria (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL,
      name TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      description TEXT,
      scoring_type TEXT NOT NULL DEFAULT '0-100',
      min_score REAL NOT NULL DEFAULT 0,
      max_score REAL NOT NULL DEFAULT 100,
      weight REAL NOT NULL DEFAULT 1.0,
      required INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES evaluation_categories (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS evaluation_rating_scales (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      min_score REAL NOT NULL,
      max_score REAL NOT NULL,
      stars INTEGER NOT NULL DEFAULT 3,
      color TEXT NOT NULL DEFAULT 'emerald',
      display_order INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS evaluations (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      coach_id TEXT NOT NULL,
      evaluation_date TEXT NOT NULL,
      overall_score REAL NOT NULL,
      overall_rating TEXT,
      overall_stars INTEGER DEFAULT 3,
      technical_score REAL DEFAULT 0,
      physical_score REAL DEFAULT 0,
      tactical_score REAL DEFAULT 0,
      psychological_score REAL DEFAULT 0,
      advantages TEXT,
      disadvantages TEXT,
      improvements TEXT,
      strengths_summary TEXT,
      weaknesses_summary TEXT,
      general_notes TEXT,
      starting_score REAL,
      target_score REAL,
      target_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (player_id) REFERENCES players (id) ON DELETE CASCADE,
      FOREIGN KEY (coach_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS evaluation_scores (
      id TEXT PRIMARY KEY,
      evaluation_id TEXT NOT NULL,
      criterion_id TEXT NOT NULL,
      score REAL NOT NULL,
      comment TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(evaluation_id, criterion_id),
      FOREIGN KEY (evaluation_id) REFERENCES evaluations (id) ON DELETE CASCADE,
      FOREIGN KEY (criterion_id) REFERENCES evaluation_criteria (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS custom_fields (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL DEFAULT 'player',
      field_name TEXT NOT NULL,
      field_label TEXT NOT NULL,
      field_label_ar TEXT NOT NULL,
      field_type TEXT NOT NULL DEFAULT 'text',
      options_json TEXT DEFAULT '[]',
      required INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      user_name TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      metadata TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Initial Admin user initialization from environment configuration
  const existingUser = db.exec("SELECT COUNT(*) as count FROM users")[0]?.values[0][0] as number;
  const now = new Date().toISOString();

  if (existingUser === 0 && process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length >= 8) {
    const adminEmail = (process.env.ADMIN_EMAIL || 'coachsary11@gmail.com').toLowerCase().trim();
    const adminName = process.env.ADMIN_NAME || 'Coach Sary';
    const passwordHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD.trim(), 10);
    db.run(
      `INSERT INTO users (id, email, password_hash, name, phone, role, profile_photo, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['usr_admin_1', adminEmail, passwordHash, adminName, '+20 100 000 0000', 'admin', '', 'active', now, now]
    );
  }

  // Seed default settings if empty
  const settingsCount = db.exec("SELECT COUNT(*) as count FROM settings")[0]?.values[0][0] as number;
  if (settingsCount === 0) {
    const defaultSettings = [
      { key: 'club_name', value: "Sary's Club", category: 'general', description: 'Official Academy / Club Brand Name' },
      { key: 'club_tagline', value: 'Private Football Training & Player Development', category: 'general', description: 'Brand Tagline' },
      { key: 'currency', value: 'EGP', category: 'general', description: 'Currency code (EGP, USD, EUR, SAR, AED)' },
      { key: 'currency_symbol', value: 'EGP', category: 'general', description: 'Currency display symbol' },
      { key: 'language', value: 'en', category: 'general', description: 'Default system language (en or ar)' },
      { key: 'date_format', value: 'YYYY-MM-DD', category: 'general', description: 'Standard date display format' },
      { key: 'contact_phone', value: '+20 100 000 0000', category: 'general', description: 'Support / Contact Phone' },
      { key: 'contact_email', value: 'coachsary11@gmail.com', category: 'general', description: 'Contact Email' },
      { key: 'positions', value: JSON.stringify(['GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST']), category: 'player', description: 'Football player positions' },
      { key: 'levels', value: JSON.stringify(['Beginner', 'Developing', 'Intermediate', 'Advanced', 'Elite / Pro Prospect']), category: 'player', description: 'Player skill tiers' },
      { key: 'player_statuses', value: JSON.stringify(['active', 'trial', 'injured', 'on_hold', 'archived']), category: 'player', description: 'Player lifecycle statuses' },
      { key: 'session_types', value: JSON.stringify(['1-on-1 Individual', 'Duo / Small Group (2-4)', 'Position-Specific Tactical', 'Physical Conditioning & Agility', 'Match IQ & Simulation']), category: 'training', description: 'Session training types' },
      { key: 'locations', value: JSON.stringify(['Main Pitch - Field A', 'Training Turf 2', 'Performance Indoor Hub', 'Elite Stadium Grass', 'Custom Client Field']), category: 'training', description: 'Available training facilities' },
      { key: 'training_focus_options', value: JSON.stringify(['First Touch & Receiving', 'Passing Accuracy & Vision', 'Finishing & Shot Placement', 'Dribbling & 1v1 Escapes', 'Defensive Stance & Interceptions', 'Agility, Speed & Acceleration', 'Weak Foot Mastery']), category: 'training', description: 'Session focus tags' },
      { key: 'attendance_statuses', value: JSON.stringify(['present', 'absent', 'late', 'excused']), category: 'attendance', description: 'Available attendance statuses' },
      { key: 'payment_methods', value: JSON.stringify(['Cash', 'InstaPay', 'Vodafone Cash', 'Bank Transfer', 'Credit Card', 'Cheque']), category: 'payment', description: 'Allowed payment methods' },
      { key: 'payment_types', value: JSON.stringify(['Package Enrollment', 'Single Session Fee', 'Monthly Retainer', 'Training Kit / Uniform', 'Assessment Fee', 'Other']), category: 'payment', description: 'Payment classification types' },
    ];

    for (const s of defaultSettings) {
      db.run(
        `INSERT INTO settings (key, value, category, description, updated_at) VALUES (?, ?, ?, ?, ?)`,
        [s.key, s.value, s.category, s.description, now]
      );
    }
  }

  // Seed Feature Flags (Feature Management System)
  const featuresCount = db.exec("SELECT COUNT(*) as count FROM features")[0]?.values[0][0] as number;
  if (featuresCount === 0) {
    const defaultFeatures = [
      { key: 'players', name: 'Player Management', name_ar: 'إدارة اللاعبين', description: 'Manage player roster, profiles, positions, biodata, and custom fields.', category: 'core', enabled: 1, locked: 1 },
      { key: 'sessions', name: 'Training Sessions', name_ar: 'الحصص التدريبية', description: 'Schedule and manage private and small group training sessions.', category: 'core', enabled: 1, locked: 1 },
      { key: 'attendance', name: 'Attendance Tracking', name_ar: 'تسجيل الحضور', description: 'Fast mobile-friendly attendance recording with rates calculation.', category: 'core', enabled: 1, locked: 1 },
      { key: 'payments', name: 'Payments & Subscriptions', name_ar: 'المدفوعات والباقات', description: 'Track package subscriptions, payments, player balances, and revenue.', category: 'core', enabled: 1, locked: 1 },
      { key: 'evaluations', name: 'Dynamic Player Evaluations', name_ar: 'نظام التقييم الفني', description: 'Configurable multi-category evaluation engine with 57+ customizable criteria.', category: 'core', enabled: 1, locked: 1 },
      { key: 'settings', name: 'System Settings', name_ar: 'إعدادات النظام', description: 'Admin configuration for club branding, categories, criteria, and options.', category: 'core', enabled: 1, locked: 1 },
      { key: 'audit_logs', name: 'Audit Log & History', name_ar: 'سجل العمليات الإدارية', description: 'Track all administrative and financial changes with timestamps.', category: 'core', enabled: 1, locked: 0 },
      { key: 'ai_analysis', name: 'Gemini AI Player Analysis', name_ar: 'التحليل الذكي للاعبين (Gemini AI)', description: 'AI-assisted development recommendations and automated player reports.', category: 'advanced', enabled: 0, locked: 0 },
      { key: 'training_plans', name: 'Training Plans & Drills', name_ar: 'الخطط التدريبية والتمارين', description: 'Periodized training programs and drill libraries.', category: 'future', enabled: 0, locked: 0 },
      { key: 'player_goals', name: 'Player Goals & Milestones', name_ar: 'أهداف اللاعبين ومؤشرات التطور', description: 'Target milestones and skill progress bars.', category: 'future', enabled: 0, locked: 0 },
      { key: 'parent_portal', name: 'Parent Portal Access', name_ar: 'بوابة أولياء الأمور', description: 'Parent dedicated logins and child report views.', category: 'future', enabled: 0, locked: 0 },
      { key: 'player_portal', name: 'Player Portal Access', name_ar: 'بوابة اللاعبين', description: 'Player self-service progress check.', category: 'future', enabled: 0, locked: 0 },
      { key: 'notifications_whatsapp', name: 'WhatsApp & SMS Notifications', name_ar: 'إشعارات الواتساب والرسائل', description: 'Automated session reminders and payment receipts.', category: 'future', enabled: 0, locked: 0 },
      { key: 'multi_coach', name: 'Multi-Coach Assignment', name_ar: 'تعدد المدربين وتوزيع الحصص', description: 'Assign different coaches to specific players and groups.', category: 'future', enabled: 0, locked: 0 },
      { key: 'multi_academy', name: 'Multi-Academy / SaaS Tenants', name_ar: 'تعدد الفروع والأكاديميات (SaaS)', description: 'Multi-tenant organization boundaries and isolation.', category: 'future', enabled: 0, locked: 0 },
      { key: 'advanced_reports', name: 'Advanced Export & PDF Reports', name_ar: 'التقارير المتقدمة وتصدير PDF', description: 'Comprehensive printable player report cards and financial statements.', category: 'future', enabled: 0, locked: 0 },
    ];

    for (const f of defaultFeatures) {
      db.run(
        `INSERT INTO features (key, name, name_ar, description, category, enabled, locked, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [f.key, f.name, f.name_ar, f.description, f.category, f.enabled, f.locked, now]
      );
    }
  }

  // Column migrations on evaluations table if existing database instance
  try {
    const evalCols = (db.exec("PRAGMA table_info(evaluations)")[0]?.values.map((v) => v[1]) || []) as string[];
    const requiredCols = [
      { name: 'overall_rating', type: 'TEXT' },
      { name: 'overall_stars', type: 'INTEGER DEFAULT 3' },
      { name: 'technical_score', type: 'REAL DEFAULT 0' },
      { name: 'physical_score', type: 'REAL DEFAULT 0' },
      { name: 'tactical_score', type: 'REAL DEFAULT 0' },
      { name: 'psychological_score', type: 'REAL DEFAULT 0' },
      { name: 'advantages', type: 'TEXT' },
      { name: 'disadvantages', type: 'TEXT' },
      { name: 'improvements', type: 'TEXT' },
      { name: 'starting_score', type: 'REAL' },
      { name: 'target_score', type: 'REAL' },
      { name: 'target_date', type: 'TEXT' },
    ];
    for (const col of requiredCols) {
      if (!evalCols.includes(col.name)) {
        db.run(`ALTER TABLE evaluations ADD COLUMN ${col.name} ${col.type}`);
      }
    }

    const parentCols = (db.exec("PRAGMA table_info(parents)")[0]?.values.map((v) => v[1]) || []) as string[];
    const requiredParentCols = [
      { name: 'password_hash', type: 'TEXT' },
      { name: 'status', type: 'TEXT DEFAULT "active"' },
      { name: 'last_login_at', type: 'TEXT' },
    ];
    for (const col of requiredParentCols) {
      if (!parentCols.includes(col.name)) {
        db.run(`ALTER TABLE parents ADD COLUMN ${col.name} ${col.type}`);
      }
    }
  } catch (e) {
    console.warn('[DB Migration Warning]:', e);
  }

  // Synchronize Official Evaluation Categories & 57 Evaluation Elements (Source of Truth)
  const officialCategories = [
    { id: 'technical', name: 'Technical', name_ar: 'المهارات الفنية', desc: 'Core ball mastery, passing, receiving, dribbling, finishing, aerial, and weak foot execution.', order: 1 },
    { id: 'physical', name: 'Physical', name_ar: 'القدرات البدنية', desc: 'Athleticism, endurance, kinetic/transitional speed, strength, agility, and flexibility.', order: 2 },
    { id: 'tactical', name: 'Tactical', name_ar: 'الوعي التكتيكي', desc: 'Spatial awareness, positioning, transitions, 1v1 situations, decision making, and vision.', order: 3 },
    { id: 'psychological', name: 'Psychological', name_ar: 'الجانب النفسي والذهني', desc: 'Mental attitude, coachability, ambition, self-confidence, resilience, and teamwork.', order: 4 },
  ];

  for (const cat of officialCategories) {
    const existing = db.exec("SELECT id FROM evaluation_categories WHERE id = ?", [cat.id])[0]?.values.length;
    if (!existing) {
      db.run(
        `INSERT INTO evaluation_categories (id, name, name_ar, description, display_order, active, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [cat.id, cat.name, cat.name_ar, cat.desc, cat.order, now]
      );
    } else {
      db.run(
        `UPDATE evaluation_categories SET name = ?, name_ar = ?, description = ?, display_order = ? WHERE id = ?`,
        [cat.name, cat.name_ar, cat.desc, cat.order, cat.id]
      );
    }
  }

  // Official 57 Evaluation Elements in Exact Source Order
  const officialCriteria = [
    // 1. Technical — 23 Elements (1–23)
    { id: 'technical_short_pass', catId: 'technical', name: 'Short Pass', name_ar: 'تمرير قصير', order: 1 },
    { id: 'technical_long_pass', catId: 'technical', name: 'Long Pass', name_ar: 'تمرير طويل', order: 2 },
    { id: 'technical_endurance_pass', catId: 'technical', name: 'Endurance Pass', name_ar: 'تمرير مع التحمل', order: 3 },
    { id: 'technical_front_dribble', catId: 'technical', name: 'Front Dribble', name_ar: 'مراوغة أمامية', order: 4 },
    { id: 'technical_inside_dribble', catId: 'technical', name: 'Inside Dribble', name_ar: 'مراوغة داخلية', order: 5 },
    { id: 'technical_outside_dribble', catId: 'technical', name: 'Outside Dribble', name_ar: 'مراوغة خارجية', order: 6 },
    { id: 'technical_endurance_dribble', catId: 'technical', name: 'Endurance Dribble', name_ar: 'مراوغة مع التحمل', order: 7 },
    { id: 'technical_front_shot', catId: 'technical', name: 'Front Shot', name_ar: 'تسديد أمامي', order: 8 },
    { id: 'technical_inside_shot', catId: 'technical', name: 'Inside Shot', name_ar: 'تسديد داخلي', order: 9 },
    { id: 'technical_outside_shot', catId: 'technical', name: 'Outside Shot', name_ar: 'تسديد خارجي', order: 10 },
    { id: 'technical_volley_shot', catId: 'technical', name: 'Volley Shot', name_ar: 'تسديد هوائي (فولي)', order: 11 },
    { id: 'technical_ground_receiving', catId: 'technical', name: 'Ground Receiving', name_ar: 'استلام أرضي', order: 12 },
    { id: 'technical_air_receiving', catId: 'technical', name: 'Air Receiving', name_ar: 'استلام هوائي', order: 13 },
    { id: 'technical_static_headers', catId: 'technical', name: 'Static Headers', name_ar: 'كرات رأسية من الثبات', order: 14 },
    { id: 'technical_dynamic_headers', catId: 'technical', name: 'Dynamic Headers', name_ar: 'كرات رأسية من الحركة', order: 15 },
    { id: 'technical_ground_defending', catId: 'technical', name: 'Ground Defending', name_ar: 'دفاع أرضي', order: 16 },
    { id: 'technical_air_defending', catId: 'technical', name: 'Air Defending', name_ar: 'دفاع هوائي', order: 17 },
    { id: 'technical_dribbling_wf', catId: 'technical', name: 'Dribbling (WF)', name_ar: 'مراوغة بالقدم الضعيفة', order: 18 },
    { id: 'technical_passing_wf', catId: 'technical', name: 'Passing (WF)', name_ar: 'تمرير بالقدم الضعيفة', order: 19 },
    { id: 'technical_long_pass_wf', catId: 'technical', name: 'Long Pass (WF)', name_ar: 'تمرير طويل بالقدم الضعيفة', order: 20 },
    { id: 'technical_receiving_wf', catId: 'technical', name: 'Receiving (WF)', name_ar: 'استلام بالقدم الضعيفة', order: 21 },
    { id: 'technical_shooting_wf', catId: 'technical', name: 'Shooting (WF)', name_ar: 'تسديد بالقدم الضعيفة', order: 22 },
    { id: 'technical_attacking_dodge', catId: 'technical', name: 'Attacking Dodge', name_ar: 'الخداع الهجومي', order: 23 },

    // 2. Physical — 11 Elements (24–34)
    { id: 'physical_endurance', catId: 'physical', name: 'Endurance', name_ar: 'التحمل', order: 24 },
    { id: 'physical_speed_endurance', catId: 'physical', name: 'Speed Endurance', name_ar: 'تحمل السرعة', order: 25 },
    { id: 'physical_strength_endurance', catId: 'physical', name: 'Strength Endurance', name_ar: 'تحمل القوة', order: 26 },
    { id: 'physical_performance_endurance', catId: 'physical', name: 'Performance Endurance', name_ar: 'تحمل الأداء', order: 27 },
    { id: 'physical_transitional_speed', catId: 'physical', name: 'Transitional Speed', name_ar: 'سرعة التحول', order: 28 },
    { id: 'physical_kinetic_speed', catId: 'physical', name: 'Kinetic Speed', name_ar: 'السرعة الحركية', order: 29 },
    { id: 'physical_reaction_speed', catId: 'physical', name: 'Reaction Speed', name_ar: 'سرعة رد الفعل', order: 30 },
    { id: 'physical_max_strength', catId: 'physical', name: 'Max Strength', name_ar: 'القوة القصوى', order: 31 },
    { id: 'physical_strength_speed', catId: 'physical', name: 'Strength × Speed', name_ar: 'القوة المميزة بالسرعة', order: 32 },
    { id: 'physical_agility', catId: 'physical', name: 'Agility', name_ar: 'الرشاقة', order: 33 },
    { id: 'physical_flexibility', catId: 'physical', name: 'Flexibility', name_ar: 'المرونة', order: 34 },

    // 3. Tactical — 14 Elements (35–48)
    { id: 'tactical_attacking_moves', catId: 'tactical', name: 'Attacking Moves', name_ar: 'التحركات الهجومية', order: 35 },
    { id: 'tactical_defensive_moves', catId: 'tactical', name: 'Defensive Moves', name_ar: 'التحركات الدفاعية', order: 36 },
    { id: 'tactical_attacking_1v1', catId: 'tactical', name: 'Attacking 1v1', name_ar: 'مواقف هجومية 1 ضد 1', order: 37 },
    { id: 'tactical_defending_1v1', catId: 'tactical', name: 'Defending 1v1', name_ar: 'مواقف دفاعية 1 ضد 1', order: 38 },
    { id: 'tactical_attacking_transitions', catId: 'tactical', name: 'Attacking Transitions', name_ar: 'التحولات الهجومية', order: 39 },
    { id: 'tactical_defending_transitions', catId: 'tactical', name: 'Defending Transitions', name_ar: 'التحولات الدفاعية', order: 40 },
    { id: 'tactical_position', catId: 'tactical', name: 'Position', name_ar: 'التمركز', order: 41 },
    { id: 'tactical_playing_positivity', catId: 'tactical', name: 'Playing Positivity', name_ar: 'الإيجابية في اللعب', order: 42 },
    { id: 'tactical_performance_speed', catId: 'tactical', name: 'Performance Speed', name_ar: 'سرعة الأداء', order: 43 },
    { id: 'tactical_decision_preparation', catId: 'tactical', name: 'Decision Preparation', name_ar: 'الإعداد لاتخاذ القرار', order: 44 },
    { id: 'tactical_angle_of_support', catId: 'tactical', name: 'Angle of Support', name_ar: 'زوايا الإسناد', order: 45 },
    { id: 'tactical_penetration', catId: 'tactical', name: 'Penetration', name_ar: 'الاختراق', order: 46 },
    { id: 'tactical_field_vision', catId: 'tactical', name: 'Field Vision', name_ar: 'الرؤية الميدانية', order: 47 },
    { id: 'tactical_communication', catId: 'tactical', name: 'Communication', name_ar: 'التواصل', order: 48 },

    // 4. Psychological — 9 Elements (49–57)
    { id: 'psychological_attitude', catId: 'psychological', name: 'Attitude', name_ar: 'السلوك والتوجه الذهني', order: 49 },
    { id: 'psychological_understanding', catId: 'psychological', name: 'Understanding', name_ar: 'الفهم والاستيعاب', order: 50 },
    { id: 'psychological_ambition', catId: 'psychological', name: 'Ambition', name_ar: 'الطموح', order: 51 },
    { id: 'psychological_self_confidence', catId: 'psychological', name: 'Self-Confidence', name_ar: 'الثقة بالنفس', order: 52 },
    { id: 'psychological_trainability', catId: 'psychological', name: 'Trainability', name_ar: 'القابلية للتعلم', order: 53 },
    { id: 'psychological_dealing_with_failure', catId: 'psychological', name: 'Dealing With Failure', name_ar: 'التعامل مع الأخطاء', order: 54 },
    { id: 'psychological_sport_mentality', catId: 'psychological', name: 'Sport Mentality', name_ar: 'العقلية الرياضية', order: 55 },
    { id: 'psychological_determination', catId: 'psychological', name: 'Determination', name_ar: 'العزيمة والإصرار', order: 56 },
    { id: 'psychological_teamwork', catId: 'psychological', name: 'Teamwork', name_ar: 'العمل الجماعي', order: 57 },
  ];

  const officialIds = officialCriteria.map((c) => c.id);

  for (const crit of officialCriteria) {
    const existing = db.exec("SELECT id FROM evaluation_criteria WHERE id = ?", [crit.id])[0]?.values.length;
    if (!existing) {
      db.run(
        `INSERT INTO evaluation_criteria (id, category_id, name, name_ar, description, scoring_type, min_score, max_score, weight, required, active, display_order, created_at)
         VALUES (?, ?, ?, ?, '', '0-100', 0, 100, 1.0, 1, 1, ?, ?)`,
        [crit.id, crit.catId, crit.name, crit.name_ar, crit.order, now]
      );
    } else {
      db.run(
        `UPDATE evaluation_criteria SET category_id = ?, name = ?, name_ar = ?, scoring_type = '0-100', min_score = 0, max_score = 100, display_order = ? WHERE id = ?`,
        [crit.catId, crit.name, crit.name_ar, crit.order, crit.id]
      );
    }
  }

  // Remove obsolete/non-official criteria if they have 0 evaluation scores attached
  try {
    const placeholders = officialIds.map(() => '?').join(',');
    const deleteSql = `DELETE FROM evaluation_criteria WHERE id NOT IN (${placeholders}) AND id NOT IN (SELECT DISTINCT criterion_id FROM evaluation_scores)`;
    db.run(deleteSql, officialIds);

    // Also remove unused legacy categories if 0 criteria and 0 scores
    db.run(`DELETE FROM evaluation_categories WHERE id NOT IN ('technical', 'physical', 'tactical', 'psychological') AND id NOT IN (SELECT DISTINCT category_id FROM evaluation_criteria)`);
  } catch (err) {
    console.warn('[Evaluation Sync Warning]:', err);
  }

  // Seed Configurable Rating Scales (Source of Truth thresholds)
  const scaleCount = db.exec("SELECT COUNT(*) as count FROM evaluation_rating_scales")[0]?.values[0][0] as number;
  if (scaleCount === 0) {
    const defaultScales = [
      { id: 'scale_excellent', name: 'EXCELLENT', name_ar: 'ممتاز', min: 85, max: 100, stars: 5, color: 'emerald', order: 1 },
      { id: 'scale_very_good', name: 'VERY GOOD', name_ar: 'جيد جداً', min: 75, max: 84.99, stars: 4, color: 'blue', order: 2 },
      { id: 'scale_good', name: 'GOOD', name_ar: 'جيد', min: 60, max: 74.99, stars: 4, color: 'teal', order: 3 },
      { id: 'scale_average', name: 'AVERAGE', name_ar: 'متوسط', min: 45, max: 59.99, stars: 3, color: 'amber', order: 4 },
      { id: 'scale_needs_improvement', name: 'NEEDS IMPROVEMENT', name_ar: 'يحتاج إلى تطوير', min: 0, max: 44.99, stars: 2, color: 'rose', order: 5 },
    ];

    for (const sc of defaultScales) {
      db.run(
        `INSERT INTO evaluation_rating_scales (id, name, name_ar, min_score, max_score, stars, color, display_order, active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [sc.id, sc.name, sc.name_ar, sc.min, sc.max, sc.stars, sc.color, sc.order, now]
      );
    }
  }

  // Enforce security sanitization on existing database instances
  try {
    // 1. Ensure non-core features default to OFF
    db.run("UPDATE features SET enabled = 0 WHERE key IN ('ai_analysis', 'advanced_reports') AND locked = 0");

    // 2. Remove sample packages if previously seeded with fake prices
    db.run("DELETE FROM packages WHERE id IN ('pkg_1', 'pkg_2', 'pkg_3', 'pkg_4')");
    db.run("DELETE FROM player_subscriptions WHERE package_id IN ('pkg_1', 'pkg_2', 'pkg_3', 'pkg_4')");

    // 4. Update or remove legacy insecure password hash
    const legacyHash = '$2a$10$X8T.Yg8.7d9mI6j0fB.EteV2XQ5c2CqG0yY1f8K3nL6rK4vI1vGKy';
    if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length >= 8) {
      const newHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD.trim(), 10);
      db.run("UPDATE users SET password_hash = ? WHERE email = 'coachsary11@gmail.com' OR password_hash = ?", [newHash, legacyHash]);
    } else {
      db.run("DELETE FROM users WHERE password_hash = ?", [legacyHash]);
    }
  } catch (err) {
    console.warn('[DB Sanitization]:', err);
  }

  // Seed default Custom Field templates
  const cfCount = db.exec("SELECT COUNT(*) as count FROM custom_fields")[0]?.values[0][0] as number;
  if (cfCount === 0) {
    const defaultCFs = [
      { id: 'cf_1', entity: 'player', name: 'height_cm', label: 'Height (cm)', label_ar: 'الطول (سم)', type: 'number', opts: '[]', req: 0, order: 1 },
      { id: 'cf_2', entity: 'player', name: 'weight_kg', label: 'Weight (kg)', label_ar: 'الوزن (كجم)', type: 'number', opts: '[]', req: 0, order: 2 },
      { id: 'cf_3', entity: 'player', name: 'current_club_academy', label: 'Current Club / Academy', label_ar: 'النادي / الأكاديمية الحالية', type: 'text', opts: '[]', req: 0, order: 3 },
      { id: 'cf_4', entity: 'player', name: 'jersey_size', label: 'Jersey Size', label_ar: 'مقاس التيشيرت', type: 'dropdown', opts: JSON.stringify(['XS', 'S', 'M', 'L', 'XL', 'Youth-10', 'Youth-12', 'Youth-14']), req: 0, order: 4 },
    ];

    for (const cf of defaultCFs) {
      db.run(
        `INSERT INTO custom_fields (id, entity_type, field_name, field_label, field_label_ar, field_type, options_json, required, active, display_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [cf.id, cf.entity, cf.name, cf.label, cf.label_ar, cf.type, cf.opts, cf.req, cf.order]
      );
    }
  }
}
