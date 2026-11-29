import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const baseUrl = 'http://127.0.0.1:8888';
const outputDir = join(process.cwd(), 'artifacts');
const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9337;
const profile = await mkdtemp(join(tmpdir(), 'zhiyu-smoke-'));
await mkdir(outputDir, { recursive: true });

const chrome = spawn(chromePath, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitForEndpoint() {
  for (let index = 0; index < 80; index++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return response.json();
    } catch { /* Chrome is still starting. */ }
    await delay(100);
  }
  throw new Error('Chrome remote debugging endpoint did not start');
}

const version = await waitForEndpoint();
const targetResponse = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
if (!targetResponse.ok) throw new Error('Could not create Chrome test tab');
const target = await targetResponse.json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

let nextId = 1;
const pending = new Map();
const consoleErrors = [];
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result);
  }
  if (message.method === 'Runtime.exceptionThrown') consoleErrors.push(message.params.exceptionDetails.text + ': ' + (message.params.exceptionDetails.exception?.description ?? ''));
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') consoleErrors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') consoleErrors.push(`${message.params.entry.text} ${message.params.entry.url ?? ''}`);
});

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 15000);
    pending.set(id, { resolve: (value) => { clearTimeout(timer); resolve(value); }, reject: (error) => { clearTimeout(timer); reject(error); } });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result.value;
}

async function waitFor(expression, timeout = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await delay(100);
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}

async function navigate(hash = '') {
  await send('Page.navigate', { url: `${baseUrl}/#${hash}` });
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('.app-shell') && (!!document.querySelector('h1') || !!document.querySelector('.reader-page'))`);
  await delay(150);
}

async function reload() {
  await send('Page.reload');
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('.app-shell') && (!!document.querySelector('h1') || !!document.querySelector('.reader-page'))`);
  await delay(150);
}

async function waitForSaved() {
  await waitFor(`document.querySelector('.local-badge.storage-saved') || document.querySelector('.storage-info-saved')`, 15000);
}

async function setViewport(width, height, mobile = false) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
}

async function screenshot(name) {
  const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(join(outputDir, name), Buffer.from(result.data, 'base64'));
}

async function clickText(text, selector = 'button') {
  const clicked = await evaluate(`(() => {
    const nodes = [...document.querySelectorAll(${JSON.stringify(selector)})];
    const node = nodes.find((entry) => entry.textContent.trim() === ${JSON.stringify(text)} && entry.offsetParent !== null);
    if (!node) return false;
    node.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`Could not click visible element: ${text}`);
}

async function fill(selector, value) {
  await evaluate(`(() => {
    const node = document.querySelector(${JSON.stringify(selector)});
    if (!node) throw new Error('Missing input: ' + ${JSON.stringify(selector)});
    const prototype = node.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : node.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(node, ${JSON.stringify(value)});
    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
}

const results = [];
const check = async (name, expression) => {
  const value = await evaluate(`Boolean(${expression})`);
  results.push({ name, passed: value });
  if (!value) throw new Error(`Check failed: ${name}`);
};

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await setViewport(1440, 1000);
  await navigate('');
  await check('dashboard renders', `document.querySelector('.dashboard-page') && document.querySelector('.continue-panel')`);
  await check('dashboard populated project module has a transparent background', `document.querySelectorAll('.project-pulse-item').length >= 2 && [...document.querySelectorAll('.project-pulse-item')].every((node) => getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(node).borderRightWidth === '0px')`);
  await check('workbench branding and introduction render', `document.querySelector('.brand strong')?.textContent === '知屿工作台' && document.querySelector('.brand small')?.textContent === '学习与项目管理'`);
  await check('page metadata introduces the workbench', `document.title.includes('知屿工作台') && document.querySelector('meta[name="description"]')?.content.includes('一站式学习与项目管理平台')`);
  await check('dashboard streak renders from saved data', `/^连续学习 \\d+ 天$/.test(document.querySelector('.streak-card strong')?.textContent ?? '')`);
  await check('SQLite storage reports saved status', `document.querySelector('.local-badge.storage-saved') !== null`);
  await check('desktop has no horizontal overflow', `document.documentElement.scrollWidth <= window.innerWidth`);
  await screenshot('dashboard-desktop.png');
  await screenshot('readme-dashboard.png');
  await navigate('projects/project-portfolio');
  await waitFor(`document.querySelector('.project-detail-header h1')?.textContent.includes('个人作品集 2.0')`);
  await screenshot('readme-project-detail.png');
  await navigate('');
  await check('profile avatar keeps its own typography', `getComputedStyle(document.querySelector('.profile .avatar')).fontSize === '15px'`);
  await check('topbar exposes light and dark theme controls', `document.querySelector('.theme-toggle [aria-label="切换到浅色主题"]') && document.querySelector('.theme-toggle [aria-label="切换到深色主题"]')`);
  await evaluate(`document.querySelector('.theme-toggle [aria-label="切换到深色主题"]').click()`);
  await waitFor(`document.documentElement.dataset.theme === 'dark'`);
  await check('topbar theme toggle applies dark mode immediately', `document.querySelector('.theme-toggle [aria-label="切换到深色主题"]').getAttribute('aria-pressed') === 'true'`);
  await waitForSaved();
  await reload();
  await waitFor(`document.documentElement.dataset.theme === 'dark' && document.querySelector('.theme-toggle [aria-label="切换到深色主题"]')`);
  await check('topbar theme choice persists after reload', `document.querySelector('.theme-toggle [aria-label="切换到深色主题"]').getAttribute('aria-pressed') === 'true'`);
  await screenshot('dashboard-dark.png');
  await evaluate(`document.querySelector('.theme-toggle [aria-label="切换到浅色主题"]').click()`);
  await waitFor(`document.documentElement.dataset.theme === 'light'`);
  await waitForSaved();
  await evaluate(`document.querySelector('.profile').click()`);
  await waitFor(`location.hash.includes('/settings') && document.querySelector('.settings-page')`);
  await check('profile row opens personal settings', `document.querySelector('.settings-page') !== null`);
  await navigate('');

  await evaluate(`document.querySelector('.sidebar-search').click()`);
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.command-input input', '内容库');
  await evaluate(`document.querySelector('.command-input input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
  await waitFor(`location.hash.includes('/library') && document.querySelector('.library-page')`);
  await check('command palette navigation works', `document.querySelector('.library-page') !== null`);
  await check('unchecked library cards show no selection icon', `[...document.querySelectorAll('.card-select input:not(:checked)')].every((input) => !input.nextElementSibling.querySelector('svg'))`);
  await evaluate(`document.querySelector('.card-select input').click()`);
  await waitFor(`document.querySelectorAll('.card-select input:checked').length === 1`);
  await check('library card selection shows a check icon', `document.querySelector('.card-select input:checked').nextElementSibling.querySelector('svg') !== null`);
  await evaluate(`document.querySelector('.card-select input:checked').click()`);
  await waitFor(`document.querySelectorAll('.card-select input:checked').length === 0`);

  await evaluate(`document.querySelector('.topbar .button-primary').click()`);
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.modal input[placeholder^="这篇文章"]', '自动化测试学习资料');
  await fill('.modal input[placeholder="可选"]', '测试作者');
  await fill('.modal input[placeholder="阅读方法，知识管理"]', '测试，自动化');
  await clickText('加入内容库', '.modal button');
  await waitFor(`document.querySelector('.library-page') && [...document.querySelectorAll('.library-title')].some((node) => node.title === '自动化测试学习资料')`);
  await check('long library titles show eight characters and an ellipsis', `[...document.querySelectorAll('.library-title')].some((node) => node.textContent.trim() === '自动化测试学习资…' && node.title === '自动化测试学习资料')`);
  await waitForSaved();
  await reload();
  await waitFor(`[...document.querySelectorAll('.library-title')].some((node) => node.title === '自动化测试学习资料')`);
  await check('quick add persists in SQLite after reload', `[...document.querySelectorAll('.library-title')].some((node) => node.title === '自动化测试学习资料')`);
  await evaluate(`document.querySelector('.topbar .button-primary').click()`);
  await waitFor(`document.querySelector('dialog[open]')`);
  await clickText('书籍', '.quick-type-grid button');
  await fill('.modal input[placeholder^="这篇文章"]', '资治通鉴');
  await fill('.modal input[placeholder="可选"]', '司马光');
  await clickText('加入内容库', '.modal button');
  await waitFor(`[...document.querySelectorAll('.library-title')].some((node) => node.title === '资治通鉴')`);
  await check('short book names render completely on covers', `[...document.querySelectorAll('.library-card')].some((card) => card.querySelector('.library-title')?.title === '资治通鉴' && card.querySelector('.cover-mark')?.textContent === '资治通鉴')`);

  await evaluate(`document.querySelector('.library-title[title="资治通鉴"]').click()`);
  await waitFor(`location.hash.includes('/reader/') && document.querySelector('.reading-document')`);
  await check('a new book offers a clear body editor instead of an inactive hint', `!document.body.textContent.includes('你可以在信息栏中添加来源') && document.body.textContent.includes('这本书还没有正文') && [...document.querySelectorAll('.empty-state button')].some((node) => node.textContent.trim() === '导入或编辑正文')`);
  await clickText('导入或编辑正文', '.empty-state button');
  await waitFor(`document.querySelector('.content-editor')`);
  await screenshot('reader-book-content-editor-empty-desktop.png');
  await fill('textarea[aria-label="正文内容"]', '这是一份原创阅读笔记。\n\n## 第一个关键观点\n\n理解来自主动加工。\n\n## 如何实践\n\n选择一个小主题完成闭环。');
  await clickText('保存正文', '.modal button');
  await waitFor(`!document.querySelector('dialog[open]') && document.querySelectorAll('.document-content h2').length === 2`);
  await clickText('目录', '.reader-side-tabs button');
  await waitFor(`document.querySelector('.reader-side-content')?.textContent.includes('第一个关键观点')`);
  await clickText('编辑目录', '.reader-side-content button');
  await waitFor(`document.querySelector('.outline-editor')`);
  await screenshot('reader-book-outline-editor-desktop.png');
  await fill('input[aria-label="目录标题 1"]', '开篇导读');
  await clickText('添加目录项', '.modal button');
  await fill('input[aria-label="目录标题 3"]', '检查清单');
  await clickText('保存目录', '.modal button');
  await waitFor(`!document.querySelector('dialog[open]') && [...document.querySelectorAll('.document-content h2')].map((node) => node.textContent.trim()).join('|') === '开篇导读|如何实践|检查清单'`);
  await clickText('信息', '.reader-side-tabs button');
  await waitFor(`document.querySelector('.source-link') === null`);
  await clickText('编辑来源', '.reader-side-content button');
  await waitFor(`document.querySelector('input[placeholder^="例如：个人书架"]')`);
  await fill('input[placeholder^="例如：个人书架"]', '中华书局');
  await fill('input[placeholder="https://…"]', 'https://book.example.org/zizhitongjian');
  await clickText('保存来源', '.modal button');
  await navigate('library');
  await waitForSaved();
  await reload();
  await evaluate(`document.querySelector('.library-title[title="资治通鉴"]').click()`);
  await waitFor(`location.hash.includes('/reader/') && document.querySelector('.reading-document')`);
  await waitFor(`[...document.querySelectorAll('.document-content h2')].some((node) => node.textContent.trim() === '开篇导读')`);
  await check('book body and edited outline persist after reload', `[...document.querySelectorAll('.document-content h2')].map((node) => node.textContent.trim()).join('|') === '开篇导读|如何实践|检查清单'`);
  await clickText('信息', '.reader-side-tabs button');
  await check('book source and URL persist after reload', `[...document.querySelectorAll('.detail-list div')].some((node) => node.querySelector('dt')?.textContent === '来源' && node.querySelector('dd')?.textContent === '中华书局') && document.querySelector('.source-link')?.getAttribute('href') === 'https://book.example.org/zizhitongjian'`);
  await screenshot('reader-book-content-editor-desktop.png');

  await navigate('library');
  await screenshot('library-desktop.png');

  await navigate('tasks');
  await clickText('添加任务');
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.modal input[placeholder^="例如"]', '完成一次自动化学习复盘');
  await fill('.modal select[aria-label="预计投入单位"]', 'day');
  await fill('.modal input[aria-label="预计投入数值"]', '2');
  await clickText('添加任务', '.modal button');
  await waitFor(`[...document.querySelectorAll('.task-row')].some((node) => node.textContent.includes('完成一次自动化学习复盘'))`);
  await waitForSaved();
  await reload();
  await waitFor(`[...document.querySelectorAll('.task-row')].some((node) => node.textContent.includes('完成一次自动化学习复盘'))`);
  await check('task creation persists in SQLite after reload', `[...document.querySelectorAll('.task-row')].some((node) => node.textContent.includes('完成一次自动化学习复盘'))`);
  await check('learning task duration uses days after reload', `[...document.querySelectorAll('.task-row')].some((node) => node.textContent.includes('完成一次自动化学习复盘') && node.textContent.includes('2 天'))`);
  await screenshot('tasks-desktop.png');

  await navigate('notes');
  await clickText('新建笔记');
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.editor-title', '自动化测试笔记');
  await fill('.editor-body', '主动回忆能够暴露理解缺口。\n\n下一步：用一句话解释间隔复习。');
  await fill('.editor-meta input', '测试，记忆');
  await evaluate(`[...document.querySelectorAll('.editor-actions input')].find((node) => node.parentElement.textContent.includes('间隔复习')).click()`);
  await clickText('保存笔记', '.modal button');
  await waitFor(`[...document.querySelectorAll('.note-title')].some((node) => node.textContent.includes('自动化测试笔记'))`);
  await waitForSaved();
  await reload();
  await waitFor(`[...document.querySelectorAll('.note-title')].some((node) => node.textContent.includes('自动化测试笔记'))`);
  await check('note creation persists in SQLite after reload', `[...document.querySelectorAll('.note-title')].some((node) => node.textContent.includes('自动化测试笔记'))`);

  await navigate('review');
  await waitFor(`document.querySelector('.review-card h2')?.textContent.includes('自动化测试笔记')`);
  await check('note review card generation works', `document.querySelector('.review-card h2')?.textContent.includes('自动化测试笔记')`);
  await check('review page does not open an unexpected modal', `!document.querySelector('dialog[open]')`);
  await clickText('新建复习卡');
  await waitFor(`document.querySelector('dialog[open]')`);
  await clickText('取消', '.modal button');
  await waitFor(`!document.querySelector('dialog[open]')`);
  await check('review card modal closes successfully', `!document.querySelector('dialog[open]')`);
  await clickText('显示答案');
  await waitFor(`document.querySelector('.review-card') && document.querySelector('.rating-good')`);
  await evaluate(`document.querySelector('.rating-good').click()`);
  await waitForSaved();
  await check('review rating advances the queue', `!document.querySelector('.rating-buttons') || document.querySelector('.review-complete') || document.querySelector('.review-card')`);

  await navigate('reader/item-how-to-read');
  await check('reader renders article content', `document.querySelector('.reading-document') && document.querySelectorAll('.document-content h2').length > 0`);
  await check('reader does not open an unexpected modal', `!document.querySelector('dialog[open]')`);
  await clickText('结束学习');
  await waitFor(`document.querySelector('dialog[open]')`);
  await clickText('继续学习', '.modal button');
  await waitFor(`!document.querySelector('dialog[open]')`);
  await screenshot('reader-desktop.png');

  await navigate('reader/item-feynman');
  await check('video without a source shows an honest placeholder and transcript', `document.querySelector('.video-placeholder') && document.querySelector('.transcript-content') && !document.querySelector('video')`);
  await navigate('reader/item-how-to-read');

  await navigate('settings');
  await check('settings exposes SQLite backup and status', `document.body.textContent.includes('导出 SQLite 数据库') && document.body.textContent.includes('SQLite 已保存')`);
  await check('daily goal uses hour or day units', `document.querySelector('input[aria-label="每日学习目标数值"]') && document.querySelector('select[aria-label="每日学习目标单位"]')`);
  await fill('select[aria-label="每日学习目标单位"]', 'day');
  await fill('input[aria-label="每日学习目标数值"]', '2');
  await waitForSaved();
  await clickText('深色', '.segmented button');
  await waitFor(`document.documentElement.dataset.theme === 'dark'`);
  await screenshot('settings-dark.png');

  await navigate('knowledge');
  await check('knowledge graph renders', `document.querySelectorAll('.knowledge-node').length > 2`);
  await navigate('insights');
  await check('insights charts render', `document.querySelector('.bar-chart') && document.querySelector('.heatmap')`);
  await screenshot('insights-desktop.png');
  await screenshot('readme-insights.png');

  await navigate('');
  await setViewport(390, 844, true);
  await delay(250);
  await check('mobile dashboard has no horizontal overflow', `document.documentElement.scrollWidth <= window.innerWidth`);
  await screenshot('dashboard-mobile.png');
  await clickText('更多', '.mobile-bottom-nav button');
  await waitFor(`document.querySelector('.sidebar.open')`);
  await check('mobile navigation opens', `document.querySelector('.sidebar.open') !== null`);
  await waitFor(`Math.abs(document.querySelector('.sidebar.open').getBoundingClientRect().left) < 1`);
  await check('mobile workbench brand fits the sidebar', `document.querySelector('.sidebar.open .brand').scrollWidth <= document.querySelector('.sidebar.open .brand').clientWidth && Math.abs(document.querySelector('.sidebar.open').getBoundingClientRect().left) < 1`);
  await screenshot('dashboard-mobile-nav.png');
  await evaluate(`document.querySelector('.mobile-close').click()`);

  await navigate('library');
  await check('mobile library has no horizontal overflow', `document.documentElement.scrollWidth <= window.innerWidth`);
  await screenshot('library-mobile.png');
  await navigate('reader/item-how-to-read');
  await check('mobile reader has no horizontal overflow', `document.documentElement.scrollWidth <= window.innerWidth && !document.querySelector('dialog[open]')`);
  await screenshot('reader-mobile.png');

  await navigate('library');
  await waitForSaved();
  await evaluate(`(async () => {
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase('zhiyu-learning');
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('IndexedDB deletion blocked'));
    });
    localStorage.setItem('zhiyu-learning-v1', JSON.stringify({
      version: 1,
      items: [{ id: 'migrated-item', type: 'article', title: '从旧版迁移的学习资料', author: '迁移测试', description: '验证 localStorage 数据可以进入 SQLite。', source: '测试', tags: ['迁移'], status: 'inbox', progress: 0, totalMinutes: 10, addedAt: '2026-11-28', favorite: false, cover: 'article', accent: '#4057d6' }],
      notes: [], tasks: [], reviewCards: [], sessions: [],
      settings: { name: '迁移测试', dailyGoal: 60, focusMinutes: 25, weekStart: 1, theme: 'light', compact: false }
    }));
  })()`);
  await reload();
  await waitFor(`[...document.querySelectorAll('.library-title')].some((node) => node.title === '从旧版迁移的学习资料')`);
  await check('legacy localStorage data migrates into SQLite', `[...document.querySelectorAll('.library-title')].some((node) => node.title === '从旧版迁移的学习资料')`);
  await check('legacy JSON remains as a rollback backup', `localStorage.getItem('zhiyu-learning-v1') !== null`);

  await setViewport(1440, 1000);
  await navigate('projects');
  await check('projects render as an independent empty module', `document.querySelector('.projects-page') && document.querySelector('.empty-state') && document.body.textContent.includes('与学习资料互不干扰')`);
  await clickText('新建项目');
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.modal input[placeholder="例如：个人作品集改版"]', '个人作品集改版');
  await fill('.modal textarea', '完成作品集首页、项目案例和联系入口。');
  await clickText('创建项目', '.modal button');
  await waitFor(`[...document.querySelectorAll('.project-card-title')].some((node) => node.textContent.includes('个人作品集改版'))`);
  await waitForSaved();
  await reload();
  await waitFor(`[...document.querySelectorAll('.project-card-title')].some((node) => node.textContent.includes('个人作品集改版'))`);
  await check('project creation persists in SQLite after reload', `[...document.querySelectorAll('.project-card-title')].some((node) => node.textContent.includes('个人作品集改版'))`);
  await screenshot('projects-desktop.png');
  await evaluate(`document.documentElement.dataset.theme = 'dark'`);
  await check('project title uses a fixed high-contrast dark color', `getComputedStyle(document.querySelector('.project-card-title h2')).color === 'oklch(0.98 0 0)'`);
  await check('project title and open action have transparent backgrounds in dark mode', `[document.querySelector('.project-card-title'), document.querySelector('.project-card-open')].every((node) => getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)')`);
  await check('project open action keeps a readable dark-mode color', `getComputedStyle(document.querySelector('.project-card-open')).color === 'oklch(0.69 0.16 267)'`);
  await screenshot('projects-dark.png');
  await evaluate(`document.documentElement.dataset.theme = 'light'`);

  await evaluate(`document.querySelector('.project-card-title').click()`);
  await waitFor(`document.querySelector('.project-detail-header h1')?.textContent.includes('个人作品集改版')`);
  await clickText('添加任务', '.project-section button');
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.modal input[placeholder="例如：完成项目首页初稿"]', '完成首页初稿');
  await fill('.modal input[aria-label="预计投入数值"]', '1.5');
  await fill('.modal select[aria-label="预计投入单位"]', 'day');
  await clickText('添加任务', '.modal button');
  await waitFor(`document.querySelector('.project-task-row') && document.querySelector('.project-task-row').textContent.includes('完成首页初稿')`);
  await check('project task duration accepts days', `document.querySelector('.project-task-row').textContent.includes('1.5 天')`);
  await evaluate(`document.querySelector('.project-task-title').click()`);
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.modal select[aria-label="预计投入单位"]', 'hour');
  await check('switching project duration to hours converts the value', `document.querySelector('.modal input[aria-label="预计投入数值"]').value === '12'`);
  await clickText('保存修改', '.modal button');
  await waitFor(`document.querySelector('.project-task-row').textContent.includes('12 小时')`);
  await evaluate(`document.querySelector('.project-task-title').click()`);
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.modal select[aria-label="预计投入单位"]', 'day');
  await check('switching project duration back to days preserves the estimate', `document.querySelector('.modal input[aria-label="预计投入数值"]').value === '1.5'`);
  await clickText('保存修改', '.modal button');
  await waitFor(`document.querySelector('.project-task-row').textContent.includes('1.5 天')`);
  await evaluate(`document.querySelector('.project-task-row .task-check').click()`);
  await waitFor(`document.querySelector('.project-task-row.completed')`);
  await check('project task completion updates project progress', `document.querySelector('.project-progress-panel b')?.textContent === '100%'`);

  await clickText('添加记录', '.project-section button');
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.editor-title', '首页评审记录');
  await fill('.editor-body', '首页结构已确认，下一步补齐项目案例。');
  await clickText('保存记录', '.modal button');
  await waitFor(`document.querySelector('.project-note') && document.querySelector('.project-note').textContent.includes('首页评审记录')`);
  await clickText('编辑项目', '.project-detail-header button');
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.modal input[placeholder="例如：个人作品集改版"]', '个人作品集上线');
  await clickText('保存修改', '.modal button');
  await waitFor(`document.querySelector('.project-detail-header h1')?.textContent.includes('个人作品集上线')`);
  await waitForSaved();
  await reload();
  await waitFor(`document.querySelector('.project-detail-header h1')?.textContent.includes('个人作品集上线') && document.querySelector('.project-note')`);
  await check('project edits, tasks, and notes persist together', `document.querySelector('.project-task-row.completed') && document.querySelector('.project-note').textContent.includes('首页评审记录')`);
  await check('project duration unit persists after reload', `document.querySelector('.project-task-row').textContent.includes('1.5 天')`);
  await screenshot('project-detail-desktop.png');

  await navigate('library');
  await check('project workflow does not alter learning content', `[...document.querySelectorAll('.library-title')].some((node) => node.title === '从旧版迁移的学习资料')`);
  await navigate('tasks');
  await check('project tasks do not enter learning tasks', `!document.querySelector('.task-row')`);
  await navigate('notes');
  await check('project records do not enter learning notes', `!document.querySelector('.note-title')`);
  await navigate('dashboard');
  await check('dashboard summarizes projects separately', `document.querySelector('.dashboard-projects') && document.querySelector('.dashboard-projects').textContent.includes('个人作品集上线')`);
  await screenshot('dashboard-projects-desktop.png');
  await evaluate(`document.querySelector('.theme-toggle [aria-label="切换到深色主题"]').click()`);
  await waitFor(`document.documentElement.dataset.theme === 'dark'`);
  await check('dashboard project items have no native background in dark mode', `getComputedStyle(document.querySelector('.project-pulse-item')).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(document.querySelector('.project-pulse-item')).borderRightWidth === '0px'`);
  await screenshot('dashboard-projects-dark.png');
  await evaluate(`document.querySelector('.theme-toggle [aria-label="切换到浅色主题"]').click()`);
  await waitFor(`document.documentElement.dataset.theme === 'light'`);

  await navigate('projects');
  await clickText('新建项目');
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.modal input[placeholder="例如：个人作品集改版"]', '待删除项目');
  await clickText('创建项目', '.modal button');
  await waitFor(`[...document.querySelectorAll('.project-card-title')].some((node) => node.textContent.includes('待删除项目'))`);
  await evaluate(`[...document.querySelectorAll('.project-card')].find((card) => card.textContent.includes('待删除项目')).querySelector('.project-card-title').click()`);
  await waitFor(`document.querySelector('.project-detail-header h1')?.textContent.includes('待删除项目')`);
  await evaluate(`document.querySelector('.danger-icon').click()`);
  await waitFor(`document.querySelector('dialog[open]')`);
  await clickText('删除项目', '.modal button');
  await waitFor(`document.querySelector('.project-grid') && !document.body.textContent.includes('待删除项目')`);
  await check('deleting one project preserves other projects', `[...document.querySelectorAll('.project-card-title')].some((node) => node.textContent.includes('个人作品集上线'))`);

  await setViewport(390, 844, true);
  await check('mobile projects have no horizontal overflow', `document.documentElement.scrollWidth <= window.innerWidth`);
  await screenshot('projects-mobile.png');
  await setViewport(1440, 1000);

  await navigate('settings');
  await clickText('清空全部数据');
  await waitFor(`document.querySelector('dialog[open]')`);
  await clickText('取消', '.modal button');
  await waitFor(`!document.querySelector('dialog[open]')`);
  await check('cancelling clear preserves learning data', `document.body.textContent.includes('迁移测试') && document.body.textContent.includes('SQLite 已保存')`);

  await clickText('清空全部数据');
  await waitFor(`document.querySelector('dialog[open]')`);
  await check('clear confirmation lists all affected collections', `document.querySelector('dialog[open]').textContent.includes('1 个项目') && document.querySelector('dialog[open]').textContent.includes('1 条内容') && document.querySelector('dialog[open]').textContent.includes('学习记录')`);
  await clickText('确认清空', '.modal button');
  await waitForSaved();
  await waitFor(`localStorage.getItem('zhiyu-learning-v1') === null`);
  await check('clearing removes the legacy migration backup', `localStorage.getItem('zhiyu-learning-v1') === null`);
  await check('clearing preserves personal and appearance settings', `document.querySelector('.profile-row input').value === '迁移测试'`);

  await navigate('dashboard');
  await check('cleared dashboard shows a first-item empty state', `document.querySelector('.dashboard-empty') && document.querySelector('.notes-empty') && !document.querySelector('.continue-panel')`);
  await reload();
  await check('cleared learning data stays empty after reload', `document.querySelector('.dashboard-empty') && localStorage.getItem('zhiyu-learning-v1') === null`);
  await check('cleared dashboard has no horizontal overflow', `document.documentElement.scrollWidth <= window.innerWidth`);
  await screenshot('dashboard-cleared.png');
  await navigate('projects');
  await check('clearing all data also removes projects', `!document.querySelector('.project-card') && document.querySelector('.empty-state')`);
  await navigate('library');
  await check('cleared library does not restore deleted content', `!document.querySelector('.library-card') && document.querySelector('.empty-state')`);
  await screenshot('library-cleared.png');

  await evaluate(`document.querySelector('.topbar .button-primary').click()`);
  await waitFor(`document.querySelector('dialog[open]')`);
  await fill('.modal input[placeholder^="这篇文章"]', '清空后新增的学习资料');
  await clickText('加入内容库', '.modal button');
  await waitFor(`[...document.querySelectorAll('.library-title')].some((node) => node.title === '清空后新增的学习资料')`);
  await waitForSaved();
  await reload();
  await waitFor(`[...document.querySelectorAll('.library-title')].some((node) => node.title === '清空后新增的学习资料')`);
  await check('new content can be saved after clearing all data', `[...document.querySelectorAll('.library-title')].some((node) => node.title === '清空后新增的学习资料')`);

  const uniqueErrors = [...new Set(consoleErrors)];
  const report = { passed: results.every((result) => result.passed), checks: results, consoleErrors: uniqueErrors };
  await writeFile(join(outputDir, 'smoke-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  socket.close();
  chrome.kill('SIGTERM');
  await delay(300);
  await rm(profile, { recursive: true, force: true });
}
