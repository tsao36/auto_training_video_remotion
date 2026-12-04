import type { ReviewDecision, SceneReviewState, TrainingProject } from '../types/training';

export const pendingReview = (): ReviewDecision => ({ status: 'pending' });

export const ensureSceneReview = (review?: SceneReviewState): SceneReviewState => ({
  script: review?.script ?? pendingReview(),
  storyboard: review?.storyboard ?? pendingReview(),
  voice: review?.voice ?? pendingReview(),
});

export function countApprovedScenes(
  project: Pick<TrainingProject, 'scenes'>,
  stage: keyof SceneReviewState
): number {
  return project.scenes.filter((scene) => ensureSceneReview(scene.review)[stage].status === 'approved').length;
}

export function sceneStageReady(
  project: Pick<TrainingProject, 'scenes'>,
  stage: keyof SceneReviewState
): boolean {
  return project.scenes.length > 0 && countApprovedScenes(project, stage) === project.scenes.length;
}

export function invalidateSceneReviews(
  review: SceneReviewState | undefined,
  changedFields: Partial<Record<keyof SceneReviewState | 'metadata', boolean>>
): SceneReviewState {
  const next = ensureSceneReview(review);
  const invalidate = () => ({ status: 'pending' as const });
  return {
    script: changedFields.script ? invalidate() : next.script,
    storyboard: changedFields.storyboard || changedFields.script
      ? invalidate()
      : next.storyboard,
    voice: changedFields.voice || changedFields.script ? invalidate() : next.voice,
  };
}

export function projectReviewMessage(project: Pick<TrainingProject, 'scenes'>): string | null {
  const pendingScripts = project.scenes.length - countApprovedScenes(project, 'script');
  if (pendingScripts > 0) return `還有 ${pendingScripts} 幕腳本未審核`;
  const pendingStoryboards = project.scenes.length - countApprovedScenes(project, 'storyboard');
  if (pendingStoryboards > 0) return `還有 ${pendingStoryboards} 幕分鏡未審核`;
  const pendingVoice = project.scenes.length - countApprovedScenes(project, 'voice');
  if (pendingVoice > 0) return `還有 ${pendingVoice} 幕配音未審核`;
  return null;
}
