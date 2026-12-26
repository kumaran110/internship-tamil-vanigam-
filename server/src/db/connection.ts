import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';

let instance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!instance) {
    instance = new DatabaseSync(config.dbPath);
    instance.exec('PRAGMA journal_mode = WAL;');
    instance.exec('PRAGMA synchronous = NORMAL;');
    instance.exec('PRAGMA temp_store = MEMORY;');
    instance.exec('PRAGMA cache_size = -16000;');
    instance.exec('PRAGMA foreign_keys = ON;');
    instance.exec('PRAGMA busy_timeout = 5000;');
  }
  return instance;
}

export function closeDb(): void {
  if (instance) {
    instance.close();
    instance = null;
  }
}

export function runInTransaction<T>(fn: () => T): T {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
