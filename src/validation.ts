import type { LearningState, Project, ProjectNote, ProjectTask } from './types';

function isProjectTask(value: unknown): value is ProjectTask {
  if (!value || typeof value !== 'object') return false;
  const task = value as Partial<ProjectTask>;
  return typeof task.id === 'string'
    && typeof task.title === 'string'
    && typeof task.due === 'string'
    && typeof task.estimate === 'number'
    && (task.estimateUnit === undefined || task.estimateUnit === 'hour' || task.estimateUnit === 'day')
    && (task.priority === 'high' || task.priority === 'medium' || task.priority === 'low')
    && typeof task.completed === 'boolean';
}

function isProjectNote(value: unknown): value is ProjectNote {
  if (!value || typeof value !== 'object') return false;
  const note = value as Partial<ProjectNote>;
  return typeof note.id === 'string'
    && typeof note.title === 'string'
    && typeof note.body === 'string'
    && typeof note.createdAt === 'string'
    && typeof note.updatedAt === 'string'
    && typeof note.pinned === 'boolean';
}

function isProject(value: unknown): value is Project {
  if (!value || typeof value !== 'object') return false;
  const project = value as Partial<Project>;
  return typeof project.id === 'string'
    && typeof project.title === 'string'
    && typeof project.description === 'string'
    && (project.status === 'planned' || project.status === 'active' || project.status === 'paused' || project.status === 'completed' || project.status === 'archived')
    && (project.priority === 'high' || project.priority === 'medium' || project.priority === 'low')
    && (project.color === 'indigo' || project.color === 'teal' || project.color === 'amber' || project.color === 'violet' || project.color === 'rose')
    && typeof project.createdAt === 'string'
    && typeof project.updatedAt === 'string'
    && Array.isArray(project.tasks)
    && project.tasks.every(isProjectTask)
    && Array.isArray(project.notes)
    && project.notes.every(isProjectNote);
}

export function normalizeLearningState(value: unknown): LearningState | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<LearningState>;
  if (candidate.version !== 1
    || !Array.isArray(candidate.items)
    || !Array.isArray(candidate.notes)
    || !Array.isArray(candidate.tasks)
    || !Array.isArray(candidate.reviewCards)
    || !Array.isArray(candidate.sessions)
    || !candidate.settings
    || typeof candidate.settings.dailyGoal !== 'number') return null;

  const projects = candidate.projects ?? [];
  if (!Array.isArray(projects) || !projects.every(isProject)) return null;
  return { ...(candidate as LearningState), projects };
}
