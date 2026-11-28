export type ContentType = 'article' | 'book' | 'video' | 'course' | 'podcast';
export type ContentStatus = 'inbox' | 'reading' | 'paused' | 'completed' | 'archived';
export type NoteColor = 'amber' | 'blue' | 'violet' | 'green';
export type TaskCategory = '阅读' | '练习' | '复习' | '写作';
export type StudyKind = '阅读' | '视频' | '复习' | '专注';
export type DurationUnit = 'hour' | 'day';

export interface LearningItem {
  id: string;
  type: ContentType;
  title: string;
  author: string;
  description: string;
  url?: string;
  source: string;
  tags: string[];
  status: ContentStatus;
  progress: number;
  totalMinutes: number;
  durationUnit?: DurationUnit;
  addedAt: string;
  lastReadAt?: string;
  favorite: boolean;
  cover: string;
  accent: string;
  content?: string;
  videoUrl?: string;
  transcript?: { time: number; text: string }[];
}

export interface Note {
  id: string;
  itemId?: string;
  title: string;
  body: string;
  quote?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  color: NoteColor;
  review: boolean;
}

export interface Task {
  id: string;
  title: string;
  itemId?: string;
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
  itemId?: string;
  kind: StudyKind;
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

export type ProjectStatus = 'planned' | 'active' | 'paused' | 'completed' | 'archived';
export type ProjectPriority = 'high' | 'medium' | 'low';
export type ProjectColor = 'indigo' | 'teal' | 'amber' | 'violet' | 'rose';

export interface ProjectTask {
  id: string;
  title: string;
  due: string;
  estimate: number;
  estimateUnit?: DurationUnit;
  priority: ProjectPriority;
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
  createdAt: string;
  updatedAt: string;
  tasks: ProjectTask[];
  notes: ProjectNote[];
}

export interface LearningState {
  projects: Project[];
  items: LearningItem[];
  notes: Note[];
  tasks: Task[];
  reviewCards: ReviewCard[];
  sessions: StudySession[];
  settings: Settings;
  version: 1;
}

export type ViewId =
  | 'dashboard'
  | 'projects'
  | 'library'
  | 'reader'
  | 'tasks'
  | 'notes'
  | 'knowledge'
  | 'review'
  | 'insights'
  | 'settings';

export interface PageProps {
  navigate: (view: ViewId, itemId?: string) => void;
  selectedItemId?: string;
  openQuickAdd: () => void;
  openTaskModal: (itemId?: string) => void;
  openNoteEditor: (note?: Note, itemId?: string, quote?: string) => void;
  notify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}
