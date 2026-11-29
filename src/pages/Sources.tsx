import { useMemo, useState } from 'react';
import {
  Archive, ArrowDownUp, BookOpen, Check, CheckCheck, ChevronRight, Grid2X2, List,
  NotebookPen, PenLine, Plus, Star, Trash2,
} from 'lucide-react';
import { Button, ContentCover, EmptyState, IconButton, PageHeader, ProgressBar, SearchInput, Tag, TypeBadge, contentMeta } from '../components';
import { useLearning } from '../store';
import type { LearningSource, PageProps, SourceStatus, SourceType } from '../types';
import { formatDate, formatDuration, truncateText } from '../utils';

type FilterType = 'all' | SourceType;
type Layout = 'grid' | 'list';

export default function Sources({ navigate, openQuickAdd, notify }: PageProps) {
  const { state, updateSource, deleteSource } = useLearning();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<FilterType>('book');
  const [status, setStatus] = useState<'active' | SourceStatus>('active');
  const [tag, setTag] = useState('all');
  const [sort, setSort] = useState<'recent' | 'title' | 'progress'>('recent');
  const [layout, setLayout] = useState<Layout>('grid');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const tags = useMemo(() => [...new Set(state.sources.flatMap((source) => source.tags))].slice(0, 12), [state.sources]);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return state.sources
      .filter((source) => type === 'all' || source.type === type)
      .filter((source) => status === 'active' ? source.status !== 'archived' : source.status === status)
      .filter((source) => tag === 'all' || source.tags.includes(tag))
      .filter((source) => !normalized || [source.title, source.author, source.description, source.source, ...source.tags].join(' ').toLowerCase().includes(normalized))
      .sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title, 'zh-CN') : sort === 'progress' ? b.progress - a.progress : (b.lastReadAt ?? b.addedAt).localeCompare(a.lastReadAt ?? a.addedAt));
  }, [state.sources, type, status, tag, query, sort]);

  const toggleSelected = (id: string) => setSelected((current) => {
    const next = new Set(current);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const bulkAction = (action: 'archive' | 'complete' | 'delete') => {
    const ids = [...selected];
    ids.forEach((id) => {
      if (action === 'delete') deleteSource(id);
      else updateSource(id, action === 'archive' ? { status: 'archived' } : { status: 'completed', progress: 100 });
    });
    notify(action === 'delete' ? `已删除 ${ids.length} 条来源` : action === 'archive' ? `已归档 ${ids.length} 条来源` : `已完成 ${ids.length} 条来源`, 'success');
    setSelected(new Set());
  };

  return <div className="page sources-page">
    <PageHeader title="书架" description="把正在读的书和资料放在这里。原文可以在其他平台，笔记与文章留在知屿。" actions={<><span className="library-total">{state.sources.filter((source) => source.status !== 'archived').length} 条来源</span><Button variant="primary" icon={Plus} onClick={openQuickAdd}>添加来源</Button></>} />

    <div className="type-tabs" role="tablist" aria-label="来源类型">
      {(['all', 'book', 'article', 'video', 'course', 'podcast'] as FilterType[]).map((value) => {
        const Icon = value === 'all' ? BookOpen : contentMeta[value].icon;
        const count = value === 'all' ? state.sources.filter((source) => source.status !== 'archived').length : state.sources.filter((source) => source.type === value && source.status !== 'archived').length;
        return <button key={value} role="tab" aria-selected={type === value} className={type === value ? 'active' : ''} onClick={() => setType(value)}><Icon size={16} />{value === 'all' ? '全部' : contentMeta[value].label}<span>{count}</span></button>;
      })}
    </div>

    <div className="library-toolbar">
      <SearchInput value={query} onChange={setQuery} placeholder="搜索书名、作者、标签…" />
      <select aria-label="按状态筛选" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="active">学习中</option><option value="inbox">待开始</option><option value="reading">进行中</option><option value="paused">已暂停</option><option value="completed">已完成</option><option value="archived">已归档</option></select>
      <select aria-label="排序方式" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="recent">最近学习</option><option value="title">按标题</option><option value="progress">按进度</option></select>
      <div className="layout-toggle"><IconButton label="卡片视图" icon={Grid2X2} className={layout === 'grid' ? 'active' : ''} onClick={() => setLayout('grid')} /><IconButton label="列表视图" icon={List} className={layout === 'list' ? 'active' : ''} onClick={() => setLayout('list')} /></div>
    </div>

    <div className="filter-row"><span>标签</span><Tag active={tag === 'all'} onClick={() => setTag('all')}>全部</Tag>{tags.map((value) => <Tag key={value} active={tag === value} onClick={() => setTag(value)}>{value}</Tag>)}</div>

    {selected.size > 0 && <div className="bulk-bar"><span><CheckCheck size={16} />已选择 {selected.size} 条</span><div><Button size="sm" icon={Check} onClick={() => bulkAction('complete')}>标记完成</Button><Button size="sm" icon={Archive} onClick={() => bulkAction('archive')}>归档</Button><Button size="sm" variant="danger" icon={Trash2} onClick={() => bulkAction('delete')}>删除</Button></div></div>}

    {filtered.length ? <div className={`content-grid layout-${layout}`}>
      {filtered.map((source) => <SourceCard key={source.id} source={source} layout={layout} selected={selected.has(source.id)} noteCount={state.notes.filter((note) => note.sourceId === source.id).length} articleCount={state.articles.filter((article) => article.sourceIds.includes(source.id)).length} onSelect={() => toggleSelected(source.id)} onOpen={() => navigate('source', source.id)} onFavorite={() => updateSource(source.id, { favorite: !source.favorite })} onArchive={() => { updateSource(source.id, { status: 'archived' }); notify('来源已归档', 'success'); }} />)}
    </div> : <EmptyState icon={BookOpen} title="书架里还没有这类来源" description={query ? '试试更短的关键词，或清除类型和标签筛选。' : '添加一本书。即使没有原文，也可以先建立书籍主页。'} action={<><Button onClick={() => { setQuery(''); setType('all'); setStatus('active'); setTag('all'); }}>清除筛选</Button><Button variant="primary" icon={Plus} onClick={openQuickAdd}>添加来源</Button></>} />}

    <div className="library-footer"><span>共 {filtered.length} 条结果</span><span><ArrowDownUp size={13} />来源、笔记与文章保存在本机</span></div>
  </div>;
}

function SourceCard({ source, layout, selected, noteCount, articleCount, onSelect, onOpen, onFavorite, onArchive }: { source: LearningSource; layout: Layout; selected: boolean; noteCount: number; articleCount: number; onSelect: () => void; onOpen: () => void; onFavorite: () => void; onArchive: () => void }) {
  return <article className={`library-card ${selected ? 'selected' : ''}`}>
    <div className="card-select"><label><input type="checkbox" checked={selected} onChange={onSelect} aria-label={`选择${source.title}`} /><span>{selected && <Check size={12} />}</span></label></div>
    <button className="cover-button" onClick={onOpen} aria-label={`打开${source.title}`}><ContentCover item={source} /></button>
    <div className="library-card-body">
      <div className="library-card-top"><TypeBadge type={source.type} /><button className={`star-button ${source.favorite ? 'active' : ''}`} onClick={onFavorite} aria-label={source.favorite ? `取消收藏${source.title}` : `收藏${source.title}`}><Star size={16} fill={source.favorite ? 'currentColor' : 'none'} /></button></div>
      <button className="library-title" onClick={onOpen} title={source.title} aria-label={`打开${source.title}`}><h3>{truncateText(source.title, 8)}</h3></button>
      <p className="library-author">{source.author}</p>
      {layout === 'grid' && <p className="library-description">{source.description}</p>}
      <div className="library-tags">{source.tags.slice(0, layout === 'grid' ? 2 : 4).map((value) => <Tag key={value}>{value}</Tag>)}</div>
      <div className="source-counts"><span><NotebookPen size={12} />{noteCount} 篇笔记</span><span><PenLine size={12} />{articleCount} 篇文章</span></div>
      <div className="library-card-bottom">
        {source.progress > 0 ? <div className="card-progress"><ProgressBar value={source.progress} /><span>{source.progress}%</span></div> : <span className="added-date">{formatDate(source.addedAt)} 添加</span>}
        <button className="card-open" onClick={onOpen} aria-label={`打开${source.title}`}><ChevronRight size={17} /></button>
      </div>
      {layout === 'list' && <div className="list-card-meta"><span>{formatDuration(source.totalMinutes, source.durationUnit)}</span><span>{source.source}</span><button onClick={onArchive}><Archive size={14} />归档</button></div>}
    </div>
  </article>;
}
