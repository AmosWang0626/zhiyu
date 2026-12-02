import { useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, Circle, Clock3, FolderKanban,
  Layers3, ListChecks, NotebookPen, Pencil, Pin, Plus, Target, Trash2,
} from 'lucide-react';
import { Button, ConfirmDialog, DurationInput, EmptyState, IconButton, Markdown, Modal, PageHeader, ProgressBar, SearchInput, Segmented } from '../components';
import { useLearning } from '../store';
import type { DurationUnit, PageProps, Project, ProjectColor, ProjectNote, ProjectPriority, ProjectRequirement, ProjectStatus, ProjectTask, WorkStatus } from '../types';
import { durationToMinutes, durationUnitFor, durationValue, formatDate, formatDuration, toLocalDate } from '../utils';
import { nextProjectTask, projectColorMeta, projectPriorityMeta, projectProgress, projectStatusMeta, workStatusMeta } from '../project-utils';

type ProjectFilter = 'active' | 'all' | 'completed' | 'archived';

export default function Projects({ navigate, selectedProjectId, notify }: PageProps) {
  const {
    state, updateProject, deleteProject, toggleProjectTask, deleteProjectTask,
    deleteProjectNote, updateProjectNote, deleteProjectRequirement,
  } = useLearning();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ProjectFilter>('active');
  const [projectEditor, setProjectEditor] = useState<Project | null | undefined>(undefined);
  const [requirementEditor, setRequirementEditor] = useState<{ projectId: string; requirement?: ProjectRequirement } | null>(null);
  const [taskEditor, setTaskEditor] = useState<{ projectId: string; requirementId: string; task?: ProjectTask } | null>(null);
  const [noteEditor, setNoteEditor] = useState<{ projectId: string; note?: ProjectNote } | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);
  const [deletingRequirement, setDeletingRequirement] = useState<{ projectId: string; requirement: ProjectRequirement } | null>(null);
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
    const nextRequirement = selectedProject.requirements.find((requirement) => requirement.id === nextTask?.requirementId);
    const requirements = [...selectedProject.requirements].sort((a, b) => {
      const statusOrder = { active: 0, planned: 1, paused: 2, completed: 3 };
      return statusOrder[a.status] - statusOrder[b.status] || (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31');
    });
    const notes = [...selectedProject.notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
    return <div className="page projects-page">
      <button className="back-link" onClick={() => navigate('projects')}><ArrowLeft size={15} />返回项目列表</button>
      <header className="project-detail-header">
        <div className="project-title-group">
          <span className={`project-mark project-${selectedProject.color}`} style={{ '--project-color': projectColorMeta[selectedProject.color].color } as CSSProperties}><FolderKanban size={27} /></span>
          <div>
            <div className="project-badges"><span className={`project-status status-${projectStatusMeta[selectedProject.status].tone}`}>{projectStatusMeta[selectedProject.status].label}</span><span className={`project-priority priority-${selectedProject.priority}`}>{projectPriorityMeta[selectedProject.priority]}</span></div>
            <h1>{selectedProject.title}</h1>
            <p>{selectedProject.description || '为这个项目补充一个清晰的目标。'}</p>
          </div>
        </div>
        <div className="page-actions"><Button icon={Pencil} onClick={() => setProjectEditor(selectedProject)}>编辑项目</Button><IconButton label="删除项目" icon={Trash2} className="danger-icon" onClick={() => setDeletingProject(selectedProject)} /></div>
      </header>

      <section className="project-progress-panel">
        <div><span>项目进度</span><strong>{selectedProject.requirements.length} 个需求 · {done} / {selectedProject.tasks.length} 项任务完成</strong></div>
        <ProgressBar value={progress} label={`${selectedProject.title}进度`} />
        <b>{progress}%</b>
      </section>

      <div className="project-detail-layout">
        <div className="project-detail-main">
          <section className="project-section">
            <div className="section-heading"><div><h2>项目需求</h2><span>先明确要交付什么，再把工作拆成可执行任务</span></div><Button size="sm" icon={Plus} onClick={() => setRequirementEditor({ projectId: selectedProject.id })}>新建需求</Button></div>
            {requirements.length ? <div className="requirement-list">{requirements.map((requirement) => {
              const tasks = selectedProject.tasks.filter((task) => task.requirementId === requirement.id).sort((a, b) => Number(a.completed) - Number(b.completed) || a.due.localeCompare(b.due));
              const requirementDone = tasks.filter((task) => task.completed).length;
              return <article className="requirement-card" key={requirement.id}>
                <div className="requirement-header">
                  <span className="requirement-mark"><Target size={18} /></span>
                  <button className="requirement-title" onClick={() => setRequirementEditor({ projectId: selectedProject.id, requirement })}><h3>{requirement.title}</h3><p>{requirement.description || '补充这个需求的目标和验收范围。'}</p></button>
                  <div className="requirement-actions"><IconButton label={`编辑需求${requirement.title}`} icon={Pencil} onClick={() => setRequirementEditor({ projectId: selectedProject.id, requirement })} /><IconButton label={`删除需求${requirement.title}`} icon={Trash2} className="danger-icon" onClick={() => setDeletingRequirement({ projectId: selectedProject.id, requirement })} /></div>
                </div>
                <div className="requirement-meta">
                  <span className={`project-status status-${workStatusMeta[requirement.status].tone}`}>{workStatusMeta[requirement.status].label}</span>
                  <span className={`project-priority priority-${requirement.priority}`}>{projectPriorityMeta[requirement.priority]}</span>
                  <span><CalendarDays size={13} />{formatPlanDate(requirement.startDate, requirement.dueDate)}</span>
                  <span><ListChecks size={13} />{requirementDone} / {tasks.length} 项任务</span>
                </div>
                <div className="requirement-progress"><ProgressBar value={requirement.progress} label={`${requirement.title}进度`} /><strong>{requirement.progress}%</strong></div>
                <div className="requirement-task-heading"><span>需求任务</span><Button size="sm" variant="ghost" icon={Plus} onClick={() => setTaskEditor({ projectId: selectedProject.id, requirementId: requirement.id })}>添加任务</Button></div>
                {tasks.length ? <div className="project-task-list">{tasks.map((task) => <div className={`project-task-row ${task.completed ? 'completed' : ''}`} key={task.id}>
                  <button className="task-check" onClick={() => toggleProjectTask(selectedProject.id, task.id)} aria-label={task.completed ? `将${task.title}标记为未完成` : `完成${task.title}`}>{task.completed ? <Check size={14} /> : <Circle size={15} />}</button>
                  <button className="project-task-title" onClick={() => setTaskEditor({ projectId: selectedProject.id, requirementId: task.requirementId, task })}><strong>{task.title}</strong><span><Clock3 size={12} />{formatDuration(task.estimate, task.estimateUnit)}<span>·</span>{formatPlanDate(task.startDate, task.due)}<span>·</span>{task.progress}%</span></button>
                  <span className={`project-status status-${workStatusMeta[task.status].tone}`}>{workStatusMeta[task.status].label}</span>
                  <span className={`project-priority priority-${task.priority}`}>{projectPriorityMeta[task.priority]}</span>
                  <IconButton label="删除项目任务" icon={Trash2} onClick={() => { deleteProjectTask(selectedProject.id, task.id); notify('项目任务已删除', 'success'); }} />
                </div>)}</div> : <div className="requirement-empty"><ListChecks size={18} /><span>还没有任务，把需求拆成几个可以完成的小步骤。</span></div>}
              </article>;
            })}</div> : <div className="project-inline-empty"><Target size={22} /><div><strong>先定义第一个需求</strong><span>例如：完成首页改版、上线通知中心、交付月度报告。</span></div><Button size="sm" icon={Plus} onClick={() => setRequirementEditor({ projectId: selectedProject.id })}>新建需求</Button></div>}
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
          <section className="project-overview"><h2>项目概览</h2><dl><div><dt>状态</dt><dd>{projectStatusMeta[selectedProject.status].label}</dd></div><div><dt>优先级</dt><dd>{projectPriorityMeta[selectedProject.priority]}</dd></div><div><dt>开始日期</dt><dd>{selectedProject.startDate ? formatDate(selectedProject.startDate) : '未设置'}</dd></div><div><dt>截止日期</dt><dd>{selectedProject.dueDate ? formatDate(selectedProject.dueDate) : '未设置'}</dd></div><div><dt>需求</dt><dd>{selectedProject.requirements.length} 个</dd></div><div><dt>任务</dt><dd>{selectedProject.tasks.length} 项</dd></div><div><dt>项目记录</dt><dd>{selectedProject.notes.length} 条</dd></div></dl></section>
          <section className="project-next"><span>下一步</span>{nextTask ? <><h3>{nextTask.title}</h3><p>{nextRequirement?.title ?? '未分配需求'} · {formatDate(nextTask.due)} · 预计 {formatDuration(nextTask.estimate, nextTask.estimateUnit)}</p><Button size="sm" onClick={() => setTaskEditor({ projectId: selectedProject.id, requirementId: nextTask.requirementId, task: nextTask })}>查看任务</Button></> : <><h3>{selectedProject.tasks.length ? '任务都已完成' : '先创建一个需求'}</h3><p>{selectedProject.tasks.length ? '可以整理项目记录，或完成项目归档。' : '需求明确后，再拆成可以执行的任务。'}</p></>}</section>
          <p className="project-boundary">项目、需求和任务独立保存，不会出现在学习内容库、学习待办或学习笔记中。</p>
        </aside>
      </div>

      {projectEditor !== undefined && <ProjectModal project={projectEditor} onClose={() => setProjectEditor(undefined)} notify={notify} />}
      {requirementEditor && <ProjectRequirementModal projectId={requirementEditor.projectId} requirement={requirementEditor.requirement} onClose={() => setRequirementEditor(null)} notify={notify} />}
      {taskEditor && <ProjectTaskModal projectId={taskEditor.projectId} requirementId={taskEditor.requirementId} task={taskEditor.task} onClose={() => setTaskEditor(null)} notify={notify} />}
      {noteEditor && <ProjectNoteModal projectId={noteEditor.projectId} note={noteEditor.note} onClose={() => setNoteEditor(null)} notify={notify} />}
      {deletingProject && <ConfirmDialog title="删除这个项目？" description={`“${deletingProject.title}”及其 ${deletingProject.requirements.length} 个需求、${deletingProject.tasks.length} 项任务、${deletingProject.notes.length} 条记录会被永久删除。学习内容、学习待办和学习笔记不会受影响。`} confirmLabel="删除项目" onClose={() => setDeletingProject(null)} onConfirm={() => { deleteProject(deletingProject.id); navigate('projects'); notify('项目已删除', 'success'); }} />}
      {deletingRequirement && <ConfirmDialog title="删除这个需求？" description={`“${deletingRequirement.requirement.title}”及其 ${selectedProject.tasks.filter((task) => task.requirementId === deletingRequirement.requirement.id).length} 项任务会被永久删除。`} confirmLabel="删除需求" onClose={() => setDeletingRequirement(null)} onConfirm={() => { deleteProjectRequirement(deletingRequirement.projectId, deletingRequirement.requirement.id); notify('需求已删除', 'success'); }} />}
    </div>;
  }

  const activeCount = state.projects.filter((project) => ['planned', 'active', 'paused'].includes(project.status)).length;
  const requirementCount = state.projects.reduce((sum, project) => sum + project.requirements.length, 0);
  const pendingTaskCount = state.projects.reduce((sum, project) => sum + project.tasks.filter((task) => !task.completed).length, 0);
  return <div className="page projects-page">
    <PageHeader title="项目" description="按项目、需求、任务三级管理工作，明确交付范围并跟踪每一步进展。" actions={<Button variant="primary" icon={Plus} onClick={() => setProjectEditor(null)}>新建项目</Button>} />
    <section className="project-summary"><div><FolderKanban size={18} /><strong>{activeCount}</strong><span>进行中的项目</span></div><div><Layers3 size={18} /><strong>{requirementCount}</strong><span>项目需求</span></div><div><ListChecks size={18} /><strong>{pendingTaskCount}</strong><span>待完成项目任务</span></div></section>
    <div className="projects-controls"><Segmented value={filter} onChange={setFilter} label="项目状态筛选" options={[{ value: 'active', label: '进行中' }, { value: 'all', label: '全部' }, { value: 'completed', label: '已完成' }, { value: 'archived', label: '已归档' }]} /><SearchInput value={query} onChange={setQuery} placeholder="搜索项目…" /></div>
    {projects.length ? <div className="project-grid">{projects.map((project) => {
      const progress = projectProgress(project);
      return <article className="project-card" key={project.id}>
        <div className="project-card-top"><span className={`project-mark project-${project.color}`} style={{ '--project-color': projectColorMeta[project.color].color } as CSSProperties}><FolderKanban size={21} /></span><div><span className={`project-status status-${projectStatusMeta[project.status].tone}`}>{projectStatusMeta[project.status].label}</span><span className={`project-priority priority-${project.priority}`}>{projectPriorityMeta[project.priority]}</span><IconButton label={`编辑${project.title}`} icon={Pencil} onClick={() => setProjectEditor(project)} /></div></div>
        <button className="project-card-title" onClick={() => navigate('projects', project.id)}><h2>{project.title}</h2></button>
        <p>{project.description || '还没有项目说明，打开后可以补充目标和边界。'}</p>
        <div className="project-card-progress"><div><span>项目进度</span><strong>{progress}%</strong></div><ProgressBar value={progress} /></div>
        <div className="project-card-meta"><span><CalendarDays size={13} />{formatPlanDate(project.startDate, project.dueDate)}</span><span><Layers3 size={13} />{project.requirements.length} 个需求</span><span><ListChecks size={13} />{project.tasks.length} 项任务</span></div>
        <button className="project-card-open" onClick={() => navigate('projects', project.id)}>打开项目 <ArrowRight size={14} /></button>
      </article>;
    })}</div> : <EmptyState icon={FolderKanban} title={query ? '没有找到匹配的项目' : '从第一个项目开始'} description={query ? '试试更短的关键词，或切换项目状态。' : '先创建项目，再添加需求和任务，逐步推进到完成。'} action={<><Button onClick={() => { setQuery(''); setFilter('active'); }}>清除筛选</Button><Button variant="primary" icon={Plus} onClick={() => setProjectEditor(null)}>新建项目</Button></>} />}
    {projectEditor !== undefined && <ProjectModal project={projectEditor} onClose={() => setProjectEditor(undefined)} notify={notify} />}
  </div>;
}

function formatPlanDate(startDate?: string, dueDate?: string) {
  if (startDate && dueDate) return `${formatDate(startDate, { month: 'numeric', day: 'numeric' })} - ${formatDate(dueDate, { month: 'numeric', day: 'numeric' })}`;
  if (dueDate) return `${formatDate(dueDate, { month: 'numeric', day: 'numeric' })}截止`;
  if (startDate) return `${formatDate(startDate, { month: 'numeric', day: 'numeric' })}开始`;
  return '未设置日期';
}

function ProgressField({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <label className="field progress-field"><span>进度 <strong>{value}%</strong></span><div className="progress-field-controls"><input aria-label="进度滑块" type="range" min="0" max="100" step="5" value={value} onChange={(event) => onChange(Number(event.target.value))} /><input aria-label="进度百分比" type="number" min="0" max="100" value={value} onChange={(event) => onChange(Math.min(100, Math.max(0, Number(event.target.value))))} /></div></label>;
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
  const [progress, setProgress] = useState(project?.progress ?? 0);
  const [error, setError] = useState('');

  const changeStatus = (next: ProjectStatus) => {
    setStatus(next);
    if (next === 'completed') setProgress(100);
    else if (status === 'completed') setProgress(0);
  };

  const save = () => {
    if (!title.trim()) { setError('请填写项目名称'); return; }
    if (startDate && dueDate && dueDate < startDate) { setError('截止日期不能早于开始日期'); return; }
    const payload = { title: title.trim(), description: description.trim(), status, priority, color, startDate: startDate || undefined, dueDate: dueDate || undefined, progress: status === 'completed' ? 100 : progress };
    if (project) updateProject(project.id, payload);
    else addProject(payload);
    notify(project ? '项目已更新' : '项目已创建', 'success');
    onClose();
  };

  return <Modal title={project ? '编辑项目' : '新建项目'} description="项目下可以创建多个需求，每个需求再拆分为具体任务。" onClose={onClose} wide footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Check} onClick={save}>{project ? '保存修改' : '创建项目'}</Button></>}>
    <div className="form-stack">
      <label className="field"><span>项目名称 <i>*</i></span><input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="例如：个人作品集改版" autoFocus /></label>
      <label className="field"><span>项目目标</span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="这个项目要交付什么？范围和不做什么也可以写在这里。" /></label>
      <div className="form-columns"><label className="field"><span>状态</span><select value={status} onChange={(event) => changeStatus(event.target.value as ProjectStatus)}>{Object.entries(projectStatusMeta).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}</select></label><label className="field"><span>优先级</span><select value={priority} onChange={(event) => setPriority(event.target.value as ProjectPriority)}><option value="high">优先</option><option value="medium">普通</option><option value="low">稍后</option></select></label></div>
      <div className="form-columns"><label className="field"><span>开始日期</span><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label className="field"><span>截止日期</span><input type="date" value={dueDate} min={startDate || undefined} onChange={(event) => setDueDate(event.target.value)} /></label></div>
      <ProgressField value={progress} onChange={setProgress} />
      <div className="field"><span>项目颜色</span><div className="project-color-options">{(Object.keys(projectColorMeta) as ProjectColor[]).map((value) => <button key={value} className={`project-color-option project-${value} ${color === value ? 'active' : ''}`} style={{ '--project-color': projectColorMeta[value].color } as CSSProperties} aria-label={projectColorMeta[value].label} aria-pressed={color === value} onClick={() => setColor(value)}>{color === value && <Check size={14} />}</button>)}</div></div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </Modal>;
}

function ProjectRequirementModal({ projectId, requirement, onClose, notify }: { projectId: string; requirement?: ProjectRequirement; onClose: () => void; notify: PageProps['notify'] }) {
  const { state, addProjectRequirement, updateProjectRequirement } = useLearning();
  const project = state.projects.find((entry) => entry.id === projectId);
  const [title, setTitle] = useState(requirement?.title ?? '');
  const [description, setDescription] = useState(requirement?.description ?? '');
  const [status, setStatus] = useState<WorkStatus>(requirement?.status ?? 'planned');
  const [priority, setPriority] = useState<ProjectPriority>(requirement?.priority ?? 'medium');
  const [startDate, setStartDate] = useState(requirement?.startDate ?? project?.startDate ?? '');
  const [dueDate, setDueDate] = useState(requirement?.dueDate ?? project?.dueDate ?? '');
  const [progress, setProgress] = useState(requirement?.progress ?? 0);
  const [error, setError] = useState('');

  const changeStatus = (next: WorkStatus) => {
    setStatus(next);
    if (next === 'completed') setProgress(100);
    else if (status === 'completed') setProgress(0);
  };

  const save = () => {
    if (!title.trim()) { setError('请填写需求名称'); return; }
    if (startDate && dueDate && dueDate < startDate) { setError('截止日期不能早于开始日期'); return; }
    const payload = { title: title.trim(), description: description.trim(), status, priority, startDate: startDate || undefined, dueDate: dueDate || undefined, progress: status === 'completed' ? 100 : progress };
    if (requirement) updateProjectRequirement(projectId, requirement.id, payload);
    else addProjectRequirement(projectId, payload);
    notify(requirement ? '需求已更新' : '需求已创建', 'success');
    onClose();
  };

  return <Modal title={requirement ? '编辑需求' : '新建需求'} description="需求描述要交付的结果，任务负责说明如何完成。" onClose={onClose} wide footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Check} onClick={save}>{requirement ? '保存修改' : '创建需求'}</Button></>}>
    <div className="form-stack">
      <label className="field"><span>需求名称 <i>*</i></span><input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="例如：完成项目首页改版" autoFocus /></label>
      <label className="field"><span>需求说明</span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="要解决什么问题？完成后的验收标准是什么？" /></label>
      <div className="form-columns"><label className="field"><span>状态</span><select value={status} onChange={(event) => changeStatus(event.target.value as WorkStatus)}>{Object.entries(workStatusMeta).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}</select></label><label className="field"><span>优先级</span><select value={priority} onChange={(event) => setPriority(event.target.value as ProjectPriority)}><option value="high">优先</option><option value="medium">普通</option><option value="low">稍后</option></select></label></div>
      <div className="form-columns"><label className="field"><span>开始日期</span><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label className="field"><span>截止日期</span><input type="date" value={dueDate} min={startDate || undefined} onChange={(event) => setDueDate(event.target.value)} /></label></div>
      <ProgressField value={progress} onChange={setProgress} />
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </Modal>;
}

function ProjectTaskModal({ projectId, requirementId, task, onClose, notify }: { projectId: string; requirementId: string; task?: ProjectTask; onClose: () => void; notify: PageProps['notify'] }) {
  const { state, addProjectTask, updateProjectTask } = useLearning();
  const project = state.projects.find((entry) => entry.id === projectId);
  const initialRequirement = project?.requirements.find((requirement) => requirement.id === requirementId);
  const [title, setTitle] = useState(task?.title ?? '');
  const [selectedRequirementId, setSelectedRequirementId] = useState(task?.requirementId ?? requirementId);
  const [due, setDue] = useState(task?.due ?? initialRequirement?.dueDate ?? toLocalDate());
  const [startDate, setStartDate] = useState(task?.startDate ?? initialRequirement?.startDate ?? '');
  const [estimate, setEstimate] = useState(task ? durationValue(task.estimate, task.estimateUnit ?? durationUnitFor(task.estimate)) : 1);
  const [estimateUnit, setEstimateUnit] = useState<DurationUnit>(task?.estimateUnit ?? durationUnitFor(task?.estimate ?? 480));
  const [priority, setPriority] = useState<ProjectPriority>(task?.priority ?? 'medium');
  const [status, setStatus] = useState<WorkStatus>(task?.status ?? 'planned');
  const [progress, setProgress] = useState(task?.progress ?? 0);
  const [error, setError] = useState('');

  const changeStatus = (next: WorkStatus) => {
    setStatus(next);
    if (next === 'completed') setProgress(100);
    else if (status === 'completed') setProgress(0);
  };

  const save = () => {
    if (!title.trim()) { setError('请写下项目任务'); return; }
    if (!selectedRequirementId) { setError('请选择所属需求'); return; }
    if (!due) { setError('请设置截止日期'); return; }
    if (startDate && due < startDate) { setError('截止日期不能早于开始日期'); return; }
    if (estimate <= 0) { setError('预计投入需要大于 0'); return; }
    const payload = { requirementId: selectedRequirementId, title: title.trim(), startDate: startDate || undefined, due, estimate: durationToMinutes(estimate, estimateUnit), estimateUnit, priority, status, progress: status === 'completed' ? 100 : progress };
    if (task) updateProjectTask(projectId, task.id, payload);
    else addProjectTask(projectId, payload);
    notify(task ? '项目任务已更新' : '项目任务已添加', 'success');
    onClose();
  };

  return <Modal title={task ? '编辑项目任务' : '添加项目任务'} description="任务必须归属于一个需求，可以随时调整归属。" onClose={onClose} wide footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" icon={Check} onClick={save}>{task ? '保存修改' : '添加任务'}</Button></>}>
    <div className="form-stack">
      <label className="field"><span>要做什么？ <i>*</i></span><input value={title} onChange={(event) => { setTitle(event.target.value); setError(''); }} placeholder="例如：完成项目首页初稿" autoFocus /></label>
      <label className="field"><span>所属需求</span><select value={selectedRequirementId} onChange={(event) => setSelectedRequirementId(event.target.value)}>{project?.requirements.map((requirement) => <option key={requirement.id} value={requirement.id}>{requirement.title}</option>)}</select></label>
      <div className="form-columns"><label className="field"><span>状态</span><select value={status} onChange={(event) => changeStatus(event.target.value as WorkStatus)}>{Object.entries(workStatusMeta).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}</select></label><label className="field"><span>优先级</span><select value={priority} onChange={(event) => setPriority(event.target.value as ProjectPriority)}><option value="high">优先</option><option value="medium">普通</option><option value="low">稍后</option></select></label></div>
      <div className="form-columns"><label className="field"><span>开始日期</span><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label className="field"><span>截止日期</span><input type="date" value={due} min={startDate || undefined} onChange={(event) => setDue(event.target.value)} /></label></div>
      <div className="form-columns"><label className="field"><span>预计投入</span><DurationInput label="预计投入" value={estimate} unit={estimateUnit} onChange={(value, unit) => { setEstimate(value); setEstimateUnit(unit); setError(''); }} /><small>1 天按 8 小时计算。</small></label><ProgressField value={progress} onChange={setProgress} /></div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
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
