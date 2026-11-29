import { useMemo, useState } from 'react';
import { BookOpen, FilePenLine, NotebookPen } from 'lucide-react';
import { EditorPageShell } from '../EditorPageShell';
import { MarkdownEditor } from '../MarkdownEditor';
import { articleStatusMeta, Button, EmptyState } from '../components';
import { useLearning } from '../store';
import type { ArticleStatus, PageProps } from '../types';
import { stripMarkdown } from '../utils';

interface ArticleEditorPageProps {
  articleId?: string;
  initialSourceId?: string;
  initialNoteId?: string;
  onClose: () => void;
  notify: PageProps['notify'];
}

export default function ArticleEditorPage({ articleId, initialSourceId, initialNoteId, onClose, notify }: ArticleEditorPageProps) {
  const { state, addArticle, updateArticle } = useLearning();
  const article = state.articles.find((entry) => entry.id === articleId);
  const initialNote = state.notes.find((note) => note.id === initialNoteId);
  const [title, setTitle] = useState(article?.title ?? (initialNote ? `${initialNote.title}：初稿` : ''));
  const [body, setBody] = useState(article?.body ?? (initialNote ? [initialNote.quote ? `> ${initialNote.quote}\n\n` : '', initialNote.body].join('') : ''));
  const [status, setStatus] = useState<ArticleStatus>(article?.status ?? 'draft');
  const [sourceIds, setSourceIds] = useState<string[]>(article?.sourceIds ?? (initialSourceId ? [initialSourceId] : initialNote?.sourceId ? [initialNote.sourceId] : []));
  const [noteIds, setNoteIds] = useState<string[]>(article?.noteIds ?? (initialNoteId ? [initialNoteId] : []));
  const [tags, setTags] = useState(article?.tags.join('，') ?? '');
  const [error, setError] = useState('');
  const wordCount = useMemo(() => stripMarkdown(body).replace(/\s/g, '').length, [body]);

  if (articleId && !article) return <div className="page"><EmptyState icon={FilePenLine} title="没有找到这篇文章" description="它可能已经被删除，返回写作页继续创作。" action={<Button variant="primary" onClick={onClose}>返回</Button>} /></div>;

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

  return <EditorPageShell title={article ? '编辑文章' : '新建文章'} description="文章可以引用多条笔记和多本书，来源关系会随正文一起保存。" saveLabel="保存文章" onClose={onClose} onSave={save} footerMeta={`${wordCount} 字`}>
    <div className="article-editor editor-page-card" onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') save(); }}>
      <div className="editor-toolbar"><div className="article-status-select"><select aria-label="文章状态" value={status} onChange={(event) => setStatus(event.target.value as ArticleStatus)}>{(Object.keys(articleStatusMeta) as ArticleStatus[]).map((value) => <option key={value} value={value}>{articleStatusMeta[value].label}</option>)}</select></div><span className="editor-toolbar-hint">写完后即时预览</span></div>
      <input className="editor-title" value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="文章标题" />
      <div className="article-editor-layout">
        <div><MarkdownEditor value={body} onChange={(value) => { setBody(value); setError(''); }} label="文章正文" placeholder={'从一个问题开始…\n\n## 小节标题\n\n用自己的话写，引用笔记时保留来源。'} rows={22} textareaClassName="article-body" autoFocus /></div>
        <aside className="article-link-panel">
          <label className="field"><span>文章标签</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="写作，阅读方法" /></label>
          <div className="article-link-group"><div><BookOpen size={14} /><strong>引用来源</strong><span>{sourceIds.length}</span></div>{state.sources.map((source) => <label className="check-line compact" key={source.id}><input type="checkbox" checked={sourceIds.includes(source.id)} onChange={() => toggle(source.id, sourceIds, setSourceIds)} /><span>{source.title}</span></label>)}{!state.sources.length && <p className="form-hint">先添加一本书或资料，再建立引用。</p>}</div>
          <div className="article-link-group"><div><NotebookPen size={14} /><strong>引用笔记</strong><span>{noteIds.length}</span></div>{state.notes.slice(0, 12).map((note) => <label className="check-line compact" key={note.id}><input type="checkbox" checked={noteIds.includes(note.id)} onChange={() => toggle(note.id, noteIds, setNoteIds)} /><span>{note.title}</span></label>)}{!state.notes.length && <p className="form-hint">阅读后写下的笔记，可以直接成为文章素材。</p>}</div>
        </aside>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </EditorPageShell>;
}
