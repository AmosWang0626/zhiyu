import type { DurationUnit, LearningState, StudyKind, TaskCategory } from './types';
import { clamp, toLocalDate, uid } from './utils';

export interface StudyLogInput {
  date?: string;
  minutes: number;
  kind: StudyKind;
  sourceId?: string;
  articleId?: string;
  summary?: string;
  location?: string;
  progress?: number;
  taskId?: string;
  nextTask?: {
    title: string;
    due: string;
    estimate: number;
    estimateUnit?: DurationUnit;
    category: TaskCategory;
  };
}

export function sessionTimestamp(date: string) {
  return new Date(`${date}T12:00:00`).toISOString();
}

export function suggestProgress(state: LearningState, sourceId: string | undefined, minutes: number): number | undefined {
  const source = state.sources.find((entry) => entry.id === sourceId);
  if (!source || source.totalMinutes <= 0) return undefined;
  const logged = state.sessions.filter((session) => session.sourceId === sourceId).reduce((sum, session) => sum + session.minutes, 0);
  return clamp(Math.round((logged + minutes) / source.totalMinutes * 100), 0, 100);
}

export function applyStudyLog(state: LearningState, log: StudyLogInput): LearningState {
  const date = log.date ?? toLocalDate();
  const timestamp = sessionTimestamp(date);
  const progress = log.progress === undefined ? undefined : clamp(Math.round(log.progress), 0, 100);
  const summary = log.summary?.trim() || undefined;
  const location = log.location?.trim() || undefined;

  const session = {
    id: uid('session'),
    date,
    minutes: log.minutes,
    kind: log.kind,
    sourceId: log.sourceId,
    articleId: log.articleId,
    summary,
    location,
    progress,
    taskId: log.taskId,
  };

  const sources = log.sourceId
    ? state.sources.map((source) => {
      if (source.id !== log.sourceId) return source;
      const nextProgress = progress ?? source.progress;
      return {
        ...source,
        progress: nextProgress,
        currentLocation: location ?? source.currentLocation,
        lastReadAt: timestamp,
        status: source.status === 'archived'
          ? source.status
          : nextProgress >= 100 ? 'completed' as const : nextProgress > 0 ? 'reading' as const : source.status,
      };
    })
    : state.sources;

  let tasks = log.taskId
    ? state.tasks.map((task) => task.id === log.taskId ? { ...task, completed: true, completedAt: timestamp } : task)
    : state.tasks;

  if (log.nextTask?.title.trim()) {
    tasks = [{
      id: uid('task'),
      title: log.nextTask.title.trim(),
      sourceId: log.sourceId,
      articleId: log.articleId,
      due: log.nextTask.due,
      estimate: log.nextTask.estimate,
      estimateUnit: log.nextTask.estimateUnit,
      priority: 'medium' as const,
      category: log.nextTask.category,
      completed: false,
    }, ...tasks];
  }

  return { ...state, sessions: [session, ...state.sessions], sources, tasks };
}
