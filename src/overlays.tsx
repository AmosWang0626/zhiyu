import { useState, type CSSProperties } from 'react';
import { Check, ChevronDown, Link2, Plus } from 'lucide-react';
import { Button, ContentCover, DurationInput, Modal, contentMeta } from './components';
import { useLearning } from './store';
import type { DurationUnit, LearningSource, PageProps, SourceType, TaskCategory } from './types';
import { dateOffset, durationToMinutes, toLocalDate } from './utils';

const accents: Record<SourceType, string> = { article: '#4057d6', book: '#4057d6', video: '#b95a32', course: '#7754b8', podcast: '#a74569' };
const covers: Record<SourceType, LearningSource['cover']> = { article: 'article', book: 'book', video: 'video', course: 'course', podcast: 'podcast' };

export function QuickAddModal({ onClose, onCreated, notify }: { onClose: () => void; onCreated: (id: string) => void; notify: PageProps['notify'] }) {
  const { addSource, addTask } = useLearning();
  const [type, setType] = useState<SourceType>('book');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [author, setAuthor] = useState('');
  const [source, setSource] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [duration, setDuration] = useState(1);
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('day');
  const [readingMode, setReadingMode] = useState<'external' | 'local'>('external');
  const [planToday, setPlanToday] = useState(false);
  const [error, setError] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(false);

  const parseUrl = (value: string) => {
    setUrl(value);
    try {
      const parsed = new URL(value);
      setSource(parsed.hostname.replace(/^www\./, ''));
      if (!title) setTitle(parsed.hostname.replace(/^www\./, ''));
    } catch { /* Keep manual entry available while the URL is incomplete. */ }
  };

  const save = () => {
    if (!title.trim()) { setError('请填写标题'); return; }
    if (url && !/^https?:\/\//i.test(url)) { setError('链接需要以 http:// 或 https:// 开头'); return; }
    if (duration <= 0) { setError('预计学习时长需要大于 0'); return; }
    const totalMinutes = durationToMinutes(duration, durationUnit);
    const id = addSource({
      type, title: title.trim(), url: url.trim() || undefined, author: author.trim() || '未知作者',
      source: source.trim() || '手动添加', description: description.trim() || '先保存来源，阅读时再补充自己的理解。',
      tags: tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean).slice(0, 8),
      totalMinutes, durationUnit, cover: covers[type], accent: accents[type], readingMode,
    });
    if (planToday) addTask({ title: `开始阅读：${title.trim()}`, sourceId: id, due: toLocalDate(), estimate: totalMinutes, estimateUnit: durationUnit, priority: 'medium', category: '阅读' });
    notify('已加入书架', 'success');
    onCreated(id);
  };

  return <Modal title="添加到书架" description="书籍、文章和课程都是笔记与写作的来源，不要求导入原文。" onClose={onClose} wide footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Plus} onClick={save}>加入书架</Button></>}>
    <div className="quick-type-grid">{(['book', 'article', 'video', 'course', 'podcast'] as SourceType[]).map((value) => { const meta = contentMeta[value]; const Icon = meta.icon; return <button key={value} className={type === value ? 'active' : ''} onClick={() => { setType(value); setDuration(value === 'book' || value === 'course' ? 1 : value === 'video' ? 2 : 1); setDurationUnit(value === 'book' || value === 'course' ? 'day' : 'hour'); }}><Icon size={20} /><span>{meta.label}</span>{type === value && <Check size={13} />}</button>; })}</div>
    <div className="form-stack">
      <label className="field"><span>标题 <i>*</i></span><input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="这本书、文章或课程叫什么？" autoFocus /></label>
      <label className="field"><span>阅读链接</span><div className="input-with-icon"><Link2 size={16} /><input value={url} onChange={(event) => parseUrl(event.target.value)} placeholder="https://…" inputMode="url" /></div><small>用于回到你实际阅读的平台，不会自动抓取或上传内容。</small></label>
      <div className="form-columns"><label className="field"><span>作者 / 创作者</span><input value={author} onChange={(event) => setAuthor(event.target.value)} placeholder="可选" /></label><label className="field"><span>来源</span><input value={source} onChange={(event) => setSource(event.target.value)} placeholder="微信读书、出版社、网站" /></label></div>
      <label className="field"><span>为什么想读？</span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="写下收藏原因，未来的你会更容易判断它是否值得继续。" /></label>
      <div className="form-columns"><label className="field"><span>标签</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="阅读方法，知识管理" /><small>用逗号分隔，最多 8 个。</small></label><label className="field"><span>预计学习时长</span><DurationInput label="预计学习时长" value={duration} unit={durationUnit} onChange={(value, unit) => { setDuration(value); setDurationUnit(unit); setError(''); }} /><small>1 天按 8 小时计算。</small></label></div>
      <button className="details-toggle" onClick={() => setDetailsOpen((value) => !value)}>{detailsOpen ? '收起' : '更多'}收藏选项<ChevronDown size={15} className={detailsOpen ? 'rotated' : ''} /></button>
      {detailsOpen && <div className="quick-details"><label className="field"><span>阅读方式</span><select value={readingMode} onChange={(event) => setReadingMode(event.target.value as typeof readingMode)}><option value="external">在其他平台阅读</option><option value="local">在知屿阅读或粘贴原文</option></select><small>本地原文是可选的，不影响记笔记和写作。</small></label><label className="check-line"><input type="checkbox" checked={planToday} onChange={(event) => setPlanToday(event.target.checked)} /><span>同时加入今天的计划</span></label></div>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </Modal>;
}

export function TaskModal({ initialSourceId, onClose, notify }: { initialSourceId?: string; onClose: () => void; notify: PageProps['notify'] }) {
  const { state, addTask } = useLearning();
  const [title, setTitle] = useState('');
  const [sourceId, setSourceId] = useState(initialSourceId ?? '');
  const [articleId, setArticleId] = useState('');
  const [due, setDue] = useState(toLocalDate());
  const [estimate, setEstimate] = useState(1);
  const [estimateUnit, setEstimateUnit] = useState<DurationUnit>('hour');
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [category, setCategory] = useState<TaskCategory>('阅读');
  const [error, setError] = useState('');

  const save = () => {
    if (!title.trim()) { setError('写下要完成的任务'); return; }
    if (estimate <= 0) { setError('预计投入需要大于 0'); return; }
    addTask({ title: title.trim(), sourceId: sourceId || undefined, articleId: articleId || undefined, due, estimate: durationToMinutes(estimate, estimateUnit), estimateUnit, priority, category });
    notify('已加入每日安排', 'success');
    onClose();
  };

  return <Modal title="添加学习任务" description="把今天要做的事拆成一个可以完成的小步骤。" onClose={onClose} footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Plus} onClick={save}>添加任务</Button></>}>
    <div className="form-stack"><label className="field"><span>要做什么？</span><input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="例如：读完一章并写下三个要点" autoFocus /></label><label className="field"><span>关联书籍或资料</span><select value={sourceId} onChange={(event) => setSourceId(event.target.value)}><option value="">不关联来源</option>{state.sources.filter((item) => item.status !== 'archived').map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><label className="field"><span>关联文章</span><select value={articleId} onChange={(event) => setArticleId(event.target.value)}><option value="">不关联文章</option>{state.articles.filter((article) => article.status !== 'archived').map((article) => <option key={article.id} value={article.id}>{article.title}</option>)}</select></label><div className="form-columns"><label className="field"><span>日期</span><input type="date" value={due} min={dateOffset(-365)} onChange={(event) => setDue(event.target.value)} /></label><label className="field"><span>预计投入</span><DurationInput label="预计投入" value={estimate} unit={estimateUnit} onChange={(value, unit) => { setEstimate(value); setEstimateUnit(unit); setError(''); }} /></label></div><div className="form-columns"><label className="field"><span>优先级</span><select value={priority} onChange={(event) => setPriority(event.target.value as typeof priority)}><option value="high">优先完成</option><option value="medium">普通</option><option value="low">稍后</option></select></label><label className="field"><span>任务类型</span><select value={category} onChange={(event) => setCategory(event.target.value as TaskCategory)}><option>阅读</option><option>笔记</option><option>写作</option><option>复习</option><option>练习</option></select></label></div>{error && <p className="form-error" role="alert">{error}</p>}</div>
  </Modal>;
}
