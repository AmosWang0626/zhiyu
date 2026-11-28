import { describe, expect, it } from 'vitest';
import { dueCards, scheduleCard } from './scheduler';
import type { ReviewCard } from './types';
import { dateOffset, toLocalDate } from './utils';

const card: ReviewCard = {
  id: 'test', question: '问题', answer: '答案', due: toLocalDate(), interval: 4, ease: 2.5, repetitions: 3, lapses: 0,
};

describe('spaced repetition scheduler', () => {
  it('schedules failed cards for the same day and records a lapse', () => {
    const next = scheduleCard(card, 'again');
    expect(next.due).toBe(toLocalDate());
    expect(next.lapses).toBe(1);
    expect(next.repetitions).toBe(0);
  });

  it('expands successful intervals using the card ease', () => {
    expect(scheduleCard(card, 'good').due).toBe(dateOffset(10));
    expect(scheduleCard(card, 'easy').due).toBe(dateOffset(15));
  });

  it('returns only cards due today or earlier', () => {
    expect(dueCards([card, { ...card, id: 'future', due: dateOffset(1) }])).toEqual([card]);
  });
});
