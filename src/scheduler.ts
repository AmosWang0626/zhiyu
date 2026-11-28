import type { ReviewCard } from './types';
import { dateOffset, toLocalDate } from './utils';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export const reviewOptions: Record<ReviewRating, { label: string; hint: string; interval: (card: ReviewCard) => string }> = {
  again: { label: '忘记了', hint: '今天再来', interval: () => '今天' },
  hard: { label: '有点难', hint: '缩短间隔', interval: (card) => `${Math.max(1, Math.round(card.interval * 1.2))} 天` },
  good: { label: '记得', hint: '正常复习', interval: (card) => `${Math.max(1, card.repetitions === 0 ? 1 : Math.round(card.interval * card.ease))} 天` },
  easy: { label: '很简单', hint: '延长间隔', interval: (card) => `${Math.max(2, Math.round(card.interval * card.ease * 1.5))} 天` },
};

export function scheduleCard(card: ReviewCard, rating: ReviewRating): ReviewCard {
  const ease = Math.max(1.3, Math.min(3.2, card.ease + (rating === 'again' ? -0.2 : rating === 'hard' ? -0.15 : rating === 'easy' ? 0.15 : 0)));
  let interval = card.interval;
  if (rating === 'again') interval = 0;
  if (rating === 'hard') interval = Math.max(1, Math.round(card.interval * 1.2));
  if (rating === 'good') interval = Math.max(1, card.repetitions === 0 ? 1 : Math.round(card.interval * card.ease));
  if (rating === 'easy') interval = Math.max(2, Math.round(card.interval * card.ease * 1.5));
  return {
    ...card,
    ease,
    interval,
    due: dateOffset(interval),
    repetitions: rating === 'again' ? 0 : card.repetitions + 1,
    lapses: card.lapses + (rating === 'again' ? 1 : 0),
    lastReviewed: toLocalDate(),
  };
}

export function dueCards(cards: ReviewCard[]) {
  const today = toLocalDate();
  return cards.filter((card) => card.due <= today).sort((a, b) => a.due.localeCompare(b.due));
}
