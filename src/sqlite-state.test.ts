import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { createEmptyLearningState } from './data';
import { initializeSchema, readState, writeState } from './sqlite-state';
import type { LearningState } from './types';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

function createState(): LearningState {
  const state = createEmptyLearningState({ name: '测试', dailyGoal: 60, dailyGoalUnit: 'hour', focusMinutes: 25, weekStart: 1, theme: 'light', compact: false });
  state.projects.push({
    id: 'project-1', title: '独立项目', description: '与学习数据分开管理', status: 'active', priority: 'high', color: 'teal',
    startDate: '2026-11-28', dueDate: '2026-12-10', progress: 0, createdAt: '2026-11-28', updatedAt: '2026-11-28',
    requirements: [{ id: 'requirement-1', title: '完成里程碑', description: '交付项目里程碑', status: 'active', priority: 'high', startDate: '2026-11-28', dueDate: '2026-11-30', progress: 0, createdAt: '2026-11-28', updatedAt: '2026-11-28' }],
    tasks: [{ id: 'project-task-1', requirementId: 'requirement-1', title: '完成项目里程碑', startDate: '2026-11-28', due: '2026-11-30', estimate: 480, estimateUnit: 'day', priority: 'high', status: 'active', progress: 0, completed: false }],
    notes: [{ id: 'project-note-1', title: '项目记录', body: '当前进展', createdAt: '2026-11-28', updatedAt: '2026-11-28', pinned: false }],
  });
  state.sources.push({
    id: 'source-1', type: 'book', title: '测试书籍', author: '作者', description: '描述', url: 'https://example.com/read',
    source: '阅读平台', tags: ['标签'], status: 'reading', progress: 20, totalMinutes: 480, durationUnit: 'day',
    addedAt: '2026-11-28', lastReadAt: '2026-11-29', favorite: false, cover: 'book', accent: '#4057d6', readingMode: 'external',
  });
  state.notes.push({
    id: 'note-1', sourceId: 'source-1', title: '笔记', body: '正文', tags: [], createdAt: '2026-11-28', updatedAt: '2026-11-28',
    pinned: false, color: 'blue', review: true, locator: { chapter: '第一章', page: '12' },
  });
  state.articles.push({
    id: 'article-1', title: '文章', body: '## 正文', status: 'editing', sourceIds: ['source-1'], noteIds: ['note-1'], tags: ['写作'],
    createdAt: '2026-11-28', updatedAt: '2026-11-29',
  });
  state.tasks.push({
    id: 'task-1', title: '任务', sourceId: 'source-1', articleId: 'article-1', due: '2026-11-28', estimate: 60,
    estimateUnit: 'hour', priority: 'medium', category: '写作', completed: false,
  });
  state.reviewCards.push({
    id: 'card-1', sourceId: 'source-1', noteId: 'note-1', question: '问题', answer: '答案', due: '2026-11-28',
    interval: 1, ease: 2.5, repetitions: 0, lapses: 0,
  });
  state.sessions.push({ id: 'session-1', date: '2026-11-28', minutes: 15, sourceId: 'source-1', articleId: 'article-1', kind: '写作' });
  state.dailyPlans.push({ date: '2026-11-28', intention: '完成一篇文章', targetMinutes: 60, reflection: '完成了初稿', createdAt: '2026-11-28', updatedAt: '2026-11-28' });
  return state;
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
  it('returnsNullBeforeInitialization', () => {
    withDatabase((db) => expect(readState(db)).toBeNull());
  });

  it('roundTripsAllCollectionsAndPreservesOrder', () => {
    withDatabase((db) => {
      const state = createState();
      state.notes.push({ ...state.notes[0], id: 'note-2', title: '第二篇笔记' });
      state.dailyPlans.push({ ...state.dailyPlans[0], date: '2026-11-29', intention: '整理回顾' });
      writeState(db, state);
      expect(db.exec('SELECT key, value FROM metadata')[0].values).toContainEqual(['initialized', '1']);
      expect(readState(db)).toEqual(state);
    });
  });

  it('survivesExportingAndReopeningDatabase', () => {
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

  it('replacesPreviousDataInSingleTransaction', () => {
    withDatabase((db) => {
      writeState(db, createState());
      const empty = createEmptyLearningState(createState().settings);
      writeState(db, empty);
      expect(readState(db)).toEqual(empty);
    });
  });
});
