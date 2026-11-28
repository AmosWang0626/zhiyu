import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, FileText, GraduationCap, Headphones, Link2, NotebookPen, Play, Plus, Sparkles, Video } from 'lucide-react';
import { Button, ContentCover, DurationInput, Markdown, Modal, Tag, TypeBadge, contentMeta } from './components';
import { useLearning } from './store';
import type { ContentType, DurationUnit, LearningItem, Note, NoteColor, PageProps, TaskCategory } from './types';
import { dateOffset, durationToMinutes, toLocalDate, uid } from './utils';

const accents: Record<ContentType, string> = { article: '#4057d6', book: '#4057d6', video: '#b95a32', course: '#7754b8', podcast: '#a74569' };
const covers: Record<ContentType, LearningItem['cover']> = { article: 'article', book: 'book', video: 'video', course: 'course', podcast: 'podcast' };

export function QuickAddModal({ onClose, onCreated, notify }: { onClose: () => void; onCreated: (id: string) => void; notify: PageProps['notify'] }) {
  const { addItem, addTask } = useLearning();
  const [type, setType] = useState<ContentType>('article');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [author, setAuthor] = useState('');
  const [source, setSource] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [duration, setDuration] = useState(1);
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('hour');
  const [videoUrl, setVideoUrl] = useState('');
  const [planToday, setPlanToday] = useState(false);
  const [error, setError] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(false);

  const parseUrl = (value: string) => {
    setUrl(value);
    try {
      const parsed = new URL(value);
      setSource(parsed.hostname.replace(/^www\./, ''));
      if (!title) setTitle(parsed.hostname.replace(/^www\./, ''));
    } catch { /* A title can be added manually while the URL is incomplete. */ }
  };

  const save = () => {
    if (!title.trim()) { setError('请填写内容标题'); return; }
    if (url && !/^https?:\/\//i.test(url)) { setError('链接需要以 http:// 或 https:// 开头'); return; }
    if (duration <= 0) { setError('预计学习时长需要大于 0'); return; }
    const totalMinutes = durationToMinutes(duration, durationUnit);
    const id = addItem({
      type, title: title.trim(), url: url.trim() || undefined, author: author.trim() || '未知作者',
      source: source.trim() || '手动添加', description: description.trim() || `已收藏“${title.trim()}”，开始学习后可以补充自己的理解。`,
      tags: tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean).slice(0, 8),
      totalMinutes, durationUnit, cover: covers[type], accent: accents[type], videoUrl: videoUrl.trim() || undefined,
    });
    if (planToday) addTask({ title: `开始学习：${title.trim()}`, itemId: id, due: toLocalDate(), estimate: totalMinutes, estimateUnit: durationUnit, priority: 'medium', category: type === 'video' ? '练习' : '阅读' });
    notify('内容已加入内容库', 'success');
    onCreated(id);
  };

  return <Modal title="添加学习内容" description="先收藏，再按节奏安排。链接和正文都可以稍后补充。" onClose={onClose} wide footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Plus} onClick={save}>加入内容库</Button></>}>
    <div className="quick-type-grid">{(['article', 'book', 'video', 'course', 'podcast'] as ContentType[]).map((value) => { const meta = contentMeta[value]; const Icon = meta.icon; return <button key={value} className={type === value ? 'active' : ''} onClick={() => { setType(value); setDuration(value === 'book' || value === 'course' ? 1 : value === 'video' ? 2 : 1); setDurationUnit(value === 'book' || value === 'course' ? 'day' : 'hour'); }}><Icon size={20} /><span>{meta.label}</span>{type === value && <Check size={13} />}</button>; })}</div>
    <div className="form-stack">
      <label className="field"><span>标题 <i>*</i></span><input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="这篇文章、这本书或这门课叫什么？" autoFocus /></label>
      {type !== 'book' && <label className="field"><span>原始链接</span><div className="input-with-icon"><Link2 size={16} /><input value={url} onChange={(event) => parseUrl(event.target.value)} placeholder="https://…" inputMode="url" /></div><small>链接只用于回到原始来源，不会自动抓取或上传内容。</small></label>}
      <div className="form-columns"><label className="field"><span>作者 / 创作者</span><input value={author} onChange={(event) => setAuthor(event.target.value)} placeholder="可选" /></label><label className="field"><span>来源</span><input value={source} onChange={(event) => setSource(event.target.value)} placeholder="网站、出版社或平台" /></label></div>
      <label className="field"><span>为什么想学？</span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="写下收藏原因，未来的你会更容易判断它是否值得继续。" /></label>
      <div className="form-columns"><label className="field"><span>标签</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="阅读方法，知识管理" /><small>用逗号分隔，最多 8 个。</small></label><label className="field"><span>预计学习时长</span><DurationInput label="预计学习时长" value={duration} unit={durationUnit} onChange={(value, unit) => { setDuration(value); setDurationUnit(unit); setError(''); }} /><small>1 天按 8 小时计算。</small></label></div>
      {type === 'video' && <label className="field"><span>视频直链</span><input value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} placeholder="支持浏览器可播放的 MP4、WebM 等直链" /><small>填写后可在阅读器中使用播放器和同步文稿。</small></label>}
      <button className="details-toggle" onClick={() => setDetailsOpen((value) => !value)}>{detailsOpen ? '收起' : '更多'}收藏选项<ChevronDown size={15} className={detailsOpen ? 'rotated' : ''} /></button>
      {detailsOpen && <div className="quick-details"><label className="check-line"><input type="checkbox" checked={planToday} onChange={(event) => setPlanToday(event.target.checked)} /><span>同时加入今天的学习计划</span></label><p>收藏不会自动开始学习，你可以先处理收件箱，再选择最相关的内容。</p></div>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </Modal>;
}

export function TaskModal({ initialItemId, onClose, notify }: { initialItemId?: string; onClose: () => void; notify: PageProps['notify'] }) {
  const { state, addTask } = useLearning();
  const [title, setTitle] = useState('');
  const [itemId, setItemId] = useState(initialItemId ?? '');
  const [due, setDue] = useState(toLocalDate());
  const [estimate, setEstimate] = useState(1);
  const [estimateUnit, setEstimateUnit] = useState<DurationUnit>('hour');
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [category, setCategory] = useState<TaskCategory>('阅读');
  const [error, setError] = useState('');

  const save = () => {
    if (!title.trim()) { setError('请写下要完成的任务'); return; }
    if (estimate <= 0) { setError('预计投入需要大于 0'); return; }
    addTask({ title: title.trim(), itemId: itemId || undefined, due, estimate: durationToMinutes(estimate, estimateUnit), estimateUnit, priority, category });
    notify('任务已添加', 'success');
    onClose();
  };

  return <Modal title="添加学习任务" description="任务越具体，开始的时候越轻松。" onClose={onClose} footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Plus} onClick={save}>添加任务</Button></>}>
    <div className="form-stack"><label className="field"><span>要做什么？</span><input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="例如：读完一章并写下三个要点" autoFocus /></label><label className="field"><span>关联学习内容</span><select value={itemId} onChange={(event) => setItemId(event.target.value)}><option value="">不关联内容</option>{state.items.filter((item) => item.status !== 'archived').map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><div className="form-columns"><label className="field"><span>日期</span><input type="date" value={due} min={dateOffset(-365)} onChange={(event) => setDue(event.target.value)} /></label><label className="field"><span>预计投入</span><DurationInput label="预计投入" value={estimate} unit={estimateUnit} onChange={(value, unit) => { setEstimate(value); setEstimateUnit(unit); setError(''); }} /></label></div><div className="form-columns"><label className="field"><span>优先级</span><select value={priority} onChange={(event) => setPriority(event.target.value as typeof priority)}><option value="high">优先完成</option><option value="medium">普通</option><option value="low">稍后</option></select></label><label className="field"><span>任务类型</span><select value={category} onChange={(event) => setCategory(event.target.value as TaskCategory)}><option>阅读</option><option>练习</option><option>复习</option><option>写作</option></select></label></div>{error && <p className="form-error" role="alert">{error}</p>}</div>
  </Modal>;
}

export function NoteEditorModal({ note, initialItemId, initialQuote, onClose, notify }: { note?: Note; initialItemId?: string; initialQuote?: string; onClose: () => void; notify: PageProps['notify'] }) {
  const { state, addNote, updateNote, setNoteReview } = useLearning();
  const [title, setTitle] = useState(note?.title ?? (initialQuote ? '摘录与思考' : ''));
  const [body, setBody] = useState(note?.body ?? (initialQuote ? `> ${initialQuote}\n\n我的理解：\n` : ''));
  const [itemId, setItemId] = useState(note?.itemId ?? initialItemId ?? '');
  const [tags, setTags] = useState(note?.tags.join('，') ?? '');
  const [color, setColor] = useState<NoteColor>(note?.color ?? 'blue');
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const [review, setReview] = useState(note?.review ?? false);
  const [quote] = useState(note?.quote ?? initialQuote);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');

  const save = () => {
    if (!title.trim()) { setError('给笔记起一个标题，未来会更容易找到'); return; }
    if (!body.trim()) { setError('写下一点内容再保存'); return; }
    const payload = { title: title.trim(), body: body.trim(), itemId: itemId || undefined, tags: tags.split(/[,，]/).map((value) => value.trim()).filter(Boolean).slice(0, 8), color, pinned, review, quote };
    if (note) {
      updateNote(note.id, payload);
      if (review !== note.review) setNoteReview(note.id, review);
    } else addNote(payload);
    notify(note ? '笔记已更新' : '笔记已保存', 'success');
    onClose();
  };

  return <Modal title={note ? '编辑笔记' : '新建学习笔记'} description="先记录，再整理。笔记会自动保存在当前浏览器。" onClose={onClose} wide footer={<><span className="modal-shortcut">⌘ / Ctrl + Enter 保存</span><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Check} onClick={save}>保存笔记</Button></>}>
    <div className="note-editor" onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') save(); }}>
      <div className="editor-toolbar"><div className="note-colors">{(['blue', 'amber', 'violet', 'green'] as NoteColor[]).map((value) => <button key={value} className={`note-${value} ${color === value ? 'active' : ''}`} onClick={() => setColor(value)} aria-label={`${value}笔记颜色`} aria-pressed={color === value}>{color === value && <Check size={12} />}</button>)}</div><div><button className={!preview ? 'active' : ''} onClick={() => setPreview(false)}>编辑</button><button className={preview ? 'active' : ''} onClick={() => setPreview(true)}>预览</button></div></div>
      <input className="editor-title" value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="笔记标题" />
      <div className="editor-meta"><select aria-label="关联内容" value={itemId} onChange={(event) => setItemId(event.target.value)}><option value="">独立笔记</option>{state.items.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><input aria-label="笔记标签" value={tags} onChange={(event) => setTags(event.target.value)} placeholder="标签，用逗号分隔" /></div>
      {preview ? <div className="editor-preview">{body ? <Markdown content={body} /> : <p className="preview-placeholder">开始输入后，这里会显示预览。</p>}</div> : <textarea className="editor-body" value={body} onChange={(event) => { setBody(event.target.value); setError(''); }} placeholder="用自己的话记录理解、问题或下一步行动…\n\n支持 Markdown：## 标题、**加粗**、- 列表" rows={14} autoFocus />}
      <div className="editor-actions"><label className="check-line"><input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} /><span>置顶这篇笔记</span></label><label className="check-line"><input type="checkbox" checked={review} onChange={(event) => setReview(event.target.checked)} /><span><Sparkles size={14} />加入间隔复习</span></label></div>
      {review && <p className="form-hint">保存后会生成一张问答卡。你可以随时在复习页查看。</p>}{error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </Modal>;
}
