import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Database } from 'sql.js';
import { exportDatabaseBytes, getLearningDatabase, persistDatabase } from './database';
import { createEmptyLearningState, createSeedState } from './data';
import { scheduleCard, type ReviewRating } from './scheduler';
import { applyStudyLog, type StudyLogInput } from './study-log';
import { writeState } from './sqlite-state';
import type {
  Article, DailyPlan, LearningSource, LearningState, Note, Project, ProjectNote,
  ProjectRequirement, ProjectTask, ReviewCard, Settings, StudySession, Task,
} from './types';
import { stripMarkdown, toLocalDate, uid } from './utils';

export { normalizeLearningState } from './validation';

type NewSource = Omit<LearningSource, 'id' | 'addedAt' | 'favorite' | 'progress' | 'status' | 'readingMode'> & Partial<Pick<LearningSource, 'id' | 'addedAt' | 'favorite' | 'progress' | 'status' | 'readingMode'>>;
type NewNote = Omit<Note, 'id' | 'createdAt' | 'updatedAt'>;
type NewArticle = Omit<Article, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'> & Partial<Pick<Article, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'>>;
type NewTask = Omit<Task, 'id' | 'completed'>;
type NewCard = Omit<ReviewCard, 'id' | 'due' | 'interval' | 'ease' | 'repetitions' | 'lapses' | 'lastReviewed'>;
type NewSession = Omit<StudySession, 'id' | 'date'> & Partial<Pick<StudySession, 'id' | 'date'>>;
type NewDailyPlan = Omit<DailyPlan, 'createdAt' | 'updatedAt'>;
type NewProject = Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'progress' | 'requirements' | 'tasks' | 'notes'>;
type NewProjectRequirement = Omit<ProjectRequirement, 'id' | 'createdAt' | 'updatedAt'>;
type NewProjectTask = Omit<ProjectTask, 'id' | 'completed' | 'completedAt'>;
type NewProjectNote = Omit<ProjectNote, 'id' | 'createdAt' | 'updatedAt'>;
export type StorageStatus = 'loading' | 'saving' | 'saved' | 'error';

interface LearningContextValue {
  state: LearningState;
  storageStatus: StorageStatus;
  storageError: string | null;
  lastSavedAt: string | null;
  addProject: (project: NewProject) => string;
  updateProject: (id: string, patch: Partial<Omit<Project, 'id' | 'requirements' | 'tasks' | 'notes'>>) => void;
  deleteProject: (id: string) => void;
  addProjectRequirement: (projectId: string, requirement: NewProjectRequirement) => void;
  updateProjectRequirement: (projectId: string, requirementId: string, patch: Partial<Omit<ProjectRequirement, 'id'>>) => void;
  deleteProjectRequirement: (projectId: string, requirementId: string) => void;
  addProjectTask: (projectId: string, task: NewProjectTask) => void;
  updateProjectTask: (projectId: string, taskId: string, patch: Partial<Omit<ProjectTask, 'id'>>) => void;
  toggleProjectTask: (projectId: string, taskId: string) => void;
  deleteProjectTask: (projectId: string, taskId: string) => void;
  addProjectNote: (projectId: string, note: NewProjectNote) => void;
  updateProjectNote: (projectId: string, noteId: string, patch: Partial<Omit<ProjectNote, 'id'>>) => void;
  deleteProjectNote: (projectId: string, noteId: string) => void;
  addSource: (source: NewSource) => string;
  updateSource: (id: string, patch: Partial<LearningSource>) => void;
  deleteSource: (id: string) => void;
  addNote: (note: NewNote) => string;
  updateNote: (id: string, patch: Partial<Note>) => void;
  deleteNote: (id: string) => void;
  setNoteReview: (id: string, review: boolean) => void;
  addArticle: (article: NewArticle) => string;
  updateArticle: (id: string, patch: Partial<Article>) => void;
  deleteArticle: (id: string) => void;
  addTask: (task: NewTask) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  addReviewCard: (card: NewCard) => void;
  reviewCard: (id: string, rating: ReviewRating) => void;
  addSession: (session: NewSession) => void;
  logStudySession: (log: StudyLogInput) => void;
  deleteSession: (id: string) => void;
  updateDailyPlan: (plan: NewDailyPlan) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  replaceState: (next: LearningState) => void;
  resetState: () => void;
  clearLearningData: () => Promise<void>;
  exportDatabase: () => Uint8Array;
}

const LearningContext = createContext<LearningContextValue | null>(null);

function changeProject(state: LearningState, projectId: string, change: (project: Project) => Project): LearningState {
  return {
    ...state,
    projects: state.projects.map((project) => project.id === projectId
      ? { ...change(project), updatedAt: new Date().toISOString() }
      : project),
  };
}

function syncProjectTaskProgress(project: Project): Project {
  const average = (tasks: ProjectTask[]) => tasks.length
    ? Math.round(tasks.reduce((sum, task) => sum + task.progress, 0) / tasks.length)
    : 0;
  return {
    ...project,
    requirements: project.requirements.map((requirement) => {
      const tasks = project.tasks.filter((task) => task.requirementId === requirement.id);
      return { ...requirement, progress: requirement.status === 'completed' ? 100 : tasks.length ? average(tasks) : requirement.progress };
    }),
    progress: project.status === 'completed' ? 100 : project.tasks.length ? average(project.tasks) : project.progress,
  };
}

function reviewCardForNote(note: Note): ReviewCard {
  return {
    id: uid('card'),
    sourceId: note.sourceId,
    noteId: note.id,
    question: `用自己的话解释：${note.title}`,
    answer: stripMarkdown(note.body).slice(0, 600),
    due: toLocalDate(),
    interval: 1,
    ease: 2.5,
    repetitions: 0,
    lapses: 0,
  };
}

export function LearningProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LearningState | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageStatus>('loading');
  const [storageError, setStorageError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const dbRef = useRef<Database | null>(null);
  const stateRef = useRef<LearningState | null>(null);
  const persistedStateRef = useRef<LearningState | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  stateRef.current = state;

  useEffect(() => {
    let active = true;
    getLearningDatabase()
      .then((opened) => {
        if (!active) return;
        dbRef.current = opened.db;
        persistedStateRef.current = opened.state;
        setState(opened.state);
        setStorageStatus('saved');
        setLastSavedAt(new Date().toISOString());
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStorageStatus('error');
        setStorageError(error instanceof Error ? error.message : '无法打开 SQLite 本地数据库');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!state || !dbRef.current || persistedStateRef.current === state) return;
    const snapshot = state;
    setStorageStatus('saving');
    setStorageError(null);
    saveQueueRef.current = saveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        const db = dbRef.current;
        if (!db) return;
        writeState(db, snapshot);
        await persistDatabase(db);
        persistedStateRef.current = snapshot;
        if (stateRef.current === snapshot) {
          setStorageStatus('saved');
          setLastSavedAt(new Date().toISOString());
        }
      })
      .catch((error: unknown) => {
        setStorageStatus('error');
        setStorageError(error instanceof Error ? error.message : 'SQLite 数据保存失败');
      });
  }, [state]);

  useEffect(() => {
    if (!state) return;
    const root = document.documentElement;
    root.dataset.compact = String(state.settings.compact);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const dark = state.settings.theme === 'dark' || (state.settings.theme === 'system' && media.matches);
      root.dataset.theme = dark ? 'dark' : 'light';
    };
    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [state?.settings.theme, state?.settings.compact]);

  useEffect(() => {
    if (storageStatus !== 'saving') return;
    const warnBeforeLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeLeave);
    return () => window.removeEventListener('beforeunload', warnBeforeLeave);
  }, [storageStatus]);

  const value = useMemo<LearningContextValue | null>(() => {
    if (!state) return null;
    return {
      state,
      storageStatus,
      storageError,
      lastSavedAt,
      addProject: (project) => {
        const id = uid('project');
        const now = new Date().toISOString();
        setState((current) => current ? {
          ...current,
          projects: [{ ...project, id, progress: project.status === 'completed' ? 100 : 0, requirements: [], tasks: [], notes: [], createdAt: now, updatedAt: now }, ...current.projects],
        } : current);
        return id;
      },
      updateProject: (id, patch) => setState((current) => current ? changeProject(current, id, (project) => ({
        ...project,
        ...patch,
        progress: patch.status === 'completed' ? 100 : patch.progress ?? project.progress,
      })) : current),
      deleteProject: (id) => setState((current) => current ? { ...current, projects: current.projects.filter((project) => project.id !== id) } : current),
      addProjectRequirement: (projectId, requirement) => setState((current) => current ? changeProject(current, projectId, (project) => ({
        ...project,
        requirements: [{ ...requirement, id: uid('project-requirement'), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...project.requirements],
      })) : current),
      updateProjectRequirement: (projectId, requirementId, patch) => setState((current) => current ? changeProject(current, projectId, (project) => ({
        ...project,
        requirements: project.requirements.map((requirement) => requirement.id === requirementId ? {
          ...requirement,
          ...patch,
          progress: patch.status === 'completed' ? 100 : patch.progress ?? requirement.progress,
          updatedAt: new Date().toISOString(),
        } : requirement),
      })) : current),
      deleteProjectRequirement: (projectId, requirementId) => setState((current) => current ? changeProject(current, projectId, (project) => syncProjectTaskProgress({
        ...project,
        requirements: project.requirements.filter((requirement) => requirement.id !== requirementId),
        tasks: project.tasks.filter((task) => task.requirementId !== requirementId),
      })) : current),
      addProjectTask: (projectId, task) => setState((current) => current ? changeProject(current, projectId, (project) => syncProjectTaskProgress({
        ...project,
        tasks: [{
          ...task,
          id: uid('project-task'),
          progress: task.status === 'completed' ? 100 : task.progress,
          completed: task.status === 'completed',
          completedAt: task.status === 'completed' ? new Date().toISOString() : undefined,
        }, ...project.tasks],
      })) : current),
      updateProjectTask: (projectId, taskId, patch) => setState((current) => current ? changeProject(current, projectId, (project) => syncProjectTaskProgress({
        ...project,
        tasks: project.tasks.map((task) => task.id === taskId ? {
          ...task,
          ...patch,
          status: patch.status ?? task.status,
          progress: patch.status === 'completed' ? 100 : patch.progress ?? (patch.status && task.completed ? 0 : task.progress),
          completed: patch.status === 'completed' || (!patch.status && task.completed),
          completedAt: patch.status === 'completed' ? task.completedAt ?? new Date().toISOString() : patch.status ? undefined : task.completedAt,
        } : task),
      })) : current),
      toggleProjectTask: (projectId, taskId) => setState((current) => current ? changeProject(current, projectId, (project) => syncProjectTaskProgress({
        ...project,
        tasks: project.tasks.map((task) => task.id === taskId ? {
          ...task,
          status: task.completed ? 'active' : 'completed',
          progress: task.completed ? 0 : 100,
          completed: !task.completed,
          completedAt: task.completed ? undefined : new Date().toISOString(),
        } : task),
      })) : current),
      deleteProjectTask: (projectId, taskId) => setState((current) => current ? changeProject(current, projectId, (project) => syncProjectTaskProgress({
        ...project,
        tasks: project.tasks.filter((task) => task.id !== taskId),
      })) : current),
      addProjectNote: (projectId, note) => setState((current) => current ? changeProject(current, projectId, (project) => ({
        ...project,
        notes: [{ ...note, id: uid('project-note'), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...project.notes],
      })) : current),
      updateProjectNote: (projectId, noteId, patch) => setState((current) => current ? changeProject(current, projectId, (project) => ({
        ...project,
        notes: project.notes.map((note) => note.id === noteId ? { ...note, ...patch, updatedAt: new Date().toISOString() } : note),
      })) : current),
      deleteProjectNote: (projectId, noteId) => setState((current) => current ? changeProject(current, projectId, (project) => ({
        ...project,
        notes: project.notes.filter((note) => note.id !== noteId),
      })) : current),
      addSource: (source) => {
        const id = uid('source');
        setState((current) => current ? {
          ...current,
          sources: [{
            ...source,
            id,
            readingMode: source.readingMode ?? 'external',
            cover: source.cover ?? 'article',
            accent: source.accent ?? '#4057d6',
            totalMinutes: source.totalMinutes ?? 20,
            source: source.source ?? '手动添加',
            addedAt: source.addedAt ?? new Date().toISOString(),
            favorite: source.favorite ?? false,
            progress: source.progress ?? 0,
            status: source.status ?? 'inbox',
          }, ...current.sources],
        } : current);
        return id;
      },
      updateSource: (id, patch) => setState((current) => current ? {
        ...current,
        sources: current.sources.map((source) => source.id === id ? { ...source, ...patch } : source),
      } : current),
      deleteSource: (id) => setState((current) => {
        if (!current) return current;
        const noteIds = new Set(current.notes.filter((note) => note.sourceId === id).map((note) => note.id));
        return {
          ...current,
          sources: current.sources.filter((source) => source.id !== id),
          notes: current.notes.filter((note) => note.sourceId !== id),
          articles: current.articles.map((article) => ({ ...article, sourceIds: article.sourceIds.filter((sourceId) => sourceId !== id) })),
          tasks: current.tasks.map((task) => ({ ...task, sourceId: task.sourceId === id ? undefined : task.sourceId })),
          reviewCards: current.reviewCards.filter((card) => card.sourceId !== id && !(card.noteId && noteIds.has(card.noteId))),
          sessions: current.sessions.map((session) => ({ ...session, sourceId: session.sourceId === id ? undefined : session.sourceId })),
        };
      }),
      addNote: (note) => {
        const id = uid('note');
        const now = new Date().toISOString();
        setState((current) => current ? {
          ...current,
          notes: [{ ...note, id, createdAt: now, updatedAt: now }, ...current.notes],
          ...(note.review ? { reviewCards: [reviewCardForNote({ ...note, id, createdAt: now, updatedAt: now }), ...current.reviewCards] } : {}),
        } : current);
        return id;
      },
      updateNote: (id, patch) => setState((current) => current ? {
        ...current,
        notes: current.notes.map((note) => note.id === id ? { ...note, ...patch, updatedAt: new Date().toISOString() } : note),
        reviewCards: current.reviewCards.map((card) => card.noteId === id ? {
          ...card,
          sourceId: patch.sourceId ?? card.sourceId,
          answer: patch.body ? stripMarkdown(patch.body).slice(0, 600) : card.answer,
        } : card),
      } : current),
      deleteNote: (id) => setState((current) => current ? {
        ...current,
        notes: current.notes.filter((note) => note.id !== id),
        articles: current.articles.map((article) => ({ ...article, noteIds: article.noteIds.filter((noteId) => noteId !== id) })),
        reviewCards: current.reviewCards.filter((card) => card.noteId !== id),
      } : current),
      setNoteReview: (id, review) => setState((current) => {
        if (!current) return current;
        const note = current.notes.find((entry) => entry.id === id);
        if (!note) return current;
        const exists = current.reviewCards.some((card) => card.noteId === id);
        return {
          ...current,
          notes: current.notes.map((entry) => entry.id === id ? { ...entry, review } : entry),
          reviewCards: review && !exists
            ? [reviewCardForNote(note), ...current.reviewCards]
            : !review ? current.reviewCards.filter((card) => card.noteId !== id) : current.reviewCards,
        };
      }),
      addArticle: (article) => {
        const id = uid('article');
        const now = new Date().toISOString();
        setState((current) => current ? {
          ...current,
          articles: [{
            ...article, id, createdAt: now, updatedAt: now,
          }, ...current.articles],
        } : current);
        return id;
      },
      updateArticle: (id, patch) => setState((current) => current ? {
        ...current,
        articles: current.articles.map((article) => article.id === id ? {
          ...article,
          ...patch,
          updatedAt: new Date().toISOString(),
          publishedAt: patch.status === 'published' ? article.publishedAt ?? new Date().toISOString() : article.publishedAt,
        } : article),
      } : current),
      deleteArticle: (id) => setState((current) => current ? {
        ...current,
        articles: current.articles.filter((article) => article.id !== id),
        tasks: current.tasks.map((task) => ({ ...task, articleId: task.articleId === id ? undefined : task.articleId })),
        sessions: current.sessions.filter((session) => session.articleId !== id),
      } : current),
      addTask: (task) => setState((current) => current ? { ...current, tasks: [{ ...task, id: uid('task'), completed: false }, ...current.tasks] } : current),
      updateTask: (id, patch) => setState((current) => current ? {
        ...current,
        tasks: current.tasks.map((task) => task.id === id ? { ...task, ...patch } : task),
      } : current),
      toggleTask: (id) => setState((current) => current ? {
        ...current,
        tasks: current.tasks.map((task) => task.id === id ? { ...task, completed: !task.completed, completedAt: !task.completed ? new Date().toISOString() : undefined } : task),
      } : current),
      deleteTask: (id) => setState((current) => current ? { ...current, tasks: current.tasks.filter((task) => task.id !== id) } : current),
      addReviewCard: (card) => setState((current) => current ? {
        ...current,
        reviewCards: [{ ...card, id: uid('card'), due: toLocalDate(), interval: 1, ease: 2.5, repetitions: 0, lapses: 0 }, ...current.reviewCards],
      } : current),
      reviewCard: (id, rating) => setState((current) => current ? {
        ...current,
        reviewCards: current.reviewCards.map((card) => card.id === id ? scheduleCard(card, rating) : card),
      } : current),
      addSession: (session) => setState((current) => current ? {
        ...current,
        sessions: [{ date: toLocalDate(), ...session, id: session.id ?? uid('session') }, ...current.sessions],
      } : current),
      logStudySession: (log) => setState((current) => current ? applyStudyLog(current, log) : current),
      deleteSession: (id) => setState((current) => current ? { ...current, sessions: current.sessions.filter((session) => session.id !== id) } : current),
      updateDailyPlan: (plan) => setState((current) => {
        if (!current) return current;
        const now = new Date().toISOString();
        const exists = current.dailyPlans.some((entry) => entry.date === plan.date);
        return {
          ...current,
          dailyPlans: exists
            ? current.dailyPlans.map((entry) => entry.date === plan.date ? { ...entry, ...plan, updatedAt: now } : entry)
            : [{ ...plan, createdAt: now, updatedAt: now }, ...current.dailyPlans],
        };
      }),
      updateSettings: (patch) => setState((current) => current ? { ...current, settings: { ...current.settings, ...patch } } : current),
      replaceState: setState,
      resetState: () => setState(createSeedState()),
      clearLearningData: () => {
        const current = stateRef.current;
        if (!current || !dbRef.current) return Promise.reject(new Error('数据库尚未准备好'));
        const snapshot = createEmptyLearningState(current.settings);
        setStorageStatus('saving');
        setStorageError(null);
        const result = saveQueueRef.current.then(async () => {
          const db = dbRef.current;
          if (!db) throw new Error('数据库尚未准备好');
          writeState(db, snapshot);
          await persistDatabase(db);
          persistedStateRef.current = snapshot;
          stateRef.current = snapshot;
          setState(snapshot);
          setStorageStatus('saved');
          setLastSavedAt(new Date().toISOString());
        });
        saveQueueRef.current = result.catch((error: unknown) => {
          setStorageStatus('error');
          setStorageError(error instanceof Error ? error.message : 'SQLite 数据保存失败');
        });
        return result;
      },
      exportDatabase: () => {
        if (!dbRef.current) throw new Error('数据库尚未准备好');
        return exportDatabaseBytes(dbRef.current);
      },
    };
  }, [state, storageStatus, storageError, lastSavedAt]);

  if (!state || !value) {
    if (storageStatus === 'error') return <div className="database-state" role="alert"><strong>无法打开学习数据库</strong><p>{storageError}</p><button onClick={() => window.location.reload()}>重新加载</button></div>;
    return <div className="database-state" role="status"><span className="database-loading" /><strong>正在打开 SQLite 学习数据库…</strong><span>首次启动会创建一套新的学习数据结构。</span></div>;
  }

  return <LearningContext.Provider value={value}>
    {children}
    {storageStatus === 'error' && <div className="storage-error" role="alert"><strong>数据保存失败</strong><span>{storageError}</span><button onClick={() => window.location.reload()}>重新加载</button></div>}
  </LearningContext.Provider>;
}

export function useLearning() {
  const context = useContext(LearningContext);
  if (!context) throw new Error('useLearning must be used inside LearningProvider');
  return context;
}
