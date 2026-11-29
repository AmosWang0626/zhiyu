import { useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, FileText, GraduationCap,
  Headphones, Link2, NotebookPen, Play, Plus, Sparkles, Trash2, Video,
} from 'lucide-react';
import { articleStatusMeta, Button, ContentCover, DurationInput, Markdown, Modal, Tag, TypeBadge, contentMeta } from './components';
import { useLearning } from './store';
import type {
  Article, ArticleStatus, DurationUnit, LearningSource, Note, NoteColor, NoteLocator,
  PageProps, SourceType, TaskCategory,
} from './types';
import { dateOffset, durationToMinutes, stripMarkdown, toLocalDate } from './utils';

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

export function NoteEditorModal({ note, initialSourceId, initialQuote, initialLocator, onClose, notify }: { note?: Note; initialSourceId?: string; initialQuote?: string; initialLocator?: NoteLocator; onClose: () => void; notify: PageProps['notify'] }) {
  const { state, addNote, updateNote, setNoteReview } = useLearning();
  const [title, setTitle] = useState(note?.title ?? (initialQuote ? '摘录与思考' : ''));
  const [body, setBody] = useState(note?.body ?? (initialQuote ? `> ${initialQuote}\n\n我的理解：\n` : ''));
  const [sourceId, setSourceId] = useState(note?.sourceId ?? initialSourceId ?? '');
  const [locator, setLocator] = useState<NoteLocator>(note?.locator ?? initialLocator ?? {});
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
    const payload = {
      title: title.trim(), body: body.trim(), sourceId: sourceId || undefined, quote,
      locator: { chapter: locator.chapter?.trim(), page: locator.page?.trim(), time: locator.time?.trim() },
      tags: tags.split(/[,，]/).map((value) => value.trim()).filter(Boolean).slice(0, 8), color, pinned, review,
    };
    if (note) {
      updateNote(note.id, payload);
      if (review !== note.review) setNoteReview(note.id, review);
    } else addNote(payload);
    notify(note ? '笔记已更新' : '笔记已保存', 'success');
    onClose();
  };

  return <Modal title={note ? '编辑笔记' : '新建学习笔记'} description="记录理解、问题与证据。章节、页码或时间位置可以帮助之后回到原文。" onClose={onClose} wide footer={<><span className="modal-shortcut">⌘ / Ctrl + Enter 保存</span><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Check} onClick={save}>保存笔记</Button></>}>
    <div className="note-editor" onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') save(); }}>
      <div className="editor-toolbar"><div className="note-colors">{(['blue', 'amber', 'violet', 'green'] as NoteColor[]).map((value) => <button key={value} className={`note-${value} ${color === value ? 'active' : ''}`} onClick={() => setColor(value)} aria-label={`${value}笔记颜色`} aria-pressed={color === value}>{color === value && <Check size={12} />}</button>)}</div><div><button className={!preview ? 'active' : ''} onClick={() => setPreview(false)}>编辑</button><button className={preview ? 'active' : ''} onClick={() => setPreview(true)}>预览</button></div></div>
      <input className="editor-title" value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="笔记标题" />
      <div className="editor-meta"><select aria-label="关联来源" value={sourceId} onChange={(event) => setSourceId(event.target.value)}><option value="">独立笔记</option>{state.sources.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><input aria-label="笔记标签" value={tags} onChange={(event) => setTags(event.target.value)} placeholder="标签，用逗号分隔" /></div>
      <div className="locator-fields"><label className="field"><span>章节 / 位置</span><input value={locator.chapter ?? ''} onChange={(event) => setLocator((value) => ({ ...value, chapter: event.target.value }))} placeholder="例如：第 4 章" /></label><label className="field"><span>页码</span><input value={locator.page ?? ''} onChange={(event) => setLocator((value) => ({ ...value, page: event.target.value }))} placeholder="126-131" /></label><label className="field"><span>视频时间</span><input value={locator.time ?? ''} onChange={(event) => setLocator((value) => ({ ...value, time: event.target.value }))} placeholder="12:40" /></label></div>
      {preview ? <div className="editor-preview">{body ? <Markdown content={body} /> : <p className="preview-placeholder">开始输入后，这里会显示预览。</p>}</div> : <textarea className="editor-body" value={body} onChange={(event) => { setBody(event.target.value); setError(''); }} placeholder="用自己的话记录理解、问题或下一步行动…\n\n支持 Markdown：## 标题、**加粗**、- 列表" rows={14} autoFocus />}
      <div className="editor-actions"><label className="check-line"><input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} /><span>置顶这篇笔记</span></label><label className="check-line"><input type="checkbox" checked={review} onChange={(event) => setReview(event.target.checked)} /><span><Sparkles size={14} />加入间隔复习</span></label></div>
      {review && <p className="form-hint">保存后会生成一张问答卡，并保留来源关系。</p>}{error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </Modal>;
}

export function ArticleEditorModal({ article, initialSourceId, initialNoteId, onClose, notify }: { article?: Article; initialSourceId?: string; initialNoteId?: string; onClose: () => void; notify: PageProps['notify'] }) {
  const { state, addArticle, updateArticle } = useLearning();
  const initialNote = state.notes.find((note) => note.id === initialNoteId);
  const [title, setTitle] = useState(article?.title ?? (initialNote ? `${initialNote.title}：初稿` : ''));
  const [body, setBody] = useState(article?.body ?? (initialNote ? [initialNote.quote ? `> ${initialNote.quote}\n\n` : '', initialNote.body].join('') : ''));
  const [status, setStatus] = useState<ArticleStatus>(article?.status ?? 'draft');
  const [sourceIds, setSourceIds] = useState<string[]>(article?.sourceIds ?? (initialSourceId ? [initialSourceId] : initialNote?.sourceId ? [initialNote.sourceId] : []));
  const [noteIds, setNoteIds] = useState<string[]>(article?.noteIds ?? (initialNoteId ? [initialNoteId] : []));
  const [tags, setTags] = useState(article?.tags.join('，') ?? '');
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const wordCount = useMemo(() => stripMarkdown(body).replace(/\s/g, '').length, [body]);

  const toggle = (value: string, values: string[], setter: (next: string[]) => void) => {
    setter(values.includes(value) ? values.filter((entry) => entry !== value) : [...values, value]);
  };

  const save = () => {
    if (!title.trim()) { setError('给文章起一个标题'); return; }
    if (!body.trim()) { setError('写下一点正文再保存'); return; }
    const payload = {
      title: title.trim(), body: body.trim(), status, sourceIds, noteIds,
      tags: tags.split(/[,，]/).map((value) => value.trim()).filter(Boolean).slice(0, 8),
    };
    if (article) updateArticle(article.id, payload);
    else addArticle(payload);
    notify(article ? '文章已更新' : '文章草稿已创建', 'success');
    onClose();
  };

  return <Modal title={article ? '编辑文章' : '新建文章'} description="文章可以引用多条笔记和多本书，来源关系会随正文一起保存。" onClose={onClose} wide footer={<><span className="modal-shortcut">{wordCount} 字</span><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Check} onClick={save}>保存文章</Button></>}>
    <div className="article-editor" onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') save(); }}>
      <div className="editor-toolbar"><div className="article-status-select"><select aria-label="文章状态" value={status} onChange={(event) => setStatus(event.target.value as ArticleStatus)}>{(Object.keys(articleStatusMeta) as ArticleStatus[]).map((value) => <option key={value} value={value}>{articleStatusMeta[value].label}</option>)}</select></div><div><button className={!preview ? 'active' : ''} onClick={() => setPreview(false)}>编辑</button><button className={preview ? 'active' : ''} onClick={() => setPreview(true)}>预览</button></div></div>
      <input className="editor-title" value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="文章标题" />
      <div className="article-editor-layout">
        <div>{preview ? <div className="editor-preview article-preview">{body ? <Markdown content={body} /> : <p className="preview-placeholder">开始输入后，这里会显示预览。</p>}</div> : <textarea className="editor-body article-body" value={body} onChange={(event) => { setBody(event.target.value); setError(''); }} placeholder={'从一个问题开始…\n\n## 小节标题\n\n用自己的话写，引用笔记时保留来源。'} rows={18} autoFocus />}</div>
        <aside className="article-link-panel">
          <label className="field"><span>文章标签</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="写作，阅读方法" /></label>
          <div className="article-link-group"><div><BookOpen size={14} /><strong>引用来源</strong><span>{sourceIds.length}</span></div>{state.sources.map((source) => <label className="check-line compact" key={source.id}><input type="checkbox" checked={sourceIds.includes(source.id)} onChange={() => toggle(source.id, sourceIds, setSourceIds)} /><span>{source.title}</span></label>)}{!state.sources.length && <p className="form-hint">先添加一本书或资料，再建立引用。</p>}</div>
          <div className="article-link-group"><div><NotebookPen size={14} /><strong>引用笔记</strong><span>{noteIds.length}</span></div>{state.notes.slice(0, 12).map((note) => <label className="check-line compact" key={note.id}><input type="checkbox" checked={noteIds.includes(note.id)} onChange={() => toggle(note.id, noteIds, setNoteIds)} /><span>{note.title}</span></label>)}{!state.notes.length && <p className="form-hint">阅读后写下的笔记，可以直接成为文章素材。</p>}</div>
        </aside>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </Modal>;
}
