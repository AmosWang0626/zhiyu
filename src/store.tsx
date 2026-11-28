import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Database } from 'sql.js';
import { exportDatabaseBytes, getLearningDatabase, persistDatabase, removeLegacyLearningData } from './database';
import { createEmptyLearningState, createSeedState } from './data';
import { scheduleCard, type ReviewRating } from './scheduler';
import { writeState } from './sqlite-state';
import type { LearningItem, LearningState, Note, Project, ProjectNote, ProjectTask, ReviewCard, Settings, StudySession, Task } from './types';
import { stripMarkdown, toLocalDate, uid } from './utils';

export { normalizeLearningState } from './validation';

type NewItem = Omit<LearningItem, 'id' | 'addedAt' | 'favorite' | 'progress' | 'status'> & Partial<Pick<LearningItem, 'id' | 'addedAt' | 'favorite' | 'progress' | 'status'>>;
type NewNote = Omit<Note, 'id' | 'createdAt' | 'updatedAt'>;
type NewTask = Omit<Task, 'id' | 'completed'>;
type NewCard = Omit<ReviewCard, 'id' | 'due' | 'interval' | 'ease' | 'repetitions' | 'lapses'>;
type NewSession = Omit<StudySession, 'id' | 'date'> & Partial<Pick<StudySession, 'id' | 'date'>>;
type NewProject = Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'tasks' | 'notes'>;
type NewProjectTask = Omit<ProjectTask, 'id' | 'completed' | 'completedAt'>;
type NewProjectNote = Omit<ProjectNote, 'id' | 'createdAt' | 'updatedAt'>;
export type StorageStatus = 'loading' | 'saving' | 'saved' | 'error';

interface LearningContextValue {
  state: LearningState;
  storageStatus: StorageStatus;
  storageError: string | null;
  lastSavedAt: string | null;
  addProject: (project: NewProject) => string;
  updateProject: (id: string, patch: Partial<Omit<Project, 'id' | 'tasks' | 'notes'>>) => void;
  deleteProject: (id: string) => void;
  addProjectTask: (projectId: string, task: NewProjectTask) => void;
  updateProjectTask: (projectId: string, taskId: string, patch: Partial<Omit<ProjectTask, 'id'>>) => void;
  toggleProjectTask: (projectId: string, taskId: string) => void;
  deleteProjectTask: (projectId: string, taskId: string) => void;
  addProjectNote: (projectId: string, note: NewProjectNote) => void;
  updateProjectNote: (projectId: string, noteId: string, patch: Partial<Omit<ProjectNote, 'id'>>) => void;
  deleteProjectNote: (projectId: string, noteId: string) => void;
  addItem: (item: NewItem) => string;
  updateItem: (id: string, patch: Partial<LearningItem>) => void;
  deleteItem: (id: string) => void;
  addNote: (note: NewNote) => string;
  updateNote: (id: string, patch: Partial<Note>) => void;
  deleteNote: (id: string) => void;
  setNoteReview: (id: string, review: boolean) => void;
  addTask: (task: NewTask) => string;
  updateTask: (id: string, patch: Partial<Task>) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  addReviewCard: (card: NewCard) => void;
  reviewCard: (id: string, rating: ReviewRating) => void;
  addSession: (session: NewSession) => void;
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
          projects: [{ ...project, id, tasks: [], notes: [], createdAt: now, updatedAt: now }, ...current.projects],
        } : current);
        return id;
      },
      updateProject: (id, patch) => setState((current) => current ? changeProject(current, id, (project) => ({ ...project, ...patch })) : current),
      deleteProject: (id) => setState((current) => current ? { ...current, projects: current.projects.filter((project) => project.id !== id) } : current),
      addProjectTask: (projectId, task) => setState((current) => current ? changeProject(current, projectId, (project) => ({
        ...project,
        tasks: [{ ...task, id: uid('project-task'), completed: false }, ...project.tasks],
      })) : current),
      updateProjectTask: (projectId, taskId, patch) => setState((current) => current ? changeProject(current, projectId, (project) => ({
        ...project,
        tasks: project.tasks.map((task) => task.id === taskId ? { ...task, ...patch } : task),
      })) : current),
      toggleProjectTask: (projectId, taskId) => setState((current) => current ? changeProject(current, projectId, (project) => ({
        ...project,
        tasks: project.tasks.map((task) => task.id === taskId ? { ...task, completed: !task.completed, completedAt: !task.completed ? new Date().toISOString() : undefined } : task),
      })) : current),
      deleteProjectTask: (projectId, taskId) => setState((current) => current ? changeProject(current, projectId, (project) => ({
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
      addItem: (item) => {
        const id = uid('item');
        setState((current) => current ? ({
          ...current,
          items: [{
            ...item,
            id,
            cover: item.cover ?? 'article',
            accent: item.accent ?? '#4057d6',
            totalMinutes: item.totalMinutes ?? 20,
            source: item.source ?? '手动添加',
            addedAt: item.addedAt ?? new Date().toISOString(),
            favorite: item.favorite ?? false,
            progress: item.progress ?? 0,
            status: item.status ?? 'inbox',
          }, ...current.items],
        }) : current);
        return id;
      },
      updateItem: (id, patch) => setState((current) => current ? ({
        ...current,
        items: current.items.map((item) => item.id === id ? { ...item, ...patch } : item),
      }) : current),
      deleteItem: (id) => setState((current) => current ? ({
        ...current,
        items: current.items.filter((item) => item.id !== id),
        notes: current.notes.filter((note) => note.itemId !== id),
        tasks: current.tasks.filter((task) => task.itemId !== id),
        reviewCards: current.reviewCards.filter((card) => !current.notes.some((note) => note.id === card.noteId && note.itemId === id)),
      }) : current),
      addNote: (note) => {
        const id = uid('note');
        setState((current) => current ? ({
          ...current,
          notes: [{ ...note, id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...current.notes],
          ...(note.review ? {
            reviewCards: [{
              id: uid('card'),
              noteId: id,
              question: `用自己的话解释：${note.title}`,
              answer: stripMarkdown(note.body).slice(0, 600),
              due: toLocalDate(),
              interval: 1,
              ease: 2.5,
              repetitions: 0,
              lapses: 0,
            }, ...current.reviewCards],
          } : {}),
        }) : current);
        return id;
      },
      updateNote: (id, patch) => setState((current) => current ? ({
        ...current,
        notes: current.notes.map((note) => note.id === id ? { ...note, ...patch, updatedAt: new Date().toISOString() } : note),
        reviewCards: current.reviewCards.map((card) => card.noteId === id && patch.body ? { ...card, answer: stripMarkdown(patch.body).slice(0, 600) } : card),
      }) : current),
      deleteNote: (id) => setState((current) => current ? ({
        ...current,
        notes: current.notes.filter((note) => note.id !== id),
        reviewCards: current.reviewCards.filter((card) => card.noteId !== id),
      }) : current),
      setNoteReview: (id, review) => setState((current) => {
        if (!current) return current;
        const note = current.notes.find((entry) => entry.id === id);
        if (!note) return current;
        const exists = current.reviewCards.some((card) => card.noteId === id);
        return {
          ...current,
          notes: current.notes.map((entry) => entry.id === id ? { ...entry, review } : entry),
          reviewCards: review && !exists
            ? [{ id: uid('card'), noteId: id, question: `用自己的话解释：${note.title}`, answer: stripMarkdown(note.body).slice(0, 600), due: toLocalDate(), interval: 1, ease: 2.5, repetitions: 0, lapses: 0 }, ...current.reviewCards]
            : !review ? current.reviewCards.filter((card) => card.noteId !== id) : current.reviewCards,
        };
      }),
      addTask: (task) => {
        const id = uid('task');
        setState((current) => current ? { ...current, tasks: [{ ...task, id, completed: false }, ...current.tasks] } : current);
        return id;
      },
      updateTask: (id, patch) => setState((current) => current ? ({
        ...current,
        tasks: current.tasks.map((task) => task.id === id ? { ...task, ...patch } : task),
      }) : current),
      toggleTask: (id) => setState((current) => current ? ({
        ...current,
        tasks: current.tasks.map((task) => task.id === id ? { ...task, completed: !task.completed, completedAt: !task.completed ? new Date().toISOString() : undefined } : task),
      }) : current),
      deleteTask: (id) => setState((current) => current ? { ...current, tasks: current.tasks.filter((task) => task.id !== id) } : current),
      addReviewCard: (card) => setState((current) => current ? ({
        ...current,
        reviewCards: [{ ...card, id: uid('card'), due: toLocalDate(), interval: 1, ease: 2.5, repetitions: 0, lapses: 0 }, ...current.reviewCards],
      }) : current),
      reviewCard: (id, rating) => setState((current) => current ? ({
        ...current,
        reviewCards: current.reviewCards.map((card) => card.id === id ? scheduleCard(card, rating) : card),
      }) : current),
      addSession: (session) => setState((current) => current ? ({
        ...current,
        sessions: [{ date: toLocalDate(), ...session, id: session.id ?? uid('session') }, ...current.sessions],
      }) : current),
      updateSettings: (patch) => setState((current) => current ? { ...current, settings: { ...current.settings, ...patch } } : current),
      replaceState: (next) => setState(next),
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
          removeLegacyLearningData();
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
    return <div className="database-state" role="status"><span className="database-loading" /><strong>正在打开 SQLite 学习数据库…</strong><p>首次启动会迁移当前浏览器中的旧数据。</p></div>;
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
