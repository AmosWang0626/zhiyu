import { useMemo, useState } from 'react';
import { ArrowRight, BookCheck, Clock3, Flame, Layers3, Lightbulb, Target, TrendingUp } from 'lucide-react';
import { Button, PageHeader, ProgressBar, Segmented } from '../components';
import { dueCards } from '../scheduler';
import { useLearning } from '../store';
import type { PageProps, StudyKind } from '../types';
import { dateOffset, durationValue, formatDate, formatDuration, toLocalDate } from '../utils';

const kindColors: Record<StudyKind, string> = { 阅读: '#4057d6', 视频: '#b95a32', 复习: '#16856d', 专注: '#7754b8' };

export default function Insights({ navigate }: PageProps) {
  const { state } = useLearning();
  const [range, setRange] = useState<'7' | '30' | '90'>('7');
  const days = Number(range);
  const sessions = useMemo(() => state.sessions.filter((session) => session.date >= dateOffset(-days + 1) && session.date <= toLocalDate()), [state.sessions, days]);
  const totalMinutes = sessions.reduce((sum, session) => sum + session.minutes, 0);
  const activeDays = new Set(sessions.map((session) => session.date)).size;
  const completedItems = state.items.filter((item) => item.status === 'completed').length;
  const reviewMinutes = sessions.filter((session) => session.kind === '复习').reduce((sum, session) => sum + session.minutes, 0);
  const daysData = useMemo(() => Array.from({ length: Math.min(days, 14) }, (_, index) => {
    const date = dateOffset(index - Math.min(days, 14) + 1);
    return { date, minutes: sessions.filter((session) => session.date === date).reduce((sum, session) => sum + session.minutes, 0) };
  }), [sessions, days]);
  const maxMinutes = Math.max(...daysData.map((day) => day.minutes), state.settings.dailyGoal);
  const heatmap = useMemo(() => Array.from({ length: 84 }, (_, index) => {
    const date = dateOffset(index - 83);
    return { date, minutes: state.sessions.filter((session) => session.date === date).reduce((sum, session) => sum + session.minutes, 0) };
  }), [state.sessions]);
  const maxHeat = Math.max(...heatmap.map((day) => day.minutes), 1);
  const streak = useMemo(() => {
    let count = 0;
    for (let index = 0; index < 365; index++) {
      const date = dateOffset(-index);
      if (state.sessions.some((session) => session.date === date)) count++;
      else if (index > 0) break;
    }
    return count;
  }, [state.sessions]);
  const kinds = (Object.keys(kindColors) as StudyKind[]).map((kind) => ({ kind, minutes: sessions.filter((session) => session.kind === kind).reduce((sum, session) => sum + session.minutes, 0) }));
  const topicMap = useMemo(() => {
    const map = new Map<string, number>();
    sessions.forEach((session) => state.items.find((item) => item.id === session.itemId)?.tags.forEach((tag) => map.set(tag, (map.get(tag) ?? 0) + session.minutes)));
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [sessions, state.items]);
  const maxTopic = Math.max(...topicMap.map(([, minutes]) => minutes), 1);
  const overdue = state.tasks.filter((task) => task.due < toLocalDate() && !task.completed).length;
  const inbox = state.items.filter((item) => item.status === 'inbox').length;
  const due = dueCards(state.reviewCards).length;

  return <div className="page insights-page">
    <PageHeader title="学习报告" description="数据不是为了评分，而是帮助你调整节奏、发现值得继续的方向。" actions={<Segmented value={range} onChange={setRange} label="统计时间范围" options={[{ value: '7', label: '近 7 天' }, { value: '30', label: '近 30 天' }, { value: '90', label: '近 90 天' }]} />} />
    <section className="insight-metrics"><div><span><Clock3 size={17} />学习时长</span><strong>{formatDuration(totalMinutes)}</strong><em>日均 {formatDuration(totalMinutes / days)}</em></div><div><span><Target size={17} />活跃天数</span><strong>{activeDays}<small>/ {days} 天</small></strong><em>{Math.round(activeDays / days * 100)}% 的时间有学习记录</em></div><div><span><BookCheck size={17} />完成内容</span><strong>{completedItems}<small>项</small></strong><em>累计完成，不只看短期数量</em></div><div><span><Flame size={17} />连续学习</span><strong>{streak}<small>天</small></strong><em>允许休息，保持长期节奏</em></div></section>

    <div className="insights-grid">
      <section className="chart-panel chart-wide"><div className="section-heading"><div><h2>学习节奏</h2><span>每天实际投入的学习时间</span></div><span className="chart-total">{formatDuration(totalMinutes)}</span></div><div className="bar-chart">{daysData.map((day) => <div key={day.date} className={day.date === toLocalDate() ? 'today' : ''}><div className="bar-chart-value">{day.minutes ? formatDuration(day.minutes) : ''}</div><div className="bar-chart-track"><span style={{ height: `${Math.max(day.minutes ? 5 : 2, day.minutes / maxMinutes * 100)}%` }} /></div><small>{days <= 7 ? formatDate(day.date, { weekday: 'short' }).replace('周', '') : formatDate(day.date, { month: 'numeric', day: 'numeric' })}</small></div>)}</div><div className="chart-legend"><span><i />实际学习</span><span>每日目标 {formatDuration(state.settings.dailyGoal, state.settings.dailyGoalUnit)}</span></div></section>

      <section className="chart-panel"><div className="section-heading"><div><h2>时间花在哪里</h2><span>按学习方式统计</span></div></div><div className="donut-wrap"><div className="donut" style={{ background: `conic-gradient(${kinds.map((entry, index) => `${kindColors[entry.kind]} ${kinds.slice(0, index).reduce((sum, item) => sum + item.minutes, 0) / Math.max(1, totalMinutes) * 100}% ${kinds.slice(0, index + 1).reduce((sum, item) => sum + item.minutes, 0) / Math.max(1, totalMinutes) * 100}%`).join(',')})` }}><div><strong>{durationValue(totalMinutes, 'hour')}</strong><span>小时</span></div></div><div className="donut-legend">{kinds.map((entry) => <div key={entry.kind}><span><i style={{ background: kindColors[entry.kind] }} />{entry.kind}</span><strong>{formatDuration(entry.minutes)}</strong></div>)}</div></div></section>
    </div>

    <div className="insights-grid">
      <section className="chart-panel heatmap-panel"><div className="section-heading"><div><h2>学习足迹</h2><span>最近 12 周，颜色越深投入越多</span></div><span className="chart-total">{heatmap.filter((day) => day.minutes > 0).length} 个活跃日</span></div><div className="heatmap" aria-label="最近十二周学习热力图">{heatmap.map((day) => <span key={day.date} title={`${day.date}：${formatDuration(day.minutes)}`} style={{ opacity: day.minutes ? 0.25 + day.minutes / maxHeat * 0.75 : 0.08 }} />)}</div><div className="heatmap-footer"><span>少</span>{[0.15, 0.3, 0.5, 0.75, 1].map((opacity) => <i key={opacity} style={{ opacity }} />)}<span>多</span><em>复习投入 {formatDuration(reviewMinutes)}</em></div></section>

      <section className="chart-panel"><div className="section-heading"><div><h2>主题投入</h2><span>学习时间最多的主题</span></div></div><div className="topic-bars">{topicMap.map(([name, minutes]) => <div key={name}><div><span>{name}</span><strong>{formatDuration(minutes)}</strong></div><ProgressBar value={minutes / maxTopic * 100} /></div>)}{!topicMap.length && <p className="chart-empty">完成一次学习后，这里会出现主题分布。</p>}</div></section>
    </div>

    <section className="next-step-panel"><div className="next-step-icon"><Lightbulb size={22} /></div><div><span>根据当前数据</span><h2>{overdue ? `有 ${overdue} 项任务已经逾期，先重新安排一个小步骤。` : inbox > 3 ? `收件箱里有 ${inbox} 条待开始内容，挑最相关的一条开始。` : due ? `今天还有 ${due} 张复习卡，给记忆一次被重新提取的机会。` : '当前节奏比较平稳，可以挑一个正在学习的主题继续深入。'}</h2><p>建议只选择一个下一步，完成后再回来看数据。</p></div><Button variant="primary" onClick={() => navigate(overdue ? 'tasks' : inbox > 3 ? 'library' : due ? 'review' : 'dashboard')}>{overdue ? '调整任务' : inbox > 3 ? '整理内容库' : due ? '开始复习' : '继续学习'}<ArrowRight size={15} /></Button></section>

    <section className="recent-sessions"><div className="section-heading"><div><h2>最近学习记录</h2><span>记录来自阅读器与专注计时</span></div><TrendingUp size={17} /></div>{sessions.slice(0, 6).map((session) => <div key={session.id}><span className="session-dot" style={{ background: kindColors[session.kind] }} /><div><strong>{state.items.find((item) => item.id === session.itemId)?.title ?? `${session.kind}练习`}</strong><span>{formatDate(session.date, { month: 'long', day: 'numeric' })} · {session.kind}</span></div><span>{formatDuration(session.minutes)}</span></div>)}{!sessions.length && <p className="chart-empty">完成一次阅读或专注后，这里会出现学习记录。</p>}</section>
  </div>;
}
