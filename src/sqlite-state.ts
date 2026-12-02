import type { Database } from 'sql.js';
import type { DailyPlan, LearningState } from './types';
import { normalizeLearningState } from './validation';

const SCHEMA_VERSION = '3';
const collections = ['projects', 'sources', 'notes', 'articles', 'tasks', 'reviewCards', 'sessions', 'dailyPlans'] as const;
type Collection = typeof collections[number];

const tables: Record<Collection, string> = {
  projects: 'projects',
  sources: 'sources',
  notes: 'notes',
  articles: 'articles',
  tasks: 'tasks',
  reviewCards: 'review_cards',
  sessions: 'sessions',
  dailyPlans: 'daily_plans',
};

function metadataValue(db: Database, key: string) {
  const statement = db.prepare('SELECT value FROM metadata WHERE key = ?');
  try {
    statement.bind([key]);
    if (statement.step()) return String(statement.get()[0]);
    return null;
  } finally {
    statement.free();
  }
}

export function initializeSchema(db: Database) {
  db.exec(`CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
  const version = metadataValue(db, 'schema_version');
  if (version && version !== SCHEMA_VERSION) {
    Object.values(tables).forEach((table) => db.exec(`DROP TABLE IF EXISTS ${table};`));
    db.exec('DROP TABLE IF EXISTS items; DROP TABLE IF EXISTS settings;');
    db.exec('DELETE FROM metadata;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, position INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sources (id TEXT PRIMARY KEY, position INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY, position INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS articles (id TEXT PRIMARY KEY, position INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, position INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS review_cards (id TEXT PRIMARY KEY, position INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, position INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS daily_plans (id TEXT PRIMARY KEY, position INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
  `);
}

function setMetadata(db: Database, key: string, value: string) {
  db.run('INSERT OR REPLACE INTO metadata (key, value) VALUES (?, ?)', [key, value]);
}

function readCollection<T>(db: Database, table: string): T[] {
  const statement = db.prepare(`SELECT data FROM ${table} ORDER BY position ASC`);
  const rows: T[] = [];
  try {
    while (statement.step()) rows.push(JSON.parse(String(statement.get()[0])) as T);
  } finally {
    statement.free();
  }
  return rows;
}

function collectionKey(collection: Collection, entry: { id?: string; date?: string }) {
  const key = collection === 'dailyPlans' ? entry.date : entry.id;
  if (!key) throw new Error(`${collection} 缺少主键`);
  return key;
}

export function writeState(db: Database, state: LearningState) {
  db.run('BEGIN');
  try {
    collections.forEach((collection) => {
      db.run(`DELETE FROM ${tables[collection]}`);
      const statement = db.prepare(`INSERT INTO ${tables[collection]} (id, position, data) VALUES (?, ?, ?)`);
      try {
        (state[collection] as Array<{ id?: string; date?: string }>).forEach((entry, index) => {
          statement.run([collectionKey(collection, entry), index, JSON.stringify(entry)]);
        });
      } finally {
        statement.free();
      }
    });
    db.run('DELETE FROM settings');
    db.run('INSERT INTO settings (id, data) VALUES (1, ?)', [JSON.stringify(state.settings)]);
    setMetadata(db, 'initialized', '1');
    setMetadata(db, 'schema_version', SCHEMA_VERSION);
    db.run('COMMIT');
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

export function readState(db: Database): LearningState | null {
  if (metadataValue(db, 'initialized') !== '1') return null;
  if (metadataValue(db, 'schema_version') !== SCHEMA_VERSION) throw new Error('SQLite 数据结构版本不匹配');

  const settingsStatement = db.prepare('SELECT data FROM settings WHERE id = 1');
  let settings: unknown;
  try {
    if (settingsStatement.step()) settings = JSON.parse(String(settingsStatement.get()[0]));
  } finally {
    settingsStatement.free();
  }

  const state: unknown = {
    version: 3,
    projects: readCollection(db, tables.projects),
    sources: readCollection(db, tables.sources),
    notes: readCollection(db, tables.notes),
    articles: readCollection(db, tables.articles),
    tasks: readCollection(db, tables.tasks),
    reviewCards: readCollection(db, tables.reviewCards),
    sessions: readCollection(db, tables.sessions),
    dailyPlans: readCollection<DailyPlan>(db, tables.dailyPlans),
    settings,
  };
  const normalized = normalizeLearningState(state);
  if (!normalized) throw new Error('SQLite 中的学习数据格式不完整');
  return normalized;
}
