import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, BookOpen, CalendarDays, Check, ChevronRight, CirclePlay, Clock3,
  Flame, Focus, FolderKanban, Layers3, Lightbulb, Pause, Play, RotateCcw, Sparkles, TimerReset,
} from 'lucide-react';
import { Avatar, Button, ContentCover, IconButton, PageHeader, ProgressBar, Tag } from '../components';
import { dueCards } from '../scheduler';
import { nextProjectTask, projectColorMeta, projectProgress } from '../project-utils';
import { useLearning } from '../store';
import type { PageProps } from '../types';
import { dateOffset, formatDate, formatDuration, greeting, toLocalDate } from '../utils';

export default function Dashboard({ navigate, openQuickAdd, openTaskModal, notify }: PageProps) {
  const { state, toggleTask, addSession } = useLearning();
  const today = toLocalDate();
  const todayMinutes = state.sessions.filter((session) => session.date === today).reduce((sum, session) => sum + session.minutes, 0);
  const goalPercent = Math.min(100, Math.round(todayMinutes / state.settings.dailyGoal * 100));
  const due = dueCards(state.reviewCards);
  const todayTasks = state.tasks.filter((task) => task.due === today);
  const completedTasks = todayTasks.filter((task) => task.completed).length;
  const streak = useMemo(() => {
    let count = 0;
    for (let index = 0; index < 365; index++) {
      const date = dateOffset(-index);
      if (state.sessions.some((session) => session.date === date)) count++;
      else if (index > 0) break;
    }
    return count;
  }, [state.sessions]);
  const currentItem = [...state.items].filter((item) => item.status === 'reading' && item.progress < 100).sort((a, b) => (b.lastReadAt ?? '').localeCompare(a.lastReadAt ?? ''))[0] ?? state.items[0];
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
      notify(`完成 ${state.settings.focusMinutes} 分钟专注，做得很好`, 'success');
    }
  }, [remaining, running, addSession, state.settings.focusMinutes, notify]);

  const week = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = dateOffset(index - 6);
    return {
      date,
      label: formatDate(date, { weekday: 'short' }).replace('周', ''),
      minutes: state.sessions.filter((session) => session.date === date).reduce((sum, session) => sum + session.minutes, 0),
    };
  }), [state.sessions]);
  const weekMax = Math.max(...week.map((day) => day.minutes), state.settings.dailyGoal);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  const toggleFocus = () => {
    if (remaining === 0) setRemaining(state.settings.focusMinutes * 60);
    setRunning((value) => !value);
  };

  return <div className="page dashboard-page">
    <PageHeader title={`${greeting()}，${state.settings.name}`} description="从一个清楚的小目标开始，让今天的学习有迹可循。" actions={<><Button icon={CalendarDays} onClick={() => navigate('tasks')}>查看日程</Button><Button variant="primary" icon={Focus} onClick={() => { if (!running) toggleFocus(); document.getElementById('focus-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>开始专注</Button></>} />

    <section className="dashboard-hero" aria-label="继续学习">
      {currentItem ? <div className="continue-panel">
        <div className="continue-copy">
          <div className="continue-label"><span className="live-dot" />继续上次的学习</div>
          <div className="continue-meta"><span>{currentItem.type === 'book' ? '正在阅读' : '正在学习'}</span><span>{formatDate(currentItem.lastReadAt ?? currentItem.addedAt, { month: 'long', day: 'numeric' })}</span></div>
          <h2>{currentItem.title}</h2>
          <p>{currentItem.author}</p>
          <div className="continue-progress"><ProgressBar value={currentItem.progress} /><span>{currentItem.progress}%</span></div>
          <div className="continue-actions"><Button variant="primary" onClick={() => navigate('reader', currentItem.id)}>继续学习 <ArrowRight size={15} /></Button><span><Clock3 size={14} />预计还需 {formatDuration(Math.max(0, Math.round(currentItem.totalMinutes * (100 - currentItem.progress) / 100)), currentItem.durationUnit)}</span></div>
        </div>
        <div className="continue-art"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><ContentCover item={currentItem} /><span className="art-note">保持好奇<br />持续积累</span></div>
      </div> : <div className="dashboard-empty"><span className="dashboard-empty-icon"><BookOpen size={27} /></span><div><span>从一条资料开始</span><h2>给今天的学习找一个起点</h2><p>收藏文章、书籍或视频，知屿工作台会帮你安排学习、笔记和复习。</p></div><Button variant="primary" onClick={openQuickAdd}>添加学习内容</Button></div>}

      <div className="focus-panel" id="focus-card">
        <div className="panel-heading"><span><Focus size={17} />专注时刻</span><IconButton label="重置计时器" icon={RotateCcw} onClick={() => { setRunning(false); setRemaining(state.settings.focusMinutes * 60); }} /></div>
        <div className={`timer-ring ${running ? 'running' : ''}`}>
          <svg viewBox="0 0 104 104" aria-hidden="true"><circle className="timer-track" cx="52" cy="52" r={radius} /><circle className="timer-value" cx="52" cy="52" r={radius} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - remaining / (state.settings.focusMinutes * 60))} /></svg>
          <div><strong>{String(Math.floor(remaining / 60)).padStart(2, '0')}:{String(remaining % 60).padStart(2, '0')}</strong><span>{running ? '保持专注' : remaining === state.settings.focusMinutes * 60 ? '准备开始' : '已暂停'}</span></div>
        </div>
        <Button variant={running ? 'secondary' : 'primary'} icon={running ? Pause : Play} onClick={toggleFocus}>{running ? '暂停计时' : '开始专注'}</Button>
        <p className="focus-caption">结束后自动记录到学习报告</p>
      </div>
    </section>

    <section className="metric-row" aria-label="今日概览">
      <div className="metric-item"><div className="metric-icon metric-blue"><Clock3 size={19} /></div><div><strong>{formatDuration(todayMinutes)}</strong><span>今日学习 / 目标 {formatDuration(state.settings.dailyGoal, state.settings.dailyGoalUnit)}</span></div><ProgressBar value={goalPercent} /></div>
      <div className="metric-item"><div className="metric-icon metric-green"><Check size={19} /></div><div><strong>{completedTasks}<small> / {todayTasks.length}</small></strong><span>今日任务已完成</span></div><button onClick={() => navigate('tasks')} aria-label="查看今日任务"><ChevronRight size={18} /></button></div>
      <button className="metric-item metric-clickable" onClick={() => navigate('review')}><div className="metric-icon metric-amber"><Layers3 size={19} /></div><div><strong>{due.length}<small> 张</small></strong><span>今日待复习卡片</span></div><ChevronRight size={18} /></button>
    </section>

    <section className="dashboard-grid">
      <div className="dashboard-main">
        <div className="section-heading"><div><h2>今日安排</h2><span>{todayTasks.length ? `还有 ${todayTasks.filter((task) => !task.completed).length} 项等待完成` : '今天没有待办，留点时间探索'}</span></div><button className="text-button" onClick={() => navigate('tasks')}>全部日程 <ArrowRight size={14} /></button></div>
        <div className="schedule-list">
          {todayTasks.slice(0, 4).map((task) => <div className={`schedule-item ${task.completed ? 'completed' : ''}`} key={task.id}>
            <button className="task-check" aria-label={task.completed ? `标记${task.title}为未完成` : `完成${task.title}`} onClick={() => toggleTask(task.id)}>{task.completed && <Check size={13} />}</button>
            <div className="schedule-time">{formatDuration(task.estimate, task.estimateUnit)}</div>
            <div className="schedule-content"><strong>{task.title}</strong><span><i className={`priority-dot priority-${task.priority}`} />{task.category}{task.itemId && <><span>·</span>{state.items.find((item) => item.id === task.itemId)?.title}</>}</span></div>
            {task.itemId ? <IconButton label="打开学习内容" icon={ChevronRight} onClick={() => navigate('reader', task.itemId)} /> : <span className="task-category">{task.category}</span>}
          </div>)}
          {!todayTasks.length && <div className="inline-empty"><CalendarDays size={22} /><span>今天还没有安排。添加一个可以完成的小任务。</span><Button size="sm" onClick={() => openTaskModal()}>添加任务</Button></div>}
        </div>
        <button className="add-schedule" onClick={() => openTaskModal()}><span>＋</span>添加今天的学习任务</button>

        <div className="section-heading notes-heading"><div><h2>最近笔记</h2><span>让想法留下来，也让它继续生长</span></div><button className="text-button" onClick={() => navigate('notes')}>查看笔记 <ArrowRight size={14} /></button></div>
        <div className="recent-notes">
          {state.notes.slice(0, 3).map((note) => <button className={`recent-note note-${note.color}`} key={note.id} onClick={() => navigate('notes')}>
            <div className="note-card-top"><span>{state.items.find((item) => item.id === note.itemId)?.title ?? '独立笔记'}</span><span>{formatDate(note.updatedAt, { month: 'numeric', day: 'numeric' })}</span></div>
            <h3>{note.title}</h3><p>{note.body.replace(/\n/g, ' ').slice(0, 82)}</p><div className="note-tags">{note.tags.slice(0, 2).map((tag) => <Tag key={tag}>{tag}</Tag>)}</div>
          </button>)}
          {!state.notes.length && <div className="inline-empty notes-empty"><span>还没有笔记。学习时随手记下自己的理解。</span><Button size="sm" onClick={() => navigate('notes')}>查看笔记</Button></div>}
        </div>
      </div>

      <aside className="dashboard-side">
        <div className="side-section">
          <div className="section-heading"><h2>本周节奏</h2><span className="week-total">{formatDuration(week.reduce((sum, day) => sum + day.minutes, 0))}</span></div>
          <div className="week-chart" aria-label="最近七天学习时长">
            {week.map((day) => <div className={`week-day ${day.date === today ? 'today' : ''}`} key={day.date}><div className="week-bar-space"><span className="week-bar" style={{ height: `${Math.max(4, day.minutes / weekMax * 100)}%` }} title={`${day.label} ${formatDuration(day.minutes)}`} /></div><small>{day.label}</small></div>)}
          </div>
          <div className="week-legend"><span><i />学习时长</span><span>目标线 {formatDuration(state.settings.dailyGoal, state.settings.dailyGoalUnit)}</span></div>
        </div>

        <ProjectPulse navigate={navigate} />

        <div className="review-callout">
          <div className="review-callout-icon"><Sparkles size={20} /></div>
          <div><span>记忆保鲜</span><h3>{due.length ? `${due.length} 张卡片等你回顾` : '今日复习已完成'}</h3><p>{due.length ? '花几分钟主动回忆，比反复浏览更有效。' : '保持节奏，新知识会按计划回来。'}</p></div>
          <Button variant="primary" icon={CirclePlay} onClick={() => navigate('review')}>{due.length ? '开始复习' : '查看卡片'}</Button>
        </div>

        <div className="side-section library-peek">
          <div className="section-heading"><h2>稍后阅读</h2><button className="text-button" onClick={() => navigate('library')}>内容库 <ArrowRight size={14} /></button></div>
          {state.items.filter((item) => item.status === 'inbox').slice(0, 2).map((item) => <button className="peek-item" key={item.id} onClick={() => navigate('reader', item.id)}><ContentCover item={item} small /><span><strong>{item.title}</strong><small>{formatDuration(item.totalMinutes, item.durationUnit)} · {item.source}</small></span><ChevronRight size={16} /></button>)}
        </div>

        <div className="streak-card"><div className="streak-flame"><Flame size={21} /></div><div><strong>连续学习 {streak} 天</strong><span>{streak ? '稳定的节奏比偶尔的冲刺更有力量' : '今天开始，建立属于自己的学习节奏'}</span></div><Avatar name={state.settings.name} size="sm" /></div>
      </aside>
    </section>
  </div>;
}

function ProjectPulse({ navigate }: { navigate: PageProps['navigate'] }) {
  const { state } = useLearning();
  const projects = state.projects
    .filter((project) => ['planned', 'active', 'paused'].includes(project.status))
    .sort((a, b) => Number(b.priority === 'high') - Number(a.priority === 'high') || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
    .slice(0, 2);
  return <section className="side-section dashboard-projects">
    <div className="section-heading"><h2>项目</h2><button className="text-button" onClick={() => navigate('projects')}>全部项目 <ArrowRight size={14} /></button></div>
    {projects.length ? projects.map((project) => {
      const next = nextProjectTask(project);
      return <button className="project-pulse-item" key={project.id} onClick={() => navigate('projects', project.id)}>
        <span className="project-pulse-mark" style={{ background: projectColorMeta[project.color].color }}><FolderKanban size={15} /></span>
        <span className="project-pulse-copy"><strong>{project.title}</strong><small>{next?.title ?? (project.tasks.length ? '任务已完成' : '还没有项目任务')}</small><span className="project-pulse-progress"><i style={{ width: `${projectProgress(project)}%` }} /></span></span>
        <ChevronRight size={15} />
      </button>;
    }) : <button className="project-pulse-empty" onClick={() => navigate('projects')}><FolderKanban size={20} /><span><strong>还没有进行中的项目</strong><small>创建独立项目，管理目标、任务和记录。</small></span><ChevronRight size={15} /></button>}
  </section>;
}
