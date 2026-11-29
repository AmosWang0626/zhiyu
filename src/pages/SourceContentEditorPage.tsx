import { useRef, useState } from 'react';
import { FileText, Upload } from 'lucide-react';
import { EditorPageShell } from '../EditorPageShell';
import { MarkdownEditor } from '../MarkdownEditor';
import { Button, EmptyState } from '../components';
import { useLearning } from '../store';
import type { PageProps } from '../types';

interface SourceContentEditorPageProps {
  sourceId: string;
  onClose: () => void;
  notify: PageProps['notify'];
}

export default function SourceContentEditorPage({ sourceId, onClose, notify }: SourceContentEditorPageProps) {
  const { state, updateSource } = useLearning();
  const source = state.sources.find((entry) => entry.id === sourceId);
  const [content, setContent] = useState(source?.content ?? '');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!source) return <div className="page"><EmptyState icon={FileText} title="没有找到这个来源" description="返回书架选择一本书或资料后再添加原文。" action={<Button variant="primary" onClick={onClose}>返回</Button>} /></div>;

  const save = () => {
    if (!content.trim()) { setError('请先粘贴正文或选择文件'); return; }
    updateSource(source.id, { content: content.trim(), readingMode: 'local' });
    notify('原文已保存', 'success');
    onClose();
  };

  const importContent = async (file?: File) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    if (!/\.(md|markdown|txt)$/i.test(file.name)) { setError('请选择 Markdown 或 TXT 文件'); return; }
    if (file.size > 10 * 1024 * 1024) { setError('文件不能超过 10 MB'); return; }
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      if (!text.trim()) { setError('这份文件没有正文'); return; }
      setContent(text);
      setError('');
    } catch {
      setError('文件读取失败，请直接粘贴正文');
    }
  };

  return <EditorPageShell title="编辑本地原文" description={source.title} saveLabel="保存原文" onClose={onClose} onSave={save} footerMeta={`${content.length} 字符`}>
    <div className="content-editor editor-page-card" onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') save(); }}>
      <div className="editor-toolbar"><Button size="sm" icon={Upload} onClick={() => fileRef.current?.click()}>导入 Markdown / TXT</Button><span className="editor-toolbar-hint">支持 Markdown 格式，写完后即时预览</span></div>
      <MarkdownEditor value={content} onChange={(value) => { setContent(value); setError(''); }} label="本地原文" placeholder="粘贴原文，使用 ## 标题划分章节…\n\n--- 分隔不同章节" rows={24} textareaClassName="content-body" autoFocus />
      <input ref={fileRef} className="sr-only" type="file" accept=".md,.markdown,.txt,text/plain,text/markdown" onChange={(event) => importContent(event.target.files?.[0])} />
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </EditorPageShell>;
}
