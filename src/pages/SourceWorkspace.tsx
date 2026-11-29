import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, Clock3, ExternalLink, FilePenLine,
  FileText, Link2, NotebookPen, Pencil, Pin, Plus, Sparkles, Upload,
} from 'lucide-react';
import { articleStatusMeta, Button, ContentCover, DurationInput, EmptyState, IconButton, Markdown, Modal, NoteSwatch, ProgressBar, Tag, TypeBadge } from '../components';
import { useLearning } from '../store';
import type { DurationUnit, PageProps, SourceStatus } from '../types';
import { durationToMinutes, formatDate, formatDuration, stripMarkdown, toLocalDate } from '../utils';

type SourceTab = 'notes' | 'articles' | 'content' | 'details';

export default function SourceWorkspace({ navigate, selectedSourceId, openTaskModal, openNoteEditor, openArticleEditor, notify }: PageProps) {
  const { state, updateSource, addSession } = useLearning();
  const source = state.sources.find((entry) => entry.id === selectedSourceId) ?? state.sources.find((entry) => entry.status === 'reading') ?? state.sources[0];
  const [tab, setTab] = useState<SourceTab>('notes');
  const [locationDraft, setLocationDraft] = useState(source?.currentLocation ?? '');
  const [progressDraft, setProgressDraft] = useState(source?.progress ?? 0);
  const [logOpen, setLogOpen] = useState(false);
  const [logDuration, setLogDuration] = useState(0.5);
  const [logUnit, setLogUnit] = useState<DurationUnit>('hour');
  const [contentOpen, setContentOpen] = useState(false);
  const [contentDraft, setContentDraft] = useState('');
  const [contentError, setContentError] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState('');
  const [linkError, setLinkError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocationDraft(source?.currentLocation ?? '');
    setProgressDraft(source?.progress ?? 0);
    setTab('notes');
  }, [source?.id]);

  const notes = useMemo(() => state.notes.filter((note) => note.sourceId === source?.id).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)), [state.notes, source?.id]);
  const articles = useMemo(() => state.articles.filter((article) => article.sourceIds.includes(source?.id ?? '')).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [state.articles, source?.id]);
  const reviewCards = state.reviewCards.filter((card) => card.sourceId === source?.id || card.noteId && notes.some((note) => note.id === card.noteId));

  if (!source) return <div className="page"><EmptyState icon={BookOpen} title="书架还是空的" description="先添加一本书或资料。没有原文也可以建立笔记和文章。" action={<Button variant="primary" icon={Plus} onClick={() => navigate('sources')}>打开书架</Button>} /></div>;

  const saveProgress = () => {
    const progress = Math.round(progressDraft);
    updateSource(source.id, {
      progress,
      currentLocation: locationDraft.trim() || undefined,
      status: progress >= 100 ? 'completed' : progress > 0 ? 'reading' : source.status,
      lastReadAt: new Date().toISOString(),
    });
    notify('阅读位置已更新', 'success');
  };

  const recordSession = () => {
    if (logDuration <= 0) { notify('请填写大于 0 的时长', 'error'); return; }
    addSession({ minutes: durationToMinutes(logDuration, logUnit), sourceId: source.id, kind: source.type === 'video' ? '视频' : '阅读' });
    updateSource(source.id, { lastReadAt: new Date().toISOString(), currentLocation: locationDraft.trim() || source.currentLocation, status: source.status === 'inbox' ? 'reading' : source.status });
    setLogOpen(false);
    notify(`已记录 ${formatDuration(durationToMinutes(logDuration, logUnit))}`, 'success');
  };

  const openContentEditor = () => {
    setContentDraft(source.content ?? '');
    setContentError('');
    setContentOpen(true);
  };

  const saveContent = () => {
    if (!contentDraft.trim()) { setContentError('请先粘贴正文或选择文件'); return; }
    updateSource(source.id, { content: contentDraft.trim(), readingMode: 'local' });
    setContentOpen(false);
    notify('原文已保存', 'success');
  };

  const importContent = async (file?: File) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    if (!/\.(md|markdown|txt)$/i.test(file.name)) { setContentError('请选择 Markdown 或 TXT 文件'); return; }
    if (file.size > 10 * 1024 * 1024) { setContentError('文件不能超过 10 MB'); return; }
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      if (!text.trim()) { setContentError('这份文件没有正文'); return; }
      setContentDraft(text);
      setContentError('');
    } catch {
      setContentError('文件读取失败，请直接粘贴正文');
    }
  };

  const openLinkEditor = () => {
    setLinkDraft(source?.url ?? '');
    setLinkError('');
    setLinkOpen(true);
  };

  const saveLink = () => {
    const url = linkDraft.trim();
    if (url && !/^https?:\/\//i.test(url)) {
      setLinkError('链接需要以 http:// 或 https:// 开头');
      return;
    }
    updateSource(source.id, { url: url || undefined });
    setLinkOpen(false);
    notify('阅读链接已更新', 'success');
  };

  return <div className="source-workspace">
    <header className="source-header">
      <div className="source-header-left"><IconButton label="返回书架" icon={ArrowLeft} onClick={() => navigate('sources')} /><div className="reader-breadcrumb"><button onClick={() => navigate('sources')}>书架</button><ChevronRight size={13} /><span>{source.type === 'book' ? '书籍主页' : '来源主页'}</span></div></div>
      <div className="source-header-title"><TypeBadge type={source.type} /><strong>{source.title}</strong></div>
      <div className="source-header-actions">{source.url && <a className="button button-secondary button-sm" href={source.url} target="_blank" rel="noreferrer"><ExternalLink size={14} />打开阅读链接</a>}<Button size="sm" variant="primary" icon={NotebookPen} onClick={() => openNoteEditor(undefined, source.id, undefined, { chapter: source.currentLocation })}>记笔记</Button></div>
    </header>

    <div className="source-hero">
      <ContentCover item={source} />
      <div className="source-hero-copy"><div className="source-kicker"><TypeBadge type={source.type} /><span>{source.source}</span></div><h1>{source.title}</h1><p className="source-author">{source.author}</p><p className="source-description">{source.description}</p><div className="source-tags">{source.tags.map((value) => <Tag key={value}>{value}</Tag>)}</div></div>
      <div className="source-hero-actions"><Button icon={Clock3} onClick={() => setLogOpen(true)}>记录阅读</Button><Button icon={FilePenLine} onClick={() => openArticleEditor(undefined, source.id)}>写相关文章</Button><Button icon={Check} onClick={() => { updateSource(source.id, { status: source.status === 'completed' ? 'reading' : 'completed', progress: source.status === 'completed' ? source.progress : 100 }); notify(source.status === 'completed' ? '已恢复为学习中' : '已标记完成', 'success'); }}>{source.status === 'completed' ? '恢复学习' : '标记完成'}</Button></div>
    </div>

    <div className="source-layout">
      <main className="source-main">
        <div className="source-tabs" role="tablist" aria-label="书籍工作区">{([['notes', '笔记', NotebookPen, notes.length], ['articles', '文章', FilePenLine, articles.length], ['content', '原文', FileText, source.content ? 1 : 0], ['details', '信息', Link2, 0]] as const).map(([value, label, Icon, count]) => <button key={value} role="tab" aria-selected={tab === value} className={tab === value ? 'active' : ''} onClick={() => setTab(value)}><Icon size={15} />{label}{value !== 'details' && <span>{count}</span>}</button>)}</div>

        {tab === 'notes' && <section className="source-tab-panel">
          <div className="source-panel-heading"><div><h2>阅读笔记</h2><p>按章节、页码或时间位置保存你的理解。</p></div><Button variant="primary" size="sm" icon={Plus} onClick={() => openNoteEditor(undefined, source.id, undefined, { chapter: source.currentLocation })}>新建笔记</Button></div>
          {notes.length ? <div className="source-note-list">{notes.map((note) => <article className="source-note-card" key={note.id}>
            <button className="source-note-main" onClick={() => openNoteEditor(note)}><div className="source-note-top"><NoteSwatch color={note.color} /><strong>{note.title}</strong>{note.pinned && <Pin size={12} />}</div>{note.locator && <div className="note-locator">{[note.locator.chapter && `章节：${note.locator.chapter}`, note.locator.page && `页码：${note.locator.page}`, note.locator.time && `时间：${note.locator.time}`].filter(Boolean).join(' · ')}</div>}{note.quote && <blockquote>{note.quote}</blockquote>}<p>{stripMarkdown(note.body).slice(0, 180)}</p><div className="source-note-footer"><div>{note.tags.slice(0, 4).map((value) => <Tag key={value}>{value}</Tag>)}</div><span>{formatDate(note.updatedAt, { month: 'numeric', day: 'numeric' })}</span></div></button>
            <div className="source-note-actions"><button onClick={() => openArticleEditor(undefined, source.id, note.id)}><FilePenLine size={13} />据此写作</button>{note.review && <span><Sparkles size={12} />复习中</span>}</div>
          </article>)}</div> : <EmptyState icon={NotebookPen} title="还没有阅读笔记" description="从一条摘录、一个问题或自己的转述开始。" action={<Button variant="primary" icon={Plus} onClick={() => openNoteEditor(undefined, source.id, undefined, { chapter: source.currentLocation })}>写第一条笔记</Button>} />}
        </section>}

        {tab === 'articles' && <section className="source-tab-panel">
          <div className="source-panel-heading"><div><h2>相关文章</h2><p>把零散笔记组合成可以继续修改的作品。</p></div><Button variant="primary" size="sm" icon={Plus} onClick={() => openArticleEditor(undefined, source.id)}>新建文章</Button></div>
          {articles.length ? <div className="source-article-list">{articles.map((article) => <button key={article.id} className="source-article-card" onClick={() => openArticleEditor(article)}><div><span className={`article-status status-${articleStatusMeta[article.status].tone}`}>{articleStatusMeta[article.status].label}</span><span>{formatDate(article.updatedAt, { month: 'numeric', day: 'numeric' })}更新</span></div><h3>{article.title}</h3><p>{stripMarkdown(article.body).slice(0, 150)}</p><footer><span>{article.noteIds.length} 条笔记素材</span><ArrowRight size={15} /></footer></button>)}</div> : <EmptyState icon={FilePenLine} title="还没有相关文章" description="从一本书的笔记出发，写下一篇自己的理解。" action={<Button variant="primary" icon={Plus} onClick={() => openArticleEditor(undefined, source.id)}>开始写作</Button>} />}
        </section>}

        {tab === 'content' && <section className="source-tab-panel">
          <div className="source-panel-heading"><div><h2>本地原文</h2><p>这是可选项。你在其他平台阅读时，可以完全跳过。</p></div><Button size="sm" icon={Pencil} onClick={openContentEditor}>{source.content ? '编辑原文' : '添加原文'}</Button></div>
          {source.content ? <div className="source-document"><Markdown content={source.content} /></div> : <EmptyState icon={FileText} title="这本书没有本地原文" description="不影响使用。你仍然可以记录章节、页码、摘录，并围绕这本书写作。" action={<Button icon={Upload} onClick={openContentEditor}>添加原文</Button>} />}
        </section>}

        {tab === 'details' && <section className="source-tab-panel source-details-panel">
          <div className="source-panel-heading"><div><h2>来源信息</h2><p>保留回到原始阅读平台的入口。</p></div></div>
          <dl className="detail-list"><div><dt>作者</dt><dd>{source.author}</dd></div><div><dt>来源</dt><dd>{source.source}</dd></div><div><dt>阅读方式</dt><dd>{source.readingMode === 'external' ? '其他平台' : '本地原文'}</dd></div><div><dt>添加日期</dt><dd>{formatDate(source.addedAt)}</dd></div><div><dt>最近学习</dt><dd>{source.lastReadAt ? formatDate(source.lastReadAt) : '尚未记录'}</dd></div><div><dt>状态</dt><dd><select aria-label="来源状态" value={source.status} onChange={(event) => updateSource(source.id, { status: event.target.value as SourceStatus })}><option value="inbox">待开始</option><option value="reading">进行中</option><option value="paused">已暂停</option><option value="completed">已完成</option><option value="archived">已归档</option></select></dd></div></dl>
          {source.url ? <a className="source-link" href={source.url} target="_blank" rel="noreferrer"><ExternalLink size={15} />打开原始阅读链接</a> : <p className="form-hint">还没有阅读链接，可以在编辑来源时补充。</p>}
          <Button icon={Link2} onClick={openLinkEditor}>编辑阅读链接</Button>
        </section>}
      </main>

      <aside className="source-sidebar">
        <section className="source-progress-card"><div className="side-section-heading"><h3>阅读位置</h3><strong>{source.progress}%</strong></div><ProgressBar value={source.progress} /><label className="field"><span>当前章节 / 位置</span><input value={locationDraft} onChange={(event) => setLocationDraft(event.target.value)} placeholder="例如：第 7 章" /></label><label className="field"><span>阅读进度</span><input type="range" min="0" max="100" value={progressDraft} onChange={(event) => setProgressDraft(Number(event.target.value))} /></label><Button size="sm" variant="primary" icon={Check} onClick={saveProgress}>保存位置</Button></section>
        <section className="source-side-card"><div className="side-section-heading"><h3>快速记录</h3><NotebookPen size={15} /></div><p>把章节或页码带入笔记，未来能更快回到上下文。</p><Button size="sm" icon={Plus} onClick={() => openNoteEditor(undefined, source.id, undefined, { chapter: source.currentLocation })}>新建笔记</Button><Button size="sm" icon={FilePenLine} onClick={() => openArticleEditor(undefined, source.id)}>围绕本书写作</Button></section>
        <section className="source-side-card"><div className="side-section-heading"><h3>回顾</h3><Sparkles size={15} /></div><div className="source-review-stat"><strong>{reviewCards.filter((card) => card.due <= toLocalDate()).length}</strong><span>张卡片到期</span></div><Button size="sm" onClick={() => navigate('review')}>打开回顾</Button></section>
        <section className="source-side-card source-link-card"><div className="side-section-heading"><h3>原始来源</h3><ExternalLink size={15} /></div><p>{source.source}</p>{source.url ? <a href={source.url} target="_blank" rel="noreferrer">前往阅读平台 <ArrowRight size={13} /></a> : <span>暂未添加阅读链接</span>}</section>
      </aside>
    </div>

    {linkOpen && <Modal title="编辑阅读链接" description="保存你实际阅读的平台入口，知屿不会抓取或上传内容。" onClose={() => setLinkOpen(false)} footer={<><Button onClick={() => setLinkOpen(false)}>取消</Button><Button variant="primary" icon={Check} onClick={saveLink}>保存链接</Button></>}><div className="form-stack"><label className="field"><span>阅读链接</span><div className="input-with-icon"><Link2 size={16} /><input value={linkDraft} onChange={(event) => { setLinkDraft(event.target.value); setLinkError(''); }} placeholder="https://…" inputMode="url" autoFocus /></div><small>留空表示暂不添加。</small></label>{linkError && <p className="form-error" role="alert">{linkError}</p>}</div></Modal>}

    {logOpen && <Modal title="记录本次阅读" description="实际时长会进入报告，阅读位置也会一起保存。" onClose={() => setLogOpen(false)} footer={<><Button onClick={() => setLogOpen(false)}>取消</Button><Button variant="primary" icon={Check} onClick={recordSession}>完成记录</Button></>}><div className="form-stack"><label className="field"><span>本次时长</span><DurationInput label="本次阅读时长" value={logDuration} unit={logUnit} onChange={(value, unit) => { setLogDuration(value); setLogUnit(unit); }} /></label><label className="field"><span>读到哪里</span><input value={locationDraft} onChange={(event) => setLocationDraft(event.target.value)} placeholder="例如：第 7 章，第 146 页" /></label></div></Modal>}

    {contentOpen && <Modal title="编辑本地原文" description="只有需要在知屿阅读时才添加。支持 Markdown 或 TXT。" onClose={() => setContentOpen(false)} wide footer={<><Button onClick={() => setContentOpen(false)}>取消</Button><Button variant="primary" icon={Check} onClick={saveContent}>保存原文</Button></>}><div className="content-editor"><div className="editor-toolbar"><Button size="sm" icon={Upload} onClick={() => fileRef.current?.click()}>导入 Markdown / TXT</Button><span>{contentDraft.length} 字符</span></div><textarea className="editor-body content-body" aria-label="本地原文" value={contentDraft} onChange={(event) => { setContentDraft(event.target.value); setContentError(''); }} placeholder="粘贴原文，使用 ## 标题划分章节…" rows={18} autoFocus /></div><input ref={fileRef} className="sr-only" type="file" accept=".md,.markdown,.txt,text/plain,text/markdown" onChange={(event) => importContent(event.target.files?.[0])} />{contentError && <p className="form-error" role="alert">{contentError}</p>}</Modal>}
  </div>;
}
