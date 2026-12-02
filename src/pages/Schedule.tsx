import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, CalendarDays, Check, CheckCheck, ChevronLeft, ChevronRight, Circle,
  Clock3, FilePenLine, ListChecks, NotebookPen, Plus, Trash2,
} from 'lucide-react';
import { Button, DailyLog, DailyLogEmpty, DurationInput, EmptyState, IconButton, PageHeader, SearchInput, Segmented } from '../components';
import { useLearning } from '../store';
import type { PageProps, TaskCategory } from '../types';
import { dateOffset, durationToMinutes, formatDate, formatDuration, toLocalDate } from '../utils';

type TaskView = 'day' | 'week' | 'all';

export default function Schedule({ navigate, openTaskModal, openSessionModal, notify }: PageProps) {
  const { state, toggleTask, deleteTask, deleteSession, updateDailyPlan } = useLearning();
  const [view, setView] = useState<TaskView>('day');
  const [selectedDate, setSelectedDate] = useState(toLocalDate());
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | TaskCategory>('all');
  const [showCompleted, setShowCompleted] = useState(true);
  const [intention, setIntention] = useState('');
  const [targetMinutes, setTargetMinutes] = useState(60);
  const [reflection, setReflection] = useState('');
  const today = toLocalDate();
  const weekStart = selectedDate;
  const weekEnd = dateOffset(6, new Date(`${selectedDate}T12:00:00`));
  const plan = state.dailyPlans.find((entry) => entry.date === selectedDate);

  useEffect(() => {
    setIntention(plan?.intention ?? '');
    setTargetMinutes(plan?.targetMinutes ?? state.settings.dailyGoal);
    setReflection(plan?.reflection ?? '');
  }, [plan?.date, plan?.intention, plan?.targetMinutes, plan?.reflection, state.settings.dailyGoal]);

  const filtered = useMemo(() => state.tasks.filter((task) => {
    const matchesView = view === 'all' || (view === 'day' ? task.due <= selectedDate : task.due >= weekStart && task.due <= weekEnd);
    const matchesCategory = category === 'all' || task.category === category;
    const matchesQuery = !query || task.title.toLowerCase().includes(query.toLowerCase());
    return matchesView && matchesCategory && matchesQuery && (showCompleted || !task.completed);
  }).sort((a, b) => Number(a.completed) - Number(b.completed) || a.due.localeCompare(b.due) || Number(b.priority === 'high') - Number(a.priority === 'high')), [state.tasks, view, category, query, showCompleted, selectedDate, weekStart, weekEnd]);
  const overdue = filtered.filter((task) => task.due < selectedDate && !task.completed);
  const grouped = {
    overdue,
    today: filtered.filter((task) => task.due === selectedDate),
    upcoming: filtered.filter((task) => task.due > selectedDate),
    completed: filtered.filter((task) => task.completed),
  };
  const scope = view === 'day' ? state.tasks.filter((task) => task.due <= selectedDate) : view === 'week' ? state.tasks.filter((task) => task.due >= weekStart && task.due <= weekEnd) : state.tasks;
  const done = scope.filter((task) => task.completed).length;
  const totalMinutes = filtered.filter((task) => !task.completed).reduce((sum, task) => sum + task.estimate, 0);
  const days = Array.from({ length: 7 }, (_, index) => dateOffset(index - 3, new Date(`${selectedDate}T12:00:00`)));
  const daySessions = state.sessions.filter((session) => session.date === selectedDate);
  const dayMinutes = daySessions.reduce((sum, session) => sum + session.minutes, 0);

  const savePlan = () => {
    updateDailyPlan({ date: selectedDate, intention: intention.trim(), targetMinutes: Math.max(15, targetMinutes), reflection: reflection.trim() || undefined });
    notify('今日重点已保存', 'success');
  };

  return <div className="page schedule-page">
    <PageHeader title="每日安排" description="先确定今天最重要的一件事，再用阅读、笔记、写作和回顾组成可执行的节奏。" actions={<Button variant="primary" icon={Plus} onClick={() => openTaskModal()}>添加任务</Button>} />

    <section className="daily-plan-card">
      <div className="daily-plan-date"><span>{formatDate(selectedDate, { weekday: 'long' })}</span><strong>{formatDate(selectedDate, { month: 'long', day: 'numeric' })}</strong><div className="day-switcher"><IconButton label="前一天" icon={ChevronLeft} onClick={() => setSelectedDate(dateOffset(-1, new Date(`${selectedDate}T12:00:00`)))} /><IconButton label="后一天" icon={ChevronRight} onClick={() => setSelectedDate(dateOffset(1, new Date(`${selectedDate}T12:00:00`)))} /></div></div>
      <div className="daily-plan-main"><label className="field"><span>今天最重要的一件事</span><textarea rows={2} value={intention} onChange={(event) => setIntention(event.target.value)} placeholder="例如：读完一章，并把关键观点写成文章初稿。" /></label><div className="daily-plan-bottom"><label className="field"><span>目标投入</span><DurationInput label="目标投入" value={targetMinutes / 60} unit="hour" onChange={(value) => setTargetMinutes(durationToMinutes(value, 'hour'))} /></label><Button icon={Check} onClick={savePlan}>保存今日重点</Button></div></div>
      <label className="field daily-reflection"><span>晚间回顾</span><textarea rows={3} value={reflection} onChange={(event) => setReflection(event.target.value)} placeholder="哪里推进得顺利？明天需要调整什么？" /></label>
    </section>

    <div className="date-strip" aria-label="选择日期">{days.map((date) => <button key={date} className={date === selectedDate ? 'active' : ''} onClick={() => setSelectedDate(date)}><span>{formatDate(date, { weekday: 'short' }).replace('周', '')}</span><strong>{formatDate(date, { day: 'numeric' })}</strong><i className={date === today ? 'today' : ''} /></button>)}</div>

    <section className="daily-log-panel">
      <div className="section-heading">
        <div><h2>{selectedDate === today ? '今日记录' : `${formatDate(selectedDate, { month: 'long', day: 'numeric' })}记录`}</h2><span>{daySessions.length ? `${daySessions.length} 条记录，共 ${formatDuration(dayMinutes)}` : '这一天还没有学习记录'}</span></div>
        <Button size="sm" variant="primary" icon={Plus} onClick={() => openSessionModal({ date: selectedDate })}>记录学习</Button>
      </div>
      {daySessions.length
        ? <DailyLog sessions={daySessions} sources={state.sources} articles={state.articles} onDelete={(id) => { deleteSession(id); notify('记录已删除', 'success'); }} onOpenSource={(id) => navigate('source', id)} />
        : <DailyLogEmpty hint="记录读了哪些内容、花了多久，来源进度和当天任务会一起更新。" action={<Button size="sm" onClick={() => openSessionModal({ date: selectedDate })}>补记这一天</Button>} />}
    </section>

    <section className="task-summary">
      <div className="task-summary-copy"><span><CalendarDays size={15} />{view === 'week' ? '未来 7 天' : formatDate(selectedDate, { month: 'long', day: 'numeric' })}</span><h2>{done} / {scope.length} 项已完成</h2><div className="task-summary-progress"><span style={{ width: `${scope.length ? done / scope.length * 100 : 0}%` }} /></div></div>
      <div className="task-summary-stat"><Clock3 size={18} /><div><strong>{formatDuration(totalMinutes)}</strong><span>待完成预计投入</span></div></div>
      <div className="task-summary-stat"><ListChecks size={18} /><div><strong>{filtered.filter((task) => !task.completed).length} 项</strong><span>当前视图待办</span></div></div>
    </section>

    <div className="tasks-controls"><Segmented value={view} onChange={setView} label="任务时间范围" options={[{ value: 'day', label: '当天与逾期' }, { value: 'week', label: '未来 7 天' }, { value: 'all', label: '全部任务' }]} /><div className="tasks-filter-right"><SearchInput value={query} onChange={setQuery} placeholder="搜索任务…" /><select aria-label="任务类别" value={category} onChange={(event) => setCategory(event.target.value as typeof category)}><option value="all">全部类别</option><option>阅读</option><option>笔记</option><option>写作</option><option>复习</option><option>练习</option></select><button className={`completed-toggle ${showCompleted ? 'active' : ''}`} onClick={() => setShowCompleted((value) => !value)}><CheckCheck size={15} />已完成</button></div></div>

    <div className="task-board">
      {grouped.overdue.length > 0 && <TaskGroup title="已逾期" subtitle="重新安排，或缩小到下一步" tasks={grouped.overdue} overdue onToggle={toggleTask} onDelete={deleteTask} onOpen={navigate} state={state} notify={notify} />}
      {grouped.today.length > 0 && <TaskGroup title={selectedDate === today ? '今天' : formatDate(selectedDate)} subtitle="按自己的节奏推进" tasks={grouped.today} onToggle={toggleTask} onDelete={deleteTask} onOpen={navigate} state={state} notify={notify} />}
      {grouped.upcoming.length > 0 && <TaskGroup title="接下来" subtitle="计划服务于学习，不制造压力" tasks={grouped.upcoming} onToggle={toggleTask} onDelete={deleteTask} onOpen={navigate} state={state} notify={notify} />}
      {grouped.completed.length > 0 && <TaskGroup title="已完成" subtitle={`${grouped.completed.length} 项，每一次完成都值得记录`} tasks={grouped.completed} completed onToggle={toggleTask} onDelete={deleteTask} onOpen={navigate} state={state} notify={notify} />}
      {!filtered.length && <EmptyState icon={ListChecks} title="这个视图很清爽" description={query ? '没有找到匹配任务，试试其他关键词。' : '添加一个小任务，让下一步变得清楚。'} action={<Button variant="primary" icon={Plus} onClick={() => openTaskModal()}>添加任务</Button>} />}
    </div>
  </div>;
}

function TaskGroup({ title, subtitle, tasks, overdue = false, completed = false, onToggle, onDelete, onOpen, state, notify }: { title: string; subtitle: string; tasks: ReturnType<typeof useLearning>['state']['tasks']; overdue?: boolean; completed?: boolean; onToggle: (id: string) => void; onDelete: (id: string) => void; onOpen: PageProps['navigate']; state: ReturnType<typeof useLearning>['state']; notify: PageProps['notify'] }) {
  return <section className={`task-group ${overdue ? 'overdue' : ''}`}>
    <div className="task-group-heading"><div><h2>{title}</h2><span>{subtitle}</span></div><small>{tasks.length}</small></div>
    <div className="task-list">{tasks.map((task) => {
      const source = state.sources.find((entry) => entry.id === task.sourceId);
      const article = state.articles.find((entry) => entry.id === task.articleId);
      return <div className={`task-row ${task.completed ? 'completed' : ''}`} key={task.id}>
        <button className="task-check" onClick={() => onToggle(task.id)} aria-label={task.completed ? `标记${task.title}为未完成` : `完成${task.title}`}>{task.completed ? <Check size={14} /> : <Circle size={15} />}</button>
        <div className="task-row-main"><strong>{task.title}</strong><div className="task-row-meta"><span className={`task-category category-${task.category}`}>{task.category}</span><span><Clock3 size={12} />{formatDuration(task.estimate, task.estimateUnit)}</span><span>{task.completed ? '已完成' : task.due === toLocalDate() ? '今天' : `${formatDate(task.due, { month: 'numeric', day: 'numeric' })}${overdue ? ' · 已逾期' : ''}`}</span>{source && <button onClick={() => onOpen('source', source.id)}><BookOpenIcon />{source.title}<ArrowRight size={11} /></button>}{article && <button onClick={() => onOpen('writing')}><FilePenLine size={12} />{article.title}<ArrowRight size={11} /></button>}</div></div>
        <span className={`priority-label priority-${task.priority}`}>{task.priority === 'high' ? '优先' : task.priority === 'medium' ? '普通' : '稍后'}</span>
        <IconButton label="删除任务" icon={Trash2} className="task-delete" onClick={() => { onDelete(task.id); notify('任务已删除', 'success'); }} />
      </div>;
    })}</div>
  </section>;
}

function BookOpenIcon() {
  return <NotebookPen size={12} />;
}
