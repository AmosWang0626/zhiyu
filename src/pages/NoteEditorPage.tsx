import { useState } from 'react';
import { Check, NotebookPen, Sparkles } from 'lucide-react';
import { EditorPageShell } from '../EditorPageShell';
import { MarkdownEditor } from '../MarkdownEditor';
import { Button, EmptyState } from '../components';
import { useLearning } from '../store';
import type { NoteColor, NoteLocator, PageProps } from '../types';

interface NoteEditorPageProps {
  noteId?: string;
  initialSourceId?: string;
  initialQuote?: string;
  initialLocator?: NoteLocator;
  onClose: () => void;
  notify: PageProps['notify'];
}

export default function NoteEditorPage({ noteId, initialSourceId, initialQuote, initialLocator, onClose, notify }: NoteEditorPageProps) {
  const { state, addNote, updateNote, setNoteReview } = useLearning();
  const note = state.notes.find((entry) => entry.id === noteId);
  const [title, setTitle] = useState(note?.title ?? (initialQuote ? '摘录与思考' : ''));
  const [body, setBody] = useState(note?.body ?? (initialQuote ? `> ${initialQuote}\n\n我的理解：\n` : ''));
  const [sourceId, setSourceId] = useState(note?.sourceId ?? initialSourceId ?? '');
  const [locator, setLocator] = useState<NoteLocator>(note?.locator ?? initialLocator ?? {});
  const [tags, setTags] = useState(note?.tags.join('，') ?? '');
  const [color, setColor] = useState<NoteColor>(note?.color ?? 'blue');
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const [review, setReview] = useState(note?.review ?? false);
  const [quote] = useState(note?.quote ?? initialQuote);
  const [error, setError] = useState('');

  if (noteId && !note) return <div className="page"><EmptyState icon={NotebookPen} title="没有找到这条笔记" description="它可能已经被删除，返回笔记列表继续整理。" action={<Button variant="primary" onClick={onClose}>返回</Button>} /></div>;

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

  return <EditorPageShell title={note ? '编辑笔记' : '新建学习笔记'} description="记录理解、问题与证据。章节、页码或时间位置可以帮助之后回到原文。" saveLabel="保存笔记" onClose={onClose} onSave={save} footerMeta="⌘ / Ctrl + Enter 保存">
    <div className="note-editor editor-page-card" onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') save(); }}>
      <div className="editor-toolbar"><div className="note-colors">{(['blue', 'amber', 'violet', 'green'] as NoteColor[]).map((value) => <button key={value} className={`note-${value} ${color === value ? 'active' : ''}`} onClick={() => setColor(value)} aria-label={`${value}笔记颜色`} aria-pressed={color === value}>{color === value && <Check size={12} />}</button>)}</div><span className="editor-toolbar-hint">写完后即时预览</span></div>
      <input className="editor-title" value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="笔记标题" />
      <div className="editor-meta"><label className="field"><span>关联来源</span><select aria-label="关联来源" value={sourceId} onChange={(event) => setSourceId(event.target.value)}><option value="">独立笔记</option>{state.sources.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><label className="field"><span>笔记标签</span><input aria-label="笔记标签" value={tags} onChange={(event) => setTags(event.target.value)} placeholder="标签，用逗号分隔" /></label></div>
      <div className="locator-fields"><label className="field"><span>章节 / 位置</span><input value={locator.chapter ?? ''} onChange={(event) => setLocator((value) => ({ ...value, chapter: event.target.value }))} placeholder="例如：第 4 章" /></label><label className="field"><span>页码</span><input value={locator.page ?? ''} onChange={(event) => setLocator((value) => ({ ...value, page: event.target.value }))} placeholder="126-131" /></label><label className="field"><span>视频时间</span><input value={locator.time ?? ''} onChange={(event) => setLocator((value) => ({ ...value, time: event.target.value }))} placeholder="12:40" /></label></div>
      <MarkdownEditor value={body} onChange={(value) => { setBody(value); setError(''); }} label="笔记正文" placeholder="用自己的话记录理解、问题或下一步行动…\n\n## 小节标题\n\n--- 分割不同主题" rows={18} autoFocus />
      <div className="editor-actions"><label className="check-line"><input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} /><span>置顶这篇笔记</span></label><label className="check-line"><input type="checkbox" checked={review} onChange={(event) => setReview(event.target.checked)} /><span><Sparkles size={14} />加入间隔复习</span></label></div>
      {review && <p className="form-hint">保存后会生成一张问答卡，并保留来源关系。</p>}{error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </EditorPageShell>;
}
