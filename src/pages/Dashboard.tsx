import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, BookOpen, CalendarDays, Check, CheckCircle2, ChevronRight, CirclePlay, Clock3,
  FilePenLine, Focus, Layers3, NotebookPen, Pause, Play, Plus, RotateCcw, Sparkles, Target,
} from 'lucide-react';
import { Avatar, Button, ContentCover, DailyLog, DailyLogEmpty, IconButton, PageHeader, ProgressBar, Tag } from '../components';
import { dueCards } from '../scheduler';
import { useLearning } from '../store';
import type { PageProps } from '../types';
import { formatDate, formatDuration, greeting, stripMarkdown, toLocalDate } from '../utils';

export default function Dashboard({ navigate, openTaskModal, openSessionModal, openNoteEditor, openArticleEditor, notify }: PageProps) {
  const { state, toggleTask, addSession, deleteSession } = useLearning();
  const today = toLocalDate();
  const todaySessions = state.sessions.filter((session) => session.date === today);
  const todayMinutes = todaySessions.reduce((sum, session) => sum + session.minutes, 0);
  const goalPercent = Math.min(100, Math.round(todayMinutes / state.settings.dailyGoal * 100));
  const goalReached = todayMinutes >= state.settings.dailyGoal;
  const due = dueCards(state.reviewCards);
  const todayTasks = state.tasks.filter((task) => task.due <= today && !task.completed).slice(0, 5);
  const completedTasks = state.tasks.filter((task) => task.due === today && task.completed).length;
  const plan = state.dailyPlans.find((entry) => entry.date === today);
  const currentBooks = state.sources.filter((source) => source.type === 'book' && source.status !== 'archived' && source.status !== 'completed').sort((a, b) => (b.lastReadAt ?? '').localeCompare(a.lastReadAt ?? '')).slice(0, 3);
  const drafts = state.articles.filter((article) => article.status === 'draft' || article.status === 'editing').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
  const recentNotes = [...state.notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  const [remaining, setRemaining] = useState(state.settings.focusMinutes * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (running && remaining === 0) {
      setRunning(false);
      addSession({ minutes: state.settings.focusMinutes, kind: '专注' });
      notify(`完成 ${state.settings.focusMinutes} 分钟专注`, 'success');
    }
  }, [remaining, running, addSession, state.settings.focusMinutes, notify]);

  const toggleFocus = () => {
    if (remaining === 0) setRemaining(state.settings.focusMinutes * 60);
    setRunning((value) => !value);
  };
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  return <div className="page dashboard-page">
    <PageHeader title={`${greeting()}，${state.settings.name}`} description="读一点，记下来，写出来，再回顾。每次记录都会推进今天的进度和目标。" actions={<><Button icon={CalendarDays} onClick={() => navigate('schedule')}>安排今天</Button><Button icon={NotebookPen} onClick={() => openNoteEditor()}>记笔记</Button><Button variant="primary" icon={Clock3} onClick={() => openSessionModal()}>记录学习</Button></>} />

    <section className="today-hero">
      <div className="today-intention"><div className="panel-heading"><span><Target size={17} />今日重点</span><button onClick={() => navigate('schedule')}>编辑 <ArrowRight size={13} /></button></div><h2>{plan?.intention || '给今天设一个清楚的小目标'}</h2><p>{plan?.intention ? '完成这一件事，就已经让今天向前推进。' : '在每日安排中写下今天最重要的一件事。'}</p><div className="intention-progress"><ProgressBar value={goalPercent} /><span>{formatDuration(todayMinutes)} / {formatDuration(plan?.targetMinutes ?? state.settings.dailyGoal)}</span></div></div>
      <div className="today-focus" id="focus-card"><div className="panel-heading"><span><Focus size={17} />专注时刻</span><IconButton label="重置计时器" icon={RotateCcw} onClick={() => { setRunning(false); setRemaining(state.settings.focusMinutes * 60); }} /></div><div className={`timer-ring ${running ? 'running' : ''}`}><svg viewBox="0 0 104 104" aria-hidden="true"><circle className="timer-track" cx="52" cy="52" r={radius} /><circle className="timer-value" cx="52" cy="52" r={radius} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - remaining / (state.settings.focusMinutes * 60))} /></svg><div><strong>{String(Math.floor(remaining / 60)).padStart(2, '0')}:{String(remaining % 60).padStart(2, '0')}</strong><span>{running ? '保持专注' : remaining === state.settings.focusMinutes * 60 ? '准备开始' : '已暂停'}</span></div></div><Button variant={running ? 'secondary' : 'primary'} icon={running ? Pause : Play} onClick={toggleFocus}>{running ? '暂停计时' : '开始专注'}</Button></div>
    </section>

    <section className="metric-row" aria-label="今日概览">
      <div className="metric-item"><div className="metric-icon metric-blue"><Clock3 size={19} /></div><div><strong>{formatDuration(todayMinutes)}</strong><span>今日投入 / 目标 {formatDuration(state.settings.dailyGoal)}</span></div><ProgressBar value={goalPercent} /></div>
      <button className="metric-item metric-clickable" onClick={() => navigate('schedule')}><div className="metric-icon metric-green"><CheckCircle2 size={19} /></div><div><strong>{completedTasks}<small> 项</small></strong><span>今天已经完成</span></div><ChevronRight size={18} /></button>
      <button className="metric-item metric-clickable" onClick={() => navigate('notes')}><div className="metric-icon metric-violet"><NotebookPen size={19} /></div><div><strong>{state.notes.filter((note) => note.updatedAt.slice(0, 10) === today).length}<small> 篇</small></strong><span>今天更新的笔记</span></div><ChevronRight size={18} /></button>
      <button className="metric-item metric-clickable" onClick={() => navigate('review')}><div className="metric-icon metric-amber"><Layers3 size={19} /></div><div><strong>{due.length}<small> 张</small></strong><span>今天待回顾</span></div><ChevronRight size={18} /></button>
    </section>

    <section className="daily-log-panel">
      <div className="section-heading">
        <div><h2>今日记录</h2><span>{todaySessions.length ? `${todaySessions.length} 条记录，来源进度与任务已同步更新` : '读完或做完一件事，花 30 秒记下来'}</span></div>
        <div className="daily-log-total">{goalReached && <span className="goal-reached"><Check size={12} />今日目标已达成</span>}<strong>{formatDuration(todayMinutes)}</strong><span>/ {formatDuration(plan?.targetMinutes ?? state.settings.dailyGoal)}</span></div>
      </div>
      {todaySessions.length
        ? <DailyLog sessions={todaySessions} sources={state.sources} articles={state.articles} onDelete={(id) => { deleteSession(id); notify('记录已删除', 'success'); }} onOpenSource={(id) => navigate('source', id)} />
        : <DailyLogEmpty hint="还没有今天的记录。记下读了哪些内容、花了多久，整体进度和今日目标会自动推进。" action={<Button size="sm" variant="primary" icon={Plus} onClick={() => openSessionModal()}>记录第一条</Button>} />}
    </section>

    <section className="dashboard-grid">
      <div className="dashboard-main">
        <div className="section-heading"><div><h2>今日安排</h2><span>{todayTasks.length ? `还有 ${todayTasks.length} 项等待完成` : '今天的任务已经处理完'}</span></div><button className="text-button" onClick={() => navigate('schedule')}>全部安排 <ArrowRight size={14} /></button></div>
        <div className="schedule-list">{todayTasks.map((task) => <div className="schedule-item" key={task.id}><button className="task-check" aria-label={`完成${task.title}`} onClick={() => toggleTask(task.id)}><CirclePlay size={15} /></button><div className="schedule-time">{formatDuration(task.estimate, task.estimateUnit)}</div><div className="schedule-content"><strong>{task.title}</strong><span><i className={`priority-dot priority-${task.priority}`} />{task.category}{task.sourceId && <><span>·</span>{state.sources.find((source) => source.id === task.sourceId)?.title}</>}</span></div>{task.sourceId ? <IconButton label="打开来源" icon={ChevronRight} onClick={() => navigate('source', task.sourceId)} /> : task.articleId ? <IconButton label="打开写作" icon={ChevronRight} onClick={() => navigate('writing')} /> : <span className="task-category">{task.category}</span>}</div>)}{!todayTasks.length && <div className="inline-empty"><CalendarDays size={22} /><span>今天还没有待办。留一点时间阅读，或开始一篇草稿。</span><Button size="sm" onClick={() => openTaskModal()}>添加任务</Button></div>}</div>
        <button className="add-schedule" onClick={() => openTaskModal()}><span>＋</span>添加今天的学习任务</button>

        <div className="section-heading notes-heading"><div><h2>正在读的书</h2><span>原文在别处，理解留在这里</span></div><button className="text-button" onClick={() => navigate('sources')}>打开书架 <ArrowRight size={14} /></button></div>
        <div className="dashboard-books">{currentBooks.map((source) => <button className="dashboard-book" key={source.id} onClick={() => navigate('source', source.id)}><ContentCover item={source} small /><div><strong>{source.title}</strong><span>{source.currentLocation ?? source.author}</span><ProgressBar value={source.progress} /></div><ChevronRight size={16} /></button>)}{!currentBooks.length && <div className="inline-empty"><BookOpen size={22} /><span>还没有正在读的书。</span><Button size="sm" onClick={() => navigate('sources')}>去书架添加</Button></div>}</div>

        <div className="section-heading notes-heading"><div><h2>写作中的文章</h2><span>把最近的笔记变成作品</span></div><button className="text-button" onClick={() => navigate('writing')}>写作区 <ArrowRight size={14} /></button></div>
        <div className="dashboard-drafts">{drafts.map((article) => <button key={article.id} onClick={() => openArticleEditor(article)}><span className="draft-icon"><FilePenLine size={16} /></span><div><strong>{article.title}</strong><span>{formatDate(article.updatedAt, { month: 'numeric', day: 'numeric' })}更新 · {article.noteIds.length} 条素材</span></div><ArrowRight size={15} /></button>)}{!drafts.length && <button className="draft-empty" onClick={() => openArticleEditor()}><Plus size={17} />开始一篇新文章</button>}</div>
      </div>

      <aside className="dashboard-side">
        <div className="review-callout"><div className="review-callout-icon"><Sparkles size={20} /></div><div><span>记忆保鲜</span><h3>{due.length ? `${due.length} 张卡片等你回顾` : '今日回顾已完成'}</h3><p>{due.length ? '花几分钟主动回忆，比反复浏览更有效。' : '保持节奏，新知识会按计划回来。'}</p></div><Button variant="primary" icon={CirclePlay} onClick={() => navigate('review')}>{due.length ? '开始回顾' : '查看卡片'}</Button></div>

        <div className="side-section"><div className="section-heading"><h2>最近笔记</h2><button className="text-button" onClick={() => navigate('notes')}>全部 <ArrowRight size={13} /></button></div><div className="recent-note-list">{recentNotes.map((note) => <button key={note.id} onClick={() => openNoteEditor(note)}><div><strong>{note.title}</strong><span>{formatDate(note.updatedAt, { month: 'numeric', day: 'numeric' })}</span></div><p>{stripMarkdown(note.body).slice(0, 82)}</p><div>{note.tags.slice(0, 2).map((tag) => <Tag key={tag}>{tag}</Tag>)}</div></button>)}{!recentNotes.length && <div className="inline-empty"><NotebookPen size={22} /><span>还没有笔记。</span></div>}</div></div>

        <div className="daily-quote"><Avatar name={state.settings.name} size="sm" /><p>笔记不必完美。能连接来源、留下判断，并在写作时重新使用，就有价值。</p></div>
      </aside>
    </section>
  </div>;
}
