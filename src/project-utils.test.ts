import { describe, expect, it } from 'vitest';
import { createSeedState } from './data';
import { nextProjectTask, projectProgress } from './project-utils';

describe('project planning utilities', () => {
  // @DisplayName 项目进度使用手动设置值
  it('returnsManuallyConfiguredProjectProgress', () => {
    const project = { ...createSeedState().projects[0], progress: 37 };

    expect(projectProgress(project)).toBe(37);
  });

  // @DisplayName 下一步优先选择未完成且截止日期最早的任务
  it('selectsEarliestIncompleteTaskAsNextStep', () => {
    const project = createSeedState().projects[0];

    expect(nextProjectTask(project)?.id).toBe('portfolio-task-4');
  });
});
