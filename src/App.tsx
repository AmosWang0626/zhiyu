import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight, BarChart3, BookOpen, CalendarCheck2, Check, ChevronRight, Command,
  FileText, Focus, FolderKanban, GraduationCap, Home, Layers3, LibraryBig, Menu, Moon, Network,
  NotebookPen, Plus, Search, Settings2, Sparkles, Sun, X, type LucideIcon,
} from 'lucide-react';
import { Avatar, Button, IconButton, Modal, ProgressBar, Toast } from './components';
import { dueCards } from './scheduler';
import { useLearning } from './store';
import type { Note, PageProps, ViewId } from './types';
import { formatDate, formatDuration, toLocalDate } from './utils';
import Dashboard from './pages/Dashboard';
import Library from './pages/Library';
import Reader from './pages/Reader';
import Tasks from './pages/Tasks';
import Notes from './pages/Notes';
import Projects from './pages/Projects';
import Knowledge from './pages/Knowledge';
import Review from './pages/Review';
import Insights from './pages/Insights';
import Settings from './pages/Settings';
import { NoteEditorModal, QuickAddModal, TaskModal } from './overlays';

const navGroups: { label: string; items: { id: ViewId; label: string; icon: LucideIcon }[] }[] = [
  { label: '工作空间', items: [
    { id: 'dashboard', label: '今日概览', icon: Home },
    { id: 'projects', label: '项目', icon: FolderKanban },
  ] },
  { label: '学习空间', items: [
    { id: 'library', label: '内容库', icon: LibraryBig },
    { id: 'tasks', label: '学习待办', icon: CalendarCheck2 },
    { id: 'notes', label: '学习笔记', icon: NotebookPen },
    { id: 'knowledge', label: '知识关联', icon: Network },
  ] },
  { label: '长期成长', items: [
    { id: 'review', label: '间隔复习', icon: Layers3 },
    { id: 'insights', label: '学习报告', icon: BarChart3 },
  ] },
];

function parseRoute() {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/');
  const valid: ViewId[] = ['dashboard', 'projects', 'library', 'reader', 'tasks', 'notes', 'knowledge', 'review', 'insights', 'settings'];
  return { view: valid.includes(parts[0] as ViewId) ? parts[0] as ViewId : 'dashboard', itemId: parts[1] ?? '' };
}

export default function App() {
  const { state, storageStatus, updateSettings } = useLearning();
  const [route, setRoute] = useState(parseRoute);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [taskModal, setTaskModal] = useState<{ open: boolean; itemId?: string }>({ open: false });
  const [noteModal, setNoteModal] = useState<{ open: boolean; note?: Note; itemId?: string; quote?: string }>({ open: false });
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string; tone: 'success' | 'info' | 'error' } | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'info' | 'error' = 'info') => setToast({ id: Date.now(), message, tone }), []);
  const navigate = useCallback((view: ViewId, itemId?: string) => {
    window.location.hash = `/${view}${itemId ? `/${encodeURIComponent(itemId)}` : ''}`;
    setRoute({ view, itemId: itemId ?? '' });
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    const onHashChange = () => { setRoute(parseRoute()); window.scrollTo({ top: 0, behavior: 'instant' }); };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const editing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setCommandOpen((value) => !value); }
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'a') { event.preventDefault(); setQuickAddOpen(true); }
      if (event.key === '/' && !editing) { event.preventDefault(); setCommandOpen(true); }
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const dueCount = dueCards(state.reviewCards).length;
  const todayMinutes = state.sessions.filter((session) => session.date === toLocalDate()).reduce((sum, session) => sum + session.minutes, 0);
  const pageTitle = route.view === 'reader' ? '阅读与学习' : navGroups.flatMap((group) => group.items).find((item) => item.id === route.view)?.label ?? '设置';
  const pageProps: PageProps = {
    navigate,
    selectedItemId: route.itemId,
    openQuickAdd: () => setQuickAddOpen(true),
    openTaskModal: (itemId?: string) => setTaskModal({ open: true, itemId }),
    openNoteEditor: (note?: Note, itemId?: string, quote?: string) => setNoteModal({ open: true, note, itemId, quote }),
    notify,
  };

  let content: ReactNode;
  switch (route.view) {
    case 'projects': content = <Projects {...pageProps} />; break;
    case 'library': content = <Library {...pageProps} />; break;
    case 'reader': content = <Reader {...pageProps} />; break;
    case 'tasks': content = <Tasks {...pageProps} />; break;
    case 'notes': content = <Notes {...pageProps} />; break;
    case 'knowledge': content = <Knowledge {...pageProps} />; break;
    case 'review': content = <Review {...pageProps} />; break;
    case 'insights': content = <Insights {...pageProps} />; break;
    case 'settings': content = <Settings {...pageProps} />; break;
    default: content = <Dashboard {...pageProps} />;
  }

  return <div className={`app-shell ${route.view === 'reader' ? 'reader-mode' : ''}`}>
    <a className="skip-link" href="#main-content">跳到主要内容</a>
    {mobileNavOpen && <button className="nav-backdrop" aria-label="关闭导航" onClick={() => setMobileNavOpen(false)} />}
    <aside className={`sidebar ${mobileNavOpen ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark"><span /><span /><span /></div><div><strong>知屿工作台</strong><small>学习与项目管理</small></div><IconButton label="关闭导航" icon={X} className="mobile-close" onClick={() => setMobileNavOpen(false)} /></div>
      <button className="sidebar-search" onClick={() => setCommandOpen(true)}><Search size={16} /><span>搜索与快速前往</span><kbd>⌘ K</kbd></button>
      <nav className="sidebar-nav" aria-label="主导航">{navGroups.map((group) => <div className="nav-group" key={group.label}><span className="nav-group-label">{group.label}</span>{group.items.map((item) => <button key={item.id} className={route.view === item.id || route.view === 'reader' && item.id === 'library' ? 'active' : ''} onClick={() => navigate(item.id)}><item.icon size={18} strokeWidth={1.7} /><span>{item.label}</span>{item.id === 'review' && dueCount > 0 && <em>{dueCount}</em>}{route.view === item.id && <i />}</button>)}</div>)}</nav>
      <div className="sidebar-bottom">
        <div className="daily-goal"><div><span>今日目标</span><strong>{formatDuration(todayMinutes)} / {formatDuration(state.settings.dailyGoal, state.settings.dailyGoalUnit)}</strong></div><ProgressBar value={todayMinutes / state.settings.dailyGoal * 100} /><small>{todayMinutes >= state.settings.dailyGoal ? '今天的目标已完成' : `再学 ${formatDuration(state.settings.dailyGoal - todayMinutes, state.settings.dailyGoalUnit)}就完成`}</small></div>
        <button className={`sidebar-settings ${route.view === 'settings' ? 'active' : ''}`} onClick={() => navigate('settings')}><Settings2 size={17} /><span>设置与数据</span><ChevronRight size={14} /></button>
        <button className="profile" aria-label="打开个人设置" onClick={() => navigate('settings')}><Avatar name={state.settings.name} size="lg" /><div className="profile-copy"><strong>{state.settings.name || '学习者'}</strong><span className="profile-meta"><i />本地工作空间</span></div><ChevronRight className="profile-chevron" size={16} /></button>
      </div>
    </aside>

    <div className="app-content">
      {route.view !== 'reader' && <header className="topbar"><div className="topbar-left"><IconButton label="打开导航" icon={Menu} className="mobile-menu" onClick={() => setMobileNavOpen(true)} /><span className="topbar-page">{pageTitle}</span><span className="topbar-date">{formatDate(toLocalDate(), { month: 'long', day: 'numeric', weekday: 'long' })}</span></div><div className="topbar-right"><button className="command-trigger" onClick={() => setCommandOpen(true)}><Search size={15} /><span>搜索内容、笔记、任务…</span><kbd>⌘ K</kbd></button><span className={`local-badge storage-${storageStatus}`}><i />{storageStatus === 'saving' ? '正在保存到 SQLite' : storageStatus === 'error' ? '数据保存失败' : 'SQLite 已保存在本机'}</span><div className="theme-toggle" role="group" aria-label="主题切换"><IconButton label="切换到浅色主题" icon={Sun} className={state.settings.theme === 'light' ? 'active' : ''} aria-pressed={state.settings.theme === 'light'} onClick={() => updateSettings({ theme: 'light' })} /><IconButton label="切换到深色主题" icon={Moon} className={state.settings.theme === 'dark' ? 'active' : ''} aria-pressed={state.settings.theme === 'dark'} onClick={() => updateSettings({ theme: 'dark' })} /></div>{route.view !== 'projects' && <Button variant="primary" size="sm" icon={Plus} onClick={() => setQuickAddOpen(true)}>添加内容</Button>}</div></header>}
      <main id="main-content">{content}</main>
    </div>

    <nav className="mobile-bottom-nav" aria-label="移动端导航">{[{ id: 'dashboard' as ViewId, label: '今日', icon: Home }, { id: 'projects' as ViewId, label: '项目', icon: FolderKanban }, { id: 'library' as ViewId, label: '内容', icon: LibraryBig }, { id: 'notes' as ViewId, label: '笔记', icon: NotebookPen }, { id: 'review' as ViewId, label: '复习', icon: Layers3 }].map((item) => <button key={item.id} className={route.view === item.id ? 'active' : ''} onClick={() => navigate(item.id)}><item.icon size={19} /><span>{item.label}</span>{item.id === 'review' && dueCount > 0 && <i />}</button>)}<button onClick={() => setMobileNavOpen(true)}><Menu size={19} /><span>更多</span></button></nav>

    {quickAddOpen && <QuickAddModal onClose={() => setQuickAddOpen(false)} onCreated={() => { setQuickAddOpen(false); navigate('library'); }} notify={notify} />}
    {taskModal.open && <TaskModal initialItemId={taskModal.itemId} onClose={() => setTaskModal({ open: false })} notify={notify} />}
    {noteModal.open && <NoteEditorModal note={noteModal.note} initialItemId={noteModal.itemId} initialQuote={noteModal.quote} onClose={() => setNoteModal({ open: false })} notify={notify} />}
    {commandOpen && <CommandPalette onClose={() => setCommandOpen(false)} navigate={navigate} openQuickAdd={() => { setCommandOpen(false); setQuickAddOpen(true); }} openTask={() => { setCommandOpen(false); setTaskModal({ open: true }); }} openNote={() => { setCommandOpen(false); setNoteModal({ open: true }); }} />}
    {toast && <Toast key={toast.id} message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />}
  </div>;
}

interface CommandResult { id: string; label: string; meta: string; icon: LucideIcon; action: () => void }

function CommandPalette({ onClose, navigate, openQuickAdd, openTask, openNote }: { onClose: () => void; navigate: (view: ViewId, itemId?: string) => void; openQuickAdd: () => void; openTask: () => void; openNote: () => void }) {
  const { state } = useLearning();
  const [query, setQuery] = useState('');
  const results = useMemo<CommandResult[]>(() => {
    const actions: CommandResult[] = [
      ...navGroups.flatMap((group) => group.items).map((item) => ({ id: `nav-${item.id}`, label: item.label, meta: '页面', icon: item.icon, action: () => navigate(item.id) })),
      { id: 'nav-settings', label: '设置与数据', meta: '页面', icon: Settings2, action: () => navigate('settings') },
      { id: 'action-add', label: '添加学习内容', meta: '快捷操作', icon: Plus, action: openQuickAdd },
      { id: 'action-task', label: '添加学习任务', meta: '快捷操作', icon: CalendarCheck2, action: openTask },
      { id: 'action-note', label: '写一条学习笔记', meta: '快捷操作', icon: NotebookPen, action: openNote },
      ...state.items.map((item) => ({ id: item.id, label: item.title, meta: `${item.author} · 内容`, icon: contentIcon(item.type), action: () => navigate('reader', item.id) })),
      ...state.notes.map((note) => ({ id: note.id, label: note.title, meta: '笔记', icon: NotebookPen, action: () => { navigate('notes'); setTimeout(() => window.dispatchEvent(new CustomEvent('zhiyu-open-note', { detail: note.id })), 50); } })),
      ...state.tasks.filter((task) => !task.completed).map((task) => ({ id: task.id, label: task.title, meta: `任务 · ${task.due}`, icon: CalendarCheck2, action: () => navigate('tasks') })),
    ];
    const normalized = query.trim().toLowerCase();
    return (normalized ? actions.filter((result) => `${result.label} ${result.meta}`.toLowerCase().includes(normalized)) : actions).slice(0, 12);
  }, [state.items, state.notes, state.tasks, query, navigate, openQuickAdd, openTask, openNote]);
  const [activeIndex, setActiveIndex] = useState(0);
  useEffect(() => setActiveIndex(0), [query]);
  const run = (result?: CommandResult) => { if (!result) return; result.action(); onClose(); };

  return <Modal title="快速前往" description="搜索页面、内容、笔记和任务。" onClose={onClose}>
    <div className="command-input"><Search size={19} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="输入关键词…" autoFocus onKeyDown={(event) => { if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((index) => Math.min(index + 1, results.length - 1)); } if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((index) => Math.max(index - 1, 0)); } if (event.key === 'Enter') { event.preventDefault(); run(results[activeIndex]); } }} /><kbd>ESC</kbd></div>
    <div className="command-results">{results.map((result, index) => <button key={result.id} className={index === activeIndex ? 'active' : ''} onMouseEnter={() => setActiveIndex(index)} onClick={() => run(result)}><span className="command-result-icon"><result.icon size={17} /></span><div><strong>{result.label}</strong><small>{result.meta}</small></div><ArrowRight size={14} /></button>)}{!results.length && <div className="command-empty"><Search size={25} /><p>没有找到“{query}”</p><span>试试更短的关键词</span></div>}</div>
    <div className="command-footer"><span><kbd>↑</kbd><kbd>↓</kbd>选择</span><span><kbd>↵</kbd>打开</span><span><kbd>ESC</kbd>关闭</span></div>
  </Modal>;
}

function contentIcon(type: string): LucideIcon {
  if (type === 'book') return BookOpen;
  if (type === 'video') return Focus;
  if (type === 'course') return GraduationCap;
  return FileText;
}
