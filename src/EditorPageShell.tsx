import type { ReactNode } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { Button, IconButton } from './components';

interface EditorPageShellProps {
  title: string;
  description: string;
  saveLabel: string;
  onClose: () => void;
  onSave: () => void;
  footerMeta?: ReactNode;
  children: ReactNode;
}

export function EditorPageShell({ title, description, saveLabel, onClose, onSave, footerMeta, children }: EditorPageShellProps) {
  return <div className="page editor-page">
    <header className="editor-page-header">
      <div className="editor-page-heading">
        <IconButton label="返回" icon={ArrowLeft} onClick={onClose} />
        <div><span>编辑工作区</span><h1>{title}</h1><p>{description}</p></div>
      </div>
      <div className="editor-page-actions">
        {footerMeta && <span className="editor-page-meta">{footerMeta}</span>}
        <Button onClick={onClose}>取消</Button>
        <Button variant="primary" icon={Check} onClick={onSave}>{saveLabel}</Button>
      </div>
    </header>
    <div className="editor-page-content">{children}</div>
  </div>;
}
