import { useMemo, useState } from 'react';
import { ArrowRight, Brain, CalendarClock, Check, CheckCircle2, Layers3, Plus, RotateCcw, Sparkles } from 'lucide-react';
import { Button, EmptyState, Modal, PageHeader, Tag } from '../components';
import { dueCards, reviewOptions, type ReviewRating } from '../scheduler';
import { useLearning } from '../store';
import type { PageProps } from '../types';
import { formatDate, dateOffset, toLocalDate } from '../utils';

export default function Review({ navigate, notify }: PageProps) {
  const { state, reviewCard, addReviewCard } = useLearning();
  const due = dueCards(state.reviewCards);
  const [queue, setQueue] = useState<string[]>(() => dueCards(state.reviewCards).map((card) => card.id));
  const [revealed, setRevealed] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [ratings, setRatings] = useState<Record<ReviewRating, number>>({ again: 0, hard: 0, good: 0, easy: 0 });
  const current = state.reviewCards.find((card) => card.id === queue[0]);
  const total = queue.length + Object.values(ratings).reduce((sum, count) => sum + count, 0);
  const answered = Object.values(ratings).reduce((sum, count) => sum + count, 0);
  const upcoming = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index);
    const key = toLocalDate(date);
    return { key, count: state.reviewCards.filter((card) => card.due === key).length };
  }), [state.reviewCards]);
  const maxUpcoming = Math.max(...upcoming.map((day) => day.count), 1);

  const restart = () => {
    setQueue(dueCards(state.reviewCards).map((card) => card.id));
    setRevealed(false);
    setRatings({ again: 0, hard: 0, good: 0, easy: 0 });
  };

  const rate = (rating: ReviewRating) => {
    if (!current) return;
    reviewCard(current.id, rating);
    setRatings((value) => ({ ...value, [rating]: value[rating] + 1 }));
    setQueue((value) => value.slice(1));
    setRevealed(false);
  };

  const addCard = () => {
    if (!question.trim() || !answer.trim()) return;
    addReviewCard({ question: question.trim(), answer: answer.trim(), sourceId: sourceId || undefined });
    setQuestion(''); setAnswer(''); setSourceId(''); setAddOpen(false);
    notify('复习卡已加入今日队列', 'success');
  };

  return <div className="page review-page">
    <PageHeader title="回顾" description="先主动回忆，再看答案。每次反馈都会调整下一次出现的时间。" actions={<Button icon={Plus} onClick={() => setAddOpen(true)}>新建回顾卡</Button>} />
    <section className="review-overview"><div><Layers3 size={18} /><strong>{due.length}</strong><span>今日到期</span></div><div><Brain size={18} /><strong>{state.reviewCards.length}</strong><span>全部卡片</span></div><div><CalendarClock size={18} /><strong>{Math.round(state.reviewCards.reduce((sum, card) => sum + card.interval, 0) / Math.max(1, state.reviewCards.length))} 天</strong><span>平均间隔</span></div><div className="review-overview-message"><Sparkles size={17} /><span>{due.length ? '少量、规律、主动回忆，比临时突击更可靠。' : '今天的复习节奏已经完成，休息一下也很好。'}</span></div></section>

    <div className="review-layout">
      <section className="review-stage">
        {current ? <>
          <div className="review-progress"><div><span>本次复习</span><strong>{Math.min(answered + 1, total)} / {total}</strong></div><div><span style={{ width: `${answered / Math.max(1, total) * 100}%` }} /></div></div>
          <div className="review-card">
            <div className="review-card-label"><span>{revealed ? '答案' : '问题'}</span>{current.repetitions > 0 && <Tag>已复习 {current.repetitions} 次</Tag>}</div>
            <h2>{revealed ? current.answer : current.question}</h2>
            {revealed && <div className="review-answer-source">{state.notes.find((note) => note.id === current.noteId) ? <button onClick={() => { const note = state.notes.find((entry) => entry.id === current.noteId); if (note?.sourceId) navigate('source', note.sourceId); else navigate('notes'); }}>查看来源 <ArrowRight size={13} /></button> : <span>主动回忆后，对照答案检查细节</span>}</div>}
          </div>
          {!revealed ? <Button variant="primary" size="md" onClick={() => setRevealed(true)}>显示答案 <ArrowRight size={15} /></Button> : <div className="rating-buttons">{(Object.keys(reviewOptions) as ReviewRating[]).map((rating) => <button key={rating} className={`rating-${rating}`} onClick={() => rate(rating)}><strong>{reviewOptions[rating].label}</strong><span>{reviewOptions[rating].interval(current)}</span></button>)}</div>}
          <p className="review-keyboard-hint">诚实反馈记忆状态，调度算法会为你安排合适的间隔。</p>
        </> : <div className="review-complete"><div><CheckCircle2 size={42} /></div><span>本次复习完成</span><h2>{answered ? `完成了 ${answered} 张卡片` : '今天没有到期卡片'}</h2><p>{ratings.again ? `${ratings.again} 张标记为“忘记了”，今天可以再回顾一次。` : '记忆不是一次完成的，规律的回顾会让它慢慢稳固。'}</p><div className="review-result-summary"><span><i className="result-good" />记得 {ratings.good + ratings.easy}</span><span><i className="result-hard" />有点难 {ratings.hard}</span><span><i className="result-again" />忘记了 {ratings.again}</span></div><div><Button icon={RotateCcw} onClick={restart}>查看剩余到期卡片</Button><Button variant="primary" onClick={() => navigate('dashboard')}>返回今日学习</Button></div></div>}
      </section>

      <aside className="review-side">
        <div className="side-section"><div className="section-heading"><h2>未来 7 天</h2><CalendarClock size={16} /></div><div className="forecast-chart">{upcoming.map((day, index) => <div key={day.key} className={index === 0 ? 'today' : ''}><div><span style={{ height: `${Math.max(4, day.count / maxUpcoming * 100)}%` }} /></div><small>{index === 0 ? '今天' : formatDate(day.key, { weekday: 'short' }).replace('周', '')}</small><em>{day.count}</em></div>)}</div></div>
        <div className="review-tip"><Brain size={21} /><h3>怎样复习更有效？</h3><p>先在心里说出答案，再点击“显示答案”。不要只看一眼就选择“记得”。</p></div>
        <div className="review-side-section"><div className="section-heading"><h2>从笔记生成</h2></div><p>在任意笔记中点击“加入复习”，系统会根据标题和正文自动生成问答卡。</p><Button icon={Plus} onClick={() => setAddOpen(true)}>手动新建卡片</Button></div>
      </aside>
    </div>

    {addOpen && <Modal title="新建回顾卡" description="把需要长期记住的内容改写成一个问题。" onClose={() => setAddOpen(false)} footer={<><Button onClick={() => setAddOpen(false)}>取消</Button><Button variant="primary" icon={Plus} onClick={addCard} disabled={!question.trim() || !answer.trim()}>加入回顾</Button></>}>
      <div className="form-stack"><label className="field"><span>问题</span><input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="例如：为什么主动回忆比重复阅读更有效？" autoFocus /></label><label className="field"><span>答案</span><textarea rows={5} value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="用简洁、准确的语言写下答案。" /></label><label className="field"><span>关联来源</span><select value={sourceId} onChange={(event) => setSourceId(event.target.value)}><option value="">不关联来源</option>{state.sources.map((source) => <option key={source.id} value={source.id}>{source.title}</option>)}</select></label></div>
    </Modal>}
  </div>;
}
