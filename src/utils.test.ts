import { describe, expect, it } from 'vitest';
import { addContentHeading, durationToMinutes, durationUnitFor, durationValue, formatDuration, formatStudyDuration, getContentHeadings, hasContent, removeContentHeading, renameContentHeading, truncateText } from './utils';

describe('duration units', () => {
  it('converts hours and days to canonical minutes', () => {
    expect(durationToMinutes(1.5, 'hour')).toBe(90);
    expect(durationToMinutes(2, 'day')).toBe(960);
  });

  it('formats legacy minute values without minute units', () => {
    expect(formatDuration(35)).toBe('0.58 小时');
    expect(formatDuration(480)).toBe('1 天');
    expect(formatDuration(90, 'hour')).toBe('1.5 小时');
  });

  it('preserves duration when changing display units', () => {
    const minutes = durationToMinutes(1.5, 'day');
    expect(durationValue(minutes, 'hour')).toBe(12);
    expect(durationUnitFor(minutes)).toBe('day');
  });

  // @DisplayName 学习记录不足一小时按分钟显示
  it('showsMinutesForShortStudySessions', () => {
    expect(formatStudyDuration(38)).toBe('38 分钟');
    expect(formatStudyDuration(60)).toBe('1 小时');
    expect(formatStudyDuration(90)).toBe('1.5 小时');
    expect(formatStudyDuration(480)).toBe('1 天');
  });
});

describe('title truncation', () => {
  it('keeps titles up to eight characters', () => {
    expect(truncateText('知予学习平台', 8)).toBe('知予学习平台');
    expect(truncateText('七个字标题', 8)).toBe('七个字标题');
    expect(truncateText('资治通鉴', 8)).toBe('资治通鉴');
  });

  it('truncates longer titles with an ellipsis', () => {
    expect(truncateText('这是一个超过八个字符的内容标题', 8)).toBe('这是一个超过八个…');
  });

  it('counts Unicode characters instead of UTF-16 code units', () => {
    expect(truncateText('学习🚀阅读📚笔记本', 8)).toBe('学习🚀阅读📚笔记…');
  });
});

describe('reader content headings', () => {
  it('detects headings across line endings and ignores code fences', () => {
    expect(getContentHeadings('正文\r\n## 第一章\r\n内容\r\n### 小节\r\n```\n## 代码标题\n```')).toEqual([
      { title: '第一章', lineIndex: 1 },
    ]);
    expect(hasContent('   \n  ')).toBe(false);
  });

  it('renames and removes a heading without changing the section body', () => {
    const content = '导入正文\n\n## 第一章\n\n第一段\n\n## 第二章\n\n第二段';
    expect(renameContentHeading(content, 0, '开篇')).toBe('导入正文\n\n## 开篇\n\n第一段\n\n## 第二章\n\n第二段');
    expect(removeContentHeading(content, 0)).toBe('导入正文\n\n\n第一段\n\n## 第二章\n\n第二段');
  });

  it('adds a heading to the end of an empty or existing document', () => {
    expect(addContentHeading('', '第一章')).toBe('## 第一章\n');
    expect(addContentHeading('已有正文', '第二章')).toBe('已有正文\n\n## 第二章\n');
  });
});
