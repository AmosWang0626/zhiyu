import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, FilePenLine, NotebookPen, Plus, Search, Trash2 } from 'lucide-react';
import { articleStatusMeta, Button, ConfirmDialog, EmptyState, IconButton, PageHeader, SearchInput, Segmented, Tag } from '../components';
import { useLearning } from '../store';
import type { ArticleStatus, PageProps } from '../types';
import { formatDate, stripMarkdown } from '../utils';

type WritingFilter = 'all' | ArticleStatus;

export default function Writing({ openArticleEditor, notify }: PageProps) {
  const { state, deleteArticle } = useLearning();
  const [filter, setFilter] = useState<WritingFilter>('all');
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const articles = useMemo(() => state.articles
    .filter((article) => filter === 'all' || article.status === filter)
    .filter((article) => !query || `${article.title} ${article.body} ${article.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [state.articles, filter, query]);
  const totalWords = state.articles.reduce((sum, article) => sum + stripMarkdown(article.body).replace(/\s/g, '').length, 0);
  const draftCount = state.articles.filter((article) => article.status === 'draft' || article.status === 'editing').length;
  const readyCount = state.articles.filter((article) => article.status === 'ready').length;
  const publishedCount = state.articles.filter((article) => article.status === 'published').length;

  return <div className="page writing-page">
    <PageHeader title="写作" description="让阅读笔记成为文章素材。每篇文章都可以回链到来源书籍与具体笔记。" actions={<Button variant="primary" icon={Plus} onClick={() => openArticleEditor()}>新建文章</Button>} />
    <section className="writing-stats"><div><FilePenLine size={18} /><strong>{draftCount}</strong><span>草稿与写作中</span></div><div><CheckCircle2 size={18} /><strong>{readyCount}</strong><span>待校对</span></div><div><BookOpen size={18} /><strong>{publishedCount}</strong><span>已发布</span></div><div><NotebookPen size={18} /><strong>{totalWords.toLocaleString('zh-CN')}</strong><span>累计字数</span></div></section>

    <div className="writing-controls"><Segmented value={filter} onChange={setFilter} label="文章状态筛选" options={[{ value: 'all', label: '全部文章' }, { value: 'draft', label: '草稿' }, { value: 'editing', label: '写作中' }, { value: 'ready', label: '待校对' }, { value: 'published', label: '已发布' }]} /><SearchInput value={query} onChange={setQuery} placeholder="搜索文章标题、正文、标签…" /></div>

    {articles.length ? <div className="article-grid">{articles.map((article) => {
      const words = stripMarkdown(article.body).replace(/\s/g, '').length;
      return <article className="article-card" key={article.id}>
        <div className="article-card-top"><span className={`article-status status-${articleStatusMeta[article.status].tone}`}>{articleStatusMeta[article.status].label}</span><IconButton label="删除文章" icon={Trash2} onClick={() => setDeleting(article.id)} /></div>
        <button className="article-card-main" onClick={() => openArticleEditor(article)}><h2>{article.title}</h2><p>{stripMarkdown(article.body).slice(0, 170)}</p></button>
        <div className="article-source-row">{article.sourceIds.slice(0, 2).map((id) => { const source = state.sources.find((entry) => entry.id === id); return source ? <span key={id}><BookOpen size={12} />{source.title}</span> : null; })}{article.sourceIds.length > 2 && <span>+{article.sourceIds.length - 2}</span>}</div>
        <div className="article-tags">{article.tags.slice(0, 4).map((value) => <Tag key={value}>{value}</Tag>)}</div>
        <footer><div><span>{words} 字</span><span>{article.noteIds.length} 条笔记</span><span>{formatDate(article.updatedAt, { month: 'numeric', day: 'numeric' })}更新</span></div><button onClick={() => openArticleEditor(article)}>继续写作 <ArrowRight size={14} /></button></footer>
      </article>;
    })}</div> : <EmptyState icon={FilePenLine} title={query ? '没有匹配的文章' : '从一篇草稿开始'} description="先写下一个问题或一个观点。写作过程中再连接书籍和笔记。" action={<Button variant="primary" icon={Plus} onClick={() => openArticleEditor()}>新建文章</Button>} />}

    {deleting && <ConfirmDialog title="删除这篇文章？" description="文章会从写作区和来源书籍中移除，已经生成的复习卡与学习记录不受影响。" confirmLabel="删除文章" onClose={() => setDeleting(null)} onConfirm={() => { deleteArticle(deleting); notify('文章已删除', 'success'); }} />}
  </div>;
}
