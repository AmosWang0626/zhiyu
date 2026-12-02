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
  it('includesRepresentativeLearningAndProjectData', () => {
    const state = createSeedState();

    expect(state.sources.length).toBeGreaterThanOrEqual(10);
    expect(state.notes.length).toBeGreaterThanOrEqual(6);
    expect(state.articles.length).toBeGreaterThanOrEqual(3);
    expect(state.reviewCards.length).toBeGreaterThanOrEqual(8);
    expect(state.dailyPlans).toContainEqual(expect.objectContaining({ intention: expect.any(String), targetMinutes: expect.any(Number) }));
    expect(state.projects.map((project) => project.status)).toEqual(expect.arrayContaining(['active', 'planned', 'paused', 'completed', 'archived']));
    expect(state.projects.every((project) => project.requirements.length > 0 && project.tasks.length > 0 && project.notes.length > 0)).toBe(true);
    expect(state.projects.every((project) => project.tasks.every((task) => project.requirements.some((requirement) => requirement.id === task.requirementId)))).toBe(true);
  });

  it('linksArticlesToSourcesAndNotes', () => {
    const state = createSeedState();
    const sourceIds = new Set(state.sources.map((source) => source.id));
    const noteIds = new Set(state.notes.map((note) => note.id));

    expect(state.articles.every((article) => article.sourceIds.every((id) => sourceIds.has(id)))).toBe(true);
    expect(state.articles.every((article) => article.noteIds.every((id) => noteIds.has(id)))).toBe(true);
  });
});

describe('empty learning state', () => {
  it('clearsAllLearningCollections', () => {
    const state = createEmptyLearningState(settings);

    expect(state).toEqual({
      version: 3,
      projects: [],
      sources: [],
      notes: [],
      articles: [],
      tasks: [],
      reviewCards: [],
      sessions: [],
      dailyPlans: [],
      settings,
    });
    expect(state.settings).not.toBe(settings);
  });
});
