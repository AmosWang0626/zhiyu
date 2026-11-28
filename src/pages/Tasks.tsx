import { useMemo, useState } from 'react';
import {
  ArrowRight, CalendarDays, Check, CheckCheck, ChevronLeft, ChevronRight, Circle,
  Clock3, ListChecks, Plus, Trash2,
} from 'lucide-react';
import { Button, EmptyState, IconButton, PageHeader, SearchInput, Segmented } from '../components';
import { useLearning } from '../store';
import type { PageProps, TaskCategory } from '../types';
import { dateOffset, formatDate, formatDuration, toLocalDate } from '../utils';

type TaskView = 'today' | 'week' | 'all';

export default function Tasks({ navigate, openTaskModal, notify }: PageProps) {
  const { state, toggleTask, deleteTask } = useLearning();
  const [view, setView] = useState<TaskView>('today');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | TaskCategory>('all');
  const [showCompleted, setShowCompleted] = useState(true);
  const [weekOffset, setWeekOffset] = useState(0);
  const today = toLocalDate();
  const weekStart = dateOffset(weekOffset * 7 - 6);
  const weekEnd = dateOffset(weekOffset * 7);

  const filtered = useMemo(() => state.tasks.filter((task) => {
    const matchesView = view === 'all' || (view === 'today' ? task.due <= today : task.due >= weekStart && task.due <= weekEnd);
    const matchesCategory = category === 'all' || task.category === category;
    const matchesQuery = !query || task.title.toLowerCase().includes(query.toLowerCase());
    return matchesView && matchesCategory && matchesQuery && (showCompleted || !task.completed);
  }).sort((a, b) => Number(a.completed) - Number(b.completed) || a.due.localeCompare(b.due) || Number(b.priority === 'high') - Number(a.priority === 'high')), [state.tasks, view, category, query, showCompleted, weekStart, weekEnd, today]);
  const overdue = filtered.filter((task) => task.due < today && !task.completed);
  const grouped = {
    overdue,
    today: filtered.filter((task) => task.due === today),
    upcoming: filtered.filter((task) => task.due > today),
    completed: filtered.filter((task) => task.completed),
  };
  const scope = view === 'today' ? state.tasks.filter((task) => task.due <= today) : view === 'week' ? state.tasks.filter((task) => task.due >= weekStart && task.due <= weekEnd) : state.tasks;
  const done = scope.filter((task) => task.completed).length;
  const totalMinutes = filtered.filter((task) => !task.completed).reduce((sum, task) => sum + task.estimate, 0);

  return <div className="page tasks-page">
    <PageHeader title="学习待办" description="把想做的事拆成可以完成的小步骤，计划服务于学习，不制造压力。" actions={<Button variant="primary" icon={Plus} onClick={() => openTaskModal()}>添加任务</Button>} />
    <section className="task-summary">
      <div className="task-summary-copy"><span><CalendarDays size={15} />{weekOffset === 0 ? '本周计划' : `${formatDate(weekStart)} 至 ${formatDate(weekEnd)}`}</span><h2>{done} / {scope.length} 项已完成</h2><div className="task-summary-progress"><span style={{ width: `${scope.length ? done / scope.length * 100 : 0}%` }} /></div></div>
      <div className="task-summary-stat"><Clock3 size={18} /><div><strong>{formatDuration(totalMinutes)}</strong><span>待完成预计投入</span></div></div>
      <div className="task-summary-stat"><ListChecks size={18} /><div><strong>{filtered.filter((task) => !task.completed).length} 项</strong><span>当前视图待办</span></div></div>
      <div className="week-nav"><IconButton label="上一周" icon={ChevronLeft} onClick={() => setWeekOffset((value) => value - 1)} /><span>{weekOffset === 0 ? '本周' : weekOffset === -1 ? '上周' : weekOffset === 1 ? '下周' : `${formatDate(weekStart)}起`}</span><IconButton label="下一周" icon={ChevronRight} onClick={() => setWeekOffset((value) => value + 1)} /></div>
    </section>

    <div className="tasks-controls"><Segmented value={view} onChange={setView} label="任务时间范围" options={[{ value: 'today', label: '今日与逾期' }, { value: 'week', label: '未来 7 天' }, { value: 'all', label: '全部任务' }]} /><div className="tasks-filter-right"><SearchInput value={query} onChange={setQuery} placeholder="搜索任务…" /><select aria-label="任务类别" value={category} onChange={(event) => setCategory(event.target.value as typeof category)}><option value="all">全部类别</option><option>阅读</option><option>练习</option><option>复习</option><option>写作</option></select><button className={`completed-toggle ${showCompleted ? 'active' : ''}`} onClick={() => setShowCompleted((value) => !value)}><CheckCheck size={15} />已完成</button></div></div>

    <div className="task-board">
      {grouped.overdue.length > 0 && <TaskGroup title="已逾期" subtitle="重新安排，或缩小到下一步" tasks={grouped.overdue} overdue onToggle={toggleTask} onDelete={deleteTask} onOpen={navigate} state={state} notify={notify} />}
      {grouped.today.length > 0 && <TaskGroup title="今天" subtitle={formatDate(today, { month: 'long', day: 'numeric', weekday: 'long' })} tasks={grouped.today} onToggle={toggleTask} onDelete={deleteTask} onOpen={navigate} state={state} notify={notify} />}
      {grouped.upcoming.length > 0 && <TaskGroup title="接下来" subtitle="按计划推进，也允许调整" tasks={grouped.upcoming} onToggle={toggleTask} onDelete={deleteTask} onOpen={navigate} state={state} notify={notify} />}
      {grouped.completed.length > 0 && <TaskGroup title="已完成" subtitle={`${grouped.completed.length} 项，每一次完成都值得记录`} tasks={grouped.completed} completed onToggle={toggleTask} onDelete={deleteTask} onOpen={navigate} state={state} notify={notify} />}
      {!filtered.length && <EmptyState icon={ListChecks} title="这个视图很清爽" description={query ? '没有找到匹配任务，试试其他关键词。' : '添加一个小任务，让下一步变得清楚。'} action={<Button variant="primary" icon={Plus} onClick={() => openTaskModal()}>添加任务</Button>} />}
    </div>
  </div>;
}

function TaskGroup({ title, subtitle, tasks, overdue = false, completed = false, onToggle, onDelete, onOpen, state, notify }: { title: string; subtitle: string; tasks: ReturnType<typeof useLearning>['state']['tasks']; overdue?: boolean; completed?: boolean; onToggle: (id: string) => void; onDelete: (id: string) => void; onOpen: PageProps['navigate']; state: ReturnType<typeof useLearning>['state']; notify: PageProps['notify'] }) {
  return <section className={`task-group ${overdue ? 'overdue' : ''}`}>
    <div className="task-group-heading"><div><h2>{title}</h2><span>{subtitle}</span></div><small>{tasks.length}</small></div>
    <div className="task-list">{tasks.map((task) => {
      const item = state.items.find((entry) => entry.id === task.itemId);
      return <div className={`task-row ${task.completed ? 'completed' : ''}`} key={task.id}>
        <button className="task-check" onClick={() => onToggle(task.id)} aria-label={task.completed ? `标记${task.title}为未完成` : `完成${task.title}`}>{task.completed ? <Check size={14} /> : <Circle size={15} />}</button>
        <div className="task-row-main"><strong>{task.title}</strong><div className="task-row-meta"><span className={`task-category category-${task.category}`}>{task.category}</span><span><Clock3 size={12} />{formatDuration(task.estimate, task.estimateUnit)}</span><span>{task.completed ? '已完成' : task.due === toLocalDate() ? '今天' : `${formatDate(task.due, { month: 'numeric', day: 'numeric' })}${overdue ? ' · 已逾期' : ''}`}</span>{item && <button onClick={() => onOpen('reader', item.id)}>{item.title}<ArrowRight size={11} /></button>}</div></div>
        <span className={`priority-label priority-${task.priority}`}>{task.priority === 'high' ? '优先' : task.priority === 'medium' ? '普通' : '稍后'}</span>
        <IconButton label="删除任务" icon={Trash2} className="task-delete" onClick={() => { onDelete(task.id); notify('任务已删除', 'success'); }} />
      </div>;
    })}</div>
  </section>;
}
