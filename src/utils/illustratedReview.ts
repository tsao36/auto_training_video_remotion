import type {TrainingProject} from '../types/training';

export async function illustratedRevision(project:TrainingProject) {
  const content = JSON.stringify([project.title, project.illustratedReview?.audience, project.videoTheme, project.captionStyle, project.scenes]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
}