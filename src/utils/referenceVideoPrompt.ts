import {
  CONTENT_LANGUAGES,
  ContentLanguage,
  DEFAULT_CONTENT_LANGUAGE,
  type SceneSpec,
  VideoThemeId,
  VoiceProfile,
  VoiceProfileProvider,
} from '../types/training';
import { ASSET_ART_STYLES, type CharacterRecord } from './characterStudioLibrary';
import { getVideoTheme, VIDEO_THEMES } from './videoThemes';

export type ReferenceSourceType = 'youtube' | 'local-file';
export type VideoContentSourceMode = 'subject' | 'markdown';

export interface VideoAgentSceneDraft {
  title: string;
  script: string;
  visualIntent?: string;
  durationSeconds?: number;
  illustratedBoard?: SceneSpec['illustratedBoard'];
}

export type ReferenceAspectKey =
  | 'visual-style'
  | 'pacing-chapters'
  | 'diagrams-callouts'
  | 'narration-tone'
  | 'motion-transitions'
  | 'color-typography';

export type VideoPacing = 'fast' | 'balanced' | 'deep-dive';
export type NarrationMode = 'tts' | 'provided-audio' | 'none';
export type NarrationTone =
  | 'natural-conversational'
  | 'technical-instructor'
  | 'energetic-explainer'
  | 'calm-documentary';
export type BgmMode = 'none' | 'library' | 'custom';
export type CaptionPosition = 'bottom-band' | 'lower-third';

export interface ReferenceVideoAspectOption {
  key: ReferenceAspectKey;
  label: string;
  promptText: string;
}

export const REFERENCE_ASPECT_OPTIONS: ReferenceVideoAspectOption[] = [
  {
    key: 'visual-style',
    label: '視覺風格與版面',
    promptText: 'Visual layout, framing hierarchy, and overall aesthetic',
  },
  {
    key: 'pacing-chapters',
    label: '節奏與章節結構',
    promptText: 'Pacing, chapter breakdown, hook, and storytelling arc',
  },
  {
    key: 'diagrams-callouts',
    label: '圖表與重點標註',
    promptText: 'Diagrams, freeze-frame zoom callouts, and visual comparisons',
  },
  {
    key: 'narration-tone',
    label: '口播語氣與敘事',
    promptText: 'Narration cadence, clarity, and explanation style',
  },
  {
    key: 'motion-transitions',
    label: '動態與轉場節奏',
    promptText: 'Motion choreography, reveal timing, and scene transitions',
  },
  {
    key: 'color-typography',
    label: '配色與字體層級',
    promptText: 'Color palette, contrast, and typography hierarchy',
  },
];

export const ASPECT_RATIO_PRESETS = [
  { id: '16:9', label: '16:9 Landscape', width: 1920, height: 1080 },
  { id: '9:16', label: '9:16 Vertical', width: 1080, height: 1920 },
  { id: '1:1', label: '1:1 Square', width: 1080, height: 1080 },
  { id: '4k', label: '16:9 4K UHD', width: 3840, height: 2160 },
] as const;

export const STUDIO_EDITABLE_INPUT_OPTIONS = [
  'Title & Chapter Headings',
  'Captions & Font Size',
  'Accent & Theme Colors',
  'Background Music Volume',
  'Scene / Chapter Timing',
  'Highlight Boxes & Callouts',
  'Logo / Branding Badge',
] as const;

export interface ReferenceVideoPromptConfig {
  // Content source
  contentSourceMode: VideoContentSourceMode;
  markdownFileName: string;
  markdownContent: string;
  sceneDrafts: VideoAgentSceneDraft[];

  // Optional reference video
  referenceEnabled: boolean;
  referenceSourceType: ReferenceSourceType;
  referenceUrl: string;
  referenceLocalPath: string;
  referenceAspects: ReferenceAspectKey[];
  referenceNotes: string;
  referenceTimestamps: string;

  // Target training video content
  title: string;
  topic: string;
  audience: string;
  language: ContentLanguage;
  chapterCount: number;
  pacing: VideoPacing;
  keyPoints: string;
  sourceMediaPaths: string;

  // Format & technical specs
  durationSeconds: number;
  width: number;
  height: number;
  fps: number;
  compositionId: string;
  outputFileName: string;

  // Visual style & captions
  visualStyleMode: 'match-reference' | 'theme-preset' | 'custom' | 'lemo-opuscar';
  videoTheme: VideoThemeId;
  customVisualStyle: string;
  lemoOpuscarStyle: string;
  captionsEnabled: boolean;
  captionFontSize: number;
  captionPosition: CaptionPosition;

  // Narration & voice
  narrationMode: NarrationMode;
  ttsProvider: VoiceProfileProvider;
  voiceProfileId: string;
  customVoiceName: string;
  ttsSpeed: number;
  narrationTone: NarrationTone;
  narrationScript: string;

  // Background music
  bgmMode: BgmMode;
  bgmPath: string;
  bgmVolume: number;
  bgmLoop: boolean;

  // Agent workflow & deliverables
  useMcpAnalysis: boolean;
  openStudioPreview: boolean;
  renderFinalMp4: boolean;
  editableInputs: string[];
  extraInstructions: string;
}

export interface ArtStyleOption {
  id: string;
  group: string;
  label: string;
  patch: Partial<ReferenceVideoPromptConfig>;
}

const customStyle = (customVisualStyle: string) => ({ visualStyleMode: 'custom' as const, customVisualStyle });

/** One flat list of looks for the quick-create form. `library` is the user's Character Studio assets. */
export function buildArtStyleOptions(library: CharacterRecord[] = []): ArtStyleOption[] {
  // Only workspace URLs: data/blob URLs would bloat the brief and mean nothing to the agent.
  const assets = library.flatMap((item) => {
    const url = item.modelUrl || item.imageUrl;
    return url?.startsWith('/') ? [`${item.name} (public${url})`] : [];
  });
  return [
    { id: 'lemo-opuscar', group: '動畫技法', label: 'Lemo-Opuscar（需 Agent 安裝外掛）', patch: { visualStyleMode: 'lemo-opuscar', customVisualStyle: '' } },
    {
      id: 'blender-3d',
      group: '動畫技法',
      label: 'Blender 3D',
      patch: customStyle('Blender-modelled 3D scenes: build or reuse GLB models (see public/models and Blender_Model), render them in Remotion with @remotion/three, and drive all motion from the frame number.'),
    },
    {
      id: 'remotion-svg',
      group: '動畫技法',
      label: 'Remotion SVG 向量動畫',
      patch: customStyle('Pure Remotion SVG motion graphics: hand-built vector diagrams, path draw-on and shape animation driven by useCurrentFrame; no 3D models or generated bitmap art.'),
    },
    ...ASSET_ART_STYLES.map((style) => ({
      id: `studio-${style.id}`,
      group: 'Character Studio',
      label: style.label,
      patch: customStyle(`Character Studio art style "${style.label}": ${style.prompt}.`),
    })),
    ...(assets.length > 0
      ? [{
          id: 'studio-library',
          group: 'Character Studio',
          label: `我的素材庫角色與物件（${assets.length}）`,
          patch: customStyle(`Build the scenes around these Character Studio assets, keeping their look consistent: ${assets.join('; ')}.`),
        }]
      : []),
    ...VIDEO_THEMES.map((theme) => ({
      id: `theme-${theme.id}`,
      group: '內建主題',
      label: theme.name,
      patch: { visualStyleMode: 'theme-preset' as const, videoTheme: theme.id, customVisualStyle: '' },
    })),
  ];
}

export function extractYouTubeVideoId(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const match = value.match(/(?:v=|\/embed\/|\/shorts\/|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (match?.[1]) return match[1];
  return /^[A-Za-z0-9_-]{11}$/.test(value) ? value : null;
}

export function createDefaultReferenceVideoConfig(): ReferenceVideoPromptConfig {
  return {
    contentSourceMode: 'subject',
    markdownFileName: '',
    markdownContent: '',
    sceneDrafts: [],

    referenceEnabled: false,
    referenceSourceType: 'youtube',
    referenceUrl: '',
    referenceLocalPath: '',
    referenceAspects: ['visual-style', 'pacing-chapters', 'diagrams-callouts', 'narration-tone'],
    referenceNotes: '',
    referenceTimestamps: '',

    title: '',
    topic: '',
    audience: 'Engineering & technical learners',
    language: DEFAULT_CONTENT_LANGUAGE,
    chapterCount: 6,
    pacing: 'balanced',
    keyPoints: '',
    sourceMediaPaths: '',

    durationSeconds: 300,
    width: 1920,
    height: 1080,
    fps: 30,
    compositionId: '',
    outputFileName: '',

    visualStyleMode: 'theme-preset',
    videoTheme: 'amber-explainer',
    customVisualStyle: '',
    lemoOpuscarStyle: '',
    captionsEnabled: true,
    captionFontSize: 60,
    captionPosition: 'bottom-band',

    narrationMode: 'tts',
    ttsProvider: 'moss-tts',
    voiceProfileId: '',
    customVoiceName: '',
    ttsSpeed: 1.0,
    narrationTone: 'natural-conversational',
    narrationScript: '',

    bgmMode: 'library',
    bgmPath: 'public/music/danyvin-lofi-chill-638526.mp3',
    bgmVolume: 0.12,
    bgmLoop: true,

    useMcpAnalysis: true,
    openStudioPreview: true,
    renderFinalMp4: true,
    editableInputs: [
      'Title & Chapter Headings',
      'Captions & Font Size',
      'Accent & Theme Colors',
      'Background Music Volume',
    ],
    extraInstructions: '',
  };
}

export function parseMarkdownVideoScenes(markdown: string): {
  title?: string;
  scenes: VideoAgentSceneDraft[];
} {
  const normalized = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return { scenes: [] };

  const lines = normalized.split('\n');
  const title = lines.find((line) => /^#\s+/.test(line))?.replace(/^#\s+/, '').trim();
  const sceneHeadingIndexes = lines
    .map((line, index) => (/^#{2,3}\s+/.test(line) ? index : -1))
    .filter((index) => index >= 0);
  const blocks = sceneHeadingIndexes.length > 0
    ? sceneHeadingIndexes.map((start, index) => ({
        heading: lines[start].replace(/^#{2,3}\s+/, '').trim(),
        body: lines.slice(start + 1, sceneHeadingIndexes[index + 1] ?? lines.length).join('\n').trim(),
      }))
    : [{ heading: title || 'Scene 1', body: lines.filter((line) => !/^#\s+/.test(line)).join('\n').trim() }];

  const scenes = blocks.map((block, index) => {
    const visualLines: string[] = [];
    const scriptLines: string[] = [];
    let activeSection: 'script' | 'visual' = 'script';
    for (const line of block.body.split('\n')) {
      const visualMatch = line.match(/^\s*(?:visual|storyboard|分鏡|畫面)\s*[:：]\s*(.*)$/i);
      if (visualMatch) {
        activeSection = 'visual';
        if (visualMatch[1].trim()) visualLines.push(visualMatch[1].trim());
        continue;
      }
      const scriptMatch = line.match(/^\s*(?:narration|script|口播|旁白|腳本)\s*[:：]\s*(.*)$/i);
      if (scriptMatch) {
        activeSection = 'script';
        if (scriptMatch[1].trim()) scriptLines.push(scriptMatch[1].trim());
        continue;
      }
      if (!line.trim()) continue;
      (activeSection === 'visual' ? visualLines : scriptLines).push(line.trim());
    }
    return {
      title: block.heading
        .replace(/^(?:(?:scene|幕)\s*)?\d+\s*[:：.\-)]\s*/i, '')
        .replace(/^(?:scene|幕)\s*\d+\s*/i, '')
        .trim() || `Scene ${index + 1}`,
      script: scriptLines.filter(Boolean).join('\n\n'),
      ...(visualLines.length > 0 ? { visualIntent: visualLines.join('\n') } : {}),
    };
  }).filter((scene) => scene.script || scene.visualIntent);

  return { ...(title ? { title } : {}), scenes };
}

const PROVIDER_LABELS: Record<VoiceProfileProvider, string> = {
  'moss-tts': 'MOSS-TTS (Zero-shot voice cloning, local http://127.0.0.1:8003/v1/audio/speech)',
  openformosa: 'OpenFormosa (BlueMagpie-TTS)',
  'ming-3.0': 'Ming-3.0-TTS',
  omnivoice: 'OmniVoice',
};

const TONE_LABELS: Record<NarrationTone, string> = {
  'natural-conversational': 'Natural, clear, and conversational',
  'technical-instructor': 'Structured technical instructor (precise engineering terminology)',
  'energetic-explainer': 'Energetic YouTube explainer',
  'calm-documentary': 'Calm, analytical documentary',
};

const PACING_LABELS: Record<VideoPacing, string> = {
  fast: 'Fast-paced highlights (tight cuts, crisp transitions)',
  balanced: 'Balanced teaching pace (clear visual holds + steady narration)',
  'deep-dive': 'Deep-dive technical walkthrough (longer diagram & measurement holds)',
};

function sanitizeCompositionId(raw: string, fallbackTitle: string): string {
  const source = (raw.trim() || fallbackTitle.trim() || 'ReferenceTrainingVideo')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
  if (!source) return 'ReferenceTrainingVideo';
  return /^[0-9]/.test(source) ? `Video${source}` : source;
}

export interface ReferenceVideoAgentBrief {
  formatVersion: 1;
  generatedAt: string;
  config: ReferenceVideoPromptConfig;
  resolved: {
    compositionId: string;
    outputFileName: string;
    referencePathOrUrl: string;
    voiceProfile?: VoiceProfile;
    themeDirection?: string;
  };
}

export function buildReferenceVideoAgentBrief(
  config: ReferenceVideoPromptConfig,
  voiceProfiles: VoiceProfile[] = [],
  generatedAt = new Date().toISOString()
): ReferenceVideoAgentBrief {
  const compositionId = sanitizeCompositionId(config.compositionId, config.title || config.topic);
  const referencePathOrUrl = config.referenceSourceType === 'youtube'
    ? config.referenceUrl.trim()
    : config.referenceLocalPath.trim();

  return {
    formatVersion: 1,
    generatedAt,
    // Drop values the form hides, so the agent never receives stale or conflicting settings.
    config: {
      ...config,
      ...(config.sceneDrafts.length > 0 ? { chapterCount: config.sceneDrafts.length, narrationScript: '' } : {}),
      ...(!config.referenceEnabled && config.visualStyleMode === 'match-reference' ? { visualStyleMode: 'theme-preset' as const } : {}),
    },
    resolved: {
      compositionId,
      outputFileName: config.outputFileName.trim() || `out/${compositionId}.mp4`,
      referencePathOrUrl,
      voiceProfile: voiceProfiles.find((profile) => profile.id === config.voiceProfileId),
      themeDirection: config.visualStyleMode === 'theme-preset' ? getVideoTheme(config.videoTheme).agentDirection : undefined,
    },
  };
}

export function lemoOpuscarInstruction(styleName = ''): string {
  const style = styleName.trim();
  return [
    'Use the `lemo-opuscar` plugin skill (`/lemo-opuscar:lemo-opuscar`) for art direction,',
    style ? `following its "${style}" style (read that style's STYLE.md).` : 'choosing the style that best fits the topic and saying which one you chose.',
    'The brief still decides deliverables, resolution, fps, captions and audio.',
    'If the plugin is not installed, stop and ask me to run `claude plugin marketplace add lemomo-ai/lemo-opuscar` and `claude plugin install lemo-opuscar@lemolab`; do not imitate the style from memory.',
  ].join(' ');
}

export function buildReferenceVideoHandoffPrompt(briefPath: string, referenceEnabled = false, lemoOpuscarStyle?: string): string {
  const normalizedPath = briefPath.replace(/\\/g, '/');
  const lines = [
    'Create this Remotion video in the current workspace using the remotion-create workflow and the workspace skills.',
    '',
    `Treat \`${normalizedPath}\` as the authoritative video brief. Read it before changing code and do not overwrite its stated settings with defaults.`,
    '',
    '- Verify every referenced workspace asset exists; stop and report a missing required asset instead of silently substituting one.',
    '- Treat approved scene drafts as authoritative content; only generate or revise missing scenes and visual direction.',
  ];
  if (referenceEnabled) {
    lines.push('- Analyze the configured reference video and preserve transcript evidence and visual-frame evidence with source timestamps.');
  }
  if (lemoOpuscarStyle !== undefined) {
    lines.push(`- ${lemoOpuscarInstruction(lemoOpuscarStyle)}`);
  }
  lines.push(
    '- Keep the composition editable in Remotion Studio and preserve the caption size and no-progress-line rules from the brief and workspace instructions.',
    '- After implementation, run `npm run typecheck`, verify the preview when requested, and render and inspect the final MP4 only when the brief enables it.',
  );
  return lines.join('\n');
}

export function buildReferenceVideoAgentPrompt(
  config: ReferenceVideoPromptConfig,
  voiceProfiles: VoiceProfile[] = []
): string {
  const referenceValue =
    config.referenceSourceType === 'youtube'
      ? config.referenceUrl.trim()
      : config.referenceLocalPath.trim();
  const referenceEnabled = config.referenceEnabled;
  const youtubeId =
    config.referenceSourceType === 'youtube' ? extractYouTubeVideoId(referenceValue) : null;

  const languageMeta =
    CONTENT_LANGUAGES.find((l) => l.value === config.language) ?? CONTENT_LANGUAGES[0];

  const selectedAspects = REFERENCE_ASPECT_OPTIONS.filter((opt) =>
    config.referenceAspects.includes(opt.key)
  );

  const selectedVoiceProfile = voiceProfiles.find((p) => p.id === config.voiceProfileId);
  const compositionId = sanitizeCompositionId(config.compositionId, config.title || config.topic);
  const outputFileName =
    config.outputFileName.trim() || `out/${compositionId}.mp4`;

  const clampedCaptionSize = Math.min(80, Math.max(40, Math.round(config.captionFontSize || 60)));
  const bgmPercent = Math.round(Math.min(1, Math.max(0, config.bgmVolume)) * 100);

  const lines: string[] = [];

  lines.push(
    `Create a Remotion video in this workspace from the authoritative content and production settings below.`
  );
  lines.push('');

  // 1. Video Content
  lines.push('## 1. Authoritative Video Content');
  lines.push(`- **Content Source**: ${config.contentSourceMode === 'markdown' ? 'Imported Markdown' : 'Subject-driven LLM planning'}`);
  if (config.contentSourceMode === 'markdown' && config.markdownFileName.trim()) {
    lines.push(`- **Markdown Source**: ${config.markdownFileName.trim()}`);
  }
  if (config.sceneDrafts.length > 0) {
    lines.push(`- **Approved Scene Drafts**: ${config.sceneDrafts.length}`);
    config.sceneDrafts.forEach((scene, index) => {
      lines.push(`### Scene ${index + 1}: ${scene.title}`);
      lines.push(`Narration: ${scene.script || '(agent to write from the supplied visual intent)'}`);
      if (scene.visualIntent) lines.push(`Visual direction: ${scene.visualIntent}`);
      if (scene.illustratedBoard) lines.push(`Storyboard data: ${JSON.stringify(scene.illustratedBoard)}`);
    });
  } else {
    lines.push('- No fixed scene draft is attached; generate a storyboard from the subject and requirements below.');
  }
  lines.push('');

  // Optional reference video
  lines.push('## 2. Optional Reference Video');
  if (!referenceEnabled) {
    lines.push('- No reference video is configured. Use the selected visual theme and custom direction.');
  } else if (config.referenceSourceType === 'youtube') {
    lines.push(`- **Source Type**: YouTube Video`);
    lines.push(`- **Reference URL**: ${referenceValue || '(please provide YouTube URL)'}`);
    if (youtubeId) {
      lines.push(`- **YouTube Video ID**: \`${youtubeId}\``);
    }
  } else {
    lines.push(`- **Source Type**: Local Workspace Video`);
    lines.push(`- **Reference Path**: \`${referenceValue || '(please provide local video path)'}\``);
  }
  if (referenceEnabled && selectedAspects.length > 0) {
    lines.push(`- **Aspects to Emulate**:`);
    for (const aspect of selectedAspects) {
      lines.push(`  - ${aspect.promptText}`);
    }
  }
  if (referenceEnabled && config.referenceTimestamps.trim()) {
    lines.push(`- **Key Reference Timestamps**: ${config.referenceTimestamps.trim()}`);
  }
  if (referenceEnabled && config.referenceNotes.trim()) {
    lines.push(`- **Reference Notes**: ${config.referenceNotes.trim()}`);
  }
  if (referenceEnabled && config.useMcpAnalysis) {
    lines.push('');
    lines.push('### Required Reference Analysis Workflow');
    if (config.referenceSourceType === 'youtube') {
      lines.push(
        `- Use the \`remotion-video-tools\` MCP server (\`youtube_transcript\`) to retrieve the spoken content and pacing from the YouTube URL first (or inspect the shared browser tab if network access is restricted).`
      );
      lines.push(
        `- If a local copy of the reference video is available, use \`extract_video_frames\` and \`analyze_image\` to inspect slides, diagrams, layout, and typography.`
      );
    } else {
      lines.push(
        `- Use the \`remotion-video-tools\` MCP server (\`extract_video_frames\` and \`analyze_image\`) on \`${referenceValue || '<video-path>'}\` to capture and analyze its layout, diagrams, color palette, typography, and pacing.`
      );
    }
    lines.push(
      `- Preserve source timestamps and explicitly separate findings derived from transcript text vs. visual frame evidence.`
    );
  }
  lines.push('');

  // 3. Target Video Content
  lines.push('## 3. Target Training Video Content');
  lines.push(`- **Title**: ${config.title.trim() || '(infer from topic)'}`);
  lines.push(`- **Topic / Goal**: ${config.topic.trim() || '(describe the training topic)'}`);
  lines.push(`- **Target Audience**: ${config.audience.trim() || 'Technical learners'}`);
  lines.push(`- **Language**: ${languageMeta.label} (\`${languageMeta.value}\`)`);
  lines.push(`- **Chapters / Scenes**: ${config.sceneDrafts.length || Math.max(1, Math.round(config.chapterCount || 6))} chapters`);
  lines.push(`- **Pacing**: ${PACING_LABELS[config.pacing]}`);
  if (config.keyPoints.trim()) {
    lines.push(`- **Key Points / Must-Cover Content**:`);
    for (const point of config.keyPoints
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)) {
      lines.push(`  - ${point.replace(/^[-*•]\s*/, '')}`);
    }
  }
  if (config.sourceMediaPaths.trim()) {
    lines.push(`- **Local Demo Footage / Source Media to Include**:`);
    for (const item of config.sourceMediaPaths
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)) {
      lines.push(`  - \`${item}\``);
    }
  }
  lines.push('');

  // 4. Technical Format & Remotion Composition
  lines.push('## 4. Format & Remotion Composition Specs');
  lines.push(`- **Composition ID**: \`${compositionId}\` (register in \`src/remotion/Root.tsx\`)`);
  lines.push(`- **Duration**: ${Math.max(5, Math.round(config.durationSeconds || 300))} seconds (${Math.max(5, Math.round(config.durationSeconds || 300)) * config.fps} frames at ${config.fps} fps)`);
  lines.push(`- **Resolution**: ${config.width}×${config.height}`);
  lines.push(`- **Frame Rate**: ${config.fps} fps`);
  if (config.editableInputs.length > 0) {
    lines.push(`- **Studio-Editable Inputs**: ${config.editableInputs.join(', ')}`);
  }
  lines.push('');

  // 5. Visual Style & Captions
  lines.push('## 5. Visual Style & Captions');
  if (config.visualStyleMode === 'lemo-opuscar') {
    lines.push(`- **Lemo-Opuscar Style**: ${lemoOpuscarInstruction(config.lemoOpuscarStyle)}`);
  } else if (config.visualStyleMode === 'match-reference' && referenceEnabled) {
    lines.push(
      `- **Visual Direction**: Match the referenced video's visual language, color hierarchy, callout style, and layout density.`
    );
  } else if (config.visualStyleMode === 'theme-preset' || (config.visualStyleMode === 'match-reference' && !referenceEnabled)) {
    const theme = getVideoTheme(config.videoTheme);
    lines.push(`- **Theme Preset**: ${theme.name} (\`${theme.id}\`) — ${theme.description}`);
    if (theme.agentDirection) lines.push(`- **Art Direction**: ${theme.agentDirection}`);
  } else {
    lines.push(
      `- **Custom Visual Style**: ${config.customVisualStyle.trim() || 'Clean technical explainer'}`
    );
  }
  if (config.customVisualStyle.trim() && config.visualStyleMode !== 'custom') {
    lines.push(`- **Additional Visual Notes**: ${config.customVisualStyle.trim()}`);
  }
  lines.push(`- **Captions**: ${config.captionsEnabled ? 'Enabled' : 'Disabled'}`);
  if (config.captionsEnabled) {
    lines.push(
      `- **Caption Font Size**: ${clampedCaptionSize}px (at 1920×1080 baseline; scale proportionally for other resolutions, keep within 40–80px and reflow copy rather than shrinking below range)`
    );
    lines.push(
      `- **Caption Placement**: ${config.captionPosition === 'bottom-band' ? 'Dedicated dark bottom caption band' : 'Clean lower-third overlay'}`
    );
  }
  lines.push(
    `- **Mandatory Caption Rule**: NEVER render a running elapsed-time, cue, narration, karaoke, or progress line inside or directly beneath any caption/subtitle element.`
  );
  lines.push('');

  // 6. Narration & Background Music
  lines.push('## 6. Audio: Narration & Background Music');
  if (config.narrationMode === 'none') {
    lines.push(`- **Narration**: None (visual-only / silent narration)`);
  } else if (config.narrationMode === 'provided-audio') {
    lines.push(`- **Narration**: Use provided audio files referenced in source media`);
  } else {
    lines.push(`- **Narration Mode**: AI TTS`);
    lines.push(`- **TTS Engine**: ${PROVIDER_LABELS[config.ttsProvider]}`);
    if (selectedVoiceProfile) {
      lines.push(
        `- **Voice Profile**: "${selectedVoiceProfile.name}" (profileId: \`${selectedVoiceProfile.id}\`, fileName: \`${selectedVoiceProfile.fileName}\`, provider: \`${selectedVoiceProfile.provider || config.ttsProvider}\`)`
      );
    } else if (config.customVoiceName.trim()) {
      lines.push(`- **Voice Profile / Speaker**: ${config.customVoiceName.trim()}`);
    } else {
      lines.push(`- **Voice Profile**: Default voice for ${config.ttsProvider}`);
    }
    lines.push(`- **Speech Rate**: ${config.ttsSpeed.toFixed(2)}x`);
    lines.push(`- **Narration Tone**: ${TONE_LABELS[config.narrationTone]}`);
    if (config.sceneDrafts.length === 0 && config.narrationScript.trim()) {
      lines.push(`- **Provided Narration Script / Outline**:`);
      lines.push('```text');
      lines.push(config.narrationScript.trim());
      lines.push('```');
    }
  }

  if (config.bgmMode === 'none') {
    lines.push(`- **Background Music**: None`);
  } else {
    lines.push(
      `- **Background Music Track**: \`${config.bgmPath.trim() || 'public/music/danyvin-lofi-chill-638526.mp3'}\``
    );
    lines.push(`- **Background Music Volume**: ${bgmPercent}% (volume=${config.bgmVolume.toFixed(2)}, ducked cleanly under narration)`);
    lines.push(`- **Background Music Loop**: ${config.bgmLoop ? 'Yes (loop continuously)' : 'No'}`);
  }
  lines.push('');

  // 7. Deliverables & Verification
  lines.push('## 7. Deliverables & Verification');
  lines.push(`- Implement or update the Remotion composition \`${compositionId}\` following workspace Remotion best practices.`);
  lines.push(`- Run \`npm run typecheck\` and verify zero TypeScript errors.`);
  if (config.openStudioPreview) {
    lines.push(`- Open and verify the composition preview in Remotion Studio.`);
  }
  if (config.renderFinalMp4) {
    lines.push(`- Render the final MP4 to \`${outputFileName}\` and verify video/audio streams with \`ffprobe\`.`);
  } else {
    lines.push(`- Do not render the final MP4 yet; stop after Studio preview verification so I can review first.`);
  }

  if (config.extraInstructions.trim()) {
    lines.push('');
    lines.push('## 8. Additional Instructions');
    lines.push(config.extraInstructions.trim());
  }

  return lines.join('\n');
}
