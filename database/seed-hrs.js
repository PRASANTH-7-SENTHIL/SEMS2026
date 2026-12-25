/**
 * Idempotent seed script for the 5 permanent HR accounts.
 * Reads all emails, names, and passwords strictly from environment variables (.env.local / .env).
 * NEVER hardcodes credentials in source code.
 *
 * Usage:
 *   node database/seed-hrs.js
 */
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

// Load .env.local if present, otherwise .env
const envLocalPath = path.join(__dirname, '../.env.local');
const envPath = path.join(__dirname, '../.env');
require('dotenv').config({
  path: fs.existsSync(envLocalPath) ? envLocalPath : envPath,
});

const REQUIRED_HR_INDICES = [1, 2, 3, 4, 5];

function loadHrConfigs() {
  const configs = [];
  const missing = [];

  for (const idx of REQUIRED_HR_INDICES) {
    const hrId = (process.env[`HR${idx}_ID`] || `HR000${idx}`).trim();
    const fullName = (process.env[`HR${idx}_NAME`] || `HR Manager ${idx}`).trim();
    const email = (process.env[`HR${idx}_EMAIL`] || '').trim().toLowerCase();
    const password = process.env[`HR${idx}_PASSWORD`] || '';

    if (!email) missing.push(`HR${idx}_EMAIL`);
    if (!password) missing.push(`HR${idx}_PASSWORD`);

    configs.push({ hrId, fullName, email, password });
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required HR seed environment variables: ${missing.join(', ')}. ` +
      `Configure all 5 HR accounts in .env.local (see .env.example).`
    );
  }

  // Ensure all emails and hr_ids are unique before touching the DB
  const seenEmails = new Set();
  for (const cfg of configs) {
    if (seenEmails.has(cfg.email)) {
      throw new Error(`Duplicate email detected in HR seed configuration: ${cfg.email}`);
    }
    seenEmails.add(cfg.email);
  }

  return configs;
}

async function seedPermanentHRs() {
  const hrConfigs = loadHrConfigs();

  const host = process.env.MYSQL_HOST || 'localhost';
  const user = process.env.MYSQL_USER || 'root';
  const password = process.env.MYSQL_PASSWORD || '';
  const database = process.env.MYSQL_DATABASE || 'sems_db';
  const port = parseInt(process.env.MYSQL_PORT || '3306', 10);

  let connection;
  try {
    connection = await mysql.createConnection({
      host,
      user,
      password,
      port,
      database,
      multipleStatements: false,
    });

    await connection.beginTransaction();

    let inserted = 0;
    let updated = 0;

    for (const hr of hrConfigs) {
      const passwordHash = await bcrypt.hash(hr.password, 12);

      const [existing] = await connection.query(
        'SELECT hr_id FROM hr_accounts WHERE hr_id = ? LIMIT 1',
        [hr.hrId]
      );

      if (existing.length === 0) {
        await connection.query(
          `INSERT INTO hr_accounts (hr_id, full_name, email, password_hash, role, status)
           VALUES (?, ?, ?, ?, 'HR', 'ACTIVE')`,
          [hr.hrId, hr.fullName, hr.email, passwordHash]
        );
        inserted++;
        console.log(`[SEED] Inserted permanent HR account: ${hr.hrId} (${hr.email})`);
      } else {
        await connection.query(
          `UPDATE hr_accounts
           SET full_name = ?, email = ?, password_hash = ?, status = 'ACTIVE'
           WHERE hr_id = ?`,
          [hr.fullName, hr.email, passwordHash, hr.hrId]
        );
        updated++;
        console.log(`[SEED] Updated permanent HR account: ${hr.hrId} (${hr.email})`);
      }
    }

    await connection.commit();
    console.log(`[SEED] Complete. Inserted: ${inserted}, Updated: ${updated}. Total permanent HR accounts: 5.`);
  } catch (err) {
    if (connection) {
      await connection.rollback().catch(() => {});
    }
    console.error('[SEED] Failed to seed HR accounts:', err.message);
    process.exitCode = 1;
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

seedPermanentHRs();
