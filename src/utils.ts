import type { DurationUnit } from './types';

export const HOURS_PER_DAY = 8;
export const durationUnitMeta: Record<DurationUnit, { label: string; minutes: number }> = {
  hour: { label: '小时', minutes: 60 },
  day: { label: '天', minutes: HOURS_PER_DAY * 60 },
};

export function durationUnitFor(minutes: number): DurationUnit {
  return minutes >= HOURS_PER_DAY * 60 ? 'day' : 'hour';
}

export function durationValue(minutes: number, unit: DurationUnit) {
  return Number((minutes / durationUnitMeta[unit].minutes).toFixed(2));
}

export function durationToMinutes(value: number, unit: DurationUnit) {
  return Math.max(1, Math.round(value * durationUnitMeta[unit].minutes));
}

export function formatDuration(minutes: number, unit: DurationUnit = durationUnitFor(minutes)) {
  return `${durationValue(Math.max(0, minutes), unit)} ${durationUnitMeta[unit].label}`;
}

export function formatStudyDuration(minutes: number) {
  const value = Math.max(0, Math.round(minutes));
  return value < 60 ? `${value} 分钟` : formatDuration(value);
}

export function uid(prefix = 'id') {
  const value = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
  return `${prefix}-${value}`;
}

export function toLocalDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dateOffset(days: number, from = new Date()) {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return toLocalDate(date);
}

export function formatDate(value: string, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('zh-CN', options ?? { month: 'short', day: 'numeric' }).format(new Date(value));
}

export function truncateText(value: string, maxLength: number) {
  const characters = Array.from(value);
  return characters.length > maxLength ? `${characters.slice(0, maxLength).join('')}…` : value;
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 6) return '夜深了';
  if (hour < 12) return '早上好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function initials(value: string) {
  return value.trim().slice(0, 2) || '知屿';
}

export function stripMarkdown(value: string) {
  return value
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^[ \t]{0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/gm, '')
    .replace(/^[ \t]*[-*+][ \t]+/gm, '')
    .replace(/^[ \t]*\d+\.[ \t]+/gm, '')
    .replace(/^>\s?/gm, '')
    .trim();
}

export function hasContent(content?: string) {
  return Boolean(content?.trim());
}

export function isContentHeading(line: string) {
  return /^[ \t]{0,3}##[ \t]+/.test(line);
}

export function getContentHeadings(content = '') {
  const headings: { title: string; lineIndex: number }[] = [];
  let fenced = false;
  content.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).forEach((line, lineIndex) => {
    if (/^\s*```/.test(line)) {
      fenced = !fenced;
      return;
    }
    if (!fenced && isContentHeading(line)) headings.push({ title: line.replace(/^[ \t]{0,3}##[ \t]+/, '').trim(), lineIndex });
  });
  return headings;
}

function headingLineIndexes(content: string) {
  return getContentHeadings(content).map((heading) => heading.lineIndex);
}

export function renameContentHeading(content: string, index: number, title: string) {
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  const lineIndex = headingLineIndexes(content)[index];
  if (lineIndex === undefined) return content;
  lines[lineIndex] = `## ${title.trim()}`;
  return lines.join('\n');
}

export function addContentHeading(content: string, title: string) {
  const normalized = content.replace(/\r\n?/g, '\n').trimEnd();
  return `${normalized}${normalized ? '\n\n' : ''}## ${title.trim()}\n`;
}

export function removeContentHeading(content: string, index: number) {
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  const lineIndex = headingLineIndexes(content)[index];
  if (lineIndex === undefined) return content;
  lines.splice(lineIndex, 1);
  return lines.join('\n');
}

export function downloadJson(filename: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
  downloadBlob(filename, blob);
}

export function downloadBytes(filename: string, bytes: Uint8Array, type = 'application/octet-stream') {
  downloadBlob(filename, new Blob([new Uint8Array(bytes).buffer], { type }));
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
