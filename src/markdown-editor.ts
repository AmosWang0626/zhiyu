export type MarkdownFormat = 'heading1' | 'heading2' | 'heading3' | 'bold' | 'bulletList' | 'orderedList' | 'quote' | 'divider';

export interface TextEdit {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

const horizontalRulePattern = /^[ \t]{0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;

function selectedLineRange(value: string, start: number, end: number) {
  const lineStart = value.slice(0, start).lastIndexOf('\n') + 1;
  const nextBreak = value.indexOf('\n', end);
  const lineEnd = end > start && value[end - 1] === '\n' ? end - 1 : nextBreak === -1 ? value.length : nextBreak;
  return { lineStart, lineEnd };
}

function stripBlockPrefix(line: string) {
  return line.replace(/^([ \t]*)(?:#{1,6}[ \t]+|>[ \t]?|[-*+][ \t]+|\d+\.[ \t]+)/, '$1');
}

function prefixSelectedLines(value: string, start: number, end: number, prefix: (line: string, index: number) => string, matches: (line: string) => boolean): TextEdit {
  const { lineStart, lineEnd } = selectedLineRange(value, start, end);
  const lines = value.slice(lineStart, lineEnd).split('\n');
  const meaningful = lines.filter((line) => line.trim());
  const remove = meaningful.length > 0 && meaningful.every(matches);
  const formatted = lines.map((line, index) => !line.trim() ? line : remove ? stripBlockPrefix(line) : prefix(stripBlockPrefix(line), index));
  const replacement = formatted.join('\n');
  const nextValue = value.slice(0, lineStart) + replacement + value.slice(lineEnd);
  if (start === end) {
    const prefixPattern = /^[ \t]*(?:#{1,6}[ \t]+|>[ \t]?|[-*+][ \t]+|\d+\.[ \t]+)/;
    const originalPrefix = lines[0].match(prefixPattern)?.[0].length ?? 0;
    const nextPrefix = formatted[0].match(prefixPattern)?.[0].length ?? 0;
    const relative = start - lineStart;
    const caret = relative <= originalPrefix
      ? lineStart + nextPrefix
      : Math.max(lineStart, Math.min(lineStart + replacement.length, start + nextPrefix - originalPrefix));
    return { value: nextValue, selectionStart: caret, selectionEnd: caret };
  }
  return {
    value: nextValue,
    selectionStart: lineStart,
    selectionEnd: lineStart + replacement.length,
  };
}

export function isHorizontalRule(line: string) {
  return horizontalRulePattern.test(line);
}

export function applyMarkdownFormat(value: string, selectionStart: number, selectionEnd: number, format: MarkdownFormat): TextEdit {
  if (format === 'bold') {
    const selected = value.slice(selectionStart, selectionEnd);
    if (selectionStart === selectionEnd) return { value: `${value.slice(0, selectionStart)}****${value.slice(selectionEnd)}`, selectionStart: selectionStart + 2, selectionEnd: selectionStart + 2 };
    const wrapped = value.slice(Math.max(0, selectionStart - 2), selectionStart) === '**' && value.slice(selectionEnd, selectionEnd + 2) === '**';
    if (wrapped) return { value: value.slice(0, selectionStart - 2) + selected + value.slice(selectionEnd + 2), selectionStart: selectionStart - 2, selectionEnd: selectionEnd - 2 };
    return { value: `${value.slice(0, selectionStart)}**${selected}**${value.slice(selectionEnd)}`, selectionStart: selectionStart + 2, selectionEnd: selectionEnd + 2 };
  }

  if (format === 'divider') {
    const { lineStart, lineEnd } = selectedLineRange(value, selectionStart, selectionEnd);
    const selected = value.slice(lineStart, lineEnd);
    if (selectionStart === selectionEnd && isHorizontalRule(selected.trim())) {
      const nextValue = value.slice(0, lineStart) + value.slice(lineEnd).replace(/^\n/, '');
      return { value: nextValue, selectionStart: lineStart, selectionEnd: lineStart };
    }
    const before = value.slice(0, selectionStart).replace(/\n+$/, '');
    const after = value.slice(selectionEnd).replace(/^\n+/, '');
    const leading = before ? '\n\n' : '';
    const trailing = after ? `\n\n${after}` : '\n\n';
    const insertion = `${leading}---${trailing}`;
    const caret = before.length + leading.length + 5;
    return { value: `${before}${insertion}`, selectionStart: caret, selectionEnd: caret };
  }

  if (format === 'heading1' || format === 'heading2' || format === 'heading3') {
    const marker = format === 'heading1' ? '# ' : format === 'heading2' ? '## ' : '### ';
    return prefixSelectedLines(value, selectionStart, selectionEnd, (line) => `${marker}${line}`, (line) => line.startsWith(marker));
  }
  if (format === 'bulletList') {
    return prefixSelectedLines(value, selectionStart, selectionEnd, (line) => `- ${line}`, (line) => /^[ \t]*[-*+][ \t]+/.test(line));
  }
  if (format === 'orderedList') {
    let index = 0;
    return prefixSelectedLines(value, selectionStart, selectionEnd, (line) => `${++index}. ${line}`, (line) => /^[ \t]*\d+\.[ \t]+/.test(line));
  }
  return prefixSelectedLines(value, selectionStart, selectionEnd, (line) => `> ${line}`, (line) => /^[ \t]*>[ \t]?/.test(line));
}

function isInsideCodeFence(value: string, caret: number) {
  const fences = value.slice(0, caret).match(/^[ \t]{0,3}```/gm);
  return Boolean(fences && fences.length % 2 === 1);
}

export function continueMarkdownBlock(value: string, selectionStart: number, selectionEnd: number): TextEdit | null {
  if (selectionStart !== selectionEnd || isInsideCodeFence(value, selectionStart)) return null;
  const { lineStart, lineEnd } = selectedLineRange(value, selectionStart, selectionEnd);
  const line = value.slice(lineStart, lineEnd);
  const beforeCaret = value.slice(lineStart, selectionStart);
  const afterCaret = value.slice(selectionStart, lineEnd);
  const unordered = beforeCaret.match(/^([ \t]*)([-*+])[ \t]+(.*)$/);
  const ordered = beforeCaret.match(/^([ \t]*)(\d+)\.[ \t]+(.*)$/);
  const quote = beforeCaret.match(/^([ \t]*)>[ \t]?(.*)$/);
  const heading = beforeCaret.match(/^[ \t]{0,3}#{1,3}[ \t]+(.*)$/);

  if (unordered || ordered || quote) {
    const match = unordered ?? ordered ?? quote!;
    const indent = match[1];
    const marker = unordered ? match[2] : ordered ? `${Number(match[2]) + 1}.` : '>';
    const content = match[3];
    if (!content.trim()) {
      const nextValue = value.slice(0, lineStart) + afterCaret + value.slice(lineEnd);
      return { value: nextValue, selectionStart: lineStart, selectionEnd: lineStart };
    }
    const insertion = `\n${indent}${marker} `;
    return { value: value.slice(0, selectionStart) + insertion + value.slice(selectionEnd), selectionStart: selectionStart + insertion.length, selectionEnd: selectionStart + insertion.length };
  }

  if (heading || isHorizontalRule(line.trim())) {
    const insertion = '\n\n';
    const nextValue = value.slice(0, selectionStart) + insertion + afterCaret + value.slice(lineEnd);
    return { value: nextValue, selectionStart: selectionStart + insertion.length, selectionEnd: selectionStart + insertion.length };
  }

  return null;
}

export function indentMarkdownList(value: string, selectionStart: number, selectionEnd: number, outdent: boolean): TextEdit | null {
  const { lineStart, lineEnd } = selectedLineRange(value, selectionStart, selectionEnd);
  const lines = value.slice(lineStart, lineEnd).split('\n');
  if (!lines.every((line) => !line.trim() || /^[ \t]*(?:[-*+]|\d+\.)[ \t]+/.test(line))) return null;
  let delta = 0;
  const formatted = lines.map((line) => {
    if (!line.trim()) return line;
    if (outdent) {
      const removed = line.match(/^ {1,2}|^\t/)?.[0].length ?? 0;
      delta -= removed;
      return line.slice(removed);
    }
    delta += 2;
    return `  ${line}`;
  });
  const replacement = formatted.join('\n');
  return {
    value: value.slice(0, lineStart) + replacement + value.slice(lineEnd),
    selectionStart: Math.max(lineStart, selectionStart + (selectionStart === lineStart ? 0 : delta)),
    selectionEnd: Math.max(lineStart, selectionEnd + delta),
  };
}
