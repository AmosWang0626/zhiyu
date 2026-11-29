import { useRef, useState } from 'react';
import { Check, Database, Download, FileJson, FileText, HardDrive, Moon, RotateCcw, ShieldCheck, Sun, Trash2, Upload, UserRound } from 'lucide-react';
import { Avatar, Button, ConfirmDialog, DurationInput, PageHeader, Segmented } from '../components';
import { readDatabaseFile } from '../database';
import { normalizeLearningState, useLearning } from '../store';
import type { LearningState, PageProps } from '../types';
import { downloadBytes, downloadJson, durationToMinutes, durationValue, stripMarkdown } from '../utils';

type PendingImport = { state: LearningState; filename: string; format: 'JSON' | 'SQLite' };

export default function Settings({ notify }: PageProps) {
  const { state, updateSettings, replaceState, resetState, clearLearningData, exportDatabase, storageStatus, storageError, lastSavedAt } = useLearning();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const storageSize = new Blob([JSON.stringify(state)]).size;

  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const isSqlite = /\.(sqlite|db)$/i.test(file.name);
      const imported = isSqlite ? await readDatabaseFile(file) : normalizeLearningState(JSON.parse(await file.text()) as unknown);
      if (!imported) throw new Error('invalid');
      setPendingImport({ state: imported, filename: file.name, format: isSqlite ? 'SQLite' : 'JSON' });
    } catch {
      notify('无法读取这份备份，请选择知屿工作台导出的 JSON 或 SQLite 文件', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const exportSqlite = () => {
    try {
      downloadBytes(`知屿工作台数据库-${new Date().toISOString().slice(0, 10)}.sqlite`, exportDatabase(), 'application/vnd.sqlite3');
      notify('SQLite 数据库已导出', 'success');
    } catch {
      notify('数据库导出失败，请稍后重试', 'error');
    }
  };

  const exportNotes = () => {
    const markdown = state.notes.map((note) => {
      const source = state.sources.find((entry) => entry.id === note.sourceId);
      const locator = [note.locator?.chapter, note.locator?.page, note.locator?.time].filter(Boolean).join(' · ');
      return `# ${note.title}\n\n> 来源：${source?.title ?? '独立笔记'}${locator ? `\n> 位置：${locator}` : ''}\n> 标签：${note.tags.join('，')}\n\n${note.body}\n`;
    }).join('\n---\n\n');
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = `知屿工作台笔记-${new Date().toISOString().slice(0, 10)}.md`; anchor.click();
    URL.revokeObjectURL(url);
    notify('全部笔记已导出为 Markdown', 'success');
  };

  const exportArticles = () => {
    const markdown = state.articles.map((article) => `# ${article.title}\n\n> 状态：${article.status}\n> 标签：${article.tags.join('，')}\n\n${article.body}\n`).join('\n---\n\n');
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = `知屿工作台文章-${new Date().toISOString().slice(0, 10)}.md`; anchor.click();
    URL.revokeObjectURL(url);
    notify('全部文章已导出为 Markdown', 'success');
  };

  const clearAll = async () => {
    try {
      await clearLearningData();
      notify('全部学习与项目数据已清空', 'success');
    } catch {
      notify('清空失败，请检查保存状态后重试', 'error');
    }
  };

  return <div className="page settings-page">
    <PageHeader title="设置与数据" description="调整学习节奏、外观和数据备份。所有内容默认只保存在当前浏览器。" />
    <div className="settings-layout">
      <div className="settings-main">
        <section className="settings-section"><div className="settings-section-heading"><UserRound size={18} /><div><h2>个人与目标</h2><p>目标用于提醒，不会限制你的学习。</p></div></div><div className="profile-row"><Avatar name={state.settings.name} /><label className="field"><span>你的称呼</span><input value={state.settings.name} maxLength={20} onChange={(event) => updateSettings({ name: event.target.value })} /></label></div><div className="settings-fields"><label className="field"><span>每日学习目标</span><DurationInput label="每日学习目标" value={durationValue(state.settings.dailyGoal, state.settings.dailyGoalUnit ?? 'hour')} unit={state.settings.dailyGoalUnit ?? 'hour'} onChange={(value, unit) => updateSettings({ dailyGoal: Math.max(15, durationToMinutes(value, unit)), dailyGoalUnit: unit })} /><small>1 天按 8 小时计算。</small></label><label className="field"><span>默认专注时长</span><div className="input-suffix"><input type="number" min="5" max="120" step="5" value={state.settings.focusMinutes} onChange={(event) => updateSettings({ focusMinutes: Math.max(5, Number(event.target.value)) })} /><span>分钟</span></div></label></div><label className="field"><span>每周起始日</span><select value={state.settings.weekStart} onChange={(event) => updateSettings({ weekStart: Number(event.target.value) as 0 | 1 })}><option value="1">周一</option><option value="0">周日</option></select></label></section>

        <section className="settings-section"><div className="settings-section-heading"><Sun size={18} /><div><h2>外观与密度</h2><p>选择适合当前环境和使用习惯的显示方式。</p></div></div><div className="setting-line"><div><strong>界面主题</strong><span>跟随系统时，会随设备的深色模式自动切换。</span></div><Segmented value={state.settings.theme} onChange={(theme) => updateSettings({ theme })} label="界面主题" options={[{ value: 'light', label: '浅色' }, { value: 'dark', label: '深色' }, { value: 'system', label: '跟随系统' }]} /></div><div className="setting-line"><div><strong>紧凑布局</strong><span>缩小列表和卡片间距，在一屏展示更多信息。</span></div><button className={`switch ${state.settings.compact ? 'on' : ''}`} role="switch" aria-checked={state.settings.compact} aria-label="紧凑布局" onClick={() => updateSettings({ compact: !state.settings.compact })}><span /></button></div></section>

        <section className="settings-section"><div className="settings-section-heading"><Database size={18} /><div><h2>数据与备份</h2><p>使用 SQLite 保存学习数据，可导出数据库文件或通用 JSON 备份。</p></div></div><div className="data-actions"><button onClick={exportSqlite}><Database size={22} /><strong>导出 SQLite 数据库</strong><span>完整数据库文件，适合长期备份</span><Download size={16} /></button><button onClick={() => { downloadJson(`知屿工作台完整备份-${new Date().toISOString().slice(0, 10)}.json`, state); notify('完整备份已导出', 'success'); }}><FileJson size={22} /><strong>导出 JSON 备份</strong><span>内容、文章、项目、笔记、任务、回顾与设置</span><Download size={16} /></button><button onClick={exportNotes}><FileText size={22} /><strong>导出 Markdown 笔记</strong><span>便于迁移到其他笔记工具</span><Download size={16} /></button><button onClick={exportArticles}><FileText size={22} /><strong>导出 Markdown 文章</strong><span>保留正文、标签与来源关系</span><Download size={16} /></button><button onClick={() => fileRef.current?.click()}><Upload size={22} /><strong>导入备份</strong><span>支持 SQLite 数据库和 JSON 文件</span><Upload size={16} /></button></div><input ref={fileRef} className="sr-only" type="file" accept=".sqlite,.db,.json,application/json,application/vnd.sqlite3" onChange={(event) => importFile(event.target.files?.[0])} /><div className={`storage-info storage-info-${storageStatus}`}><HardDrive size={16} /><span>当前数据约 {(storageSize / 1024).toFixed(1)} KB</span><span>{storageStatus === 'saving' ? '正在保存到 SQLite…' : storageStatus === 'error' ? '保存失败，请导出备份' : `SQLite 已保存${lastSavedAt ? ` · ${new Date(lastSavedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}` : ''}`}</span></div>{storageError && <p className="form-error" role="alert">{storageError}</p>}</section>
      </div>

      <aside className="settings-side"><div className="privacy-card"><ShieldCheck size={25} /><h3>数据留在你手里</h3><p>知屿工作台不会上传学习记录。清除浏览器数据、更换设备或使用隐私模式，可能导致本地内容丢失。</p><ul><li><Check size={14} />定期导出完整备份</li><li><Check size={14} />重要资料保留原始来源</li><li><Check size={14} />导入前会校验文件格式</li></ul></div><div className="danger-zone"><h3>重新开始</h3><p>恢复演示数据，或清空当前浏览器中的全部学习数据。</p><Button icon={RotateCcw} onClick={() => setResetOpen(true)}>恢复示例数据</Button><Button variant="danger" icon={Trash2} onClick={() => setClearOpen(true)}>清空全部数据</Button></div><div className="version-card"><span>知屿工作台</span><strong>v2.0</strong><small>阅读、笔记、写作与回顾 · 本地优先</small></div></aside>
    </div>

    {pendingImport && <ConfirmDialog title="用这份备份替换当前数据？" description={`${pendingImport.format} 备份包含 ${pendingImport.state.sources.length} 条来源、${pendingImport.state.notes.length} 篇笔记、${pendingImport.state.articles.length} 篇文章和 ${pendingImport.state.tasks.length} 项任务。当前数据会被替换。`} confirmLabel="导入并替换" danger={false} onClose={() => setPendingImport(null)} onConfirm={() => { replaceState(pendingImport.state); notify('备份已恢复', 'success'); }} />}
    {resetOpen && <ConfirmDialog title="恢复示例数据？" description="当前的项目、内容、笔记、任务、复习卡和学习记录都会被初始示例替换。" confirmLabel="恢复示例" onClose={() => setResetOpen(false)} onConfirm={() => { resetState(); notify('已恢复示例数据', 'success'); }} />}
    {clearOpen && <ConfirmDialog title="清空全部学习数据？" description={`将永久删除 ${state.projects.length} 个项目、${state.sources.length} 条来源、${state.notes.length} 篇笔记、${state.articles.length} 篇文章、${state.tasks.length} 项任务、${state.reviewCards.length} 张回顾卡和 ${state.sessions.length} 条学习记录。个人资料与外观设置会保留。此操作不可撤销。`} confirmLabel="确认清空" onClose={() => setClearOpen(false)} onConfirm={() => { void clearAll(); }} />}
  </div>;
}
