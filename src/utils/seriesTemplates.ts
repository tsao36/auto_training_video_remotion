import type { TrainingProject } from '../types/training';

const SERIES_TEMPLATE_KEY = 'remotion-training:series-template:v1';

export interface SeriesTemplate {
  version: 1;
  savedAt: string;
  name: string;
  language?: TrainingProject['language'];
  domain: TrainingProject['domain'];
  videoTheme?: TrainingProject['videoTheme'];
  odmMode?: boolean;
  scene3dMode?: TrainingProject['scene3dMode'];
  targetDurationSeconds: number;
  colorScheme?: TrainingProject['colorScheme'];
  captionStyle?: TrainingProject['captionStyle'];
  ttsConfig: TrainingProject['ttsConfig'];
  reviewFormula: {
    requireScriptApproval: true;
    requireStoryboardApproval: true;
    requireVoiceApproval: true;
  };
}

export function captureSeriesTemplate(project: TrainingProject): SeriesTemplate {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    name: project.title,
    language: project.language,
    domain: project.domain,
    videoTheme: project.videoTheme,
    odmMode: project.odmMode,
    scene3dMode: project.scene3dMode,
    targetDurationSeconds: project.targetDurationSeconds,
    colorScheme: project.colorScheme,
    captionStyle: project.captionStyle,
    ttsConfig: project.ttsConfig,
    reviewFormula: {
      requireScriptApproval: true,
      requireStoryboardApproval: true,
      requireVoiceApproval: true,
    },
  };
}

export function saveSeriesTemplate(project: TrainingProject): SeriesTemplate {
  const template = captureSeriesTemplate(project);
  window.localStorage.setItem(SERIES_TEMPLATE_KEY, JSON.stringify(template));
  return template;
}

export function loadSeriesTemplate(): SeriesTemplate | null {
  try {
    const raw = window.localStorage.getItem(SERIES_TEMPLATE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<SeriesTemplate>;
    return value.version === 1 && value.name && value.ttsConfig
      ? value as SeriesTemplate
      : null;
  } catch {
    return null;
  }
}
