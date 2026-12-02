export type SourceType = 'article' | 'book' | 'video' | 'course' | 'podcast';
export type SourceStatus = 'inbox' | 'reading' | 'paused' | 'completed' | 'archived';
export type ReadingMode = 'external' | 'local';
export type NoteColor = 'amber' | 'blue' | 'violet' | 'green';
export type TaskCategory = '阅读' | '笔记' | '写作' | '复习' | '练习';
export type StudyKind = '阅读' | '视频' | '笔记' | '写作' | '复习' | '专注';
export type DurationUnit = 'hour' | 'day';
export type ArticleStatus = 'draft' | 'editing' | 'ready' | 'published' | 'archived';

export interface LearningSource {
  id: string;
  type: SourceType;
  title: string;
  author: string;
  description: string;
  url?: string;
  source: string;
  tags: string[];
  status: SourceStatus;
  progress: number;
  totalMinutes: number;
  durationUnit?: DurationUnit;
  addedAt: string;
  lastReadAt?: string;
  favorite: boolean;
  cover: string;
  accent: string;
  readingMode: ReadingMode;
  currentLocation?: string;
  content?: string;
  videoUrl?: string;
  transcript?: { time: number; text: string }[];
}

export interface NoteLocator {
  chapter?: string;
  page?: string;
  time?: string;
}

export interface Note {
  id: string;
  sourceId?: string;
  title: string;
  body: string;
  quote?: string;
  locator?: NoteLocator;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  color: NoteColor;
  review: boolean;
}

export interface Article {
  id: string;
  title: string;
  body: string;
  status: ArticleStatus;
  sourceIds: string[];
  noteIds: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface Task {
  id: string;
  title: string;
  sourceId?: string;
  articleId?: string;
  due: string;
  estimate: number;
  estimateUnit?: DurationUnit;
  priority: 'high' | 'medium' | 'low';
  category: TaskCategory;
  completed: boolean;
  completedAt?: string;
}

export interface ReviewCard {
  id: string;
  sourceId?: string;
  noteId?: string;
  question: string;
  answer: string;
  due: string;
  interval: number;
  ease: number;
  repetitions: number;
  lapses: number;
  lastReviewed?: string;
}

export interface StudySession {
  id: string;
  date: string;
  minutes: number;
  sourceId?: string;
  articleId?: string;
  kind: StudyKind;
  summary?: string;
  location?: string;
  progress?: number;
  taskId?: string;
}

export interface DailyPlan {
  date: string;
  intention: string;
  targetMinutes: number;
  reflection?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  name: string;
  dailyGoal: number;
  dailyGoalUnit?: DurationUnit;
  focusMinutes: number;
  weekStart: 1 | 0;
  theme: 'light' | 'dark' | 'system';
  compact: boolean;
}

export type WorkStatus = 'planned' | 'active' | 'paused' | 'completed';
export type WorkPriority = 'high' | 'medium' | 'low';
export type ProjectStatus = WorkStatus | 'archived';
export type ProjectPriority = WorkPriority;
export type ProjectColor = 'indigo' | 'teal' | 'amber' | 'violet' | 'rose';

export interface ProjectRequirement {
  id: string;
  title: string;
  description: string;
  status: WorkStatus;
  priority: ProjectPriority;
  startDate?: string;
  dueDate?: string;
  progress: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectTask {
  id: string;
  requirementId: string;
  title: string;
  startDate?: string;
  due: string;
  estimate: number;
  estimateUnit?: DurationUnit;
  priority: ProjectPriority;
  status: WorkStatus;
  progress: number;
  completed: boolean;
  completedAt?: string;
}

export interface ProjectNote {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  color: ProjectColor;
  startDate?: string;
  dueDate?: string;
  progress: number;
  createdAt: string;
  updatedAt: string;
  requirements: ProjectRequirement[];
  tasks: ProjectTask[];
  notes: ProjectNote[];
}

export interface LearningState {
  projects: Project[];
  sources: LearningSource[];
  notes: Note[];
  articles: Article[];
  tasks: Task[];
  reviewCards: ReviewCard[];
  sessions: StudySession[];
  dailyPlans: DailyPlan[];
  settings: Settings;
  version: 3;
}

export type ViewId =
  | 'dashboard'
  | 'sources'
  | 'source'
  | 'notes'
  | 'writing'
  | 'schedule'
  | 'review'
  | 'projects'
  | 'reports'
  | 'reading'
  | 'settings'
  | 'note-editor'
  | 'article-editor'
  | 'content-editor';

export interface PageProps {
  navigate: (view: ViewId, itemId?: string) => void;
  selectedSourceId?: string;
  selectedProjectId?: string;
  selectedReadingId?: string;
  openQuickAdd: () => void;
  openTaskModal: (sourceId?: string) => void;
  openSessionModal: (options?: { sourceId?: string; date?: string }) => void;
  openNoteEditor: (note?: Note, sourceId?: string, quote?: string, locator?: NoteLocator) => void;
  openArticleEditor: (article?: Article, sourceId?: string, noteId?: string) => void;
  openContentEditor: (sourceId: string) => void;
  notify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}
