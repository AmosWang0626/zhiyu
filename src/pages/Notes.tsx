import { useEffect, useMemo, useState } from 'react';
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
  const [sort, setSort] = useState<'updated' | 'created'>('updated');
  const [deleting, setDeleting] = useState<Note | null>(null);
  useEffect(() => {
    const openFromCommand = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      const note = state.notes.find((entry) => entry.id === id);
      if (note) openNoteEditor(note);
    };
    window.addEventListener('zhiyu-open-note', openFromCommand);
    return () => window.removeEventListener('zhiyu-open-note', openFromCommand);
  }, [state.notes, openNoteEditor]);
  const tags = useMemo(() => [...new Set(state.notes.flatMap((note) => note.tags))], [state.notes]);
  const notes = useMemo(() => state.notes.filter((note) => {
    const matchesQuery = !query || [note.title, note.body, ...note.tags].join(' ').toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (tag === 'all' || note.tags.includes(tag)) && (filter === 'all' || filter === 'pinned' && note.pinned || filter === 'review' && note.review);
  }).sort((a, b) => Number(b.pinned) - Number(a.pinned) || (sort === 'updated' ? b.updatedAt : b.createdAt).localeCompare(sort === 'updated' ? a.updatedAt : a.createdAt)), [state.notes, query, filter, tag, sort]);

  return <div className="page notes-page">
    <PageHeader title="学习笔记" description="记录理解、问题与灵感。笔记不必完美，但要能在未来被重新找到。" actions={<Button variant="primary" icon={Plus} onClick={() => openNoteEditor()}>新建笔记</Button>} />
    <div className="notes-stats"><div><NotebookPen size={17} /><strong>{state.notes.length}</strong><span>全部笔记</span></div><div><Pin size={17} /><strong>{state.notes.filter((note) => note.pinned).length}</strong><span>置顶笔记</span></div><div><Sparkles size={17} /><strong>{state.notes.filter((note) => note.review).length}</strong><span>进入复习</span></div><div><Layers3 size={17} /><strong>{tags.length}</strong><span>知识标签</span></div></div>

    <div className="notes-controls"><Segmented value={filter} onChange={setFilter} label="笔记筛选" options={[{ value: 'all', label: '全部笔记' }, { value: 'pinned', label: '已置顶' }, { value: 'review', label: '待复习' }]} /><div><SearchInput value={query} onChange={setQuery} placeholder="搜索笔记内容…" /><select aria-label="笔记排序" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="updated">最近更新</option><option value="created">最近创建</option></select></div></div>
    <div className="filter-row"><span>标签</span><Tag active={tag === 'all'} onClick={() => setTag('all')}>全部</Tag>{tags.map((value) => <Tag key={value} active={tag === value} onClick={() => setTag(value)}>{value}</Tag>)}</div>

    {notes.length ? <div className="notes-grid">{notes.map((note) => <article className={`note-card note-${note.color}`} key={note.id}>
      <div className="note-card-top"><span>{state.items.find((item) => item.id === note.itemId)?.title ?? '独立笔记'}</span><div><IconButton label={note.pinned ? '取消置顶' : '置顶笔记'} icon={Pin} className={note.pinned ? 'active' : ''} onClick={() => updateNote(note.id, { pinned: !note.pinned })} /><IconButton label="删除笔记" icon={Trash2} onClick={() => setDeleting(note)} /></div></div>
      <button className="note-title" onClick={() => openNoteEditor(note)}><h2>{note.title}</h2></button>
      {note.quote && <blockquote>{note.quote}</blockquote>}
      <button className="note-body" onClick={() => openNoteEditor(note)}><Markdown content={note.body} /></button>
      <div className="note-card-footer"><div>{note.tags.slice(0, 3).map((value) => <Tag key={value}>{value}</Tag>)}</div><span>{formatDate(note.updatedAt, { month: 'numeric', day: 'numeric' })}</span></div>
      <button className={`note-review-toggle ${note.review ? 'active' : ''}`} onClick={() => { setNoteReview(note.id, !note.review); notify(note.review ? '已移出复习队列' : '已生成复习卡', 'success'); }}><Sparkles size={13} />{note.review ? '已加入复习' : '加入复习'}</button>
    </article>)}</div> : <EmptyState icon={NotebookPen} title={query ? '没有匹配的笔记' : '从第一条笔记开始'} description="用自己的话写下一个观点、一个问题，或今天最有收获的瞬间。" action={<Button variant="primary" icon={Plus} onClick={() => openNoteEditor()}>新建笔记</Button>} />}

    <div className="notes-bottom-hint"><BookOpenCheck size={17} /><span>好笔记的标准不是完整，而是未来的你能看懂，并知道下一步做什么。</span></div>
    {deleting && <ConfirmDialog title="删除这条笔记？" description={`“${deleting.title}”以及由它生成的复习卡会一起删除。`} confirmLabel="删除笔记" onClose={() => setDeleting(null)} onConfirm={() => { deleteNote(deleting.id); notify('笔记已删除', 'success'); }} />}
  </div>;
}
