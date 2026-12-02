import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight, BarChart3, BookOpen, BookOpenText, CalendarCheck2, ChevronRight, Clock3, Command, FilePenLine,
  FileText, FolderKanban, Focus, GraduationCap, Home, Layers3, Menu, Moon, NotebookPen,
  Plus, Search, Settings2, Sparkles, Sun, X, type LucideIcon,
} from 'lucide-react';
import { Avatar, Button, IconButton, Modal, ProgressBar, Toast } from './components';
import { dueCards } from './scheduler';
import { useLearning } from './store';
import type { Article, Note, NoteLocator, PageProps, SourceType, ViewId } from './types';
import { formatDate, formatDuration, toLocalDate } from './utils';
import Dashboard from './pages/Dashboard';
import Sources from './pages/Sources';
import SourceWorkspace from './pages/SourceWorkspace';
import Notes from './pages/Notes';
import Writing from './pages/Writing';
import Schedule from './pages/Schedule';
import Projects from './pages/Projects';
import Review from './pages/Review';
import Reports from './pages/Reports';
import Reading from './pages/Reading';
import Settings from './pages/Settings';
import NoteEditorPage from './pages/NoteEditorPage';
import ArticleEditorPage from './pages/ArticleEditorPage';
import SourceContentEditorPage from './pages/SourceContentEditorPage';
import { QuickAddModal, SessionModal, TaskModal } from './overlays';

const primaryNav: { id: ViewId; label: string; icon: LucideIcon }[] = [
  { id: 'dashboard', label: '今日', icon: Home },
  { id: 'sources', label: '学习', icon: BookOpen },
  { id: 'projects', label: '项目', icon: FolderKanban },
  { id: 'reports', label: '报告', icon: BarChart3 },
  { id: 'reading', label: '阅览', icon: BookOpenText },
];

const learningNav: { id: ViewId; label: string; icon: LucideIcon }[] = [
  { id: 'sources', label: '书架', icon: BookOpen },
  { id: 'notes', label: '笔记', icon: NotebookPen },
  { id: 'writing', label: '写作', icon: FilePenLine },
  { id: 'schedule', label: '计划', icon: CalendarCheck2 },
  { id: 'review', label: '回顾', icon: Layers3 },
];

const learningViews: ViewId[] = ['sources', 'source', 'notes', 'writing', 'schedule', 'review', 'note-editor', 'article-editor', 'content-editor'];
const validViews: ViewId[] = ['dashboard', 'sources', 'source', 'notes', 'writing', 'schedule', 'review', 'projects', 'reports', 'reading', 'settings', 'note-editor', 'article-editor', 'content-editor'];
const pageLabels: Record<ViewId, string> = {
  dashboard: '今日', sources: '书架', source: '书籍主页', notes: '笔记', writing: '写作',
  schedule: '每日安排', review: '回顾', projects: '项目', reports: '报告', reading: '阅览', settings: '设置与数据',
  'note-editor': '编辑笔记', 'article-editor': '编辑文章', 'content-editor': '编辑原文',
};

function parseRoute() {
  const [path, query = ''] = window.location.hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/');
  let itemId = parts[1] ?? '';
  try { itemId = decodeURIComponent(itemId); } catch { /* Keep malformed deep links from breaking navigation. */ }
  return { view: validViews.includes(parts[0] as ViewId) ? parts[0] as ViewId : 'dashboard', itemId, params: new URLSearchParams(query) };
}

export default function App() {
  const { state, storageStatus, updateSettings } = useLearning();
  const [route, setRoute] = useState(parseRoute);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [taskModal, setTaskModal] = useState<{ open: boolean; sourceId?: string }>({ open: false });
  const [sessionModal, setSessionModal] = useState<{ open: boolean; sourceId?: string; date?: string }>({ open: false });
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string; tone: 'success' | 'info' | 'error' } | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'info' | 'error' = 'info') => setToast({ id: Date.now(), message, tone }), []);
  const navigate = useCallback((view: ViewId, itemId?: string) => {
    window.location.hash = `/${view}${itemId ? `/${encodeURIComponent(itemId)}` : ''}`;
    setRoute({ view, itemId: itemId ?? '', params: new URLSearchParams() });
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const navigateEditor = useCallback((view: ViewId, itemId: string, values: Record<string, string | undefined>, returnTo?: string) => {
    const params = new URLSearchParams();
    Object.entries(values).forEach(([key, value]) => { if (value) params.set(key, value); });
    if (returnTo) params.set('returnTo', returnTo);
    const query = params.toString();
    window.location.hash = `/${view}/${encodeURIComponent(itemId)}${query ? `?${query}` : ''}`;
    setRoute(parseRoute());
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
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'n') { event.preventDefault(); navigate('note-editor', 'new'); }
      if (event.key === '/' && !editing) { event.preventDefault(); setCommandOpen(true); }
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  const dueCount = dueCards(state.reviewCards).length;
  const todayMinutes = state.sessions.filter((session) => session.date === toLocalDate()).reduce((sum, session) => sum + session.minutes, 0);
  const learningActive = learningViews.includes(route.view);
  const editorMode = ['note-editor', 'article-editor', 'content-editor'].includes(route.view);
  const pageTitle = pageLabels[route.view];
  const currentReturnTo = editorMode ? undefined : route.itemId ? `${route.view}/${route.itemId}` : route.view;

  const openNoteEditor = useCallback((note?: Note, sourceId?: string, quote?: string, locator?: NoteLocator) => {
    navigateEditor('note-editor', note?.id ?? 'new', {
      sourceId: note?.sourceId ?? sourceId,
      quote: note ? undefined : quote,
      chapter: note ? undefined : locator?.chapter,
      page: note ? undefined : locator?.page,
      time: note ? undefined : locator?.time,
    }, currentReturnTo);
  }, [currentReturnTo, navigateEditor]);

  const openArticleEditor = useCallback((article?: Article, sourceId?: string, noteId?: string) => {
    navigateEditor('article-editor', article?.id ?? 'new', {
      sourceId: article?.sourceIds[0] ?? sourceId,
      noteId: article ? undefined : noteId,
    }, currentReturnTo);
  }, [currentReturnTo, navigateEditor]);

  const openContentEditor = useCallback((sourceId: string) => {
    navigateEditor('content-editor', sourceId, {}, currentReturnTo ?? `source/${sourceId}`);
  }, [currentReturnTo, navigateEditor]);

  const closeEditor = useCallback((fallbackView: ViewId, fallbackId?: string) => {
    const returnTo = route.params.get('returnTo');
    if (returnTo && /^[a-z-]+(?:\/[^/]+)?$/.test(returnTo)) {
      window.location.hash = `/${returnTo}`;
      setRoute(parseRoute());
    } else navigate(fallbackView, fallbackId);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [navigate, route.params]);

  const pageProps: PageProps = {
    navigate,
    selectedSourceId: route.itemId,
    selectedProjectId: route.view === 'projects' ? route.itemId : undefined,
    selectedReadingId: route.view === 'reading' ? route.itemId : undefined,
    openQuickAdd: () => setQuickAddOpen(true),
    openTaskModal: (sourceId?: string) => setTaskModal({ open: true, sourceId }),
    openSessionModal: (options) => setSessionModal({ open: true, sourceId: options?.sourceId, date: options?.date }),
    openNoteEditor,
    openArticleEditor,
    openContentEditor,
    notify,
  };

  let content: ReactNode;
  switch (route.view) {
    case 'sources': content = <Sources {...pageProps} />; break;
    case 'source': content = <SourceWorkspace {...pageProps} />; break;
    case 'notes': content = <Notes {...pageProps} />; break;
    case 'writing': content = <Writing {...pageProps} />; break;
    case 'schedule': content = <Schedule {...pageProps} />; break;
    case 'review': content = <Review {...pageProps} />; break;
    case 'projects': content = <Projects {...pageProps} />; break;
    case 'reports': content = <Reports {...pageProps} />; break;
    case 'reading': content = <Reading {...pageProps} />; break;
    case 'settings': content = <Settings {...pageProps} />; break;
    case 'note-editor': {
      const sourceId = route.params.get('sourceId') ?? state.notes.find((note) => note.id === route.itemId)?.sourceId;
      content = <NoteEditorPage noteId={route.itemId === 'new' ? undefined : route.itemId} initialSourceId={route.params.get('sourceId') ?? undefined} initialQuote={route.params.get('quote') ?? undefined} initialLocator={{ chapter: route.params.get('chapter') ?? undefined, page: route.params.get('page') ?? undefined, time: route.params.get('time') ?? undefined }} onClose={() => closeEditor(sourceId ? 'source' : 'notes', sourceId)} notify={notify} />;
      break;
    }
    case 'article-editor': {
      const sourceId = route.params.get('sourceId') ?? state.articles.find((article) => article.id === route.itemId)?.sourceIds[0];
      content = <ArticleEditorPage articleId={route.itemId === 'new' ? undefined : route.itemId} initialSourceId={route.params.get('sourceId') ?? undefined} initialNoteId={route.params.get('noteId') ?? undefined} onClose={() => closeEditor(sourceId ? 'source' : 'writing', sourceId)} notify={notify} />;
      break;
    }
    case 'content-editor': content = <SourceContentEditorPage sourceId={route.itemId} onClose={() => closeEditor('source', route.itemId)} notify={notify} />; break;
    default: content = <Dashboard {...pageProps} />;
  }

  return <div className={`app-shell ${route.view === 'source' ? 'source-mode' : ''} ${editorMode ? 'editor-mode' : ''}`}>
    <a className="skip-link" href="#main-content">跳到主要内容</a>
    {mobileNavOpen && <button className="nav-backdrop" aria-label="关闭导航" onClick={() => setMobileNavOpen(false)} />}
    <aside className={`sidebar ${mobileNavOpen ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark"><span /><span /><span /></div><div><strong>知屿工作台</strong><small>阅读 · 笔记 · 写作</small></div><IconButton label="关闭导航" icon={X} className="mobile-close" onClick={() => setMobileNavOpen(false)} /></div>
      <button className="sidebar-search" onClick={() => setCommandOpen(true)}><Search size={16} /><span>搜索与快速前往</span><kbd>⌘ K</kbd></button>
      <nav className="sidebar-nav" aria-label="主导航">{primaryNav.map((item) => <button key={item.id} className={route.view === item.id || item.id === 'sources' && learningActive ? 'active' : ''} onClick={() => navigate(item.id)}><item.icon size={18} strokeWidth={1.7} /><span>{item.label}</span>{item.id === 'sources' && dueCount > 0 && <em>{dueCount}</em>}{route.view === item.id && <i />}</button>)}
        {learningActive && <nav className="learning-subnav" aria-label="学习导航">{learningNav.map((item) => <button key={item.id} className={route.view === item.id || item.id === 'sources' && route.view === 'source' ? 'active' : ''} onClick={() => navigate(item.id)}><item.icon size={14} /><span>{item.label}</span>{item.id === 'review' && dueCount > 0 && <em>{dueCount}</em>}</button>)}</nav>}
      </nav>
      <div className="sidebar-bottom">
        <div className="daily-goal"><div><span>今日目标</span><strong>{formatDuration(todayMinutes)} / {formatDuration(state.settings.dailyGoal, state.settings.dailyGoalUnit ?? 'hour')}</strong></div><ProgressBar value={todayMinutes / state.settings.dailyGoal * 100} /><small>{todayMinutes >= state.settings.dailyGoal ? '今天的目标已完成' : `再学 ${formatDuration(state.settings.dailyGoal - todayMinutes, state.settings.dailyGoalUnit ?? 'hour')}就完成`}</small></div>
        <button className={`sidebar-settings ${route.view === 'settings' ? 'active' : ''}`} onClick={() => navigate('settings')}><Settings2 size={17} /><span>设置与数据</span><ChevronRight size={14} /></button>
        <button className="profile" aria-label="打开个人设置" onClick={() => navigate('settings')}><Avatar name={state.settings.name} size="lg" /><div className="profile-copy"><strong>{state.settings.name || '学习者'}</strong><span className="profile-meta"><i />本地工作空间</span></div><ChevronRight className="profile-chevron" size={16} /></button>
      </div>
    </aside>

    <div className="app-content">
      {route.view !== 'source' && !editorMode && <header className="topbar"><div className="topbar-left"><IconButton label="打开导航" icon={Menu} className="mobile-menu" onClick={() => setMobileNavOpen(true)} /><span className="topbar-page">{pageTitle}</span><span className="topbar-date">{formatDate(toLocalDate(), { month: 'long', day: 'numeric', weekday: 'long' })}</span></div><div className="topbar-right"><button className="command-trigger" onClick={() => setCommandOpen(true)}><Search size={15} /><span>搜索书籍、笔记、文章…</span><kbd>⌘ K</kbd></button><span className={`local-badge storage-${storageStatus}`}><i />{storageStatus === 'saving' ? '正在保存到 SQLite' : storageStatus === 'error' ? '数据保存失败' : 'SQLite 已保存在本机'}</span><div className="theme-toggle" role="group" aria-label="主题切换"><IconButton label="切换到浅色主题" icon={Sun} className={state.settings.theme === 'light' ? 'active' : ''} aria-pressed={state.settings.theme === 'light'} onClick={() => updateSettings({ theme: 'light' })} /><IconButton label="切换到深色主题" icon={Moon} className={state.settings.theme === 'dark' ? 'active' : ''} aria-pressed={state.settings.theme === 'dark'} onClick={() => updateSettings({ theme: 'dark' })} /></div>{route.view !== 'projects' && <Button variant="primary" size="sm" icon={Plus} onClick={() => setQuickAddOpen(true)}>添加来源</Button>}</div></header>}
      {learningActive && route.view !== 'source' && !editorMode && <nav className="learning-mobile-nav" aria-label="移动端学习导航">{learningNav.map((item) => <button key={item.id} className={route.view === item.id ? 'active' : ''} onClick={() => navigate(item.id)}><item.icon size={15} />{item.label}{item.id === 'review' && dueCount > 0 && <em>{dueCount}</em>}</button>)}</nav>}
      <main id="main-content">{content}</main>
    </div>

    {!editorMode && <nav className="mobile-bottom-nav" aria-label="移动端导航">{primaryNav.map((item) => <button key={item.id} className={route.view === item.id || item.id === 'sources' && learningActive ? 'active' : ''} onClick={() => navigate(item.id)}><item.icon size={19} /><span>{item.label}</span>{item.id === 'sources' && dueCount > 0 && <i />}</button>)}<button onClick={() => setMobileNavOpen(true)}><Menu size={19} /><span>更多</span></button></nav>}

    {quickAddOpen && <QuickAddModal onClose={() => setQuickAddOpen(false)} onCreated={(id) => { setQuickAddOpen(false); navigate('source', id); }} notify={notify} />}
    {taskModal.open && <TaskModal initialSourceId={taskModal.sourceId} onClose={() => setTaskModal({ open: false })} notify={notify} />}
    {sessionModal.open && <SessionModal initialSourceId={sessionModal.sourceId} initialDate={sessionModal.date} onClose={() => setSessionModal({ open: false })} notify={notify} />}
    {commandOpen && <CommandPalette onClose={() => setCommandOpen(false)} navigate={navigate} openQuickAdd={() => { setCommandOpen(false); setQuickAddOpen(true); }} openTask={() => { setCommandOpen(false); setTaskModal({ open: true }); }} openSession={() => { setCommandOpen(false); setSessionModal({ open: true }); }} openNote={() => { setCommandOpen(false); openNoteEditor(); }} openArticle={() => { setCommandOpen(false); openArticleEditor(); }} />}
    {toast && <Toast key={toast.id} message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />}
  </div>;
}

interface CommandResult { id: string; label: string; meta: string; icon: LucideIcon; action: () => void }

function CommandPalette({ onClose, navigate, openQuickAdd, openTask, openSession, openNote, openArticle }: { onClose: () => void; navigate: (view: ViewId, itemId?: string) => void; openQuickAdd: () => void; openTask: () => void; openSession: () => void; openNote: () => void; openArticle: () => void }) {
  const { state } = useLearning();
  const [query, setQuery] = useState('');
  const results = useMemo<CommandResult[]>(() => {
    const actions: CommandResult[] = [
      ...primaryNav.map((item) => ({ id: `nav-${item.id}`, label: item.label, meta: '主导航', icon: item.icon, action: () => navigate(item.id) })),
      ...learningNav.map((item) => ({ id: `learn-${item.id}`, label: item.label, meta: '学习', icon: item.icon, action: () => navigate(item.id) })),
      { id: 'nav-settings', label: '设置与数据', meta: '页面', icon: Settings2, action: () => navigate('settings') },
      { id: 'action-add', label: '添加书籍或资料', meta: '快捷操作', icon: Plus, action: openQuickAdd },
      { id: 'action-session', label: '记录今天的学习', meta: '快捷操作', icon: Clock3, action: openSession },
      { id: 'action-task', label: '添加每日任务', meta: '快捷操作', icon: CalendarCheck2, action: openTask },
      { id: 'action-note', label: '写一条学习笔记', meta: '快捷操作', icon: NotebookPen, action: openNote },
      { id: 'action-article', label: '开始一篇新文章', meta: '快捷操作', icon: FilePenLine, action: openArticle },
      ...state.sources.map((source) => ({ id: source.id, label: source.title, meta: `${source.author} · ${source.type === 'book' ? '书籍' : '来源'}`, icon: contentIcon(source.type), action: () => navigate('source', source.id) })),
      ...state.notes.map((note) => ({ id: note.id, label: note.title, meta: '笔记', icon: NotebookPen, action: () => navigate('reading', `note:${note.id}`) })),
      ...state.articles.map((article) => ({ id: article.id, label: article.title, meta: '文章', icon: FilePenLine, action: () => navigate('reading', `article:${article.id}`) })),
      ...state.tasks.filter((task) => !task.completed).map((task) => ({ id: task.id, label: task.title, meta: `任务 · ${task.due}`, icon: CalendarCheck2, action: () => navigate('schedule') })),
    ];
    const normalized = query.trim().toLowerCase();
    return (normalized ? actions.filter((result) => `${result.label} ${result.meta}`.toLowerCase().includes(normalized)) : actions).slice(0, 14);
  }, [state.sources, state.notes, state.articles, state.tasks, query, navigate, openQuickAdd, openTask, openSession, openNote, openArticle]);
  const [activeIndex, setActiveIndex] = useState(0);
  useEffect(() => setActiveIndex(0), [query]);
  const run = (result?: CommandResult) => { if (!result) return; result.action(); onClose(); };

  return <Modal title="快速前往" description="搜索书籍、笔记、文章、任务和学习页面。" onClose={onClose}>
    <div className="command-input"><Search size={19} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="输入关键词…" autoFocus onKeyDown={(event) => { if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((index) => Math.min(index + 1, results.length - 1)); } if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((index) => Math.max(index - 1, 0)); } if (event.key === 'Enter') { event.preventDefault(); run(results[activeIndex]); } }} /><kbd>ESC</kbd></div>
    <div className="command-results">{results.map((result, index) => <button key={result.id} className={index === activeIndex ? 'active' : ''} onMouseEnter={() => setActiveIndex(index)} onClick={() => run(result)}><span className="command-result-icon"><result.icon size={17} /></span><div><strong>{result.label}</strong><small>{result.meta}</small></div><ArrowRight size={14} /></button>)}{!results.length && <div className="command-empty"><Search size={25} /><p>没有找到“{query}”</p><span>试试更短的关键词</span></div>}</div>
    <div className="command-footer"><span><kbd>↑</kbd><kbd>↓</kbd>选择</span><span><kbd>↵</kbd>打开</span><span><kbd>ESC</kbd>关闭</span></div>
  </Modal>;
}

function contentIcon(type: SourceType): LucideIcon {
  if (type === 'book') return BookOpen;
  if (type === 'video') return Focus;
  if (type === 'course') return GraduationCap;
  return FileText;
}
