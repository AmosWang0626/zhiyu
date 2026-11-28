import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, Bookmark, Check, ChevronRight, Clock3, ExternalLink, FileText,
  Headphones, Highlighter, ListTree, Maximize2, Minus, MoreHorizontal, NotebookPen,
  Pause, Play, Plus, Settings2, Square, Volume2,
} from 'lucide-react';
import { Button, ContentCover, DurationInput, EmptyState, IconButton, Markdown, Modal, NoteSwatch, PageHeader, ProgressBar, Tag, TypeBadge } from '../components';
import { useLearning } from '../store';
import type { ContentStatus, DurationUnit, PageProps } from '../types';
import { durationToMinutes, formatDuration, stripMarkdown } from '../utils';

export default function Reader({ navigate, selectedItemId, openTaskModal, openNoteEditor, notify }: PageProps) {
  const { state, updateItem, addSession } = useLearning();
  const item = state.items.find((entry) => entry.id === selectedItemId) ?? state.items.find((entry) => entry.status === 'reading') ?? state.items[0];
  const [fontSize, setFontSize] = useState(18);
  const [sidebarTab, setSidebarTab] = useState<'notes' | 'outline' | 'details'>('notes');
  const [quote, setQuote] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [logDuration, setLogDuration] = useState(0.25);
  const [logUnit, setLogUnit] = useState<DurationUnit>('hour');
  const [videoTime, setVideoTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const headings = useMemo(() => item?.content?.split('\n').filter((line) => line.startsWith('## ')).map((line) => line.slice(3)) ?? [], [item?.content]);
  const itemNotes = state.notes.filter((note) => note.itemId === item?.id);

  if (!item) return <div className="page"><EmptyState icon={FileText} title="还没有可阅读的内容" description="先去内容库添加一篇文章、一本书或一门课程。" action={<Button variant="primary" onClick={() => navigate('library')}>打开内容库</Button>} /></div>;

  const updateProgress = (progress: number) => {
    updateItem(item.id, { progress: Math.round(progress), status: progress >= 100 ? 'completed' : progress > 0 ? 'reading' : item.status, lastReadAt: new Date().toISOString() });
  };

  const captureSelection = () => {
    const selection = window.getSelection();
    const text = selection?.toString().trim() ?? '';
    if (text && contentRef.current?.contains(selection?.anchorNode ?? null)) setQuote(text.slice(0, 800));
  };

  const toggleSpeech = () => {
    if (!('speechSynthesis' in window)) { notify('当前浏览器不支持朗读', 'error'); return; }
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    const utterance = new SpeechSynthesisUtterance(stripMarkdown(item.content ?? item.description));
    utterance.lang = 'zh-CN';
    utterance.rate = 1;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  };

  const finishSession = () => {
    if (logDuration <= 0) { notify('请填写大于 0 的学习时长', 'error'); return; }
    const minutes = durationToMinutes(logDuration, logUnit);
    updateItem(item.id, { status: 'completed', progress: 100, lastReadAt: new Date().toISOString() });
    addSession({ minutes, itemId: item.id, kind: item.type === 'video' ? '视频' : '阅读' });
    setLogOpen(false);
    notify(`已记录 ${formatDuration(minutes, logUnit)}学习，内容标记为完成`, 'success');
  };

  return <div className="reader-page">
    <header className="reader-header">
      <div className="reader-header-left"><IconButton label="返回内容库" icon={ArrowLeft} onClick={() => navigate('library')} /><div className="reader-breadcrumb"><button onClick={() => navigate('library')}>内容库</button><ChevronRight size={13} /><span>{item.type === 'book' ? '书架' : item.type === 'video' ? '视频' : '阅读器'}</span></div></div>
      <div className="reader-header-title"><TypeBadge type={item.type} /><strong>{item.title}</strong></div>
      <div className="reader-header-actions"><IconButton label={speaking ? '停止朗读' : '朗读正文'} icon={speaking ? Pause : Volume2} onClick={toggleSpeech} /><IconButton label={item.favorite ? '取消收藏' : '收藏内容'} icon={Bookmark} className={item.favorite ? 'active' : ''} onClick={() => updateItem(item.id, { favorite: !item.favorite })} /><Button size="sm" variant="primary" icon={Check} onClick={() => setLogOpen(true)}>结束学习</Button></div>
    </header>

    <div className="reader-layout">
      <main className="reader-main">
        {item.type === 'video' ? <div className="video-lesson">
          {item.videoUrl ? <video ref={videoRef} controls src={item.videoUrl} onTimeUpdate={(event) => { const video = event.currentTarget; setVideoTime(video.currentTime); if (video.duration) updateProgress(video.currentTime / video.duration * 100); }} onEnded={() => updateProgress(100)} /> : <div className="video-placeholder" style={{ '--video-accent': item.accent } as React.CSSProperties}><div className="video-grid" /><button onClick={() => notify('在内容详情中添加视频地址，即可在这里播放', 'info')} aria-label="播放视频"><Play size={30} fill="currentColor" /></button><div><span>课程预览</span><strong>{item.title}</strong><small>{formatDuration(item.totalMinutes, item.durationUnit)} · 可添加视频地址后播放</small></div></div>}
          <div className="video-caption-row"><span><Headphones size={15} />课程文稿</span><span>{Math.floor(videoTime / 60)}:{String(Math.floor(videoTime % 60)).padStart(2, '0')} / {formatDuration(item.totalMinutes, item.durationUnit)}</span></div>
        </div> : <div className="reading-document">
          <div className="document-kicker"><TypeBadge type={item.type} /><span>{item.source}</span><span>{formatDuration(item.totalMinutes, item.durationUnit)}</span></div>
          <h1>{item.title}</h1>
          <div className="document-byline"><span>{item.author}</span><span>更新于 {new Date(item.lastReadAt ?? item.addedAt).toLocaleDateString('zh-CN')}</span></div>
          <p className="document-lead">{item.description}</p>
          <div className="document-tools">
            <div><IconButton label="缩小字号" icon={Minus} onClick={() => setFontSize((value) => Math.max(15, value - 1))} /><span>{fontSize}px</span><IconButton label="放大字号" icon={Plus} onClick={() => setFontSize((value) => Math.min(24, value + 1))} /></div>
            {quote && <Button size="sm" icon={Highlighter} onClick={() => openNoteEditor(undefined, item.id, quote)}>为选中内容记笔记</Button>}
            <IconButton label="朗读正文" icon={speaking ? Pause : Volume2} onClick={toggleSpeech} />
          </div>
          <div ref={contentRef} className="document-content" style={{ fontSize, lineHeight: 1.95 }} onMouseUp={captureSelection}><Markdown content={item.content ?? `${item.description}\n\n${item.content ?? '这份内容还没有正文。你可以在信息栏中添加来源，或先为它记录学习笔记。'}`} /></div>
          <div className="document-end"><span /><NotebookPen size={22} /><span /><h3>读到这里，留下一点自己的思考</h3><p>用自己的话总结，比复制原文更容易发现理解上的缺口。</p><Button variant="primary" icon={Plus} onClick={() => openNoteEditor(undefined, item.id)}>添加笔记</Button></div>
        </div>}

        {item.type === 'video' && item.transcript && <div className="transcript-content"><h2>课程文稿</h2>{item.transcript.map((line) => <button key={line.time} className={videoTime >= line.time ? 'active' : ''} onClick={() => { if (videoRef.current) { videoRef.current.currentTime = line.time; videoRef.current.play().catch(() => undefined); } else { setVideoTime(line.time); notify('已定位到文稿段落，添加视频地址后可同步播放', 'info'); } }}><span>{Math.floor(line.time / 60)}:{String(line.time % 60).padStart(2, '0')}</span><p>{line.text}</p></button>)}</div>}
      </main>

      <aside className="reader-sidebar">
        <div className="reader-side-tabs" role="tablist" aria-label="阅读辅助信息">{([['notes', '笔记', NotebookPen], ['outline', '目录', ListTree], ['details', '信息', Settings2]] as const).map(([value, label, Icon]) => <button key={value} role="tab" aria-selected={sidebarTab === value} className={sidebarTab === value ? 'active' : ''} onClick={() => setSidebarTab(value)}><Icon size={14} />{label}</button>)}</div>

        {sidebarTab === 'notes' && <div className="reader-side-content">
          <div className="reader-progress"><div><span>学习进度</span><strong>{item.progress}%</strong></div><input aria-label="调整学习进度" type="range" min="0" max="100" value={item.progress} onChange={(event) => updateProgress(Number(event.target.value))} /><div><span>{item.progress >= 100 ? '已完成' : item.progress > 0 ? '进行中' : '待开始'}</span><span>{formatDuration(Math.max(0, Math.round(item.totalMinutes * (100 - item.progress) / 100)), item.durationUnit)} 剩余</span></div></div>
          <Button variant="primary" icon={Plus} onClick={() => openNoteEditor(undefined, item.id, quote)}>添加笔记</Button>
          <div className="side-subheading"><span>本篇笔记</span><small>{itemNotes.length}</small></div>
          {itemNotes.map((note) => <button className="reader-note" key={note.id} onClick={() => openNoteEditor(note)}><div><NoteSwatch color={note.color} /><strong>{note.title}</strong></div><p>{stripMarkdown(note.body).slice(0, 95)}</p><span>{note.review ? '已加入复习' : '普通笔记'}</span></button>)}
          {!itemNotes.length && <div className="side-empty"><NotebookPen size={24} /><p>还没有笔记。记录一个问题，也是很好的开始。</p></div>}
        </div>}

        {sidebarTab === 'outline' && <div className="reader-side-content"><div className="side-subheading"><span>文章目录</span><small>{headings.length}</small></div>{headings.map((heading, index) => <button className="outline-item" key={heading} onClick={() => { const blocks = contentRef.current?.querySelectorAll('h2'); blocks?.[index]?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}><span>{String(index + 1).padStart(2, '0')}</span>{heading}</button>)}{!headings.length && <div className="side-empty"><ListTree size={24} /><p>当前内容没有分节标题。</p></div>}<div className="reader-side-divider" /><Button icon={Maximize2} onClick={() => contentRef.current?.requestFullscreen?.()}>全屏阅读</Button></div>}

        {sidebarTab === 'details' && <div className="reader-side-content">
          <ContentCover item={item} small /><h3 className="detail-title">{item.title}</h3><p className="detail-author">{item.author}</p><div className="detail-tags">{item.tags.map((value) => <Tag key={value}>{value}</Tag>)}</div>
          <dl className="detail-list"><div><dt>来源</dt><dd>{item.source}</dd></div><div><dt>预计时长</dt><dd>{formatDuration(item.totalMinutes, item.durationUnit)}</dd></div><div><dt>添加日期</dt><dd>{new Date(item.addedAt).toLocaleDateString('zh-CN')}</dd></div><div><dt>学习状态</dt><dd><select aria-label="学习状态" value={item.status} onChange={(event) => updateItem(item.id, { status: event.target.value as ContentStatus })}><option value="inbox">待开始</option><option value="reading">进行中</option><option value="paused">已暂停</option><option value="completed">已完成</option><option value="archived">已归档</option></select></dd></div></dl>
          {item.url && <a className="source-link" href={item.url} target="_blank" rel="noreferrer"><ExternalLink size={15} />打开原始来源</a>}
          {!item.videoUrl && item.type === 'video' && <p className="video-url-hint">添加内容时填写视频直链，即可使用播放器和同步文稿。</p>}
          <Button icon={Clock3} onClick={() => openTaskModal(item.id)}>加入学习计划</Button>
        </div>}
      </aside>
    </div>

    {logOpen && <Modal title="结束本次学习" description="确认完成状态，并记录实际投入的时间。" onClose={() => setLogOpen(false)} footer={<><Button onClick={() => setLogOpen(false)}>继续学习</Button><Button variant="primary" icon={Check} onClick={finishSession}>完成并记录</Button></>}>
      <label className="field"><span>本次学习时长</span><DurationInput label="本次学习时长" value={logDuration} unit={logUnit} onChange={(value, unit) => { setLogDuration(value); setLogUnit(unit); }} /></label><p className="form-hint">实际时长会用于学习报告，1 天按 8 小时计算。</p>
    </Modal>}
  </div>;
}
