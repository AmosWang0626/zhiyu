import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const baseUrl = 'http://127.0.0.1:8899';
const outputDir = join(process.cwd(), 'artifacts');
const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9337;
const profile = await mkdtemp(join(tmpdir(), 'zhiyu-smoke-'));
await mkdir(outputDir, { recursive: true });

const chrome = spawn(chromePath, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
const chromeExit = new Promise((resolve) => chrome.once('exit', resolve));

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

await waitForEndpoint();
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
  if (message.method === 'Runtime.exceptionThrown') consoleErrors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') consoleErrors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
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
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('.app-shell') && (!!document.querySelector('h1') || !!document.querySelector('.source-workspace'))`);
  await delay(150);
}

async function reload() {
  await send('Page.reload');
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('.app-shell') && (!!document.querySelector('h1') || !!document.querySelector('.source-workspace'))`);
  await delay(150);
}

async function waitForSaved() {
  if (await evaluate(`!!document.querySelector('.local-badge')`)) {
    await waitFor(`document.querySelector('.local-badge.storage-saved')`, 15000);
  } else {
    await delay(1000);
  }
  await waitFor(`!document.querySelector('.storage-error')`, 15000);
}

async function setViewport(width, height, mobile = false) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
}

async function screenshot(name) {
  const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(join(outputDir, name), Buffer.from(result.data, 'base64'));
}

async function clickText(text, selector = 'button', exact = true) {
  const clicked = await evaluate(`(() => {
    const nodes = [...document.querySelectorAll(${JSON.stringify(selector)})];
    const node = nodes.find((entry) => entry.offsetParent !== null && (${exact} ? entry.textContent.trim() === ${JSON.stringify(text)} : entry.textContent.trim().includes(${JSON.stringify(text)})));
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
async function check(name, expression) {
  const value = await evaluate(`Boolean(${expression})`);
  results.push({ name, passed: value });
  if (!value) throw new Error(`Check failed: ${name}`);
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await setViewport(1440, 1000);
  await navigate('');
  await check('dashboard renders today workflow', `document.querySelector('.dashboard-page') && document.querySelector('.today-hero') && document.querySelector('.metric-row')`);
  await check('five primary navigation entries render', `[...document.querySelectorAll('.sidebar-nav > button')].map((node) => node.querySelector('span')?.textContent.trim()).join('|') === '今日|学习|项目|报告|阅览'`);
  await check('SQLite storage reports saved status', `document.querySelector('.local-badge.storage-saved') !== null`);
  await check('desktop has no horizontal overflow', `document.documentElement.scrollWidth <= window.innerWidth`);
  await screenshot('dashboard-desktop.png');

  await navigate('sources');
  await check('five learning entries render', `[...document.querySelectorAll('.learning-subnav button')].map((node) => node.querySelector('span')?.textContent.trim()).join('|') === '书架|笔记|写作|计划|回顾'`);
  await check('book shelf renders source cards', `document.querySelector('.sources-page') && document.querySelectorAll('.library-card').length >= 4`);
  await check('book cards expose note and article counts', `document.querySelector('.source-counts') !== null`);
  await screenshot('sources-desktop.png');
  await evaluate(`document.querySelector('.library-title').click()`);
  await waitFor(`location.hash.includes('/source/') && document.querySelector('.source-workspace')`);
  const sourceHash = await evaluate('location.hash');
  await check('source workspace supports external reading without local content', `document.querySelector('.source-hero') && document.querySelector('.source-tabs')`);
  await screenshot('source-workspace-desktop.png');

  await clickText('信息', '.source-tabs button', false);
  await clickText('编辑阅读链接', '.source-details-panel button');
  await fill('.modal .input-with-icon input', 'reading.example.com/book');
  await clickText('保存链接', '.modal button');
  await check('reading link editor shows validation errors', `document.querySelector('dialog[open]') && document.querySelector('.modal .form-error')`);
  await fill('.modal .input-with-icon input', 'https://example.com/reading/book');
  await clickText('保存链接', '.modal button');
  await waitFor(`!document.querySelector('dialog[open]')`);
  await check('external reading link persists in source details', `document.querySelector('.source-link')?.href === 'https://example.com/reading/book'`);
  await clickText('笔记', '.source-tabs button', false);

  await clickText('记笔记', '.source-header-actions button');
  await waitFor(`document.querySelector('.editor-page') && location.hash.includes('/note-editor/new') && !document.querySelector('dialog[open]')`);
  await fill('.editor-page .editor-title', '自动化烟雾测试：主动回忆');
  await fill('.editor-page .editor-body', '## 理解\n\n先合上资料复述，再回到原文检查遗漏。\n\n---\n\n- 回到原文');
  await check('note editor opens as a full page with live split preview', `document.querySelector('.markdown-workspace.mode-split') && document.querySelector('.editor-page .editor-body') && document.querySelector('.markdown-live-preview') && document.querySelector('.editor-page').getBoundingClientRect().width > 900`);
  await check('note editor fields share one content gutter', `(() => {
    const nodes = ['.editor-page .editor-title', '.editor-page .editor-meta', '.editor-page .editor-body', '.editor-page .markdown-preview-content'].map((selector) => document.querySelector(selector));
    if (nodes.some((node) => !node)) return false;
    const gutters = nodes.map((node) => parseFloat(getComputedStyle(node).paddingLeft));
    return gutters.every((value) => Math.abs(value - gutters[0]) < 0.5) && getComputedStyle(document.querySelector('.editor-page .locator-fields')).gridTemplateColumns.split(' ').length === 3;
  })()`);
  await check('live preview renders headings dividers and lists', `document.querySelector('.markdown-live-preview .markdown h2')?.textContent === '理解' && document.querySelector('.markdown-live-preview .markdown hr') && document.querySelector('.markdown-live-preview .markdown ul li')?.textContent === '回到原文'`);
  await evaluate(`(() => {
    const textarea = document.querySelector('.editor-page .editor-body');
    textarea.focus();
    textarea.setSelectionRange(0, 0);
    document.querySelector('.editor-page button[aria-label="一级标题"]').click();
  })()`);
  await waitFor(`document.querySelector('.editor-page .editor-body')?.value.startsWith('# 理解') && document.querySelector('.editor-page .editor-body')?.selectionStart === 2`);
  await check('format toolbar applies a heading without losing the caret', `document.querySelector('.editor-page .editor-body')?.value.startsWith('# 理解') && document.querySelector('.editor-page .editor-body')?.selectionStart === 2`);
  await fill('.editor-page .editor-body', '上文');
  await evaluate(`document.querySelector('.editor-page button[aria-label="分割线"]').click()`);
  await waitFor(`document.querySelector('.editor-page .editor-body')?.value === ['上文', '', '---', '', ''].join(String.fromCharCode(10)) && document.querySelector('.markdown-live-preview .markdown hr')`);
  await check('divider toolbar inserts a rendered horizontal rule', `document.querySelector('.editor-page .editor-body')?.value === ['上文', '', '---', '', ''].join(String.fromCharCode(10)) && document.querySelectorAll('.markdown-live-preview .markdown hr').length === 1`);
  await fill('.editor-page .editor-body', '***');
  await waitFor(`document.querySelector('.editor-page .editor-body')?.value === '---' && document.querySelector('.editor-page .editor-body')?.selectionStart === 3 && document.querySelector('.markdown-live-preview .markdown hr')`);
  await check('typed divider normalizes without moving the caret to line start', `document.querySelector('.editor-page .editor-body')?.value === '---' && document.querySelector('.editor-page .editor-body')?.selectionStart === 3`);
  await evaluate(`(() => {
    const textarea = document.querySelector('.editor-page .editor-body');
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(textarea, '- 甲');
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.focus();
    textarea.setSelectionRange(3, 3);
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  })()`);
  await waitFor(`document.querySelector('.editor-page .editor-body')?.value === ['- 甲', '- '].join(String.fromCharCode(10)) && document.querySelector('.editor-page .editor-body')?.selectionStart === 6`);
  await check('Enter continues a markdown list item', `document.querySelector('.editor-page .editor-body')?.value === ['- 甲', '- '].join(String.fromCharCode(10)) && document.querySelector('.editor-page .editor-body')?.selectionStart === 6`);
  await fill('.editor-page .editor-body', '## 理解\n\n先合上资料复述，再回到原文检查遗漏。\n\n---\n\n- 回到原文');
  await clickText('预览', '.markdown-view-switch button');
  await check('preview mode hides the source textarea', `!document.querySelector('.editor-page .editor-body') && document.querySelector('.markdown-live-preview .markdown h2')`);
  await clickText('分栏', '.markdown-view-switch button');
  await screenshot('note-editor-live-preview-desktop.png');
  await fill('.editor-page input[placeholder="例如：第 4 章"]', '第 3 章');
  await fill('.editor-page input[placeholder="126-131"]', '88-92');
  await evaluate(`[...document.querySelectorAll('.editor-page .check-line input')].find((input) => input.nextElementSibling?.textContent.includes('加入间隔复习')).click()`);
  await clickText('保存笔记', '.editor-page-actions button');
  await waitFor(`document.querySelector('.source-workspace') && [...document.querySelectorAll('.source-note-top strong')].some((node) => node.textContent.includes('自动化烟雾测试'))`);
  await waitForSaved();
  await reload();
  await waitFor(`[...document.querySelectorAll('.source-note-top strong')].some((node) => node.textContent.includes('自动化烟雾测试'))`);
  await check('located review note persists after reload', `document.body.textContent.includes('章节：第 3 章') && document.body.textContent.includes('页码：88-92')`);

  const noteCardClicked = await evaluate(`(() => {
    const card = [...document.querySelectorAll('.source-note-card')].find((entry) => entry.textContent.includes('自动化烟雾测试：主动回忆'));
    const button = card?.querySelector('.source-note-actions button');
    if (!button) return false;
    button.click();
    return true;
  })()`);
  if (!noteCardClicked) throw new Error('Could not open article draft from smoke-test note');
  await waitFor(`document.querySelector('.editor-page') && location.hash.includes('/article-editor/new')`);
  await check('article drafting starts from note content', `document.querySelector('.editor-page .article-body')?.value.includes('先合上资料复述')`);
  await fill('.editor-page .editor-title', '自动化烟雾测试：从笔记到文章');
  await fill('.editor-page .article-body', '## 写作闭环\n\n把阅读中的问题改写成自己的解释，再连接到可以行动的场景。');
  await clickText('保存文章', '.editor-page-actions button');
  await waitFor(`document.querySelector('.source-workspace')`);
  await clickText('写作', '.learning-subnav button');
  await waitFor(`document.querySelector('.writing-page') && [...document.querySelectorAll('.article-card')].some((node) => node.textContent.includes('自动化烟雾测试：从笔记到文章'))`);
  await waitForSaved();
  await reload();
  await clickText('写作', '.learning-subnav button');
  await waitFor(`document.querySelector('.writing-page') && [...document.querySelectorAll('.article-card')].some((node) => node.textContent.includes('自动化烟雾测试：从笔记到文章'))`);
  await check('article persists after SQLite save', `[...document.querySelectorAll('.article-card')].some((node) => node.textContent.includes('自动化烟雾测试：从笔记到文章'))`);
  await navigate(sourceHash.slice(1));
  await clickText('文章', '.source-tabs button', false);
  await waitFor(`[...document.querySelectorAll('.source-article-card h3')].some((node) => node.textContent.includes('自动化烟雾测试'))`);
  await check('article persists with source relationship', `[...document.querySelectorAll('.source-article-card h3')].some((node) => node.textContent.includes('自动化烟雾测试'))`);

  await clickText('原文', '.source-tabs button', false);
  await clickText('原文', '.source-panel-heading button', false);
  await waitFor(`document.querySelector('.editor-page') && location.hash.includes('/content-editor/') && document.querySelector('.editor-page .content-body')`);
  await check('local content opens in the full page editor', `document.querySelector('.editor-page') && document.querySelector('.markdown-live-preview') && !document.querySelector('dialog[open]')`);
  await fill('.editor-page .content-body', '## 本地原文验证\n\n这一段文字来自独立编辑页面。');
  await clickText('保存原文', '.editor-page-actions button');
  await waitFor(`document.querySelector('.source-workspace')`);
  await clickText('原文', '.source-tabs button', false);
  await waitFor(`document.querySelector('.source-document')?.textContent.includes('本地原文验证')`);
  await check('local content persists after page editor save', `document.querySelector('.source-document')?.textContent.includes('这一段文字来自独立编辑页面')`);

  await clickText('写作', '.learning-subnav button');
  await waitFor(`document.querySelector('.writing-page')`);
  await check('writing workspace renders article grid', `document.querySelectorAll('.article-card').length >= 4 && document.body.textContent.includes('累计字数')`);
  await screenshot('writing-desktop.png');

  await clickText('计划', '.learning-subnav button');
  await waitFor(`document.querySelector('.schedule-page')`);
  await fill('.daily-plan-main textarea', '完成阅读笔记并整理成文章初稿');
  await clickText('保存今日重点');
  await waitForSaved();
  await reload();
  await waitFor(`document.querySelector('.daily-plan-main textarea')?.value === '完成阅读笔记并整理成文章初稿'`);
  await check('daily intention persists', `document.querySelector('.daily-plan-main textarea')?.value === '完成阅读笔记并整理成文章初稿'`);
  await screenshot('schedule-desktop.png');

  await clickText('回顾', '.learning-subnav button', false);
  await waitFor(`document.querySelector('.review-page')`);
  await check('review queue includes generated note card', `document.body.textContent.includes('自动化烟雾测试') || document.querySelector('.review-complete')`);
  await screenshot('review-desktop.png');

  await clickText('报告', '.sidebar-nav > button');
  await waitFor(`document.querySelector('.reports-page')`);
  await check('reports include writing and review metrics', `document.body.textContent.includes('写作输出') && document.body.textContent.includes('回顾卡')`);
  await screenshot('reports-desktop.png');

  await clickText('项目', '.sidebar-nav > button');
  await waitFor(`document.querySelector('.projects-page') && document.querySelectorAll('.project-card').length >= 3`);
  await evaluate(`document.querySelector('.project-card-title').click()`);
  await waitFor(`location.hash.includes('/projects/') && document.querySelector('.project-detail-header')`);
  await check('project detail renders tasks and records', `document.querySelectorAll('.project-task-row').length > 0 && document.querySelectorAll('.project-note').length > 0`);
  await check('project task and record actions have transparent backgrounds', `[...document.querySelectorAll('.project-task-title, .project-note-top > button, .project-note-body, .project-note footer button')].every((node) => getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)')`);
  await screenshot('project-detail-desktop.png');

  await clickText('阅览', '.sidebar-nav > button');
  await waitFor(`document.querySelector('.reading-page') && document.querySelectorAll('.reading-entry').length >= 8`);
  await check('reading feed combines notes and articles', `document.querySelector('.reading-kind-note') && document.querySelector('.reading-kind-article') && document.body.textContent.includes('阅读视图不会修改内容')`);
  await screenshot('reading-desktop.png');
  await fill('.reading-controls .search-input input', '自动化烟雾测试：主动回忆');
  await waitFor(`document.querySelectorAll('.reading-entry').length === 1`);
  await evaluate(`document.querySelector('.reading-entry').click()`);
  await waitFor(`document.querySelector('.reading-detail') && document.querySelector('h1')?.textContent === '自动化烟雾测试：主动回忆'`);
  await check('reading detail renders note without an editor', `document.querySelector('.reading-detail-body .markdown') && document.querySelector('.reading-locator') && !document.querySelector('.reading-detail textarea')`);
  await screenshot('reading-note-detail-desktop.png');
  await reload();
  await waitFor(`document.querySelector('.reading-detail') && document.querySelector('h1')?.textContent === '自动化烟雾测试：主动回忆'`);
  await check('reading detail supports direct route reload', `decodeURIComponent(location.hash).includes('/reading/note:') && document.body.textContent.includes('先合上资料复述')`);
  await clickText('编辑笔记', '.reading-detail-toolbar button');
  await waitFor(`document.querySelector('.editor-page') && document.querySelector('.editor-page .editor-title')?.value === '自动化烟雾测试：主动回忆'`);
  await clickText('取消', '.editor-page-actions button');
  await waitFor(`document.querySelector('.reading-detail') && document.querySelector('h1')?.textContent === '自动化烟雾测试：主动回忆'`);

  await setViewport(390, 844, true);
  await navigate('');
  await check('mobile bottom navigation has six actions', `document.querySelectorAll('.mobile-bottom-nav button').length === 6`);
  await check('mobile dashboard has no horizontal overflow', `document.documentElement.scrollWidth <= window.innerWidth`);
  await screenshot('dashboard-mobile.png');
  await navigate('sources');
  await check('mobile learning navigation is visible', `document.querySelector('.learning-mobile-nav') && getComputedStyle(document.querySelector('.learning-mobile-nav')).display !== 'none'`);
  await check('mobile shelf has no horizontal overflow', `document.documentElement.scrollWidth <= window.innerWidth`);
  await screenshot('sources-mobile.png');
  await navigate('reading');
  await check('mobile reading feed has no horizontal overflow', `document.documentElement.scrollWidth <= window.innerWidth && document.querySelectorAll('.reading-entry').length >= 8`);
  await screenshot('reading-mobile.png');
  const mobileArticleEntryClicked = await evaluate(`(() => {
    const entry = [...document.querySelectorAll('.reading-entry')].find((node) => node.textContent.includes('从笔记到文章'));
    if (!entry) return false;
    entry.click();
    return true;
  })()`);
  if (!mobileArticleEntryClicked) throw new Error('Could not open smoke-test article on mobile');
  await waitFor(`document.querySelector('.reading-detail') && document.querySelector('h1')?.textContent.includes('从笔记到文章')`);
  await check('mobile reading detail renders article and linked note', `document.querySelector('h1')?.textContent.includes('从笔记到文章') && document.body.textContent.includes('自动化烟雾测试：主动回忆') && document.querySelector('.reading-detail-body .markdown')`);
  await check('mobile reading detail has no horizontal overflow', `document.documentElement.scrollWidth <= window.innerWidth`);
  await screenshot('reading-detail-mobile.png');
  await clickText('继续写作', '.reading-detail button');
  await waitFor(`document.querySelector('.editor-page') && document.querySelector('.editor-page .article-body')`);
  await check('mobile editor stacks live preview without overflow', `getComputedStyle(document.querySelector('.markdown-workspace')).gridTemplateColumns.split(' ').length === 1 && document.querySelector('.markdown-live-preview') && !document.querySelector('.mobile-bottom-nav') && document.documentElement.scrollWidth <= window.innerWidth`);
  await screenshot('article-editor-live-preview-mobile.png');

  if (consoleErrors.length) throw new Error(`Browser console errors:\n${consoleErrors.join('\n')}`);
  console.log(JSON.stringify({ passed: results.length, results }, null, 2));
} catch (error) {
  if (consoleErrors.length) console.error(`Browser console errors:\n${consoleErrors.join('\n')}`);
  throw error;
} finally {
  socket.close();
  chrome.kill();
  await Promise.race([chromeExit, delay(3000)]);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
