import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { getDb, queryOne, execute } from '../server/db.js';

async function main() {
  const newPassword = process.argv[2];

  if (!newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 6) {
    console.error('\n❌ ERROR: Please provide a valid password of at least 6 characters.');
    console.error('Usage: npm run reset-admin-password -- <newpassword>\n');
    process.exit(1);
  }

  try {
    // Initialize database
    await getDb();

    const admin = queryOne<{ id: string; email: string; name: string }>(
      `SELECT id, email, name FROM users WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1`
    );

    const now = new Date().toISOString();
    const passwordHash = bcrypt.hashSync(newPassword.trim(), 10);

    if (!admin) {
      const adminEmail = (process.env.ADMIN_EMAIL || 'coachsary11@gmail.com').toLowerCase().trim();
      const adminName = process.env.ADMIN_NAME || 'Coach Sary';
      const adminId = 'usr_admin_1';

      execute(
        `INSERT INTO users (id, email, password_hash, name, phone, role, profile_photo, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [adminId, adminEmail, passwordHash, adminName, '+20 100 000 0000', 'admin', '', 'active', now, now]
      );

      console.log('\n======================================================');
      console.log('✅ Admin account created and password reset successfully!');
      console.log(`👤 Admin Name:  ${adminName}`);
      console.log(`📧 Admin Email: ${adminEmail}`);
      console.log('🔑 New password has been securely hashed and saved.');
      console.log('======================================================\n');
    } else {
      execute(
        `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`,
        [passwordHash, now, admin.id]
      );

      console.log('\n======================================================');
      console.log('✅ Admin password updated successfully!');
      console.log(`👤 Admin Name:  ${admin.name}`);
      console.log(`📧 Admin Email: ${admin.email}`);
      console.log('🔑 New password has been securely hashed and saved.');
      console.log('======================================================\n');
    }

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Failed to reset admin password:', error);
    process.exit(1);
  }
}

main();
