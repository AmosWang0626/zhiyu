import { useMemo, useState } from 'react';
import { BookOpenCheck, Layers3, NotebookPen, Pin, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, EmptyState, IconButton, Markdown, PageHeader, SearchInput, Segmented, Tag } from '../components';
import { useLearning } from '../store';
import type { Note, PageProps } from '../types';
import { formatDate, stripMarkdown } from '../utils';

type NoteFilter = 'all' | 'pinned' | 'review';

export default function Notes({ openNoteEditor, notify }: PageProps) {
  const { state, updateNote, deleteNote, setNoteReview } = useLearning();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<NoteFilter>('all');
  const [tag, setTag] = useState('all');
  const [sourceId, setSourceId] = useState('all');
  const [sort, setSort] = useState<'updated' | 'created'>('updated');
  const [deleting, setDeleting] = useState<Note | null>(null);

  const tags = useMemo(() => [...new Set(state.notes.flatMap((note) => note.tags))], [state.notes]);
  const notes = useMemo(() => state.notes.filter((note) => {
    const matchesQuery = !query || [note.title, note.body, note.quote ?? '', ...note.tags].join(' ').toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (tag === 'all' || note.tags.includes(tag)) && (sourceId === 'all' || note.sourceId === sourceId) && (filter === 'all' || filter === 'pinned' && note.pinned || filter === 'review' && note.review);
  }).sort((a, b) => Number(b.pinned) - Number(a.pinned) || (sort === 'updated' ? b.updatedAt : b.createdAt).localeCompare(sort === 'updated' ? a.updatedAt : a.createdAt)), [state.notes, query, filter, tag, sourceId, sort]);

  return <div className="page notes-page">
    <PageHeader title="笔记" description="跨书籍整理理解、问题与证据。标签和来源筛选让旧笔记重新进入当前思考。" actions={<Button variant="primary" icon={Plus} onClick={() => openNoteEditor()}>新建笔记</Button>} />
    <div className="notes-stats"><div><NotebookPen size={17} /><strong>{state.notes.length}</strong><span>全部笔记</span></div><div><BookOpenCheck size={17} /><strong>{new Set(state.notes.map((note) => note.sourceId).filter(Boolean)).size}</strong><span>关联来源</span></div><div><Pin size={17} /><strong>{state.notes.filter((note) => note.pinned).length}</strong><span>置顶笔记</span></div><div><Sparkles size={17} /><strong>{state.notes.filter((note) => note.review).length}</strong><span>进入回顾</span></div></div>

    <div className="notes-controls"><Segmented value={filter} onChange={setFilter} label="笔记筛选" options={[{ value: 'all', label: '全部笔记' }, { value: 'pinned', label: '已置顶' }, { value: 'review', label: '待回顾' }]} /><div><SearchInput value={query} onChange={setQuery} placeholder="搜索笔记内容…" /><select aria-label="按来源筛选" value={sourceId} onChange={(event) => setSourceId(event.target.value)}><option value="all">全部来源</option>{state.sources.map((source) => <option key={source.id} value={source.id}>{source.title}</option>)}</select><select aria-label="笔记排序" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="updated">最近更新</option><option value="created">最近创建</option></select></div></div>
    <div className="filter-row"><span>主题</span><Tag active={tag === 'all'} onClick={() => setTag('all')}>全部</Tag>{tags.map((value) => <Tag key={value} active={tag === value} onClick={() => setTag(value)}>{value}</Tag>)}</div>

    {notes.length ? <div className="notes-grid">{notes.map((note) => <article className={`note-card note-${note.color}`} key={note.id}>
      <div className="note-card-top"><span>{state.sources.find((source) => source.id === note.sourceId)?.title ?? '独立笔记'}</span><div><IconButton label={note.pinned ? '取消置顶' : '置顶笔记'} icon={Pin} className={note.pinned ? 'active' : ''} onClick={() => updateNote(note.id, { pinned: !note.pinned })} /><IconButton label="删除笔记" icon={Trash2} onClick={() => setDeleting(note)} /></div></div>
      <button className="note-title" onClick={() => openNoteEditor(note)}><h2>{note.title}</h2></button>
      {note.locator && <div className="note-locator">{[note.locator.chapter && `章节：${note.locator.chapter}`, note.locator.page && `页码：${note.locator.page}`, note.locator.time && `时间：${note.locator.time}`].filter(Boolean).join(' · ')}</div>}
      {note.quote && <blockquote>{note.quote}</blockquote>}
      <button className="note-body" onClick={() => openNoteEditor(note)}><Markdown content={note.body} /></button>
      <div className="note-card-footer"><div>{note.tags.slice(0, 3).map((value) => <Tag key={value}>{value}</Tag>)}</div><span>{formatDate(note.updatedAt, { month: 'numeric', day: 'numeric' })}</span></div>
      <button className={`note-review-toggle ${note.review ? 'active' : ''}`} onClick={() => { setNoteReview(note.id, !note.review); notify(note.review ? '已移出回顾队列' : '已生成复习卡', 'success'); }}><Sparkles size={13} />{note.review ? '已加入回顾' : '加入回顾'}</button>
    </article>)}</div> : <EmptyState icon={NotebookPen} title={query ? '没有匹配的笔记' : '从第一条笔记开始'} description="记下一个观点、一个问题，或今天最有收获的瞬间。" action={<Button variant="primary" icon={Plus} onClick={() => openNoteEditor()}>新建笔记</Button>} />}

    <div className="notes-bottom-hint"><Layers3 size={17} /><span>{stripMarkdown('好笔记的标准不是完整，而是未来的你能看懂，并知道下一步做什么。')}</span></div>
    {deleting && <ConfirmDialog title="删除这条笔记？" description={`“${deleting.title}”以及由它生成的复习卡会一起删除。`} confirmLabel="删除笔记" onClose={() => setDeleting(null)} onConfirm={() => { deleteNote(deleting.id); notify('笔记已删除', 'success'); }} />}
  </div>;
}
