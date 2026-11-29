import { describe, expect, it } from 'vitest';
import { applyMarkdownFormat, continueMarkdownBlock, indentMarkdownList, isHorizontalRule } from './markdown-editor';

describe('markdown formatting', () => {
  it('applies and removes a heading while preserving the caret', () => {
    const value = '正文';
    const heading = applyMarkdownFormat(value, 2, 2, 'heading2');
    expect(heading).toEqual({ value: '## 正文', selectionStart: 5, selectionEnd: 5 });
    expect(applyMarkdownFormat(heading.value, 5, 5, 'heading2')).toEqual({ value: '正文', selectionStart: 2, selectionEnd: 2 });
  });

  it('places the caret after a new heading marker at line start', () => {
    expect(applyMarkdownFormat('## 理解', 0, 0, 'heading1')).toEqual({ value: '# 理解', selectionStart: 2, selectionEnd: 2 });
  });

  it('formats every selected line as an ordered list', () => {
    expect(applyMarkdownFormat('甲\n乙', 0, 3, 'orderedList')).toEqual({ value: '1. 甲\n2. 乙', selectionStart: 0, selectionEnd: 9 });
  });

  it('wraps selected text in bold markers', () => {
    expect(applyMarkdownFormat('重点内容', 0, 2, 'bold')).toEqual({ value: '**重点**内容', selectionStart: 2, selectionEnd: 4 });
  });

  it('inserts a divider as its own block', () => {
    expect(applyMarkdownFormat('上文\n\n下文', 3, 3, 'divider')).toEqual({ value: '上文\n\n---\n\n下文', selectionStart: 9, selectionEnd: 9 });
  });

  it('recognizes supported horizontal rules', () => {
    expect(isHorizontalRule('---')).toBe(true);
    expect(isHorizontalRule('* * *')).toBe(true);
    expect(isHorizontalRule('___')).toBe(true);
    expect(isHorizontalRule('--')).toBe(false);
  });
});

describe('markdown continuation', () => {
  it('continues unordered and ordered lists on Enter', () => {
    expect(continueMarkdownBlock('- 甲', 4, 4)).toEqual({ value: '- 甲\n- ', selectionStart: 7, selectionEnd: 7 });
    expect(continueMarkdownBlock('3. 甲', 5, 5)).toEqual({ value: '3. 甲\n4. ', selectionStart: 9, selectionEnd: 9 });
  });

  it('exits an empty list item without deleting following text', () => {
    expect(continueMarkdownBlock('- \n正文', 2, 2)).toEqual({ value: '\n正文', selectionStart: 0, selectionEnd: 0 });
  });

  it('adds a blank line after headings and dividers', () => {
    expect(continueMarkdownBlock('## 标题', 6, 6)).toEqual({ value: '## 标题\n\n', selectionStart: 8, selectionEnd: 8 });
    expect(continueMarkdownBlock('---', 3, 3)).toEqual({ value: '---\n\n', selectionStart: 5, selectionEnd: 5 });
  });

  it('does not continue markdown inside fenced code', () => {
    expect(continueMarkdownBlock('```\n- 代码', 7, 7)).toBeNull();
  });

  it('indents and outdents list lines with Tab', () => {
    expect(indentMarkdownList('- 甲', 3, 3, false)).toEqual({ value: '  - 甲', selectionStart: 5, selectionEnd: 5 });
    expect(indentMarkdownList('  - 甲', 5, 5, true)).toEqual({ value: '- 甲', selectionStart: 3, selectionEnd: 3 });
  });
});
