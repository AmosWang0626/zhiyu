import type {
  Article, DailyPlan, LearningSource, LearningState, Note, Project, ProjectNote,
  ProjectTask, ReviewCard, Settings, StudySession, Task,
} from './types';

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object';
const isString = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(isString);
const isOptionalString = (value: unknown): value is string | undefined => value === undefined || isString(value);
const isDurationUnit = (value: unknown): value is 'hour' | 'day' | undefined => value === undefined || value === 'hour' || value === 'day';

function isProjectTask(value: unknown): value is ProjectTask {
  if (!isRecord(value)) return false;
  return isString(value.id) && isString(value.title) && isString(value.due)
    && isNumber(value.estimate) && isDurationUnit(value.estimateUnit)
    && (value.priority === 'high' || value.priority === 'medium' || value.priority === 'low')
    && typeof value.completed === 'boolean' && isOptionalString(value.completedAt);
}

function isProjectNote(value: unknown): value is ProjectNote {
  if (!isRecord(value)) return false;
  return isString(value.id) && isString(value.title) && isString(value.body)
    && isString(value.createdAt) && isString(value.updatedAt) && typeof value.pinned === 'boolean';
}

function isProject(value: unknown): value is Project {
  if (!isRecord(value)) return false;
  return isString(value.id) && isString(value.title) && isString(value.description)
    && (value.status === 'planned' || value.status === 'active' || value.status === 'paused' || value.status === 'completed' || value.status === 'archived')
    && (value.priority === 'high' || value.priority === 'medium' || value.priority === 'low')
    && (value.color === 'indigo' || value.color === 'teal' || value.color === 'amber' || value.color === 'violet' || value.color === 'rose')
    && isOptionalString(value.startDate) && isOptionalString(value.dueDate)
    && isString(value.createdAt) && isString(value.updatedAt)
    && Array.isArray(value.tasks) && value.tasks.every(isProjectTask)
    && Array.isArray(value.notes) && value.notes.every(isProjectNote);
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
    && (value.priority === 'high' || value.priority === 'medium' || value.priority === 'low')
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
  if (!isRecord(value) || value.version !== 2) return null;
  if (!Array.isArray(value.projects) || !value.projects.every(isProject)
    || !Array.isArray(value.sources) || !value.sources.every(isLearningSource)
    || !Array.isArray(value.notes) || !value.notes.every(isNote)
    || !Array.isArray(value.articles) || !value.articles.every(isArticle)
    || !Array.isArray(value.tasks) || !value.tasks.every(isTask)
    || !Array.isArray(value.reviewCards) || !value.reviewCards.every(isReviewCard)
    || !Array.isArray(value.sessions) || !value.sessions.every(isStudySession)
    || !Array.isArray(value.dailyPlans) || !value.dailyPlans.every(isDailyPlan)
    || !isSettings(value.settings)) return null;
  return value as unknown as LearningState;
}
