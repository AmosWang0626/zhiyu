import { useRef, useState, type KeyboardEvent } from 'react';
import { Bold, Columns2, Eye, Heading1, Heading2, Heading3, List, ListOrdered, Minus, PenLine, Quote } from 'lucide-react';
import { Markdown } from './components';
import { applyMarkdownFormat, continueMarkdownBlock, indentMarkdownList, isHorizontalRule, type MarkdownFormat, type TextEdit } from './markdown-editor';

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  rows?: number;
  autoFocus?: boolean;
  className?: string;
  textareaClassName?: string;
  showCount?: boolean;
}

const formats: { value: MarkdownFormat; label: string; icon: typeof Bold }[] = [
  { value: 'heading1', label: '一级标题', icon: Heading1 },
  { value: 'heading2', label: '二级标题', icon: Heading2 },
  { value: 'heading3', label: '三级标题', icon: Heading3 },
  { value: 'bold', label: '加粗', icon: Bold },
  { value: 'bulletList', label: '无序列表', icon: List },
  { value: 'orderedList', label: '有序列表', icon: ListOrdered },
  { value: 'quote', label: '引用', icon: Quote },
  { value: 'divider', label: '分割线', icon: Minus },
];

export function MarkdownEditor({ value, onChange, label, placeholder, rows = 14, autoFocus, className = '', textareaClassName = '', showCount = false }: MarkdownEditorProps) {
  const [mode, setMode] = useState<'edit' | 'split' | 'preview'>('split');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const selectionRef = useRef({ start: 0, end: 0 });

  const restoreSelection = (edit: TextEdit) => {
    selectionRef.current = { start: edit.selectionStart, end: edit.selectionEnd };
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(edit.selectionStart, edit.selectionEnd);
    });
  };

  const commit = (edit: TextEdit) => {
    onChange(edit.value);
    restoreSelection(edit);
  };

  const format = (formatValue: MarkdownFormat) => {
    const textarea = textareaRef.current;
    const selection = textarea ? { start: textarea.selectionStart, end: textarea.selectionEnd } : selectionRef.current;
    if (mode === 'preview') setMode('split');
    commit(applyMarkdownFormat(value, selection.start, selection.end, formatValue));
  };

  const normalizeInput = (nextValue: string, caret: number): TextEdit | null => {
    const lineStart = nextValue.slice(0, caret).lastIndexOf('\n') + 1;
    const lineEnd = nextValue.indexOf('\n', caret);
    const line = nextValue.slice(lineStart, lineEnd === -1 ? nextValue.length : lineEnd);
    if (!isHorizontalRule(line.trim()) || line.trim() === '---') return null;
    const replacement = line.replace(/\S.*$/, '---');
    const nextCaret = Math.min(caret, lineStart + replacement.length);
    return { value: nextValue.slice(0, lineStart) + replacement + nextValue.slice(lineStart + line.length), selectionStart: nextCaret, selectionEnd: nextCaret };
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const textarea = event.currentTarget;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    selectionRef.current = { start, end };
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
      event.preventDefault();
      commit(applyMarkdownFormat(value, start, end, 'bold'));
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey && !event.metaKey && !event.ctrlKey) {
      const edit = continueMarkdownBlock(value, start, end);
      if (edit) {
        event.preventDefault();
        commit(edit);
      }
      return;
    }
    if (event.key === 'Tab') {
      const edit = indentMarkdownList(value, start, end, event.shiftKey);
      if (edit) {
        event.preventDefault();
        commit(edit);
      }
    }
  };

  const syncScroll = () => {
    const textarea = textareaRef.current;
    const preview = previewRef.current;
    if (!textarea || !preview) return;
    const available = textarea.scrollHeight - textarea.clientHeight;
    const previewAvailable = preview.scrollHeight - preview.clientHeight;
    preview.scrollTop = available > 0 ? textarea.scrollTop / available * previewAvailable : 0;
  };

  return <div className={`markdown-editor ${className}`}>
    <div className="markdown-toolbar" role="toolbar" aria-label="正文格式">
      <div className="markdown-format-actions">{formats.map(({ value: formatValue, label: formatLabel, icon: Icon }) => <button key={formatValue} type="button" aria-label={formatLabel} title={formatLabel} onMouseDown={(event) => event.preventDefault()} onClick={() => format(formatValue)}><Icon size={15} strokeWidth={1.8} /></button>)}</div>
      <div className="markdown-view-switch" role="group" aria-label="编辑器视图">
        <button type="button" className={mode === 'edit' ? 'active' : ''} aria-pressed={mode === 'edit'} onClick={() => setMode('edit')}><PenLine size={13} />编辑</button>
        <button type="button" className={mode === 'split' ? 'active' : ''} aria-pressed={mode === 'split'} onClick={() => setMode('split')}><Columns2 size={13} />分栏</button>
        <button type="button" className={mode === 'preview' ? 'active' : ''} aria-pressed={mode === 'preview'} onClick={() => setMode('preview')}><Eye size={13} />预览</button>
      </div>
    </div>
    <div className={`markdown-workspace mode-${mode}`}>
      {mode !== 'preview' && <textarea
        ref={textareaRef}
        className={`editor-body ${textareaClassName}`}
        aria-label={label}
        value={value}
        placeholder={placeholder}
        rows={rows}
        autoFocus={autoFocus}
        onScroll={syncScroll}
        onSelect={(event) => { selectionRef.current = { start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd }; }}
        onChange={(event) => {
          const nextValue = event.target.value;
          const caret = event.target.selectionStart;
          selectionRef.current = { start: caret, end: caret };
          const edit = normalizeInput(nextValue, caret);
          if (edit) commit(edit);
          else onChange(nextValue);
        }}
        onKeyDown={handleKeyDown}
      />}
      {mode !== 'edit' && <div className="markdown-live-preview" aria-label="格式预览">
        <span className="markdown-preview-label">即时预览</span>
        <div ref={previewRef} className="markdown-preview-content">{value ? <Markdown content={value} /> : <p className="preview-placeholder">开始输入后，这里会实时显示标题、列表和分割线。</p>}</div>
      </div>}
    </div>
    <div className="markdown-editor-footer"><span><code>##</code> 标题　<code>---</code> 分割线　Enter 续写列表</span>{showCount && <span>{value.length} 字符</span>}</div>
  </div>;
}
