import type { Database } from 'sql.js';
import type { LearningState } from './types';
import { normalizeLearningState } from './validation';

const collections = ['projects', 'items', 'notes', 'tasks', 'reviewCards', 'sessions'] as const;
type Collection = typeof collections[number];

const tables: Record<Collection, string> = {
  projects: 'projects',
  items: 'items',
  notes: 'notes',
  tasks: 'tasks',
  reviewCards: 'review_cards',
  sessions: 'sessions',
};

export function initializeSchema(db: Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS metadata (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS review_cards (
      id TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      data TEXT NOT NULL
    );
  `);
}

function setMetadata(db: Database, key: string, value: string) {
  db.run('INSERT OR REPLACE INTO metadata (key, value) VALUES (?, ?)', [key, value]);
}

function readCollection<T extends { id: string }>(db: Database, table: string): T[] {
  const statement = db.prepare(`SELECT data FROM ${table} ORDER BY position ASC`);
  const rows: T[] = [];
  try {
    while (statement.step()) {
      rows.push(JSON.parse(String(statement.get()[0])) as T);
    }
  } finally {
    statement.free();
  }
  return rows;
}

export function writeState(db: Database, state: LearningState) {
  db.run('BEGIN');
  try {
    collections.forEach((collection) => {
      db.run(`DELETE FROM ${tables[collection]}`);
      const statement = db.prepare(`INSERT INTO ${tables[collection]} (id, position, data) VALUES (?, ?, ?)`);
      try {
        (state[collection] as Array<{ id: string }>).forEach((entry, index) => {
          statement.run([entry.id, index, JSON.stringify(entry)]);
        });
      } finally {
        statement.free();
      }
    });
    db.run('DELETE FROM settings');
    db.run('INSERT INTO settings (id, data) VALUES (1, ?)', [JSON.stringify(state.settings)]);
    setMetadata(db, 'initialized', '1');
    setMetadata(db, 'schema_version', '2');
    db.run('COMMIT');
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

export function readState(db: Database): LearningState | null {
  const statement = db.prepare("SELECT value FROM metadata WHERE key = 'initialized'");
  let initialized = false;
  try {
    if (statement.step()) initialized = statement.get()[0] === '1';
  } finally {
    statement.free();
  }
  if (!initialized) return null;

  const settingsStatement = db.prepare('SELECT data FROM settings WHERE id = 1');
  let settings: unknown;
  try {
    if (settingsStatement.step()) settings = JSON.parse(String(settingsStatement.get()[0]));
  } finally {
    settingsStatement.free();
  }

  const state: unknown = {
    version: 1,
    projects: readCollection(db, tables.projects),
    items: readCollection(db, tables.items),
    notes: readCollection(db, tables.notes),
    tasks: readCollection(db, tables.tasks),
    reviewCards: readCollection(db, tables.reviewCards),
    sessions: readCollection(db, tables.sessions),
    settings,
  };
  const normalized = normalizeLearningState(state);
  if (!normalized) throw new Error('SQLite 中的学习数据格式不完整');
  return normalized;
}
