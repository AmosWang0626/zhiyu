import { useMemo, useState } from 'react';
import {
  Archive, ArrowDownUp, BookOpen, Check, CheckCheck, ChevronRight, Grid2X2, List,
  Plus, Star, Trash2,
} from 'lucide-react';
import { Button, ContentCover, EmptyState, IconButton, PageHeader, ProgressBar, SearchInput, Tag, TypeBadge, contentMeta } from '../components';
import { useLearning } from '../store';
import type { ContentStatus, ContentType, LearningItem, PageProps } from '../types';
import { formatDate, formatDuration, truncateText } from '../utils';

type FilterType = 'all' | ContentType;
type Layout = 'grid' | 'list';

export default function Library({ navigate, openQuickAdd, notify }: PageProps) {
  const { state, updateItem, deleteItem } = useLearning();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<FilterType>('all');
  const [status, setStatus] = useState<'active' | ContentStatus>('active');
  const [tag, setTag] = useState('all');
  const [sort, setSort] = useState<'recent' | 'title' | 'progress'>('recent');
  const [layout, setLayout] = useState<Layout>('grid');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const tags = useMemo(() => [...new Set(state.items.flatMap((item) => item.tags))].slice(0, 12), [state.items]);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return state.items
      .filter((item) => type === 'all' || item.type === type)
      .filter((item) => status === 'active' ? item.status !== 'archived' : item.status === status)
      .filter((item) => tag === 'all' || item.tags.includes(tag))
      .filter((item) => !normalized || [item.title, item.author, item.description, item.source, ...item.tags].join(' ').toLowerCase().includes(normalized))
      .sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title, 'zh-CN') : sort === 'progress' ? b.progress - a.progress : (b.lastReadAt ?? b.addedAt).localeCompare(a.lastReadAt ?? a.addedAt));
  }, [state.items, type, status, tag, query, sort]);

  const toggleSelected = (id: string) => setSelected((current) => {
    const next = new Set(current);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const bulkAction = (action: 'archive' | 'complete' | 'delete') => {
    const ids = [...selected];
    ids.forEach((id) => {
      if (action === 'delete') deleteItem(id);
      else updateItem(id, action === 'archive' ? { status: 'archived' } : { status: 'completed', progress: 100 });
    });
    notify(action === 'delete' ? `已删除 ${ids.length} 条内容` : action === 'archive' ? `已归档 ${ids.length} 条内容` : `已完成 ${ids.length} 条内容`, 'success');
    setSelected(new Set());
  };

  return <div className="page library-page">
    <PageHeader title="内容库" description="把想读、想学、想回看的内容放在一起，按自己的节奏推进。" actions={<><span className="library-total">{state.items.filter((item) => item.status !== 'archived').length} 条内容</span><Button variant="primary" icon={Plus} onClick={openQuickAdd}>添加内容</Button></>} />

    <div className="type-tabs" role="tablist" aria-label="内容类型">
      {(['all', 'article', 'book', 'video', 'course', 'podcast'] as FilterType[]).map((value) => {
        const Icon = value === 'all' ? BookOpen : contentMeta[value].icon;
        const count = value === 'all' ? state.items.filter((item) => item.status !== 'archived').length : state.items.filter((item) => item.type === value && item.status !== 'archived').length;
        return <button key={value} role="tab" aria-selected={type === value} className={type === value ? 'active' : ''} onClick={() => setType(value)}><Icon size={16} />{value === 'all' ? '全部' : contentMeta[value].label}<span>{count}</span></button>;
      })}
    </div>

    <div className="library-toolbar">
      <SearchInput value={query} onChange={setQuery} placeholder="搜索标题、作者、标签…" />
      <select aria-label="按状态筛选" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="active">学习中</option><option value="inbox">待开始</option><option value="reading">进行中</option><option value="paused">已暂停</option><option value="completed">已完成</option><option value="archived">已归档</option></select>
      <select aria-label="排序方式" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="recent">最近学习</option><option value="title">按标题</option><option value="progress">按进度</option></select>
      <div className="layout-toggle"><IconButton label="卡片视图" icon={Grid2X2} className={layout === 'grid' ? 'active' : ''} onClick={() => setLayout('grid')} /><IconButton label="列表视图" icon={List} className={layout === 'list' ? 'active' : ''} onClick={() => setLayout('list')} /></div>
    </div>

    <div className="filter-row"><span>标签</span><Tag active={tag === 'all'} onClick={() => setTag('all')}>全部</Tag>{tags.map((value) => <Tag key={value} active={tag === value} onClick={() => setTag(value)}>{value}</Tag>)}</div>

    {selected.size > 0 && <div className="bulk-bar"><span><CheckCheck size={16} />已选择 {selected.size} 条</span><div><Button size="sm" icon={Check} onClick={() => bulkAction('complete')}>标记完成</Button><Button size="sm" icon={Archive} onClick={() => bulkAction('archive')}>归档</Button><Button size="sm" variant="danger" icon={Trash2} onClick={() => bulkAction('delete')}>删除</Button></div></div>}

    {filtered.length ? <div className={`content-grid layout-${layout}`}>
      {filtered.map((item) => <LibraryCard key={item.id} item={item} layout={layout} selected={selected.has(item.id)} onSelect={() => toggleSelected(item.id)} onOpen={() => navigate('reader', item.id)} onFavorite={() => updateItem(item.id, { favorite: !item.favorite })} onArchive={() => { updateItem(item.id, { status: 'archived' }); notify('内容已归档', 'success'); }} />)}
    </div> : <EmptyState icon={BookOpen} title="没有找到匹配的内容" description={query ? '试试更短的关键词，或清除类型和标签筛选。' : '收藏一篇好文章，或添加一本正在读的书。'} action={<><Button onClick={() => { setQuery(''); setType('all'); setStatus('active'); setTag('all'); }}>清除筛选</Button><Button variant="primary" icon={Plus} onClick={openQuickAdd}>添加内容</Button></>} />}

    <div className="library-footer"><span>共 {filtered.length} 条结果</span><span><ArrowDownUp size={13} />内容保存在本机，可随时导出备份</span></div>
  </div>;
}

function LibraryCard({ item, layout, selected, onSelect, onOpen, onFavorite, onArchive }: { item: LearningItem; layout: Layout; selected: boolean; onSelect: () => void; onOpen: () => void; onFavorite: () => void; onArchive: () => void }) {
  return <article className={`library-card ${selected ? 'selected' : ''}`}>
    <div className="card-select"><label><input type="checkbox" checked={selected} onChange={onSelect} aria-label={`选择${item.title}`} /><span>{selected && <Check size={12} />}</span></label></div>
    <button className="cover-button" onClick={onOpen} aria-label={`打开${item.title}`}><ContentCover item={item} /></button>
    <div className="library-card-body">
      <div className="library-card-top"><TypeBadge type={item.type} /><button className={`star-button ${item.favorite ? 'active' : ''}`} onClick={onFavorite} aria-label={item.favorite ? `取消收藏${item.title}` : `收藏${item.title}`}><Star size={16} fill={item.favorite ? 'currentColor' : 'none'} /></button></div>
      <button className="library-title" onClick={onOpen} title={item.title} aria-label={`打开${item.title}`}><h3>{truncateText(item.title, 8)}</h3></button>
      <p className="library-author">{item.author}</p>
      {layout === 'grid' && <p className="library-description">{item.description}</p>}
      <div className="library-tags">{item.tags.slice(0, layout === 'grid' ? 2 : 4).map((value) => <Tag key={value}>{value}</Tag>)}</div>
      <div className="library-card-bottom">
        {item.progress > 0 ? <div className="card-progress"><ProgressBar value={item.progress} /><span>{item.progress}%</span></div> : <span className="added-date">{formatDate(item.addedAt)} 添加</span>}
        <button className="card-open" onClick={onOpen} aria-label={`学习${item.title}`}><ChevronRight size={17} /></button>
      </div>
      {layout === 'list' && <div className="list-card-meta"><span>{formatDuration(item.totalMinutes, item.durationUnit)}</span><span>{item.source}</span><button onClick={onArchive}><Archive size={14} />归档</button></div>}
    </div>
  </article>;
}
