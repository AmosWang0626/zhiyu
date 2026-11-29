import { useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, Circle, Clock3, FolderKanban,
  ListChecks, NotebookPen, Pencil, Pin, Plus, Trash2,
} from 'lucide-react';
import { Button, ConfirmDialog, DurationInput, EmptyState, IconButton, Markdown, Modal, PageHeader, ProgressBar, SearchInput, Segmented } from '../components';
import { useLearning } from '../store';
import type { DurationUnit, PageProps, Project, ProjectColor, ProjectNote, ProjectPriority, ProjectStatus, ProjectTask } from '../types';
import { dateOffset, durationToMinutes, durationUnitFor, durationValue, formatDate, formatDuration, toLocalDate } from '../utils';
import { nextProjectTask, projectColorMeta, projectPriorityMeta, projectProgress, projectStatusMeta } from '../project-utils';

type ProjectFilter = 'active' | 'all' | 'completed' | 'archived';

export default function Projects({ navigate, selectedProjectId, notify }: PageProps) {
  const {
    state, updateProject, deleteProject, toggleProjectTask, deleteProjectTask,
    deleteProjectNote, updateProjectNote,
  } = useLearning();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ProjectFilter>('active');
  const [projectEditor, setProjectEditor] = useState<Project | null | undefined>(undefined);
  const [taskEditor, setTaskEditor] = useState<{ projectId: string; task?: ProjectTask } | null>(null);
  const [noteEditor, setNoteEditor] = useState<{ projectId: string; note?: ProjectNote } | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const selectedProject = state.projects.find((project) => project.id === selectedProjectId);

  const projects = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return state.projects.filter((project) => {
      const matchesFilter = filter === 'all'
        || filter === 'active' && ['planned', 'active', 'paused'].includes(project.status)
        || filter === project.status;
      return matchesFilter && (!normalized || `${project.title} ${project.description}`.toLowerCase().includes(normalized));
    });
  }, [state.projects, filter, query]);

  if (selectedProject) {
    const done = selectedProject.tasks.filter((task) => task.completed).length;
    const progress = projectProgress(selectedProject);
    const nextTask = nextProjectTask(selectedProject);
    const tasks = [...selectedProject.tasks].sort((a, b) => Number(a.completed) - Number(b.completed) || a.due.localeCompare(b.due));
    const notes = [...selectedProject.notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
    return <div className="page projects-page">
      <button className="back-link" onClick={() => navigate('projects')}><ArrowLeft size={15} />返回项目列表</button>
      <header className="project-detail-header">
        <div className="project-title-group">
          <span className={`project-mark project-${selectedProject.color}`} style={{ '--project-color': projectColorMeta[selectedProject.color].color } as CSSProperties}><FolderKanban size={27} /></span>
          <div><div className="project-badges"><span className={`project-status status-${projectStatusMeta[selectedProject.status].tone}`}>{projectStatusMeta[selectedProject.status].label}</span><span className={`project-priority priority-${selectedProject.priority}`}>{projectPriorityMeta[selectedProject.priority]}</span></div><h1>{selectedProject.title}</h1><p>{selectedProject.description || '为这个项目补充一个清晰的目标。'}</p></div>
        </div>
        <div className="page-actions"><Button icon={Pencil} onClick={() => setProjectEditor(selectedProject)}>编辑项目</Button><IconButton label="删除项目" icon={Trash2} className="danger-icon" onClick={() => setDeleting(selectedProject)} /></div>
      </header>

      <section className="project-progress-panel">
        <div><span>项目进度</span><strong>{selectedProject.tasks.length ? `${done} / ${selectedProject.tasks.length} 项任务完成` : '还没有项目任务'}</strong></div>
        <ProgressBar value={progress} label={`${selectedProject.title}进度`} />
        <b>{progress}%</b>
      </section>

      <div className="project-detail-layout">
        <div className="project-detail-main">
          <section className="project-section">
            <div className="section-heading"><div><h2>项目任务</h2><span>只属于这个项目，不会进入学习待办</span></div><Button size="sm" icon={Plus} onClick={() => setTaskEditor({ projectId: selectedProject.id })}>添加任务</Button></div>
            {tasks.length ? <div className="project-task-list">{tasks.map((task) => <div className={`project-task-row ${task.completed ? 'completed' : ''}`} key={task.id}>
              <button className="task-check" onClick={() => toggleProjectTask(selectedProject.id, task.id)} aria-label={task.completed ? `将${task.title}标记为未完成` : `完成${task.title}`}>{task.completed ? <Check size={14} /> : <Circle size={15} />}</button>
              <button className="project-task-title" onClick={() => setTaskEditor({ projectId: selectedProject.id, task })}><strong>{task.title}</strong><span><Clock3 size={12} />{formatDuration(task.estimate, task.estimateUnit)}<span>·</span>{task.completed ? '已完成' : formatDate(task.due, { month: 'numeric', day: 'numeric' })}</span></button>
              <span className={`project-priority priority-${task.priority}`}>{projectPriorityMeta[task.priority]}</span>
              <IconButton label="删除项目任务" icon={Trash2} onClick={() => { deleteProjectTask(selectedProject.id, task.id); notify('项目任务已删除', 'success'); }} />
            </div>)}</div> : <div className="project-inline-empty"><ListChecks size={22} /><div><strong>把下一步拆成任务</strong><span>例如：确认需求、完成初稿、预约评审。</span></div><Button size="sm" onClick={() => setTaskEditor({ projectId: selectedProject.id })}>添加第一个任务</Button></div>}
          </section>

          <section className="project-section">
            <div className="section-heading"><div><h2>项目记录</h2><span>决策、进展和待解决的问题</span></div><Button size="sm" icon={Plus} onClick={() => setNoteEditor({ projectId: selectedProject.id })}>添加记录</Button></div>
            {notes.length ? <div className="project-note-list">{notes.map((note) => <article className="project-note" key={note.id}>
              <div className="project-note-top"><button onClick={() => setNoteEditor({ projectId: selectedProject.id, note })}><h3>{note.title}</h3></button><div><IconButton label={note.pinned ? '取消置顶项目记录' : '置顶项目记录'} icon={Pin} className={note.pinned ? 'active' : ''} onClick={() => updateProjectNote(selectedProject.id, note.id, { pinned: !note.pinned })} /><IconButton label="删除项目记录" icon={Trash2} onClick={() => { deleteProjectNote(selectedProject.id, note.id); notify('项目记录已删除', 'success'); }} /></div></div>
              <button className="project-note-body" onClick={() => setNoteEditor({ projectId: selectedProject.id, note })}><Markdown content={note.body} /></button>
              <footer><span>{formatDate(note.updatedAt, { month: 'numeric', day: 'numeric' })}更新</span><button onClick={() => setNoteEditor({ projectId: selectedProject.id, note })}>编辑记录 <ArrowRight size={13} /></button></footer>
            </article>)}</div> : <div className="project-inline-empty"><NotebookPen size={22} /><div><strong>留下项目的关键上下文</strong><span>记录范围、决策和下一步，之后回来时能快速接上。</span></div><Button size="sm" onClick={() => setNoteEditor({ projectId: selectedProject.id })}>写第一条记录</Button></div>}
          </section>
        </div>

        <aside className="project-detail-side">
          <section className="project-overview"><h2>项目概览</h2><dl><div><dt>状态</dt><dd>{projectStatusMeta[selectedProject.status].label}</dd></div><div><dt>优先级</dt><dd>{projectPriorityMeta[selectedProject.priority]}</dd></div><div><dt>开始日期</dt><dd>{selectedProject.startDate ? formatDate(selectedProject.startDate) : '未设置'}</dd></div><div><dt>截止日期</dt><dd>{selectedProject.dueDate ? formatDate(selectedProject.dueDate) : '未设置'}</dd></div><div><dt>项目记录</dt><dd>{selectedProject.notes.length} 条</dd></div></dl></section>
          <section className="project-next"><span>下一步</span>{nextTask ? <><h3>{nextTask.title}</h3><p>{formatDate(nextTask.due)} · 预计 {formatDuration(nextTask.estimate, nextTask.estimateUnit)}</p><Button size="sm" onClick={() => setTaskEditor({ projectId: selectedProject.id, task: nextTask })}>查看任务</Button></> : <><h3>{selectedProject.tasks.length ? '任务都已完成' : '先添加一个任务'}</h3><p>{selectedProject.tasks.length ? '可以整理项目记录，或完成项目归档。' : '把当前最需要推进的事情写下来。'}</p></>}</section>
          <p className="project-boundary">项目任务和记录独立保存，不会出现在学习内容库、学习待办或学习笔记中。</p>
        </aside>
      </div>

      {projectEditor !== undefined && <ProjectModal project={projectEditor} onClose={() => setProjectEditor(undefined)} notify={notify} />}
      {taskEditor && <ProjectTaskModal projectId={taskEditor.projectId} task={taskEditor.task} onClose={() => setTaskEditor(null)} notify={notify} />}
      {noteEditor && <ProjectNoteModal projectId={noteEditor.projectId} note={noteEditor.note} onClose={() => setNoteEditor(null)} notify={notify} />}
      {deleting && <ConfirmDialog title="删除这个项目？" description={`“${deleting.title}”及其 ${deleting.tasks.length} 项任务、${deleting.notes.length} 条记录会被永久删除。学习内容、学习待办和学习笔记不会受影响。`} confirmLabel="删除项目" onClose={() => setDeleting(null)} onConfirm={() => { deleteProject(deleting.id); navigate('projects'); notify('项目已删除', 'success'); }} />}
    </div>;
  }

  const activeCount = state.projects.filter((project) => ['planned', 'active', 'paused'].includes(project.status)).length;
  return <div className="page projects-page">
    <PageHeader title="项目" description="把工作中的目标、任务和记录放在独立空间，与学习资料互不干扰。" actions={<Button variant="primary" icon={Plus} onClick={() => setProjectEditor(null)}>新建项目</Button>} />
    <section className="project-summary"><div><FolderKanban size={18} /><strong>{activeCount}</strong><span>进行中的项目</span></div><div><ListChecks size={18} /><strong>{state.projects.reduce((sum, project) => sum + project.tasks.filter((task) => !task.completed).length, 0)}</strong><span>待完成项目任务</span></div><div><Check size={18} /><strong>{state.projects.filter((project) => project.status === 'completed').length}</strong><span>已完成项目</span></div></section>
    <div className="projects-controls"><Segmented value={filter} onChange={setFilter} label="项目状态筛选" options={[{ value: 'active', label: '进行中' }, { value: 'all', label: '全部' }, { value: 'completed', label: '已完成' }, { value: 'archived', label: '已归档' }]} /><SearchInput value={query} onChange={setQuery} placeholder="搜索项目…" /></div>
    {projects.length ? <div className="project-grid">{projects.map((project) => {
      const progress = projectProgress(project);
      const done = project.tasks.filter((task) => task.completed).length;
      return <article className="project-card" key={project.id}>
        <div className="project-card-top"><span className={`project-mark project-${project.color}`} style={{ '--project-color': projectColorMeta[project.color].color } as CSSProperties}><FolderKanban size={21} /></span><div><span className={`project-status status-${projectStatusMeta[project.status].tone}`}>{projectStatusMeta[project.status].label}</span><IconButton label={`编辑${project.title}`} icon={Pencil} onClick={() => setProjectEditor(project)} /></div></div>
        <button className="project-card-title" onClick={() => navigate('projects', project.id)}><h2>{project.title}</h2></button>
        <p>{project.description || '还没有项目说明，打开后可以补充目标和边界。'}</p>
        <div className="project-card-progress"><div><span>任务进度</span><strong>{project.tasks.length ? `${done} / ${project.tasks.length}` : '暂无任务'}</strong></div><ProgressBar value={progress} /></div>
        <div className="project-card-meta"><span><CalendarDays size={13} />{project.dueDate ? `${formatDate(project.dueDate, { month: 'numeric', day: 'numeric' })}截止` : '未设截止日期'}</span><span><NotebookPen size={13} />{project.notes.length} 条记录</span></div>
        <button className="project-card-open" onClick={() => navigate('projects', project.id)}>打开项目 <ArrowRight size={14} /></button>
      </article>;
    })}</div> : <EmptyState icon={FolderKanban} title={query ? '没有找到匹配的项目' : '从第一个项目开始'} description={query ? '试试更短的关键词，或切换项目状态。' : '项目有独立的任务和记录，不会与学习数据混在一起。'} action={<><Button onClick={() => { setQuery(''); setFilter('active'); }}>清除筛选</Button><Button variant="primary" icon={Plus} onClick={() => setProjectEditor(null)}>新建项目</Button></>} />}
    {projectEditor !== undefined && <ProjectModal project={projectEditor} onClose={() => setProjectEditor(undefined)} notify={notify} />}
  </div>;
}

function ProjectModal({ project, onClose, notify }: { project: Project | null; onClose: () => void; notify: PageProps['notify'] }) {
  const { addProject, updateProject } = useLearning();
  const [title, setTitle] = useState(project?.title ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'active');
  const [priority, setPriority] = useState<ProjectPriority>(project?.priority ?? 'medium');
  const [color, setColor] = useState<ProjectColor>(project?.color ?? 'indigo');
  const [startDate, setStartDate] = useState(project?.startDate ?? '');
  const [dueDate, setDueDate] = useState(project?.dueDate ?? '');
  const [error, setError] = useState('');

  const save = () => {
    if (!title.trim()) { setError('请填写项目名称'); return; }
    if (startDate && dueDate && dueDate < startDate) { setError('截止日期不能早于开始日期'); return; }
    const payload = { title: title.trim(), description: description.trim(), status, priority, color, startDate: startDate || undefined, dueDate: dueDate || undefined };
    if (project) updateProject(project.id, payload);
    else addProject(payload);
    notify(project ? '项目已更新' : '项目已创建', 'success');
    onClose();
  };

  return <Modal title={project ? '编辑项目' : '新建项目'} description="项目任务和记录会保存在这里，与学习模块分开管理。" onClose={onClose} wide footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Check} onClick={save}>{project ? '保存修改' : '创建项目'}</Button></>}>
    <div className="form-stack"><label className="field"><span>项目名称 <i>*</i></span><input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="例如：个人作品集改版" autoFocus /></label><label className="field"><span>项目目标</span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="这个项目要交付什么？范围和不做什么也可以写在这里。" /></label><div className="form-columns"><label className="field"><span>状态</span><select value={status} onChange={(event) => setStatus(event.target.value as ProjectStatus)}>{Object.entries(projectStatusMeta).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}</select></label><label className="field"><span>优先级</span><select value={priority} onChange={(event) => setPriority(event.target.value as ProjectPriority)}><option value="high">优先</option><option value="medium">普通</option><option value="low">稍后</option></select></label></div><div className="form-columns"><label className="field"><span>开始日期</span><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label className="field"><span>截止日期</span><input type="date" value={dueDate} min={startDate || undefined} onChange={(event) => setDueDate(event.target.value)} /></label></div><div className="field"><span>项目颜色</span><div className="project-color-options">{(Object.keys(projectColorMeta) as ProjectColor[]).map((value) => <button key={value} className={`project-color-option project-${value} ${color === value ? 'active' : ''}`} style={{ '--project-color': projectColorMeta[value].color } as CSSProperties} aria-label={projectColorMeta[value].label} aria-pressed={color === value} onClick={() => setColor(value)}>{color === value && <Check size={14} />}</button>)}</div></div>{error && <p className="form-error" role="alert">{error}</p>}</div>
  </Modal>;
}

function ProjectTaskModal({ projectId, task, onClose, notify }: { projectId: string; task?: ProjectTask; onClose: () => void; notify: PageProps['notify'] }) {
  const { addProjectTask, updateProjectTask } = useLearning();
  const [title, setTitle] = useState(task?.title ?? '');
  const [due, setDue] = useState(task?.due ?? toLocalDate());
  const [estimate, setEstimate] = useState(task ? durationValue(task.estimate, task.estimateUnit ?? durationUnitFor(task.estimate)) : 1);
  const [estimateUnit, setEstimateUnit] = useState<DurationUnit>(task?.estimateUnit ?? durationUnitFor(task?.estimate ?? 480));
  const [priority, setPriority] = useState<ProjectPriority>(task?.priority ?? 'medium');
  const [error, setError] = useState('');

  const save = () => {
    if (!title.trim()) { setError('请写下项目任务'); return; }
    if (estimate <= 0) { setError('预计投入需要大于 0'); return; }
    const payload = { title: title.trim(), due, estimate: durationToMinutes(estimate, estimateUnit), estimateUnit, priority };
    if (task) updateProjectTask(projectId, task.id, payload);
    else addProjectTask(projectId, payload);
    notify(task ? '项目任务已更新' : '项目任务已添加', 'success');
    onClose();
  };

  return <Modal title={task ? '编辑项目任务' : '添加项目任务'} description="这里的任务只属于当前项目。" onClose={onClose} footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Check} onClick={save}>{task ? '保存修改' : '添加任务'}</Button></>}>
    <div className="form-stack"><label className="field"><span>要做什么？</span><input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="例如：完成项目首页初稿" autoFocus /></label><div className="form-columns"><label className="field"><span>截止日期</span><input type="date" value={due} min={dateOffset(-365)} onChange={(event) => setDue(event.target.value)} /></label><label className="field"><span>预计投入</span><DurationInput label="预计投入" value={estimate} unit={estimateUnit} onChange={(value, unit) => { setEstimate(value); setEstimateUnit(unit); setError(''); }} /><small>1 天按 8 小时计算。</small></label></div><label className="field"><span>优先级</span><select value={priority} onChange={(event) => setPriority(event.target.value as ProjectPriority)}><option value="high">优先</option><option value="medium">普通</option><option value="low">稍后</option></select></label>{error && <p className="form-error" role="alert">{error}</p>}</div>
  </Modal>;
}

function ProjectNoteModal({ projectId, note, onClose, notify }: { projectId: string; note?: ProjectNote; onClose: () => void; notify: PageProps['notify'] }) {
  const { addProjectNote, updateProjectNote } = useLearning();
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');

  const save = () => {
    if (!title.trim()) { setError('请填写记录标题'); return; }
    if (!body.trim()) { setError('请写下一点项目进展'); return; }
    const payload = { title: title.trim(), body: body.trim(), pinned };
    if (note) updateProjectNote(projectId, note.id, payload);
    else addProjectNote(projectId, payload);
    notify(note ? '项目记录已更新' : '项目记录已保存', 'success');
    onClose();
  };

  return <Modal title={note ? '编辑项目记录' : '添加项目记录'} description="记录决策、当前进展和下一步，不会进入学习笔记。" onClose={onClose} wide footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Check} onClick={save}>保存记录</Button></>}>
    <div className="note-editor" onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') save(); }}><div className="editor-toolbar"><label className="check-line"><input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} /><span><Pin size={13} />置顶记录</span></label><div><button className={!preview ? 'active' : ''} onClick={() => setPreview(false)}>编辑</button><button className={preview ? 'active' : ''} onClick={() => setPreview(true)}>预览</button></div></div><input className="editor-title" value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="记录标题" />{preview ? <div className="editor-preview">{body ? <Markdown content={body} /> : <p className="preview-placeholder">开始输入后，这里会显示预览。</p>}</div> : <textarea className="editor-body" value={body} onChange={(event) => { setBody(event.target.value); setError(''); }} placeholder="今天推进了什么？遇到了什么阻碍？下一步准备做什么？" rows={12} autoFocus />}{error && <p className="form-error" role="alert">{error}</p>}</div>
  </Modal>;
}
