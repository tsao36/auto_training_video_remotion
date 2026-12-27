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
  /** Art direction handed to the video agent when a palette and description are not enough. */
  agentDirection?: string;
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

const baseTheme = VIDEO_THEMES[0];

VIDEO_THEMES.push(
  {
    ...baseTheme,
    id: 'blueprint',
    name: '工程藍圖',
    description: '以工程藍圖為靈感的網格、冷色線條與技術圖解。',
    previewColors: ['#102f4c', '#9cddff', '#ffffff'],
    backgroundColor: '#102f4c',
    backgroundImage: 'linear-gradient(rgba(156,221,255,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(156,221,255,.12) 1px, transparent 1px)',
    backgroundSize: '48px 48px',
    accentColor: '#9cddff',
    secondaryAccent: '#e5f6ff',
    panelSurface: 'rgba(9,35,59,.94)',
    panelBorder: 'rgba(156,221,255,.55)',
    hudSurface: 'rgba(9,35,59,.94)',
    captionSurface: 'rgba(9,35,59,.95)',
    patternLabel: 'BLUEPRINT',
    motion: 'drafting-reticle',
    layout: 'drafting-sheet',
  },
  {
    ...baseTheme,
    id: 'chalkboard',
    name: '黑板粉筆',
    description: '以黑板教學為靈感的深綠底與粉筆色重點。',
    previewColors: ['#1b3932', '#f7e18a', '#f0f4e9'],
    backgroundColor: '#1b3932',
    backgroundImage: 'linear-gradient(rgba(240,244,233,.04) 1px, transparent 1px)',
    backgroundSize: '100% 72px',
    accentColor: '#f7e18a',
    secondaryAccent: '#f0f4e9',
    panelSurface: 'rgba(16,43,36,.94)',
    panelBorder: 'rgba(240,244,233,.45)',
    hudSurface: 'rgba(16,43,36,.94)',
    captionSurface: 'rgba(16,43,36,.95)',
    patternLabel: 'CHALKBOARD',
    motion: 'editorial-beats',
    layout: 'lab-notebook',
  },
  {
    ...baseTheme,
    id: 'swiss-motion',
    name: '瑞士動態排版',
    description: '以瑞士平面設計為靈感的高對比網格與紅色重點。',
    previewColors: ['#191919', '#ff554c', '#f5f5f0'],
    backgroundColor: '#191919',
    backgroundImage: 'linear-gradient(rgba(245,245,240,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(245,245,240,.08) 1px, transparent 1px)',
    backgroundSize: '96px 96px',
    accentColor: '#ff776e',
    secondaryAccent: '#f5f5f0',
    panelSurface: 'rgba(29,29,29,.96)',
    panelBorder: 'rgba(245,245,240,.42)',
    hudSurface: 'rgba(29,29,29,.96)',
    captionSurface: 'rgba(20,20,20,.96)',
    patternLabel: 'SWISS / MOTION',
    motion: 'editorial-beats',
    layout: 'split-console',
  },
  {
    ...baseTheme,
    id: 'neon-tubes',
    name: '霓虹燈管',
    description: '以霓虹燈為靈感的深色背景與亮色線條。',
    previewColors: ['#17131d', '#70f5d0', '#ff91b8'],
    backgroundColor: '#17131d',
    backgroundImage: 'linear-gradient(rgba(112,245,208,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,145,184,.05) 1px, transparent 1px)',
    backgroundSize: '72px 72px',
    accentColor: '#70f5d0',
    secondaryAccent: '#ff91b8',
    panelSurface: 'rgba(28,22,35,.95)',
    panelBorder: 'rgba(112,245,208,.5)',
    hudSurface: 'rgba(28,22,35,.95)',
    captionSurface: 'rgba(20,15,27,.96)',
    patternLabel: 'NEON / LIGHT',
    motion: 'aurora-flow',
    layout: 'flow-canvas',
  },
  {
    ...baseTheme,
    id: 'iso-daylight',
    name: '等角透視日光解說',
    description: '淺色底的等角透視場景、引線標籤、白色圓角卡片與橘色關鍵字字幕，適合技術觀念解說。',
    previewColors: ['#f3f7fc', '#e8752e', '#3b6fe0'],
    backgroundColor: '#f3f7fc',
    backgroundImage: 'linear-gradient(180deg, #eaf1fa 0%, #f8fbfe 55%, #f3f7fc 100%)',
    backgroundSize: 'auto',
    accentColor: '#d9661f',
    secondaryAccent: '#3b6fe0',
    panelSurface: '#ffffff',
    panelBorder: '#dce5f2',
    hudSurface: '#ffffff',
    captionSurface: '#ffffff',
    patternLabel: 'ISO / DAYLIGHT',
    motion: 'editorial-beats',
    layout: 'flow-canvas',
    panelRadius: 16,
    agentDirection: [
      'Light isometric tech explainer.',
      'Backdrop: near-white blue-grey gradient; navy #12224a text; orange #d9661f emphasis, blue #3b6fe0 and green #2fbf84 as category colors.',
      'Stage: one flat-shaded isometric diorama per idea (rooms, devices, roads, blocks) with soft shadows, built from a physical analogy and reused across neighbouring scenes.',
      'Annotation: white pill labels with a colored dot and thin leader line; section chips with a colored left bar; side-by-side white cards for comparisons; a small navy badge on schematic (not to scale) visuals.',
      'Motion: objects drop or grow in one at a time on the narration beat; signal rings and moving dashes show data flow; the camera zooms into the part being explained.',
      'Captions: white rounded card, bold navy text with the key term in orange.',
      'Draw all art and branding originally.',
    ].join(' '),
  },
);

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
