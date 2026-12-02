import type {
  Article, DailyPlan, LearningSource, LearningState, Note, Project, ProjectNote,
  ProjectRequirement, ProjectTask, ReviewCard, Settings, StudySession, Task, WorkPriority, WorkStatus,
} from './types';

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object';
const isString = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(isString);
const isOptionalString = (value: unknown): value is string | undefined => value === undefined || isString(value);
const isDurationUnit = (value: unknown): value is 'hour' | 'day' | undefined => value === undefined || value === 'hour' || value === 'day';
const isWorkStatus = (value: unknown): value is WorkStatus => value === 'planned' || value === 'active' || value === 'paused' || value === 'completed';
const isWorkPriority = (value: unknown): value is WorkPriority => value === 'high' || value === 'medium' || value === 'low';
const isProgress = (value: unknown): value is number => isNumber(value) && value >= 0 && value <= 100;
const clampProgress = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

function isProjectRequirement(value: unknown): value is ProjectRequirement {
  if (!isRecord(value)) return false;
  return isString(value.id) && isString(value.title) && isString(value.description)
    && isWorkStatus(value.status) && isWorkPriority(value.priority)
    && isOptionalString(value.startDate) && isOptionalString(value.dueDate) && isProgress(value.progress)
    && isString(value.createdAt) && isString(value.updatedAt);
}

function normalizeProjectTask(value: unknown): Omit<ProjectTask, 'requirementId'> | null {
  if (!isRecord(value)) return null;
  if (!isString(value.id) || !isString(value.title) || !isString(value.due)
    || !isNumber(value.estimate) || !isDurationUnit(value.estimateUnit) || !isWorkPriority(value.priority)
    || !isOptionalString(value.startDate) || !isOptionalString(value.completedAt)) return null;
  const completed = typeof value.completed === 'boolean' ? value.completed : value.status === 'completed';
  const status = isWorkStatus(value.status) ? value.status : completed ? 'completed' : 'active';
  const progress = isProgress(value.progress) ? value.progress : completed ? 100 : 0;
  return {
    id: value.id,
    title: value.title,
    startDate: value.startDate,
    due: value.due,
    estimate: value.estimate,
    estimateUnit: value.estimateUnit,
    priority: value.priority,
    status,
    progress: status === 'completed' ? 100 : progress,
    completed: status === 'completed',
    completedAt: status === 'completed' ? value.completedAt ?? value.due : undefined,
  };
}

function normalizeProject(value: unknown): Project | null {
  if (!isRecord(value)) return null;
  if (!isString(value.id) || !isString(value.title) || !isString(value.description)
    || !(value.status === 'planned' || value.status === 'active' || value.status === 'paused' || value.status === 'completed' || value.status === 'archived')
    || !isWorkPriority(value.priority)
    || !(value.color === 'indigo' || value.color === 'teal' || value.color === 'amber' || value.color === 'violet' || value.color === 'rose')
    || !isOptionalString(value.startDate) || !isOptionalString(value.dueDate)
    || !isString(value.createdAt) || !isString(value.updatedAt)
    || !Array.isArray(value.tasks) || !Array.isArray(value.notes) || !value.notes.every(isProjectNote)) return null;

  const rawTasks = value.tasks;
  const rawRequirements = value.requirements === undefined ? [] : value.requirements;
  if (!Array.isArray(rawRequirements) || !rawRequirements.every(isProjectRequirement)) return null;
  const requirements = rawRequirements.map((requirement) => ({ ...requirement }));
  const normalizedTasks = rawTasks.map(normalizeProjectTask);
  if (normalizedTasks.some((task) => task === null)) return null;
  const tasksWithoutRequirement = normalizedTasks.filter((task, index) => task !== null && !isString((rawTasks[index] as Record<string, unknown>).requirementId));

  if (tasksWithoutRequirement.length && !requirements.length) {
    const dueDates = tasksWithoutRequirement.map((task) => task!.due).sort();
    const completed = tasksWithoutRequirement.filter((task) => task!.completed).length;
    requirements.push({
      id: `${value.id}-legacy-requirement`,
      title: '原有任务',
      description: '升级前创建的项目任务已自动归入这里，可以继续编辑或拆分。',
      status: value.status === 'archived' ? 'completed' : value.status,
      priority: tasksWithoutRequirement.some((task) => task!.priority === 'high') ? 'high' : 'medium',
      startDate: value.startDate,
      dueDate: dueDates[dueDates.length - 1] ?? value.dueDate,
      progress: clampProgress(completed / tasksWithoutRequirement.length * 100),
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
    });
  }

  const requirementIds = new Set(requirements.map((requirement) => requirement.id));
  const tasks: ProjectTask[] = normalizedTasks.map((task, index) => {
    const rawRequirementId = (rawTasks[index] as Record<string, unknown>).requirementId;
    const requirementId = isString(rawRequirementId) && requirementIds.has(rawRequirementId)
      ? rawRequirementId
      : requirements[0]?.id ?? `${value.id}-legacy-requirement`;
    return { ...task!, requirementId };
  });

  if (tasks.some((task) => !requirementIds.has(task.requirementId))) return null;
  const completed = tasks.filter((task) => task.completed).length;
  const progress = isProgress(value.progress)
    ? value.progress
    : value.status === 'completed' ? 100 : clampProgress(tasks.length ? completed / tasks.length * 100 : 0);

  return {
    id: value.id,
    title: value.title,
    description: value.description,
    status: value.status,
    priority: value.priority,
    color: value.color,
    startDate: value.startDate,
    dueDate: value.dueDate,
    progress: value.status === 'completed' ? 100 : progress,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    requirements,
    tasks,
    notes: value.notes.map((note) => ({ ...note })),
  };
}

function isProjectNote(value: unknown): value is ProjectNote {
  if (!isRecord(value)) return false;
  return isString(value.id) && isString(value.title) && isString(value.body)
    && isString(value.createdAt) && isString(value.updatedAt) && typeof value.pinned === 'boolean';
}

function isLearningSource(value: unknown): value is LearningSource {
  if (!isRecord(value)) return false;
  return isString(value.id)
    && (value.type === 'article' || value.type === 'book' || value.type === 'video' || value.type === 'course' || value.type === 'podcast')
    && isString(value.title) && isString(value.author) && isString(value.description)
    && isOptionalString(value.url) && isString(value.source) && isStringArray(value.tags)
    && (value.status === 'inbox' || value.status === 'reading' || value.status === 'paused' || value.status === 'completed' || value.status === 'archived')
    && isNumber(value.progress) && value.progress >= 0 && value.progress <= 100
    && isNumber(value.totalMinutes) && isDurationUnit(value.durationUnit)
    && isString(value.addedAt) && isOptionalString(value.lastReadAt)
    && typeof value.favorite === 'boolean' && isString(value.cover) && isString(value.accent)
    && (value.readingMode === 'external' || value.readingMode === 'local')
    && isOptionalString(value.currentLocation) && isOptionalString(value.content)
    && isOptionalString(value.videoUrl)
    && (value.transcript === undefined || Array.isArray(value.transcript) && value.transcript.every((line) => isRecord(line) && isNumber(line.time) && isString(line.text)));
}

function isNote(value: unknown): value is Note {
  if (!isRecord(value)) return false;
  const locator = value.locator;
  return isString(value.id) && isOptionalString(value.sourceId) && isString(value.title) && isString(value.body)
    && isOptionalString(value.quote) && isStringArray(value.tags)
    && isString(value.createdAt) && isString(value.updatedAt) && typeof value.pinned === 'boolean'
    && (value.color === 'amber' || value.color === 'blue' || value.color === 'violet' || value.color === 'green')
    && typeof value.review === 'boolean'
    && (locator === undefined || isRecord(locator)
      && isOptionalString(locator.chapter) && isOptionalString(locator.page) && isOptionalString(locator.time));
}

function isArticle(value: unknown): value is Article {
  if (!isRecord(value)) return false;
  return isString(value.id) && isString(value.title) && isString(value.body)
    && (value.status === 'draft' || value.status === 'editing' || value.status === 'ready' || value.status === 'published' || value.status === 'archived')
    && isStringArray(value.sourceIds) && isStringArray(value.noteIds) && isStringArray(value.tags)
    && isString(value.createdAt) && isString(value.updatedAt) && isOptionalString(value.publishedAt);
}

function isTask(value: unknown): value is Task {
  if (!isRecord(value)) return false;
  return isString(value.id) && isString(value.title) && isOptionalString(value.sourceId) && isOptionalString(value.articleId)
    && isString(value.due) && isNumber(value.estimate) && isDurationUnit(value.estimateUnit)
    && isWorkPriority(value.priority)
    && (value.category === '阅读' || value.category === '笔记' || value.category === '写作' || value.category === '复习' || value.category === '练习')
    && typeof value.completed === 'boolean' && isOptionalString(value.completedAt);
}

function isReviewCard(value: unknown): value is ReviewCard {
  if (!isRecord(value)) return false;
  return isString(value.id) && isOptionalString(value.sourceId) && isOptionalString(value.noteId)
    && isString(value.question) && isString(value.answer) && isString(value.due)
    && isNumber(value.interval) && isNumber(value.ease) && isNumber(value.repetitions) && isNumber(value.lapses)
    && isOptionalString(value.lastReviewed);
}

function isStudySession(value: unknown): value is StudySession {
  if (!isRecord(value)) return false;
  return isString(value.id) && isString(value.date) && isNumber(value.minutes)
    && isOptionalString(value.sourceId) && isOptionalString(value.articleId)
    && isOptionalString(value.summary) && isOptionalString(value.location)
    && isOptionalString(value.taskId)
    && (value.progress === undefined || isProgress(value.progress))
    && (value.kind === '阅读' || value.kind === '视频' || value.kind === '笔记' || value.kind === '写作' || value.kind === '复习' || value.kind === '专注');
}

function isDailyPlan(value: unknown): value is DailyPlan {
  if (!isRecord(value)) return false;
  return isString(value.date) && isString(value.intention) && isNumber(value.targetMinutes)
    && isOptionalString(value.reflection) && isString(value.createdAt) && isString(value.updatedAt);
}

function isSettings(value: unknown): value is Settings {
  if (!isRecord(value)) return false;
  return isString(value.name) && isNumber(value.dailyGoal) && isDurationUnit(value.dailyGoalUnit)
    && isNumber(value.focusMinutes) && (value.weekStart === 0 || value.weekStart === 1)
    && (value.theme === 'light' || value.theme === 'dark' || value.theme === 'system')
    && typeof value.compact === 'boolean';
}

export function normalizeLearningState(value: unknown): LearningState | null {
  if (!isRecord(value) || (value.version !== 2 && value.version !== 3)) return null;
  if (!Array.isArray(value.projects) || !Array.isArray(value.sources) || !value.sources.every(isLearningSource)
    || !Array.isArray(value.notes) || !value.notes.every(isNote)
    || !Array.isArray(value.articles) || !value.articles.every(isArticle)
    || !Array.isArray(value.tasks) || !value.tasks.every(isTask)
    || !Array.isArray(value.reviewCards) || !value.reviewCards.every(isReviewCard)
    || !Array.isArray(value.sessions) || !value.sessions.every(isStudySession)
    || !Array.isArray(value.dailyPlans) || !value.dailyPlans.every(isDailyPlan)
    || !isSettings(value.settings)) return null;
  const projects = value.projects.map(normalizeProject);
  if (projects.some((project) => project === null)) return null;
  return {
    version: 3,
    projects: projects as Project[],
    sources: value.sources as LearningSource[],
    notes: value.notes as Note[],
    articles: value.articles as Article[],
    tasks: value.tasks as Task[],
    reviewCards: value.reviewCards as ReviewCard[],
    sessions: value.sessions as StudySession[],
    dailyPlans: value.dailyPlans as DailyPlan[],
    settings: value.settings,
  };
}
