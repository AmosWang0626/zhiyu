import { describe, expect, it } from 'vitest';
import { createEmptyLearningState, createSeedState } from './data';
import { normalizeLearningState } from './validation';
import type { Settings } from './types';

const settings: Settings = { name: '测试', dailyGoal: 60, dailyGoalUnit: 'hour', focusMinutes: 25, weekStart: 1, theme: 'light', compact: false };

describe('learning state normalization', () => {
  it('acceptsVersionThreeState', () => {
    expect(normalizeLearningState(createSeedState())).not.toBeNull();
  });

  // @DisplayName 旧版项目任务自动迁移到默认需求
  it('migratesLegacyProjectTasksIntoDefaultRequirement', () => {
    const state = createEmptyLearningState(settings);
    const legacy = {
      ...state,
      version: 2,
      projects: [{
        id: 'legacy-project', title: '旧项目', description: '升级前创建', status: 'active', priority: 'medium', color: 'indigo',
        createdAt: '2026-11-01', updatedAt: '2026-11-02',
        tasks: [{ id: 'legacy-task', title: '原有任务', due: '2026-11-30', estimate: 60, priority: 'high', completed: true, completedAt: '2026-11-02' }],
        notes: [],
      }],
    };

    const normalized = normalizeLearningState(legacy);

    expect(normalized?.version).toBe(3);
    expect(normalized?.projects[0].requirements).toHaveLength(1);
    expect(normalized?.projects[0].requirements[0].title).toBe('原有任务');
    expect(normalized?.projects[0].tasks[0]).toMatchObject({ requirementId: 'legacy-project-legacy-requirement', status: 'completed', progress: 100, completed: true });
    expect(normalized?.projects[0].progress).toBe(100);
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

  // @DisplayName 旧版学习记录缺少内容与进度字段仍可读取
  it('acceptsLegacySessionsWithoutContentFields', () => {
    const state = createEmptyLearningState(settings);
    state.sessions.push({ id: 'legacy-session', date: '2026-11-20', minutes: 30, sourceId: 'source-1', kind: '阅读' });

    const normalized = normalizeLearningState(state);

    expect(normalized?.sessions[0]).toMatchObject({ id: 'legacy-session', minutes: 30 });
    expect(normalized?.sessions[0].summary).toBeUndefined();
  });

  // @DisplayName 学习记录进度超出范围时拒绝
  it('rejectsSessionProgressOutOfRange', () => {
    const state = createEmptyLearningState(settings);
    state.sessions.push({ id: 'bad-session', date: '2026-11-20', minutes: 30, kind: '阅读', progress: 140 } as never);

    expect(normalizeLearningState(state)).toBeNull();
  });
});
