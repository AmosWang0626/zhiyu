import type { Project, ProjectColor, ProjectPriority, ProjectStatus, WorkStatus } from './types';

export const workStatusMeta: Record<WorkStatus, { label: string; tone: string }> = {
  planned: { label: '待开始', tone: 'neutral' },
  active: { label: '进行中', tone: 'active' },
  paused: { label: '已暂停', tone: 'paused' },
  completed: { label: '已完成', tone: 'completed' },
};

export const projectStatusMeta: Record<ProjectStatus, { label: string; tone: string }> = {
  ...workStatusMeta,
  archived: { label: '已归档', tone: 'neutral' },
};

export const projectPriorityMeta: Record<ProjectPriority, string> = {
  high: '优先',
  medium: '普通',
  low: '稍后',
};

export const projectColorMeta: Record<ProjectColor, { label: string; color: string }> = {
  indigo: { label: '靛蓝', color: '#4057d6' },
  teal: { label: '青绿', color: '#16856d' },
  amber: { label: '琥珀', color: '#b7791f' },
  violet: { label: '紫色', color: '#7754b8' },
  rose: { label: '玫红', color: '#b64b6b' },
};

export function projectProgress(project: Project): number {
  return Math.min(100, Math.max(0, Math.round(project.progress)));
}

export function nextProjectTask(project: Project) {
  const priorityRank = { high: 0, medium: 1, low: 2 };
  return project.tasks
    .filter((task) => !task.completed)
    .sort((a, b) => (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31') || priorityRank[a.priority] - priorityRank[b.priority])[0];
}
