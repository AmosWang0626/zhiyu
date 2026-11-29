import { describe, expect, it } from 'vitest';
import { createEmptyLearningState, createSeedState } from './data';
import { normalizeLearningState } from './validation';
import type { Settings } from './types';

const settings: Settings = { name: '测试', dailyGoal: 60, dailyGoalUnit: 'hour', focusMinutes: 25, weekStart: 1, theme: 'light', compact: false };

describe('learning state normalization', () => {
  it('acceptsVersionTwoState', () => {
    expect(normalizeLearningState(createSeedState())).not.toBeNull();
  });

  it('rejectsLegacyItemsState', () => {
    const legacy = {
      version: 1,
      projects: [],
      items: [],
      notes: [],
      tasks: [],
      reviewCards: [],
      sessions: [],
      settings,
    };

    expect(normalizeLearningState(legacy)).toBeNull();
  });

  it('rejectsMalformedArticleRelations', () => {
    const state = createEmptyLearningState(settings);
    state.articles.push({
      id: 'article-1', title: '文章', body: '正文', status: 'draft',
      sourceIds: [1], noteIds: [], tags: [], createdAt: '2026-11-29', updatedAt: '2026-11-29',
    } as never);

    expect(normalizeLearningState(state)).toBeNull();
  });

  it('rejectsMalformedDailyPlan', () => {
    const state = createEmptyLearningState(settings);
    state.dailyPlans.push({ date: '2026-11-29', intention: '', targetMinutes: 'bad', createdAt: '2026-11-29', updatedAt: '2026-11-29' } as never);

    expect(normalizeLearningState(state)).toBeNull();
  });

  it('rejectsMalformedProjectData', () => {
    const state = createEmptyLearningState(settings);
    state.projects.push({ id: 'broken' } as never);

    expect(normalizeLearningState(state)).toBeNull();
  });
});
