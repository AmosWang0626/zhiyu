import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { initializeSchema, readState, writeState } from './sqlite-state';
import type { LearningState } from './types';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

function createState(): LearningState {
  return {
    version: 1,
    projects: [{
      id: 'project-1', title: '独立项目', description: '与学习数据分开管理', status: 'active', priority: 'high', color: 'teal',
      createdAt: '2026-11-28', updatedAt: '2026-11-28',
      tasks: [{ id: 'project-task-1', title: '完成项目里程碑', due: '2026-11-30', estimate: 480, estimateUnit: 'day', priority: 'high', completed: false }],
      notes: [{ id: 'project-note-1', title: '项目记录', body: '当前进展', createdAt: '2026-11-28', updatedAt: '2026-11-28', pinned: false }],
    }],
    items: [{
      id: 'item-1', type: 'article', title: '第一篇', author: '作者', description: '描述', source: '测试',
      tags: ['标签'], status: 'reading', progress: 20, totalMinutes: 480, durationUnit: 'day', addedAt: '2026-11-28', favorite: false,
      cover: 'article', accent: '#4057d6',
    }],
    notes: [{ id: 'note-1', title: '笔记', body: '正文', tags: [], createdAt: '2026-11-28', updatedAt: '2026-11-28', pinned: false, color: 'blue', review: true }],
    tasks: [{ id: 'task-1', title: '任务', due: '2026-11-28', estimate: 60, estimateUnit: 'hour', priority: 'medium', category: '阅读', completed: false }],
    reviewCards: [{ id: 'card-1', noteId: 'note-1', question: '问题', answer: '答案', due: '2026-11-28', interval: 1, ease: 2.5, repetitions: 0, lapses: 0 }],
    sessions: [{ id: 'session-1', date: '2026-11-28', minutes: 15, kind: '阅读' }],
    settings: { name: '测试', dailyGoal: 60, dailyGoalUnit: 'hour', focusMinutes: 25, weekStart: 1, theme: 'light', compact: false },
  };
}

function withDatabase(run: (db: Database) => void) {
  const db = new SQL.Database();
  try {
    initializeSchema(db);
    run(db);
  } finally {
    db.close();
  }
}

describe('SQLite learning state', () => {
  it('returns null before initialization', () => {
    withDatabase((db) => expect(readState(db)).toBeNull());
  });

  it('round-trips all collections and preserves order', () => {
    withDatabase((db) => {
      const state = createState();
      state.notes.push({ ...state.notes[0], id: 'note-2', title: '第二篇笔记' });
      writeState(db, state);
      expect(readState(db)).toEqual(state);
    });
  });

  it('survives exporting and reopening the SQLite file', () => {
    withDatabase((db) => {
      const state = createState();
      writeState(db, state);
      const reopened = new SQL.Database(db.export());
      try {
        expect(readState(reopened)).toEqual(state);
      } finally {
        reopened.close();
      }
    });
  });

  it('replaces previous data in a single transaction', () => {
    withDatabase((db) => {
      writeState(db, createState());
      const empty = { ...createState(), projects: [], items: [], notes: [], tasks: [], reviewCards: [], sessions: [] };
      writeState(db, empty);
      expect(readState(db)).toEqual(empty);
    });
  });
});
