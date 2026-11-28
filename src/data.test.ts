import { describe, expect, it } from 'vitest';
import { createEmptyLearningState, createSeedState } from './data';
import type { Settings } from './types';

const settings: Settings = {
  name: 'Dorian',
  dailyGoal: 75,
  focusMinutes: 40,
  weekStart: 0,
  theme: 'dark',
  compact: true,
};

describe('seed learning state', () => {
  it('includes representative learning and independent project data', () => {
    const state = createSeedState();

    expect(state.items.length).toBeGreaterThanOrEqual(10);
    expect(state.notes.length).toBeGreaterThanOrEqual(6);
    expect(state.reviewCards.length).toBeGreaterThanOrEqual(8);
    expect(state.projects.map((project) => project.status)).toEqual(expect.arrayContaining(['active', 'planned', 'paused', 'completed', 'archived']));
    expect(state.projects.every((project) => project.tasks.length > 0 && project.notes.length > 0)).toBe(true);
    expect(state.projects.flatMap((project) => project.tasks).every((task) => !('itemId' in task))).toBe(true);
    expect(state.projects.flatMap((project) => project.notes).every((note) => !('itemId' in note))).toBe(true);
  });
});

describe('empty learning state', () => {
  it('clears all learning collections while preserving preferences', () => {
    const state = createEmptyLearningState(settings);

    expect(state).toEqual({
      version: 1,
      projects: [],
      items: [],
      notes: [],
      tasks: [],
      reviewCards: [],
      sessions: [],
      settings,
    });
    expect(state.settings).not.toBe(settings);
  });
});
