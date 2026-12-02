import { describe, expect, it } from 'vitest';
import { createEmptyLearningState } from './data';
import { applyStudyLog, suggestProgress } from './study-log';
import type { LearningState, Settings } from './types';

const settings: Settings = { name: '测试', dailyGoal: 60, focusMinutes: 25, weekStart: 1, theme: 'light', compact: false };

function createState(): LearningState {
  const state = createEmptyLearningState(settings);
  state.sources.push({
    id: 'source-zizhi', type: 'book', title: '资治通鉴', author: '司马光', description: '按卷通读',
    source: '个人书架', tags: ['历史'], status: 'reading', progress: 6, totalMinutes: 600,
    addedAt: '2026-11-01', favorite: false, cover: 'book', accent: '#8a5a2b', readingMode: 'external',
    currentLocation: '卷一·周纪，第 6 页',
  });
  state.tasks.push({
    id: 'task-1', title: '读《资治通鉴》1 小时', sourceId: 'source-zizhi', due: '2026-12-01',
    estimate: 60, priority: 'high', category: '阅读', completed: false,
  });
  return state;
}

describe('study log', () => {
  // @DisplayName 一次记录同时写入内容、位置与进度快照
  it('storesSummaryLocationAndProgressOnSession', () => {
    const next = applyStudyLog(createState(), {
      date: '2026-12-01', minutes: 60, kind: '阅读', sourceId: 'source-zizhi',
      summary: '读完卷一·周纪前半', location: '卷一·周纪，第 12 页', progress: 12,
    });

    expect(next.sessions[0]).toMatchObject({
      date: '2026-12-01', minutes: 60, kind: '阅读', sourceId: 'source-zizhi',
      summary: '读完卷一·周纪前半', location: '卷一·周纪，第 12 页', progress: 12,
    });
  });

  // @DisplayName 记录后同步来源进度、位置与状态
  it('updatesSourceProgressLocationAndStatus', () => {
    const next = applyStudyLog(createState(), {
      date: '2026-12-01', minutes: 60, kind: '阅读', sourceId: 'source-zizhi',
      summary: '读完卷一', location: '卷一·周纪，第 12 页', progress: 100,
    });

    expect(next.sources[0]).toMatchObject({ progress: 100, currentLocation: '卷一·周纪，第 12 页', status: 'completed' });
    expect(next.sources[0].lastReadAt).toContain('2026-12-01');
  });

  // @DisplayName 勾选任务后自动标记完成
  it('completesLinkedTask', () => {
    const next = applyStudyLog(createState(), {
      date: '2026-12-01', minutes: 60, kind: '阅读', sourceId: 'source-zizhi', summary: '读完卷一', taskId: 'task-1',
    });

    expect(next.tasks.find((task) => task.id === 'task-1')).toMatchObject({ completed: true });
    expect(next.sessions[0].taskId).toBe('task-1');
  });

  // @DisplayName 可选创建下一步任务并继承来源
  it('createsNextStepTaskInheritingSource', () => {
    const next = applyStudyLog(createState(), {
      date: '2026-12-01', minutes: 60, kind: '阅读', sourceId: 'source-zizhi', summary: '读完卷一',
      nextTask: { title: '继续阅读：卷二', due: '2026-12-02', estimate: 60, category: '阅读' },
    });

    expect(next.tasks[0]).toMatchObject({ title: '继续阅读：卷二', sourceId: 'source-zizhi', due: '2026-12-02', completed: false });
  });

  // @DisplayName 已归档来源不会因记录被改回进行中
  it('keepsArchivedSourceStatus', () => {
    const state = createState();
    state.sources[0].status = 'archived';
    const next = applyStudyLog(state, { minutes: 30, kind: '阅读', sourceId: 'source-zizhi', summary: '重读片段', progress: 40 });

    expect(next.sources[0].status).toBe('archived');
    expect(next.sources[0].progress).toBe(40);
  });

  // @DisplayName 不关联来源时只写入时长与内容
  it('recordsFocusSessionWithoutSource', () => {
    const next = applyStudyLog(createState(), { minutes: 25, kind: '专注', summary: '完成一次专注练习' });

    expect(next.sessions[0]).toMatchObject({ minutes: 25, kind: '专注', summary: '完成一次专注练习' });
    expect(next.sources[0].progress).toBe(6);
  });

  // @DisplayName 进度建议值按累计时长推算
  it('suggestsProgressFromAccumulatedMinutes', () => {
    const state = createState();
    state.sessions.push({ id: 'session-old', date: '2026-11-30', minutes: 60, sourceId: 'source-zizhi', kind: '阅读' });

    expect(suggestProgress(state, 'source-zizhi', 60)).toBe(20);
  });

  // @DisplayName 无来源或无预计时长时不给建议值
  it('returnsUndefinedSuggestionWithoutSource', () => {
    const state = createState();

    expect(suggestProgress(state, undefined, 60)).toBeUndefined();
    expect(suggestProgress(state, 'missing', 60)).toBeUndefined();
  });
});
