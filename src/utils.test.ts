import { describe, expect, it } from 'vitest';
import { durationToMinutes, durationUnitFor, durationValue, formatDuration, truncateText } from './utils';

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
