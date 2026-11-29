import { useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, BookOpen, CalendarDays, Clock3, FilePenLine,
  FileText, NotebookPen, Pencil, SearchX,
} from 'lucide-react';
import { articleStatusMeta, Button, EmptyState, Markdown, PageHeader, SearchInput, Segmented, Tag } from '../components';
import { useLearning } from '../store';
import type { Article, Note, PageProps } from '../types';
import { formatDate, stripMarkdown } from '../utils';

type ReadingFilter = 'all' | 'note' | 'article';
type ReadingItem = Note | Article;

interface ReadingEntry {
  kind: 'note' | 'article';
  item: ReadingItem;
}

function readingRoute(kind: ReadingEntry['kind'], id: string) {
  return `${kind}:${id}`;
}

function entrySourceId(entry: ReadingEntry) {
  return entry.kind === 'note'
    ? (entry.item as Note).sourceId
    : (entry.item as Article).sourceIds[0];
}

export default function Reading({ navigate, selectedReadingId, openNoteEditor, openArticleEditor }: PageProps) {
  const { state } = useLearning();
  const [filter, setFilter] = useState<ReadingFilter>('all');
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('all');

  const entries = useMemo<ReadingEntry[]>(() => [
    ...state.notes.map((item): ReadingEntry => ({ kind: 'note', item })),
    ...state.articles.map((item): ReadingEntry => ({ kind: 'article', item })),
  ], [state.notes, state.articles]);

  const tags = useMemo(() => [...new Set(entries.flatMap((entry) => entry.item.tags))], [entries]);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return entries.filter((entry) => {
      const item = entry.item;
      const searchable = entry.kind === 'note'
        ? `${item.title} ${item.body} ${(item as Note).quote ?? ''} ${item.tags.join(' ')}`
        : `${item.title} ${item.body} ${item.tags.join(' ')}`;
      return (filter === 'all' || entry.kind === filter)
        && (tag === 'all' || item.tags.includes(tag))
        && (!normalized || searchable.toLowerCase().includes(normalized));
    }).sort((a, b) => b.item.updatedAt.localeCompare(a.item.updatedAt));
  }, [entries, filter, query, tag]);

  const [selectedKind, selectedId] = selectedReadingId?.split(':') ?? [];
  const selectedEntry = entries.find((entry) => entry.kind === selectedKind && entry.item.id === selectedId);

  if (selectedReadingId && !selectedEntry) {
    return <div className="page"><EmptyState icon={SearchX} title="没有找到这篇内容" description="它可能已被删除，或链接已经失效。" action={<Button onClick={() => navigate('reading')}>返回阅览</Button>} /></div>;
  }

  if (selectedEntry) {
    const { kind, item } = selectedEntry;
    const note = kind === 'note' ? item as Note : undefined;
    const article = kind === 'article' ? item as Article : undefined;
    const sourceId = entrySourceId(selectedEntry);
    const source = state.sources.find((entry) => entry.id === sourceId);
    const characters = stripMarkdown(item.body).replace(/\s/g, '').length;

    return <article className="page reading-detail">
      <div className="reading-detail-toolbar">
        <button className="back-link" onClick={() => navigate('reading')}><ArrowLeft size={15} />返回阅览</button>
        <Button size="sm" icon={Pencil} onClick={() => note ? openNoteEditor(note) : openArticleEditor(article)}>{note ? '编辑笔记' : '编辑文章'}</Button>
      </div>

      <header className="reading-detail-header">
        <div className={`reading-kind reading-kind-${kind}`}>{kind === 'note' ? <NotebookPen size={14} /> : <FilePenLine size={14} />}{kind === 'note' ? '学习笔记' : '文章'}{article && <span>{articleStatusMeta[article.status].label}</span>}</div>
        <h1>{item.title}</h1>
        <div className="reading-detail-meta">
          <span><CalendarDays size={14} />{formatDate(item.updatedAt, { year: 'numeric', month: 'long', day: 'numeric' })}更新</span>
          <span><Clock3 size={14} />{characters.toLocaleString('zh-CN')} 字 · 约 {Math.max(1, Math.ceil(characters / 400))} 分钟</span>
          {source && <button onClick={() => navigate('source', source.id)}><BookOpen size={14} />{source.title}</button>}
        </div>
        {note?.locator && <div className="reading-locator">{[note.locator.chapter && `章节：${note.locator.chapter}`, note.locator.page && `页码：${note.locator.page}`, note.locator.time && `时间：${note.locator.time}`].filter(Boolean).join(' · ')}</div>}
        {!!item.tags.length && <div className="reading-detail-tags">{item.tags.map((value) => <Tag key={value}>{value}</Tag>)}</div>}
      </header>

      <div className="reading-detail-body">
        {note?.quote && <blockquote>{note.quote}</blockquote>}
        <Markdown content={item.body} />
      </div>

      {(source || !!article?.noteIds.length) && <section className="reading-related">
        <h2>来源与关联</h2>
        {source && <button onClick={() => navigate('source', source.id)}><BookOpen size={16} /><div><strong>{source.title}</strong><span>{source.author} · {source.type === 'book' ? '书籍' : '学习来源'}</span></div><ArrowRight size={15} /></button>}
        {article?.noteIds.map((id) => {
          const linkedNote = state.notes.find((entry) => entry.id === id);
          return linkedNote ? <button key={id} onClick={() => navigate('reading', readingRoute('note', id))}><NotebookPen size={16} /><div><strong>{linkedNote.title}</strong><span>关联学习笔记</span></div><ArrowRight size={15} /></button> : null;
        })}
      </section>}

      <footer className="reading-detail-footer">
        <span>{note ? '笔记会随学习持续补充。' : '文章保存后即可随时回来阅读。'}</span>
        {note ? <Button size="sm" icon={FilePenLine} onClick={() => openArticleEditor(undefined, note.sourceId, note.id)}>据此写作</Button> : <Button size="sm" icon={Pencil} onClick={() => openArticleEditor(article)}>继续写作</Button>}
      </footer>
    </article>;
  }

  const noteCount = entries.filter((entry) => entry.kind === 'note').length;
  const articleCount = entries.length - noteCount;

  return <div className="page reading-page">
    <PageHeader title="阅览" description="把笔记和文章当成自己的作品来读。按时间浏览，或从主题与来源找到旧内容。" />
    <section className="reading-summary" aria-label="阅览内容统计">
      <div><FileText size={18} /><strong>{entries.length}</strong><span>篇内容</span></div>
      <div><NotebookPen size={18} /><strong>{noteCount}</strong><span>条笔记</span></div>
      <div><FilePenLine size={18} /><strong>{articleCount}</strong><span>篇文章</span></div>
      <p>阅读视图不会修改内容，需要调整时再进入编辑。</p>
    </section>

    <div className="reading-controls">
      <Segmented value={filter} onChange={setFilter} label="阅览内容类型" options={[{ value: 'all', label: '全部' }, { value: 'note', label: '笔记' }, { value: 'article', label: '文章' }]} />
      <SearchInput value={query} onChange={setQuery} placeholder="搜索标题、正文或标签…" label="搜索阅览内容" />
    </div>
    {!!tags.length && <div className="filter-row"><span>主题</span><Tag active={tag === 'all'} onClick={() => setTag('all')}>全部</Tag>{tags.map((value) => <Tag key={value} active={tag === value} onClick={() => setTag(value)}>{value}</Tag>)}</div>}

    {filtered.length ? <div className="reading-feed">{filtered.map((entry) => {
      const source = state.sources.find((item) => item.id === entrySourceId(entry));
      const article = entry.kind === 'article' ? entry.item as Article : undefined;
      const date = new Date(entry.item.updatedAt);
      return <button className="reading-entry" key={`${entry.kind}:${entry.item.id}`} onClick={() => navigate('reading', readingRoute(entry.kind, entry.item.id))}>
        <span className="reading-entry-date"><strong>{date.getDate()}</strong><small>{date.getMonth() + 1} 月</small></span>
        <span className="reading-entry-copy">
          <span className={`reading-kind reading-kind-${entry.kind}`}>{entry.kind === 'note' ? <NotebookPen size={13} /> : <FilePenLine size={13} />}{entry.kind === 'note' ? '笔记' : '文章'}{article && <span>{articleStatusMeta[article.status].label}</span>}</span>
          <strong className="reading-entry-title">{entry.item.title}</strong>
          <span className="reading-entry-excerpt">{stripMarkdown(entry.item.body).slice(0, 180)}</span>
          <span className="reading-entry-meta">{source && <span><BookOpen size={12} />{source.title}</span>}<span>{formatDate(entry.item.updatedAt, { year: 'numeric', month: 'numeric', day: 'numeric' })}</span></span>
          {!!entry.item.tags.length && <span className="reading-entry-tags">{entry.item.tags.slice(0, 4).map((value) => <Tag key={value}>{value}</Tag>)}</span>}
        </span>
        <ArrowRight className="reading-entry-arrow" size={18} />
      </button>;
    })}</div> : <EmptyState icon={FileText} title={query || tag !== 'all' ? '没有匹配的内容' : '从笔记和文章开始积累'} description={query || tag !== 'all' ? '试试更短的关键词，或清除主题筛选。' : '写下第一条笔记或一篇文章，它们会自动出现在这里。'} action={<Button onClick={() => { setQuery(''); setTag('all'); setFilter('all'); }}>查看全部内容</Button>} />}
  </div>;
}
