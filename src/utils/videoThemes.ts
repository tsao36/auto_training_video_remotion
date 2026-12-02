import type { CSSProperties } from 'react';
import type { TechDomain, VideoThemeId } from '../types/training';

export type VideoThemeChoice = VideoThemeId | 'auto';

export interface VideoThemeDefinition {
  id: VideoThemeId;
  name: string;
  description: string;
  previewColors: [string, string, string];
  backgroundColor: string;
  backgroundImage: string;
  backgroundSize: string;
  accentColor: string;
  secondaryAccent: string;
  panelSurface: string;
  panelBorder: string;
  hudSurface: string;
  captionSurface: string;
  titleFontFamily: string;
  labelFontFamily: string;
  titleWeight: number;
  titleLetterSpacing: string;
  patternLabel: string;
  motion: 'grid-scan' | 'drafting-reticle' | 'carbon-sweep' | 'aurora-flow' | 'thermal-trace' | 'editorial-beats';
  layout: 'instrument-dock' | 'drafting-sheet' | 'split-console' | 'flow-canvas' | 'lab-notebook' | 'explainer-canvas';
  scenePadding: string;
  panelRadius: number;
  gridDrift?: number;
}

export const VIDEO_THEMES: VideoThemeDefinition[] = [
  {
    id: 'amber-explainer',
    name: '琥珀動態解說',
    description: '近黑底、琥珀重點與短節奏圖解，適合長篇 AI/軟體觀念影片',
    previewColors: ['#070707', '#ffad42', '#f3eadc'],
    backgroundColor: '#070707',
    backgroundImage: 'radial-gradient(circle at 78% 42%, rgba(255,173,66,.055), transparent 28%), linear-gradient(rgba(243,234,220,.018) 1px, transparent 1px), linear-gradient(90deg, rgba(243,234,220,.018) 1px, transparent 1px)',
    backgroundSize: 'auto, 96px 96px, 96px 96px',
    accentColor: '#ffad42',
    secondaryAccent: '#f3eadc',
    panelSurface: 'rgba(17,16,13,.94)',
    panelBorder: 'rgba(255,173,66,.38)',
    hudSurface: 'rgba(10,10,9,.9)',
    captionSurface: 'rgba(7,7,7,.88)',
    titleFontFamily: 'IBM Plex Sans, "Noto Sans TC", system-ui, sans-serif',
    labelFontFamily: 'IBM Plex Sans, "Noto Sans TC", sans-serif',
    titleWeight: 700,
    titleLetterSpacing: '0em',
    patternLabel: 'STUDY / AI',
    motion: 'editorial-beats',
    layout: 'explainer-canvas',
    scenePadding: '72px 88px 170px',
    panelRadius: 4,
  },
];

export const VALID_VIDEO_THEME_IDS: VideoThemeId[] = VIDEO_THEMES.map((theme) => theme.id);

export const isVideoThemeId = (value: unknown): value is VideoThemeId =>
  typeof value === 'string' && VALID_VIDEO_THEME_IDS.includes(value as VideoThemeId);

export const inferVideoThemeFromContext = (
  _topic: string,
  _rawText?: string,
  _domain?: TechDomain,
): { videoTheme: VideoThemeId; videoThemeReason: string } => ({
  videoTheme: 'amber-explainer',
  videoThemeReason: '影片背景固定使用琥珀動態解說，讓所有主題保留一致的短節奏圖解風格。',
});

export const getVideoTheme = (id?: VideoThemeId): VideoThemeDefinition =>
  VIDEO_THEMES.find((theme) => theme.id === id) ?? VIDEO_THEMES[0];

export const getVideoThemeStyle = (
  id?: VideoThemeId,
  frame = 0,
): CSSProperties => {
  const theme = getVideoTheme(id);
  const drift = theme.gridDrift ? (frame * 0.4) % theme.gridDrift : 0;
  return {
    backgroundColor: theme.backgroundColor,
    backgroundImage: theme.backgroundImage,
    backgroundSize: theme.backgroundSize,
    backgroundPosition: drift ? `${drift}px ${drift}px` : undefined,
  };
};
