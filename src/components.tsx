import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import {
  BookOpen, Check, Clock3, FileText, GraduationCap, Headphones, Play, Search, Trash2, X,
  type LucideIcon,
} from 'lucide-react';
import type { Article, ArticleStatus, DurationUnit, LearningSource, NoteColor, SourceType, StudyKind, StudySession } from './types';
import { durationUnitMeta, formatStudyDuration, initials, isContentHeading, truncateText } from './utils';
import { isHorizontalRule } from './markdown-editor';

export const contentMeta: Record<SourceType, { label: string; icon: LucideIcon }> = {
  article: { label: '文章', icon: FileText },
  book: { label: '书籍', icon: BookOpen },
  video: { label: '视频', icon: Play },
  course: { label: '课程', icon: GraduationCap },
  podcast: { label: '播客', icon: Headphones },
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  icon?: LucideIcon;
}

export function Button({ variant = 'secondary', size = 'md', icon: Icon, className = '', children, ...props }: ButtonProps) {
  return <button className={`button button-${variant} button-${size} ${className}`} {...props}>
    {Icon && <Icon size={size === 'sm' ? 14 : 16} strokeWidth={1.8} />}
    {children}
  </button>;
}

export function IconButton({ label, icon: Icon, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: LucideIcon }) {
  return <button className={`icon-button ${className}`} aria-label={label} title={label} {...props}><Icon size={18} strokeWidth={1.8} /></button>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return <header className="page-header">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {actions && <div className="page-actions">{actions}</div>}
  </header>;
}

export function SearchInput({ value, onChange, placeholder = '搜索', label = '搜索' }: { value: string; onChange: (value: string) => void; placeholder?: string; label?: string }) {
  return <label className="search-input"><Search size={16} /><span className="sr-only">{label}</span><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />{value && <button aria-label="清空搜索" onClick={() => onChange('')}><X size={14} /></button>}</label>;
}

export function DurationInput({ value, unit, onChange, label = '时长' }: { value: number; unit: DurationUnit; onChange: (value: number, unit: DurationUnit) => void; label?: string }) {
  return <div className="duration-input"><input aria-label={`${label}数值`} type="number" min="0.25" max={unit === 'day' ? 90 : 720} step="0.25" value={value} onChange={(event) => onChange(Number(event.target.value), unit)} /><select aria-label={`${label}单位`} value={unit} onChange={(event) => { const nextUnit = event.target.value as DurationUnit; const nextValue = value * durationUnitMeta[unit].minutes / durationUnitMeta[nextUnit].minutes; onChange(Number(nextValue.toFixed(2)), nextUnit); }}>{(Object.keys(durationUnitMeta) as DurationUnit[]).map((value) => <option key={value} value={value}>{durationUnitMeta[value].label}</option>)}</select></div>;
}

export function Tag({ children, active = false, onClick }: { children: ReactNode; active?: boolean; onClick?: () => void }) {
  return onClick ? <button className={`tag ${active ? 'active' : ''}`} onClick={onClick}>{children}</button> : <span className="tag">{children}</span>;
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  return <div className="progress-track" role="progressbar" aria-label={label ?? '学习进度'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}><span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>;
}

export function ContentCover({ item, small = false }: { item: LearningSource; small?: boolean }) {
  const meta = contentMeta[item.type];
  const Icon = meta.icon;
  return <div className={`content-cover cover-${item.cover} ${small ? 'small' : ''}`} style={{ '--cover-accent': item.accent } as CSSProperties} aria-hidden="true">
    <span className="cover-mark" title={item.type === 'book' ? item.title : undefined}>{item.type === 'book' ? truncateText(item.title, 8) : meta.label}</span>
    <span className="cover-lines" />
    <Icon size={small ? 16 : 22} strokeWidth={1.5} />
  </div>;
}

export function TypeBadge({ type }: { type: SourceType }) {
  const meta = contentMeta[type];
  const Icon = meta.icon;
  return <span className="type-badge"><Icon size={13} />{meta.label}</span>;
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description: string; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={24} /></div><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function Modal({ title, description, children, onClose, wide = false, footer }: { title: string; description?: string; children: ReactNode; onClose: () => void; wide?: boolean; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);
  return <dialog ref={ref} className={`modal ${wide ? 'modal-wide' : ''}`} aria-labelledby="modal-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="modal-header"><div><h2 id="modal-title">{title}</h2>{description && <p>{description}</p>}</div><IconButton label="关闭" icon={X} onClick={onClose} /></div>
    <div className="modal-body">{children}</div>
    {footer && <div className="modal-footer">{footer}</div>}
  </dialog>;
}

export function ConfirmDialog({ title, description, confirmLabel, onConfirm, onClose, danger = true }: { title: string; description: string; confirmLabel: string; onConfirm: () => void; onClose: () => void; danger?: boolean }) {
  return <Modal title={title} description={description} onClose={onClose} footer={<><Button onClick={onClose}>取消</Button><Button variant={danger ? 'danger' : 'primary'} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button></>}><div className="confirm-note"><span className="confirm-dot" />此操作会立即更新本机数据，建议先导出备份。</div></Modal>;
}

export function Toast({ message, tone, onClose }: { message: string; tone: 'success' | 'info' | 'error'; onClose: () => void }) {
  useEffect(() => { const timer = window.setTimeout(onClose, 3200); return () => window.clearTimeout(timer); }, [onClose]);
  return <div className={`toast toast-${tone}`} role="status">{tone === 'success' && <Check size={16} />}<span>{message}</span><button onClick={onClose} aria-label="关闭通知"><X size={14} /></button></div>;
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; label: string }) {
  return <div className="segmented" role="group" aria-label={label}>{options.map((option) => <button key={option.value} className={value === option.value ? 'active' : ''} aria-pressed={value === option.value} onClick={() => onChange(option.value)}>{option.label}</button>)}</div>;
}

export function NoteSwatch({ color }: { color: NoteColor }) {
  return <span className={`note-swatch note-${color}`} aria-hidden="true" />;
}

export const articleStatusMeta: Record<ArticleStatus, { label: string; tone: string }> = {
  draft: { label: '草稿', tone: 'neutral' },
  editing: { label: '写作中', tone: 'blue' },
  ready: { label: '待校对', tone: 'amber' },
  published: { label: '已发布', tone: 'green' },
  archived: { label: '已归档', tone: 'neutral' },
};

export const studyKindColors: Record<StudyKind, string> = {
  阅读: '#4057d6', 视频: '#b95a32', 笔记: '#16856d', 写作: '#7754b8', 复习: '#b47b24', 专注: '#a74569',
};

export function DailyLog({ sessions, sources, articles, onDelete, onOpenSource }: {
  sessions: StudySession[];
  sources: LearningSource[];
  articles: Article[];
  onDelete: (id: string) => void;
  onOpenSource: (id: string) => void;
}) {
  return <div className="daily-log">{sessions.map((session) => {
    const source = sources.find((entry) => entry.id === session.sourceId);
    const article = articles.find((entry) => entry.id === session.articleId);
    const title = source?.title ?? article?.title ?? `${session.kind}练习`;
    return <article className="daily-log-item" key={session.id}>
      <span className="daily-log-dot" style={{ background: studyKindColors[session.kind] }} aria-hidden="true" />
      <div className="daily-log-main">
        <div className="daily-log-title">
          {source ? <button onClick={() => onOpenSource(source.id)}>{title}</button> : <strong>{title}</strong>}
          <span className="daily-log-kind">{session.kind}</span>
        </div>
        {session.summary && <p>{session.summary}</p>}
        <div className="daily-log-meta">
          <span><Clock3 size={12} />{formatStudyDuration(session.minutes)}</span>
          {session.location && <span>{session.location}</span>}
          {session.progress !== undefined && <span>进度 {session.progress}%</span>}
          {session.taskId && <span className="daily-log-done"><Check size={12} />已完成任务</span>}
        </div>
      </div>
      <IconButton label={`删除${title}的记录`} icon={Trash2} className="daily-log-delete" onClick={() => onDelete(session.id)} />
    </article>;
  })}</div>;
}

export function DailyLogEmpty({ hint, action }: { hint: string; action?: ReactNode }) {
  return <div className="daily-log-empty"><Clock3 size={20} /><span>{hint}</span>{action}</div>;
}

function InlineText({ text }: { text: string }) {
  const parts = text.split(/(\*\*.*?\*\*|`.*?`|\[[^\]]+\]\([^)]+\))/g);
  return <>{parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const safe = /^https?:\/\//.test(link[2]) ? link[2] : '#';
      return <a key={index} href={safe} target="_blank" rel="noreferrer">{link[1]}</a>;
    }
    return part;
  })}</>;
}

export function Markdown({ content }: { content: string }) {
  const blocks: string[] = [];
  let current: string[] = [];
  let fenced = false;
  const flush = () => {
    if (current.length) blocks.push(current.join('\n'));
    current = [];
  };
  content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n').forEach((line) => {
    if (/^\s*```/.test(line)) {
      fenced = !fenced;
      current.push(line);
    } else if (!fenced && (/^[ \t]{0,3}#{1,3}[ \t]+/.test(line) || isHorizontalRule(line.trim()) || !line.trim())) {
      flush();
      if (/^[ \t]{0,3}#{1,3}[ \t]+/.test(line) || isHorizontalRule(line.trim())) blocks.push(line);
    } else {
      current.push(line);
    }
  });
  flush();

  return <div className="markdown">{blocks.map((block, index) => {
    const trimmed = block.trim();
    if (!trimmed) return null;
    if (isHorizontalRule(trimmed)) return <hr key={index} />;
    if (/^[ \t]{0,3}#[ \t]+/.test(trimmed)) return <h1 key={index}><InlineText text={trimmed.replace(/^[ \t]{0,3}#[ \t]+/, '')} /></h1>;
    if (isContentHeading(trimmed)) return <h2 key={index}><InlineText text={trimmed.replace(/^[ \t]{0,3}##[ \t]+/, '')} /></h2>;
    if (trimmed.startsWith('### ')) return <h3 key={index}><InlineText text={trimmed.slice(4)} /></h3>;
    if (trimmed.startsWith('> ')) return <blockquote key={index}><InlineText text={trimmed.slice(2)} /></blockquote>;
    const lines = trimmed.split('\n');
    if (lines.every((line) => /^[-*]\s/.test(line))) return <ul key={index}>{lines.map((line, itemIndex) => <li key={itemIndex}><InlineText text={line.replace(/^[-*]\s/, '')} /></li>)}</ul>;
    if (lines.every((line) => /^\d+\.\s/.test(line))) return <ol key={index}>{lines.map((line, itemIndex) => <li key={itemIndex}><InlineText text={line.replace(/^\d+\.\s/, '')} /></li>)}</ol>;
    return <p key={index}>{lines.map((line, lineIndex) => <span key={lineIndex}>{lineIndex > 0 && <br />}<InlineText text={line} /></span>)}</p>;
  })}</div>;
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  return <span className={`avatar avatar-${size}`} aria-hidden="true">{initials(name).slice(0, 1).toUpperCase()}</span>;
}
