import type { Article, DailyPlan, LearningSource, LearningState, Project, ProjectTask } from './types';
import { dateOffset, toLocalDate } from './utils';

const today = toLocalDate();
const now = new Date().toISOString();

type ProjectSeedTask = Omit<ProjectTask, 'requirementId' | 'startDate' | 'status' | 'progress'>;
type ProjectSeed = Omit<Project, 'progress' | 'requirements' | 'tasks'> & { tasks: ProjectSeedTask[] };
type RequirementSeed = {
  id: string;
  title: string;
  description: string;
  startDate?: string;
  dueDate?: string;
  taskIds: string[];
};

const readingGuide = `学习目标：不止记住结论，还能用自己的话解释，并找到可以实践的场景。

先看整体结构。一本好的学习方法书通常会同时讨论输入、加工和输出。阅读时先标记作者反复强调的概念，再观察这些概念之间的关系。

带着问题进入下一节：如果只能保留一个观点，我会选择哪一个？为什么？把答案写在笔记里，比单纯划线更容易发现自己是否真的理解。

## 第一个关键观点

理解来自主动加工。复述、提问、比较和举例，都会让新信息与已有知识建立连接。遇到抽象概念时，试着为它补上一个具体例子，再说明这个例子的边界。

## 如何实践

今天选择一个正在学习的主题，用三分钟不看资料复述核心内容。卡住的位置就是下一轮阅读的入口。不要急着增加阅读量，先完成一次小闭环。

## 检查清单

- 我能说明核心概念，而不是只记得标题。
- 我有一个属于自己的例子。
- 我知道下一步要验证或实践什么。
- 我已经把值得长期记住的内容放进复习队列。`;

const articleContent = `个人知识系统最重要的不是收藏数量，而是内容能否在需要的时候被重新找到、理解并使用。一个轻量的系统通常只需要四个动作：快速收集、定期整理、建立连接、主动回顾。

## 收集：先降低摩擦

灵感出现时，不要立刻设计完整的分类。先把链接、句子或问题放进收件箱，保留来源和一句“我为什么收藏它”。后者往往比标签更有价值，因为它记录了你当时的判断。

## 整理：从资料到行动

每周留出十五分钟处理收件箱。删除已经失去价值的内容，把正在学习的内容加入计划，把有长期价值的观点改写成自己的语言。

## 连接：让知识产生语境

标签回答“它属于哪里”，链接回答“它与什么有关”。一个观点如果能连接到问题、项目或其他资料，就更容易在真实任务中被调用。

## 回顾：把记忆留给系统

值得记住的事实和概念可以转成问答卡。间隔复习不是为了增加负担，而是用更少的重复次数维持更长的记忆。

## 今天可以做的一步

选择收件箱里最久未处理的一条内容，写下它对当前问题的帮助。如果没有帮助，就放心归档。`;

const videoTranscript = [
  { time: 0, text: '开场：为什么“听懂了”并不等于真正掌握。' },
  { time: 92, text: '第一步：关掉资料，用自己的话复述刚才的核心概念。' },
  { time: 246, text: '第二步：找出复述中的缺口，回到原始材料定向补足。' },
  { time: 418, text: '第三步：用一个简单例子解释给没有背景的人听。' },
  { time: 612, text: '第四步：把容易遗忘的部分做成问答卡，安排间隔复习。' },
  { time: 805, text: '总结：输出不是学习结束后的展示，而是理解是否发生的检测。' },
];

export function createEmptyLearningState(settings: LearningState['settings']): LearningState {
  return {
    version: 3,
    projects: [],
    sources: [],
    notes: [],
    articles: [],
    tasks: [],
    reviewCards: [],
    sessions: [],
    dailyPlans: [],
    settings: { ...settings },
  };
}

export function createSeedState(): LearningState {
  const sourceSeeds: Array<Omit<LearningSource, 'readingMode'>> = [
    {
      id: 'item-how-to-read',
      type: 'book',
      title: '如何阅读一本书',
      author: '莫提默·J. 艾德勒 / 查尔斯·范多伦',
      description: '建立分层阅读方法，从检视阅读到主题阅读，让每一本书都有明确的阅读目标。',
      source: '个人书架',
      tags: ['阅读方法', '主动学习'],
      status: 'reading',
      progress: 42,
      totalMinutes: 480,
      addedAt: dateOffset(-18),
      lastReadAt: dateOffset(-1),
      favorite: true,
      cover: 'book',
      accent: '#4057d6',
      content: `这是一份原创阅读导读，不包含原书全文。\n\n${readingGuide}\n\n## 本次阅读重点\n\n检视阅读解决“这本书值不值得读”，分析阅读解决“作者说了什么”，主题阅读解决“不同作者如何讨论同一个问题”。\n\n把阅读速度当成可调节的工具。事实、论证和例子值得用不同速度处理，遇到真正困难的章节时，慢下来比机械推进更重要。`,
    },
    {
      id: 'item-learning-systems',
      type: 'article',
      title: '构建可持续的个人知识系统',
      author: '知屿编辑部',
      description: '从收集、整理到回顾，设计一个不会成为负担的轻量知识工作流。',
      source: '学习随笔',
      tags: ['知识管理', '工作流'],
      status: 'reading',
      progress: 68,
      totalMinutes: 18,
      addedAt: dateOffset(-7),
      lastReadAt: today,
      favorite: false,
      cover: 'article',
      accent: '#16856d',
      content: articleContent,
    },
    {
      id: 'item-feynman',
      type: 'video',
      title: '费曼学习法：用输出检验理解',
      author: '学习科学课堂',
      description: '通过复述、发现缺口和举例，把被动观看转化为可以检测的理解。',
      source: '视频课程',
      tags: ['费曼技巧', '主动学习'],
      status: 'reading',
      progress: 35,
      totalMinutes: 24,
      addedAt: dateOffset(-4),
      lastReadAt: dateOffset(-2),
      favorite: true,
      cover: 'video',
      accent: '#b95a32',
      transcript: videoTranscript,
    },
    {
      id: 'item-memory',
      type: 'course',
      title: '认知心理学：记忆如何形成与遗忘',
      author: '开放学习课程',
      description: '理解工作记忆、长期记忆与提取练习，建立更可靠的学习策略。',
      source: '公开课',
      tags: ['认知心理学', '记忆'],
      status: 'inbox',
      progress: 0,
      totalMinutes: 95,
      addedAt: dateOffset(-2),
      favorite: false,
      cover: 'course',
      accent: '#7754b8',
      content: readingGuide,
    },
    {
      id: 'item-note-writing',
      type: 'book',
      title: '卡片笔记写作法',
      author: '申克·阿伦斯',
      description: '用永久笔记连接阅读、思考和写作，让积累自然生长为作品。',
      source: '个人书架',
      tags: ['卡片笔记', '写作', '知识管理'],
      status: 'paused',
      progress: 21,
      totalMinutes: 360,
      addedAt: dateOffset(-30),
      lastReadAt: dateOffset(-6),
      favorite: false,
      cover: 'book',
      accent: '#2b7f91',
      content: readingGuide,
    },
    {
      id: 'item-deep-work',
      type: 'book',
      title: '深度工作',
      author: '卡尔·纽波特',
      description: '重新安排注意力，在信息过载中保护需要持续思考的时间。',
      source: '个人书架',
      tags: ['专注', '时间管理'],
      status: 'completed',
      progress: 100,
      totalMinutes: 420,
      addedAt: dateOffset(-60),
      lastReadAt: dateOffset(-12),
      favorite: true,
      cover: 'book',
      accent: '#293c43',
      content: readingGuide,
    },
    {
      id: 'item-css-grid',
      type: 'article',
      title: 'CSS Grid 完整指南',
      author: 'MDN Web Docs',
      description: '用二维布局组织页面，掌握轨道、区域与响应式设计。',
      url: 'https://developer.mozilla.org/zh-CN/docs/Web/CSS/CSS_grid_layout',
      source: 'MDN',
      tags: ['前端开发', 'CSS'],
      status: 'inbox',
      progress: 0,
      totalMinutes: 35,
      addedAt: dateOffset(-1),
      favorite: false,
      cover: 'article',
      accent: '#4666b0',
      content: articleContent,
    },
    {
      id: 'item-podcast',
      type: 'podcast',
      title: '如何设计一个不会半途而废的学习计划',
      author: '学习对谈',
      description: '从精力、反馈和复盘出发，建立可以长期执行的学习节奏。',
      source: '播客',
      tags: ['学习计划', '习惯'],
      status: 'inbox',
      progress: 0,
      totalMinutes: 52,
      addedAt: today,
      favorite: false,
      cover: 'podcast',
      accent: '#a74569',
      content: readingGuide,
    },
    {
      id: 'item-atomic-habits',
      type: 'book',
      title: '原子习惯',
      author: '詹姆斯·克利尔',
      description: '从身份认同和环境设计出发，用足够小的行动建立稳定习惯。',
      source: '个人书架',
      tags: ['习惯养成', '行为设计'],
      status: 'paused',
      progress: 16,
      totalMinutes: 320,
      addedAt: dateOffset(-14),
      lastReadAt: dateOffset(-4),
      favorite: false,
      cover: 'book',
      accent: '#b47b24',
      content: readingGuide,
    },
    {
      id: 'item-react-design',
      type: 'article',
      title: '用设计系统组织 React 组件',
      author: '前端设计实践',
      description: '从颜色、间距和组件状态开始，建立可维护的界面设计系统。',
      source: '技术专栏',
      tags: ['前端开发', '设计系统', 'React'],
      status: 'inbox',
      progress: 0,
      totalMinutes: 40,
      addedAt: dateOffset(-1),
      favorite: true,
      cover: 'article',
      accent: '#4666b0',
      content: articleContent,
    },
    {
      id: 'item-storytelling',
      type: 'video',
      title: '把复杂内容讲清楚的叙事结构',
      author: '表达实验室',
      description: '用问题、冲突和例子组织表达，让听众跟上你的思路。',
      source: '视频课程',
      tags: ['表达', '写作', '叙事'],
      status: 'completed',
      progress: 100,
      totalMinutes: 32,
      addedAt: dateOffset(-20),
      lastReadAt: dateOffset(-10),
      favorite: true,
      cover: 'video',
      accent: '#a74569',
      transcript: videoTranscript,
    },
    {
      id: 'item-zizhi-tongjian',
      type: 'book',
      title: '资治通鉴',
      author: '司马光',
      description: '按卷通读，关注治乱兴衰的判断依据，而不是只记事件顺序。',
      source: '个人书架',
      tags: ['历史', '通鉴', '长期阅读'],
      status: 'reading',
      progress: 12,
      totalMinutes: 4800,
      durationUnit: 'day',
      addedAt: dateOffset(-20),
      lastReadAt: today,
      favorite: true,
      cover: 'book',
      accent: '#8a5a2b',
      currentLocation: '卷一·周纪，第 12 页',
    },
  ];
  const sources: LearningSource[] = sourceSeeds.map((source) => ({
    ...source,
    readingMode: source.content ? 'local' : 'external',
  }));

  const projectSeeds: ProjectSeed[] = [
    {
      id: 'project-portfolio',
      title: '个人作品集 2.0',
      description: '重新梳理项目案例与视觉风格，打造一个能清楚表达个人能力的作品集网站。',
      status: 'active',
      priority: 'high',
      color: 'indigo',
      startDate: dateOffset(-12),
      dueDate: dateOffset(9),
      createdAt: dateOffset(-12),
      updatedAt: dateOffset(-1),
      tasks: [
        { id: 'portfolio-task-1', title: '整理近三年的代表项目', due: dateOffset(-8), estimate: 480, estimateUnit: 'day', priority: 'high', completed: true, completedAt: dateOffset(-8) },
        { id: 'portfolio-task-2', title: '确定作品集的信息架构', due: dateOffset(-5), estimate: 360, estimateUnit: 'day', priority: 'high', completed: true, completedAt: dateOffset(-5) },
        { id: 'portfolio-task-3', title: '完成首页视觉初稿', due: dateOffset(-2), estimate: 720, estimateUnit: 'day', priority: 'high', completed: true, completedAt: dateOffset(-2) },
        { id: 'portfolio-task-4', title: '撰写两个深度项目案例', due: dateOffset(2), estimate: 960, estimateUnit: 'day', priority: 'high', completed: false },
        { id: 'portfolio-task-5', title: '完成移动端适配与可访问性检查', due: dateOffset(6), estimate: 480, estimateUnit: 'day', priority: 'medium', completed: false },
        { id: 'portfolio-task-6', title: '发布网站并检查 SEO 信息', due: dateOffset(9), estimate: 240, estimateUnit: 'day', priority: 'medium', completed: false },
      ],
      notes: [
        { id: 'portfolio-note-1', title: '作品集需要回答的三个问题', body: '访客进入首页后，应该快速知道：\n\n- 我是谁，擅长解决什么问题。\n- 我做过什么，其中发挥了什么作用。\n- 如何联系我，或者查看更完整的资料。\n\n首页不放全部细节，用两个最强案例建立第一印象。', createdAt: dateOffset(-7), updatedAt: dateOffset(-2), pinned: true },
        { id: 'portfolio-note-2', title: '首页评审结论', body: '首屏保留一句清晰的定位和两个代表项目。减少装饰性动效，把更多空间留给案例质量。下一步补充可量化的项目结果。', createdAt: dateOffset(-2), updatedAt: dateOffset(-1), pinned: false },
      ],
    },
    {
      id: 'project-workbench',
      title: '知屿工作台 v1.0',
      description: '交付一个本地优先的学习与项目管理工作台，覆盖内容、笔记、复习、报告和独立项目空间。',
      status: 'active',
      priority: 'high',
      color: 'teal',
      startDate: dateOffset(-18),
      dueDate: dateOffset(16),
      createdAt: dateOffset(-18),
      updatedAt: today,
      tasks: [
        { id: 'workbench-task-1', title: '完成核心页面与导航结构', due: dateOffset(-14), estimate: 960, estimateUnit: 'day', priority: 'high', completed: true, completedAt: dateOffset(-14) },
        { id: 'workbench-task-2', title: '接入 SQLite 本地持久化', due: dateOffset(-9), estimate: 1440, estimateUnit: 'day', priority: 'high', completed: true, completedAt: dateOffset(-9) },
        { id: 'workbench-task-3', title: '实现笔记、任务与间隔复习', due: dateOffset(-5), estimate: 1200, estimateUnit: 'day', priority: 'high', completed: true, completedAt: dateOffset(-5) },
        { id: 'workbench-task-4', title: '完成深色模式与移动端适配', due: dateOffset(-2), estimate: 720, estimateUnit: 'day', priority: 'medium', completed: true, completedAt: dateOffset(-2) },
        { id: 'workbench-task-5', title: '补充示例数据与产品截图', due: dateOffset(1), estimate: 360, estimateUnit: 'day', priority: 'medium', completed: false },
        { id: 'workbench-task-6', title: '整理 README 与使用说明', due: dateOffset(3), estimate: 480, estimateUnit: 'day', priority: 'medium', completed: false },
        { id: 'workbench-task-7', title: '执行完整浏览器回归', due: dateOffset(5), estimate: 240, estimateUnit: 'day', priority: 'high', completed: false },
      ],
      notes: [
        { id: 'workbench-note-1', title: '架构边界：学习和项目互不混入', body: '学习内容、学习待办、学习笔记只属于学习域；项目任务和项目记录只属于项目域。\n\n首页可以分别展示两个域的摘要，但不创建跨域引用。数据仍保存在同一个 SQLite 数据库中，按集合独立读写。', createdAt: dateOffset(-16), updatedAt: dateOffset(-1), pinned: true },
        { id: 'workbench-note-2', title: '本地优先的数据策略', body: '数据库以 sql.js 在浏览器内运行，完整文件持久化到 IndexedDB。写入采用事务和串行队列，避免快速操作时互相覆盖。设置页提供 SQLite 与 JSON 导入导出。', createdAt: dateOffset(-8), updatedAt: today, pinned: false },
      ],
    },
    {
      id: 'project-reading-club',
      title: '每月共读计划',
      description: '设计一个小而稳定的共读流程：选书、分章阅读、线上讨论和月末复盘。',
      status: 'planned',
      priority: 'medium',
      color: 'amber',
      startDate: dateOffset(2),
      dueDate: dateOffset(28),
      createdAt: dateOffset(-3),
      updatedAt: dateOffset(-1),
      tasks: [
        { id: 'reading-task-1', title: '收集成员感兴趣的主题', due: dateOffset(2), estimate: 120, estimateUnit: 'hour', priority: 'medium', completed: false },
        { id: 'reading-task-2', title: '确定本月共读书目', due: dateOffset(5), estimate: 60, estimateUnit: 'hour', priority: 'high', completed: false },
        { id: 'reading-task-3', title: '设计每周讨论问题', due: dateOffset(8), estimate: 180, estimateUnit: 'hour', priority: 'medium', completed: false },
        { id: 'reading-task-4', title: '建立活动报名与提醒', due: dateOffset(12), estimate: 120, estimateUnit: 'hour', priority: 'low', completed: false },
      ],
      notes: [
        { id: 'reading-note-1', title: '第一次共读的范围', body: '第一期只做 6 至 8 人的小型共读，重点验证讨论节奏，不急着做完整社区。每周一个核心问题，结束后收集一次反馈。', createdAt: dateOffset(-3), updatedAt: dateOffset(-1), pinned: true },
      ],
    },
    {
      id: 'project-home-studio',
      title: '居家工作区改造',
      description: '在有限空间里改善照明、收纳和拍摄背景，让日常工作更舒适。',
      status: 'paused',
      priority: 'medium',
      color: 'violet',
      startDate: dateOffset(-8),
      dueDate: dateOffset(14),
      createdAt: dateOffset(-8),
      updatedAt: dateOffset(-3),
      tasks: [
        { id: 'studio-task-1', title: '测量桌面与拍摄区域尺寸', due: dateOffset(-6), estimate: 60, estimateUnit: 'hour', priority: 'high', completed: true, completedAt: dateOffset(-6) },
        { id: 'studio-task-2', title: '比较灯具与显示器支架方案', due: dateOffset(3), estimate: 180, estimateUnit: 'hour', priority: 'medium', completed: false },
        { id: 'studio-task-3', title: '整理线材与桌面收纳', due: dateOffset(10), estimate: 120, estimateUnit: 'hour', priority: 'low', completed: false },
      ],
      notes: [
        { id: 'studio-note-1', title: '暂停原因与恢复条件', body: '等待本月大额支出结束再采购设备。当前先保留尺寸和方案，不影响日常使用。下月预算确认后，从灯具开始替换。', createdAt: dateOffset(-3), updatedAt: dateOffset(-3), pinned: true },
      ],
    },
    {
      id: 'project-weekly-review',
      title: '每周复盘模板',
      description: '把分散的复盘习惯整理成可复用模板，覆盖回顾、判断和下一步行动。',
      status: 'completed',
      priority: 'low',
      color: 'rose',
      startDate: dateOffset(-12),
      dueDate: dateOffset(-3),
      createdAt: dateOffset(-12),
      updatedAt: dateOffset(-3),
      tasks: [
        { id: 'review-task-1', title: '收集常用复盘问题', due: dateOffset(-10), estimate: 90, estimateUnit: 'hour', priority: 'medium', completed: true, completedAt: dateOffset(-10) },
        { id: 'review-task-2', title: '设计一页式模板', due: dateOffset(-7), estimate: 120, estimateUnit: 'hour', priority: 'medium', completed: true, completedAt: dateOffset(-7) },
        { id: 'review-task-3', title: '连续两周试用并调整', due: dateOffset(-4), estimate: 180, estimateUnit: 'hour', priority: 'high', completed: true, completedAt: dateOffset(-4) },
        { id: 'review-task-4', title: '归档最终模板', due: dateOffset(-3), estimate: 60, estimateUnit: 'hour', priority: 'low', completed: true, completedAt: dateOffset(-3) },
      ],
      notes: [
        { id: 'review-note-1', title: '最终模板结构', body: '本周完成了什么；哪些事情没有按计划推进；我学到了什么；下周只保留三个重点。\n\n复盘控制在十五分钟内，避免变成另一项负担。', createdAt: dateOffset(-3), updatedAt: dateOffset(-3), pinned: true },
      ],
    },
    {
      id: 'project-old-blog',
      title: '旧版技术博客',
      description: '已停止维护的个人博客，保留历史文章和域名信息。',
      status: 'archived',
      priority: 'low',
      color: 'violet',
      startDate: dateOffset(-90),
      dueDate: dateOffset(-45),
      createdAt: dateOffset(-90),
      updatedAt: dateOffset(-45),
      tasks: [
        { id: 'blog-task-1', title: '导出历史文章', due: dateOffset(-60), estimate: 120, estimateUnit: 'hour', priority: 'medium', completed: true, completedAt: dateOffset(-60) },
        { id: 'blog-task-2', title: '备份站点文件', due: dateOffset(-50), estimate: 60, estimateUnit: 'hour', priority: 'low', completed: true, completedAt: dateOffset(-50) },
        { id: 'blog-task-3', title: '关闭旧服务器', due: dateOffset(-45), estimate: 60, estimateUnit: 'hour', priority: 'low', completed: true, completedAt: dateOffset(-45) },
      ],
      notes: [
        { id: 'blog-note-1', title: '归档说明', body: '内容已导出到个人备份盘，域名不再续费。此项目仅保留历史记录，不进入当前项目看板。', createdAt: dateOffset(-45), updatedAt: dateOffset(-45), pinned: false },
      ],
    },
  ];

  const requirementSeeds: Record<string, RequirementSeed[]> = {
    'project-portfolio': [
      { id: 'portfolio-requirement-content', title: '内容与结构', description: '梳理代表项目，确定作品集的信息架构。', startDate: dateOffset(-12), dueDate: dateOffset(-5), taskIds: ['portfolio-task-1', 'portfolio-task-2'] },
      { id: 'portfolio-requirement-design', title: '视觉与案例', description: '完成首页视觉，并撰写两个深度项目案例。', startDate: dateOffset(-5), dueDate: dateOffset(2), taskIds: ['portfolio-task-3', 'portfolio-task-4'] },
      { id: 'portfolio-requirement-launch', title: '发布与检查', description: '完成移动端适配、可访问性检查和正式发布。', startDate: dateOffset(2), dueDate: dateOffset(9), taskIds: ['portfolio-task-5', 'portfolio-task-6'] },
    ],
    'project-workbench': [
      { id: 'workbench-requirement-core', title: '核心能力', description: '完成页面结构、本地持久化、笔记任务和复习能力。', startDate: dateOffset(-18), dueDate: dateOffset(-2), taskIds: ['workbench-task-1', 'workbench-task-2', 'workbench-task-3', 'workbench-task-4'] },
      { id: 'workbench-requirement-release', title: '交付准备', description: '补齐示例数据、说明文档并完成浏览器回归。', startDate: dateOffset(-2), dueDate: dateOffset(5), taskIds: ['workbench-task-5', 'workbench-task-6', 'workbench-task-7'] },
    ],
    'project-reading-club': [
      { id: 'reading-requirement-prepare', title: '活动筹备', description: '收集主题并确定本期共读书目。', startDate: dateOffset(2), dueDate: dateOffset(5), taskIds: ['reading-task-1', 'reading-task-2'] },
      { id: 'reading-requirement-flow', title: '讨论与运营', description: '设计讨论问题，建立报名与提醒流程。', startDate: dateOffset(5), dueDate: dateOffset(12), taskIds: ['reading-task-3', 'reading-task-4'] },
    ],
    'project-home-studio': [
      { id: 'studio-requirement-equipment', title: '测量与采购', description: '测量空间并比较灯具、显示器支架方案。', startDate: dateOffset(-8), dueDate: dateOffset(3), taskIds: ['studio-task-1', 'studio-task-2'] },
      { id: 'studio-requirement-organize', title: '桌面整理', description: '整理线材与桌面收纳。', startDate: dateOffset(3), dueDate: dateOffset(10), taskIds: ['studio-task-3'] },
    ],
    'project-weekly-review': [
      { id: 'review-requirement-template', title: '模板设计与试用', description: '收集问题、设计模板，连续两周试用后归档。', startDate: dateOffset(-12), dueDate: dateOffset(-3), taskIds: ['review-task-1', 'review-task-2', 'review-task-3', 'review-task-4'] },
    ],
    'project-old-blog': [
      { id: 'blog-requirement-archive', title: '归档备份', description: '导出文章、备份文件并关闭旧服务器。', startDate: dateOffset(-90), dueDate: dateOffset(-45), taskIds: ['blog-task-1', 'blog-task-2', 'blog-task-3'] },
    ],
  };

  const projects: Project[] = projectSeeds.map((project) => {
    const groups = requirementSeeds[project.id];
    const requirements = groups.map((group) => {
      const groupTasks = project.tasks.filter((task) => group.taskIds.includes(task.id));
      const completed = groupTasks.filter((task) => task.completed).length;
      return {
        id: group.id,
        title: group.title,
        description: group.description,
        status: groupTasks.every((task) => task.completed) ? 'completed' as const : project.status === 'planned' ? 'planned' as const : project.status === 'paused' ? 'paused' as const : 'active' as const,
        priority: groupTasks.some((task) => task.priority === 'high') ? 'high' as const : groupTasks.some((task) => task.priority === 'medium') ? 'medium' as const : 'low' as const,
        startDate: group.startDate,
        dueDate: group.dueDate,
        progress: groupTasks.length ? Math.round(completed / groupTasks.length * 100) : 0,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      };
    });
    const tasks: ProjectTask[] = project.tasks.map((task) => {
      const group = groups.find((entry) => entry.taskIds.includes(task.id));
      return {
        ...task,
        requirementId: group?.id ?? groups[0].id,
        startDate: task.completed ? task.due : undefined,
        status: task.completed ? 'completed' : project.status === 'planned' ? 'planned' : project.status === 'paused' ? 'paused' : 'active',
        progress: task.completed ? 100 : 0,
      };
    });
    const completed = tasks.filter((task) => task.completed).length;
    return {
      ...project,
      requirements,
      tasks,
      progress: project.status === 'completed' ? 100 : tasks.length ? Math.round(completed / tasks.length * 100) : 0,
    };
  });

  const articles: Article[] = [
    {
      id: 'article-reading-output',
      title: '阅读之后，如何让笔记真正变成文章',
      body: `## 从摘录开始，但不要停在摘录

阅读时留下的句子只是材料。真正属于自己的观点，通常出现在回答“这和我有什么关系”的时候。

## 先找到一条主线

写作前先选一个问题，再把相关笔记放在一起。笔记的顺序不是文章的顺序，它们只是可以帮助论证的证据。

## 给每个观点补上例子

一个抽象观点如果找不到具体场景，就说明理解还不够。举例同时也是检验来源是否真的支持结论的方法。

## 留出修改的入口

初稿不需要完整。先写出愿意继续修改的版本，再补充来源、调整结构、删除重复表达。`,
      status: 'editing',
      sourceIds: ['item-how-to-read', 'item-note-writing'],
      noteIds: ['note-reading-layers', 'note-output'],
      tags: ['阅读方法', '写作', '知识管理'],
      createdAt: dateOffset(-3),
      updatedAt: today,
    },
    {
      id: 'article-active-recall',
      title: '为什么“看懂了”仍然会忘记',
      body: `## 熟悉感不是掌握

反复阅读会让内容变得眼熟，但考试或工作中需要的是在没有提示的情况下提取。

## 用问题制造提取

合上资料，尝试回答一个具体问题，再对照原文检查。遗漏和错误不是失败，而是下一轮学习的导航。

## 把困难留给间隔复习

值得长期保留的概念可以改写成问答卡。每次回忆都会重新激活相关记忆，也让下一次复习更有针对性。`,
      status: 'ready',
      sourceIds: ['item-feynman', 'item-memory'],
      noteIds: ['note-feynman', 'note-memory'],
      tags: ['记忆', '主动学习'],
      createdAt: dateOffset(-6),
      updatedAt: dateOffset(-1),
    },
    {
      id: 'article-knowledge-system',
      title: '一个轻量知识系统的四个动作',
      body: `## 收集

先降低记录摩擦，保留来源和收藏原因。

## 整理

把资料分成正在学习、稍后处理和已经完成，不让收件箱无限增长。

## 连接

用标签说明主题，用笔记和文章说明观点之间的关系。

## 回顾

只把真正需要长期记住的内容放进复习队列。`,
      status: 'published',
      sourceIds: ['item-learning-systems'],
      noteIds: ['note-inbox'],
      tags: ['知识管理', '工作流'],
      createdAt: dateOffset(-20),
      updatedAt: dateOffset(-8),
      publishedAt: dateOffset(-8),
    },
  ];

  const dailyPlans: DailyPlan[] = [
    {
      date: today,
      intention: '完成一章阅读，把关键观点整理成一篇可继续修改的文章初稿。',
      targetMinutes: 90,
      reflection: '先保留一个清晰的小目标，晚上用五分钟记录偏差和下一步。',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  return {
    version: 3,
    projects,
    sources,
    notes: [
      {
        id: 'note-reading-layers',
        sourceId: 'item-how-to-read',
        title: '阅读速度应该服务于理解',
        body: '不同的信息需要不同的速度。\n\n- 事实与结论：快速确认\n- 关键论证：放慢并复述\n- 困难章节：允许停下来查证\n\n不要用页数衡量阅读成果，用“我能解释什么、能提出什么问题”来衡量。',
        quote: '把阅读速度当成可调节的工具，而不是固定目标。',
        locator: { chapter: '第 4 章', page: '126-131' },
        tags: ['阅读方法', '主动学习'],
        createdAt: dateOffset(-3),
        updatedAt: dateOffset(-1),
        pinned: true,
        color: 'amber',
        review: true,
      },
      {
        id: 'note-feynman',
        sourceId: 'item-feynman',
        title: '费曼技巧的四个动作',
        body: '复述 → 找缺口 → 补材料 → 举例。\n\n真正的检验是：能否让没有背景的人听懂。讲解时出现的停顿和模糊表达，就是需要重新学习的地方。',
        tags: ['费曼技巧', '学习方法'],
        createdAt: dateOffset(-2),
        updatedAt: dateOffset(-2),
        pinned: true,
        color: 'violet',
        review: true,
      },
      {
        id: 'note-inbox',
        title: '每周整理收件箱',
        body: '只问三个问题：\n\n1. 它和当前目标有关吗？\n2. 它需要被改写成自己的语言吗？\n3. 它值得进入下一次复习吗？\n\n整理的目标不是清空，而是减少下一次选择的成本。',
        tags: ['知识管理', '工作流'],
        createdAt: dateOffset(-5),
        updatedAt: dateOffset(-5),
        pinned: false,
        color: 'blue',
        review: false,
      },
      {
        id: 'note-memory',
        title: '提取练习比重复观看更有效',
        body: '“感觉熟悉”不等于“能够回忆”。\n\n合上资料后尝试回答问题，再对照答案纠正。错误也是反馈，能告诉下一次复习应该关注哪里。',
        tags: ['记忆', '认知心理学'],
        createdAt: dateOffset(-1),
        updatedAt: dateOffset(-1),
        pinned: false,
        color: 'green',
        review: true,
      },
      {
        id: 'note-output',
        sourceId: 'item-note-writing',
        title: '让笔记最终服务于输出',
        body: '笔记的价值不只在于保存，而在于它能否被重新组合成一个观点、一篇文章或一个作品。\n\n写作前先找出三条相关笔记，用它们回答一个真实问题。连接比分类更能推动思考。',
        quote: '一条笔记只有在被重新使用时，才真正成为自己的知识。',
        locator: { chapter: '永久笔记' },
        tags: ['卡片笔记', '写作', '知识管理'],
        createdAt: dateOffset(-4),
        updatedAt: today,
        pinned: false,
        color: 'blue',
        review: true,
      },
      {
        id: 'note-design-system',
        sourceId: 'item-react-design',
        title: '设计系统先从约束开始',
        body: '先统一颜色、间距、圆角和字体层级，再沉淀按钮、输入框与卡片等组件。\n\n组件 API 应该表达产品意图，而不是把所有样式都暴露给调用方。每个组件都要覆盖默认、悬停、聚焦、禁用和错误状态。',
        tags: ['设计系统', 'React', '前端开发'],
        createdAt: dateOffset(-2),
        updatedAt: dateOffset(-2),
        pinned: false,
        color: 'violet',
        review: false,
      },
    ],
    articles,
    dailyPlans,
    tasks: [
      { id: 'task-zizhi', title: '读《资治通鉴》卷一·周纪 1 小时', sourceId: 'item-zizhi-tongjian', due: today, estimate: 60, priority: 'high', category: '阅读', completed: true, completedAt: today },
      { id: 'task-zizhi-next', title: '继续阅读：资治通鉴卷一·周纪后半', sourceId: 'item-zizhi-tongjian', due: dateOffset(1), estimate: 60, priority: 'medium', category: '阅读', completed: false },
      { id: 'task-read', title: '阅读《如何阅读一本书》第 4 章', sourceId: 'item-how-to-read', due: today, estimate: 35, priority: 'high', category: '阅读', completed: false },
      { id: 'task-video', title: '完成费曼学习法视频并记三条笔记', sourceId: 'item-feynman', due: today, estimate: 24, priority: 'medium', category: '练习', completed: false },
      { id: 'task-review', title: '完成今日间隔复习', due: today, estimate: 10, priority: 'high', category: '复习', completed: false },
      { id: 'task-output', title: '用三张卡片写一段学习总结', sourceId: 'item-note-writing', articleId: 'article-reading-output', due: today, estimate: 25, priority: 'medium', category: '写作', completed: false },
      { id: 'task-focus', title: '完成一次 25 分钟专注练习', due: today, estimate: 25, priority: 'high', category: '练习', completed: true, completedAt: today },
      { id: 'task-notes', title: '整理本周收藏的学习资料', due: dateOffset(1), estimate: 20, priority: 'low', category: '写作', completed: false },
      { id: 'task-project', title: '实践：用 Grid 重做一个页面布局', sourceId: 'item-css-grid', due: dateOffset(2), estimate: 45, priority: 'medium', category: '练习', completed: false },
      { id: 'task-habits', title: '记录一个习惯触发点与行动', sourceId: 'item-atomic-habits', due: dateOffset(3), estimate: 15, priority: 'low', category: '写作', completed: false },
      { id: 'task-done', title: '写下本周学习复盘', due: dateOffset(-1), estimate: 15, priority: 'medium', category: '写作', completed: true, completedAt: dateOffset(-1) },
    ],
    reviewCards: [
      { id: 'card-1', noteId: 'note-reading-layers', question: '为什么不同内容应该使用不同的阅读速度？', answer: '事实、论证和困难章节的加工难度不同。速度应该服务于理解，而不是固定推进页数。', due: today, interval: 1, ease: 2.5, repetitions: 2, lapses: 0 },
      { id: 'card-2', noteId: 'note-feynman', question: '费曼学习法的四个连续动作是什么？', answer: '复述、找缺口、补材料、举例。最终用没有背景的人能否听懂来检验理解。', due: today, interval: 2, ease: 2.4, repetitions: 3, lapses: 1 },
      { id: 'card-3', noteId: 'note-memory', question: '为什么“感觉熟悉”不能证明已经掌握？', answer: '熟悉感不等于能够在需要时提取。主动回忆并对照纠正，才能暴露理解缺口。', due: today, interval: 1, ease: 2.6, repetitions: 1, lapses: 0 },
      { id: 'card-4', question: '个人知识系统的四个基本动作是什么？', answer: '快速收集、定期整理、建立连接、主动回顾。', due: dateOffset(2), interval: 4, ease: 2.5, repetitions: 4, lapses: 0 },
      { id: 'card-5', noteId: 'note-output', question: '笔记怎样从保存资料变成自己的知识？', answer: '把相关笔记重新连接，用来回答真实问题或完成一次输出。连接和使用会推动主动加工。', due: today, interval: 2, ease: 2.5, repetitions: 2, lapses: 0 },
      { id: 'card-6', question: '设计一个组件时应该覆盖哪些状态？', answer: '至少覆盖默认、悬停、聚焦、禁用、加载和错误状态，避免真实使用时出现未定义表现。', due: dateOffset(1), interval: 3, ease: 2.3, repetitions: 2, lapses: 1 },
      { id: 'card-7', question: '为什么共读计划要先控制规模？', answer: '小规模更容易验证讨论节奏和参与体验，避免在流程尚未稳定时引入复杂的社区运营。', due: dateOffset(4), interval: 5, ease: 2.4, repetitions: 3, lapses: 0 },
      { id: 'card-8', question: '每周复盘最值得保留的三个问题是什么？', answer: '本周完成了什么；哪些事情没有按计划推进及原因；下周最重要的三个行动。', due: dateOffset(6), interval: 7, ease: 2.6, repetitions: 5, lapses: 0 },
    ],
    sessions: [
      { id: 'session-zizhi', date: today, minutes: 60, sourceId: 'item-zizhi-tongjian', kind: '阅读', summary: '读完卷一·周纪前半，三家分晋到商鞅变法，重点看司马光对"礼崩乐坏"的评判。', location: '卷一·周纪，第 12 页', progress: 12, taskId: 'task-zizhi' },
      { id: 'session-0', date: today, minutes: 38, sourceId: 'item-how-to-read', kind: '阅读', summary: '读完第 4 章，区分检视阅读与分析阅读的适用场景。', location: '第 4 章，第 126-131 页', progress: 42 },
      { id: 'session-writing', date: today, minutes: 22, articleId: 'article-reading-output', kind: '写作', summary: '把三条阅读笔记串成文章初稿的第二、三节。' },
      { id: 'session-1', date: dateOffset(-1), minutes: 52, sourceId: 'item-learning-systems', kind: '阅读', summary: '读完整篇，重点记下"收藏原因比标签更有价值"。', location: '全文', progress: 68 },
      { id: 'session-2', date: dateOffset(-1), minutes: 12, kind: '复习', summary: '完成 8 张到期卡片，其中 2 张记忆模糊需要重看原文。' },
      { id: 'session-3', date: dateOffset(-2), minutes: 24, sourceId: 'item-feynman', kind: '视频', summary: '看完费曼技巧四步，用自己的话复述了一遍。', location: '00:00 - 24:00', progress: 35 },
      { id: 'session-4', date: dateOffset(-3), minutes: 45, sourceId: 'item-how-to-read', kind: '阅读', summary: '读第 3 章，练习按内容类型调节阅读速度。', location: '第 3 章', progress: 31 },
      { id: 'session-5', date: dateOffset(-4), minutes: 30, sourceId: 'item-atomic-habits', kind: '阅读', summary: '读习惯触发点一节，记录了自己的两个触发场景。', location: '第 5 章', progress: 16 },
      { id: 'session-6', date: dateOffset(-5), minutes: 18, kind: '复习', summary: '完成当日间隔复习。' },
      { id: 'session-7', date: dateOffset(-6), minutes: 56, sourceId: 'item-deep-work', kind: '阅读', summary: '读完全书最后一部分，整理出三条可执行的专注规则。', location: '全书读完', progress: 100 },
      { id: 'session-8', date: dateOffset(-8), minutes: 42, sourceId: 'item-note-writing', kind: '阅读', summary: '读永久笔记一章，尝试把两条旧笔记连接成一个观点。', location: '永久笔记', progress: 21 },
      { id: 'session-9', date: dateOffset(-9), minutes: 25, sourceId: 'item-feynman', kind: '视频' },
      { id: 'session-10', date: dateOffset(-10), minutes: 32, sourceId: 'item-storytelling', kind: '视频' },
      { id: 'session-11', date: dateOffset(-11), minutes: 65, sourceId: 'item-deep-work', kind: '阅读' },
      { id: 'session-12', date: dateOffset(-13), minutes: 20, kind: '复习' },
      { id: 'session-13', date: dateOffset(-15), minutes: 48, sourceId: 'item-how-to-read', kind: '阅读' },
      { id: 'session-14', date: dateOffset(-16), minutes: 36, sourceId: 'item-learning-systems', kind: '阅读' },
      { id: 'session-15', date: dateOffset(-17), minutes: 22, sourceId: 'item-storytelling', kind: '视频' },
      { id: 'session-16', date: dateOffset(-19), minutes: 54, sourceId: 'item-note-writing', kind: '阅读' },
      { id: 'session-17', date: dateOffset(-20), minutes: 40, sourceId: 'item-deep-work', kind: '阅读' },
      { id: 'session-18', date: dateOffset(-22), minutes: 16, kind: '复习' },
      { id: 'session-19', date: dateOffset(-24), minutes: 44, sourceId: 'item-how-to-read', kind: '阅读' },
      { id: 'session-20', date: dateOffset(-26), minutes: 28, sourceId: 'item-feynman', kind: '视频' },
      { id: 'session-21', date: dateOffset(-28), minutes: 60, sourceId: 'item-atomic-habits', kind: '阅读' },
    ],
    settings: {
      name: 'Dorian',
      dailyGoal: 60,
      focusMinutes: 25,
      weekStart: 1,
      theme: 'light',
      compact: false,
    },
  };
}
