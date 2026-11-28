import { describe, expect, it } from 'vitest';
import { normalizeLearningState } from './validation';
import type { LearningState } from './types';

function legacyState(): Omit<LearningState, 'projects'> {
  return {
    version: 1,
    items: [],
    notes: [],
    tasks: [],
    reviewCards: [],
    sessions: [],
    settings: { name: '旧数据', dailyGoal: 60, focusMinutes: 25, weekStart: 1, theme: 'light', compact: false },
  };
}

describe('learning state normalization', () => {
  it('adds an empty project collection to legacy backups', () => {
    expect(normalizeLearningState(legacyState())).toEqual({ ...legacyState(), projects: [] });
  });

  it('accepts legacy project tasks without a duration unit', () => {
    const project = {
      id: 'legacy-project', title: '旧项目', description: '', status: 'active', priority: 'medium', color: 'teal',
      createdAt: '2026-11-28', updatedAt: '2026-11-28', notes: [],
      tasks: [{ id: 'legacy-task', title: '旧任务', due: '2026-11-30', estimate: 60, priority: 'high', completed: false }],
    };
    expect(normalizeLearningState({ ...legacyState(), projects: [project] })?.projects[0].tasks[0].estimate).toBe(60);
  });

  it('rejects malformed project data without changing learning collections', () => {
    expect(normalizeLearningState({ ...legacyState(), projects: [{ id: 'broken' }] })).toBeNull();
  });
});
