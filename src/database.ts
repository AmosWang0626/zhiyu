import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { createSeedState } from './data';
import { initializeSchema, readState, writeState } from './sqlite-state';
import type { LearningState } from './types';
import { normalizeLearningState } from './validation';

const LEGACY_STORAGE_KEY = 'zhiyu-learning-v1';
const INDEXEDDB_NAME = 'zhiyu-learning';
const INDEXEDDB_STORE = 'databases';
const DATABASE_KEY = 'main';

export interface OpenedDatabase {
  db: Database;
  state: LearningState;
  migrated: boolean;
}

let sqlPromise: Promise<SqlJsStatic> | null = null;
let openPromise: Promise<OpenedDatabase> | null = null;

function loadSql() {
  sqlPromise ??= initSqlJs({ locateFile: () => wasmUrl });
  return sqlPromise;
}

function openIndexedDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('当前浏览器不支持 IndexedDB，无法保存 SQLite 数据库'));
      return;
    }
    const request = indexedDB.open(INDEXEDDB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(INDEXEDDB_STORE)) request.result.createObjectStore(INDEXEDDB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('无法打开本地数据库'));
    request.onblocked = () => reject(new Error('本地数据库被另一个页面占用，请关闭其他知屿工作台页面后重试'));
  });
}

async function readPersistedBytes() {
  const database = await openIndexedDb();
  return new Promise<Uint8Array | undefined>((resolve, reject) => {
    const transaction = database.transaction(INDEXEDDB_STORE, 'readonly');
    const request = transaction.objectStore(INDEXEDDB_STORE).get(DATABASE_KEY);
    request.onsuccess = () => resolve(request.result as Uint8Array | undefined);
    request.onerror = () => reject(request.error ?? new Error('无法读取本地数据库'));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => database.close();
  });
}

async function persistBytes(bytes: Uint8Array) {
  const database = await openIndexedDb();
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(INDEXEDDB_STORE, 'readwrite');
    transaction.objectStore(INDEXEDDB_STORE).put(bytes, DATABASE_KEY);
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error('无法保存本地数据库')); };
    transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error('本地数据库保存被中止')); };
  });
}

export async function persistDatabase(db: Database) {
  await persistBytes(db.export());
}

function readLegacyState() {
  const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    const normalized = normalizeLearningState(parsed);
    if (!normalized) throw new Error('invalid');
    return normalized;
  } catch {
    throw new Error('检测到旧的本地数据，但格式无法读取。旧数据已保留，请先导出备份或恢复有效 JSON。');
  }
}

async function openDatabase() {
  const SQL = await loadSql();
  const bytes = await readPersistedBytes();
  const db = bytes ? new SQL.Database(bytes) : new SQL.Database();
  initializeSchema(db);
  const existing = readState(db);
  if (existing) return { db, state: existing, migrated: false };

  const legacy = readLegacyState();
  const state = legacy ?? createSeedState();
  writeState(db, state);
  await persistDatabase(db);
  return { db, state, migrated: Boolean(legacy) };
}

export function removeLegacyLearningData() {
  localStorage.removeItem(LEGACY_STORAGE_KEY);
}

export function getLearningDatabase() {
  openPromise ??= openDatabase().catch((error: unknown) => {
    openPromise = null;
    throw error;
  });
  return openPromise;
}

export async function readDatabaseFile(file: File) {
  const SQL = await loadSql();
  const db = new SQL.Database(new Uint8Array(await file.arrayBuffer()));
  try {
    initializeSchema(db);
    const state = readState(db);
    if (!state) throw new Error('empty');
    return state;
  } finally {
    db.close();
  }
}

export function exportDatabaseBytes(db: Database) {
  return db.export();
}
