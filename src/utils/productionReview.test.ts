import { describe, expect, it } from 'vitest';
import type { SceneReviewState, SceneSpec } from '../types/training';
import {
  countApprovedScenes,
  ensureSceneReview,
  invalidateSceneReviews,
  sceneStageReady,
} from './productionReview';

const approved: SceneReviewState = {
  script: { status: 'approved', reviewedAt: '2026-01-01' },
  storyboard: { status: 'approved', reviewedAt: '2026-01-01' },
  voice: { status: 'approved', reviewedAt: '2026-01-01' },
};

const scene = (review?: SceneReviewState) => ({ review } as SceneSpec);

describe('productionReview', () => {
  it('defaults legacy scenes to pending and only reports readiness when every scene is approved', () => {
    expect(ensureSceneReview(undefined)).toEqual({
      script: { status: 'pending' },
      storyboard: { status: 'pending' },
      voice: { status: 'pending' },
    });
    expect(sceneStageReady({ scenes: [scene(approved), scene()] }, 'script')).toBe(false);
    expect(countApprovedScenes({ scenes: [scene(approved), scene(approved)] }, 'script')).toBe(2);
    expect(sceneStageReady({ scenes: [scene(approved), scene(approved)] }, 'voice')).toBe(true);
  });

  it('invalidates downstream approvals after script and visual edits', () => {
    expect(invalidateSceneReviews(approved, { script: true })).toEqual({
      script: { status: 'pending' },
      storyboard: { status: 'pending' },
      voice: { status: 'pending' },
    });
    expect(invalidateSceneReviews(approved, { storyboard: true })).toEqual({
      script: approved.script,
      storyboard: { status: 'pending' },
      voice: approved.voice,
    });
  });
});
