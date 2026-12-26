/* SQLite database singleton using Node built-in node:sqlite (DatabaseSync) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { DATA_DIR, DB_PATH } from '../config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let dbInstance = null;

export function getDb() {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);

  // Safe idempotent column migrations for existing databases
  const userCols = new Set(db.prepare('PRAGMA table_info(users)').all().map((c) => c.name));
  const extraUserCols = [
    ['alt_phone', 'TEXT'],
    ['address', 'TEXT'],
    ['permanent_address', 'TEXT'],
    ['blood_group', 'TEXT'],
    ['occupation', 'TEXT'],
    ['emergency_contact_name', 'TEXT'],
    ['emergency_contact_phone', 'TEXT'],
    ['bio', 'TEXT'],
    ['photo_url', 'TEXT'],
    ['totp_secret', 'TEXT'],
    ['totp_enabled', 'INTEGER NOT NULL DEFAULT 0'],
  ];
  for (const [col, type] of extraUserCols) {
    if (!userCols.has(col)) {
      db.exec(`ALTER TABLE users ADD COLUMN ${col} ${type};`);
    }
  }

  dbInstance = db;
  return db;
}

export function withTransaction(fn) {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn(db);
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try { db.exec('ROLLBACK;'); } catch { /* ignore */ }
    throw err;
  }
}

export function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
