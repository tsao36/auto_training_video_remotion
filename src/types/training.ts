import type { Caption } from '@remotion/captions';
import type { ChapterRoadmapEntry } from '../utils/chapterRoadmap';

export type TechDomain = 'debug-logic' | 'wifi' | 'bluetooth' | 'rf';

export type VisualTemplate =
  | 'title-hero'
  | 'chapter-divider'
  | 'architecture-flow'
  | 'signal-waveform'
  | 'protocol-timeline'
  | 'comparison-matrix'
  | 'debug-checklist'
  | 'packet-frame'
  | 'state-machine'
  | 'code-log'
  | 'kpi-metrics'
  | 'fault-tree'
  | 'packet-simulator'
  | 'ofdm-spectrum'
  | 'beamforming-array'
  | 'qam-constellation'
  | 'mlo-multilink'
  | 'rf-link-budget'
  | 'tradeoff-spectrum'
  | 'golden-quote'
  | 'element-composed'
  | 'summary-takeaways'
  | 'pptx-slide';

export type TtsProvider = 'openformosa' | 'ming-3.0' | 'omnivoice' | 'moss-tts' | 'browser-fallback';
export type Scene3dMode = 'procedural' | 'blender-models';

export const CONTENT_LANGUAGES = [
  {
    value: 'en-US',
    label: 'English',
    promptName: 'English',
    edgeVoice: 'en-US-JennyNeural',
    charsPerSecond: 14,
  },
  {
    value: 'ja-JP',
    label: '日本語（日本）',
    promptName: 'Japanese',
    edgeVoice: 'ja-JP-NanamiNeural',
    charsPerSecond: 7,
  },
  {
    value: 'ko-KR',
    label: '한국어（대한민국）',
    promptName: 'Korean',
    edgeVoice: 'ko-KR-SunHiNeural',
    charsPerSecond: 7,
  },
  {
    value: 'zh-TW',
    label: '繁體中文（台灣）',
    promptName: 'Traditional Chinese as used in Taiwan',
    edgeVoice: 'zh-TW-HsiaoChenNeural',
    charsPerSecond: 4,
  },
  {
    value: 'zh-CN',
    label: '简体中文（中国）',
    promptName: 'Simplified Chinese as used in mainland China',
    edgeVoice: 'zh-CN-XiaoxiaoNeural',
    charsPerSecond: 4,
  },
] as const;

export type ContentLanguage = (typeof CONTENT_LANGUAGES)[number]['value'];
export const DEFAULT_CONTENT_LANGUAGE: ContentLanguage = 'zh-TW';

export function getContentLanguage(language?: string) {
  return CONTENT_LANGUAGES.find((item) => item.value === language)
    || CONTENT_LANGUAGES.find((item) => item.value === DEFAULT_CONTENT_LANGUAGE)!;
}

export type MotionStyle = 'spring-snappy' | 'smooth-sweep' | 'step-reveal';

export type RemotionEffect =
  | 'signal-pulse'
  | 'glitch-alert'
  | 'cascade-reveal'
  | 'zoom-focus'
  | 'sweep-scan'
  | 'packet-traffic';

export type RemotionPrimitive = string;

export type LlmProvider = 'intel-gnai' | 'openai-compatible' | 'local';

export interface LlmConfig {
  provider?: LlmProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface TrainingBrief {
  audience: string;
  objective: string;
  sourceUrls: string[];
}

export interface ResearchSourceRecord {
  url: string;
  requestedUrl?: string;
  title: string;
  chars: number;
}

export interface DiagramNode {
  id: string;
  label: string;
  sublabel?: string;
  color?: string;
}

export interface ProtocolStep {
  actor: string;
  target: string;
  message: string;
  timing?: string;
}

export interface ComparisonRow {
  metric: string;
  optionA: string;
  optionB: string;
  highlight?: 'A' | 'B' | 'both';
}

export interface PacketField {
  name: string;
  bits: string;
  value?: string;
  description?: string;
  color?: string;
  highlight?: boolean;
}

export interface StateMachineNode {
  id: string;
  label: string;
  sublabel?: string;
  status?: 'normal' | 'active' | 'error' | 'success';
}

export interface StateMachineTransition {
  from: string;
  to: string;
  trigger: string;
  isErrorPath?: boolean;
}

export interface CodeLogLine {
  lineNo?: number;
  text: string;
  level?: 'normal' | 'highlight' | 'warn' | 'error' | 'success';
  annotation?: string;
}

export interface KpiMetricItem {
  label: string;
  value: string;
  delta?: string;
  target?: string;
  status?: 'good' | 'warn' | 'bad' | 'neutral';
}

export interface FaultTreeBranch {
  symptom: string;
  check: string;
  passAction: string;
  failRootCause: string;
  severity?: 'high' | 'medium' | 'low';
}

export interface PacketSimChannel {
  id: string;
  label: string;
  band: string;
  bandwidth?: string;
  color: string;
  interference?: boolean;
}

export interface PacketSimEvent {
  seq: number;
  channelId: string;
  direction: 'A->B' | 'B->A';
  label: string;
  sizeBytes?: number;
  status?: 'ok' | 'retry' | 'drop' | 'ack';
}

export interface OfdmRuBlock {
  label: string;
  tones: string;
  widthRatio: number;
  color: string;
  punctured?: boolean;
}

export interface MloLinkLane {
  band: string;
  channel: string;
  bandwidth: string;
  color: string;
  throughputMbps: number;
  mode?: 'STR' | 'EMLSR' | 'NSTR';
}

export interface RfLinkBudgetStage {
  label: string;
  deltaDb: number;
  note?: string;
  type: 'tx' | 'gain' | 'loss' | 'rx';
}

export interface TradeoffSpectrumData {
  lowLabel: string;
  lowValue: string;
  lowIssue: string;
  optimalLabel: string;
  optimalValue: string;
  optimalBenefit: string;
  highLabel: string;
  highValue: string;
  highIssue: string;
  unitHint?: string;
}

export interface GoldenQuoteData {
  eyebrow?: string;
  quote: string;
  highlightWords?: string[];
  subtext?: string;
}

export type MetaphorPresetId =
  | 'lock-and-key'
  | 'key-derivation'
  | 'highway-lanes'
  | 'envelope-handshake'
  | 'traffic-gate'
  | 'water-pipe-pressure'
  | 'shield-filter';

export type SvgMotionPrimitiveShape =
  | 'lock'
  | 'key'
  | 'shield'
  | 'envelope'
  | 'packet'
  | 'gate'
  | 'pipe'
  | 'node'
  | 'chip'
  | 'signal-wave'
  | 'badge'
  | 'arrow'
  | 'rect'
  | 'circle';

export interface SvgMotionObject {
  id: string;
  shape: SvgMotionPrimitiveShape;
  label?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  color?: string;
  anchors?: Record<string, { dx: number; dy: number }>;
}

export type SvgMotionAction =
  | 'enter'
  | 'move-to-anchor'
  | 'move-by'
  | 'rotate'
  | 'scale'
  | 'pulse'
  | 'unlock-lift'
  | 'color-shift';

export interface SvgMotionStep {
  target: string;
  action: SvgMotionAction;
  beat: 0 | 1 | 2;
  anchor?: string;
  dx?: number;
  dy?: number;
  deg?: number;
  scale?: number;
  toColor?: string;
  caption?: string;
}

export interface SvgMotionSpec {
  stageWidth?: number;
  stageHeight?: number;
  objects: SvgMotionObject[];
  steps: SvgMotionStep[];
  captionBeats?: [string, string?, string?];
}

export interface MetaphorSceneSpec {
  mode: 'preset' | 'custom';
  preset?: MetaphorPresetId;
  subjectLabel?: string;
  actorLabel?: string;
  outcomeLabel?: string;
  failureLabel?: string;
  outcome?: 'unlock' | 'reject' | 'flow' | 'compare';
  beatCaptions?: [string, string?, string?];
  svgMotionSpec?: SvgMotionSpec;
}

export interface Scene3dAsset {
  url: string;
  label?: string;
  targetSize?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  endPosition?: [number, number, number];
  endRotation?: [number, number, number];
}

export type Scene3dObjectShape = 'box' | 'sphere' | 'icosahedron' | 'cylinder';
export type Scene3dObjectKind =
  | 'router'
  | 'laptop'
  | 'person'
  | 'wall'
  | 'room'
  | 'signal'
  | 'transmitter'
  | 'receiver'
  | 'obstacle'
  | 'toy-car'
  | 'windmill'
  | 'magnifying-glass'
  | 'door'
  | 'light'
  | 'lock'
  | 'bed'
  | 'pet'
  | 'checkmark'
  | 'arrow-path'
  | 'switch'
  | 'device'
  | 'question-box'
  | 'face'
  | 'heart'
  | 'disc'
  | 'ball'
  | 'plant'
  | 'packet'
  | 'generic';
export type Scene3dCameraShot = 'wide' | 'medium' | 'close-up' | 'top' | 'orbit';
export type Scene3dLighting = 'softbox' | 'technical' | 'dramatic';
export type Scene3dEnvironment = 'dark-studio' | 'engineering-lab' | 'signal-space';

export interface Scene3dObject {
  id: string;
  label: string;
  kind?: Scene3dObjectKind;
  shape: Scene3dObjectShape;
  startPosition: [number, number, number];
  endPosition: [number, number, number];
  startRotation?: [number, number, number];
  endRotation?: [number, number, number];
  targetSize?: number;
}

export interface Scene3dShot {
  durationSeconds: number;
  camera: Scene3dCameraShot;
  action: string;
  focus?: string;
  cameraFrom?: [number, number, number];
  cameraTo?: [number, number, number];
  lookAt?: [number, number, number];
}

export interface Scene3dSpec {
  preset: 'wifi-ap-pc' | 'abstract-3d';
  visualMode?: 'concrete-3d' | 'abstract-remotion';
  concreteObjects?: string[];
  objectRelations?: string[];
  abstractOverlays?: string[];
  remotionElements?: string[];
  assets?: Scene3dAsset[];
  objects?: Scene3dObject[];
  labels?: string[];
  shots?: Scene3dShot[];
  environment?: Scene3dEnvironment;
  lighting?: Scene3dLighting;
}

export interface SceneReferenceImage {
  localUrl: string;
  title?: string;
  caption?: string;
  sourceUrl?: string;
  license?: string;
  attribution?: string;
  query?: string;
  sourceType?: 'online-auto' | 'user-upload';
  width?: number;
  height?: number;
  backgroundTone?: 'light' | 'dark';
}

export interface SceneDiagramData {
  nodes?: DiagramNode[];
  waveformFreqHz?: number;
  waveformChannels?: { label: string; color: string; type: 'clock' | 'data' | 'rf-sine' | 'ofdma' }[];
  protocolSteps?: ProtocolStep[];
  comparisonHeaders?: [string, string];
  comparisonRows?: ComparisonRow[];
  packetFields?: PacketField[];
  stateNodes?: StateMachineNode[];
  stateTransitions?: StateMachineTransition[];
  codeLanguage?: string;
  codeTitle?: string;
  tradeoffSpectrum?: TradeoffSpectrumData;
  goldenQuote?: GoldenQuoteData;
  codeLines?: CodeLogLine[];
  kpiMetrics?: KpiMetricItem[];
  faultRoot?: string;
  faultBranches?: FaultTreeBranch[];
  // Wireless-heavy template data
  simDeviceA?: { name: string; role: string; ipOrMac?: string };
  simDeviceB?: { name: string; role: string; ipOrMac?: string };
  simChannels?: PacketSimChannel[];
  simPackets?: PacketSimEvent[];
  ofdmBandwidthMhz?: number;
  ofdmRuBlocks?: OfdmRuBlock[];
  beamformingElements?: number;
  beamformingTargetAngleDeg?: number;
  beamformingTargetLabel?: string;
  qamOrder?: 16 | 64 | 256 | 1024;
  qamSnrDb?: number;
  qamEvmDb?: number;
  mloLinks?: MloLinkLane[];
  rfLinkStages?: RfLinkBudgetStage[];
  rfSensitivityDbm?: number;
  metaphorScene?: MetaphorSceneSpec;
  modelScene?: Scene3dSpec;
  referenceImage?: SceneReferenceImage;
  chapterNumber?: number;
  totalChapters?: number;
  chapterTitle?: string;
  chapterList?: ChapterRoadmapEntry[];
  courseDurationLabel?: string;
  courseAudienceLabel?: string;
  nextStepText?: string;
  badgeText?: string;
  highlightNodeIndex?: number;
  faultChannelIndex?: number;
  activeStepIndex?: number;
  visualCaption?: string;
}

export interface SceneTtsState {
  provider: TtsProvider;
  voiceId: string;
  speed: number;
  audioUrl?: string;
  status: 'idle' | 'generating' | 'ready' | 'error';
  actualDurationSec?: number;
  error?: string;
}

export interface SceneAnimationConfig {
  motionStyle: MotionStyle;
  effect?: RemotionEffect;
  accentColor: string;
  showSubtitles: boolean;
  showProgressHud: boolean;
}

export interface SentenceEffectCue {
  id: string;
  beatIndex: number;
  sentences: string[];
  startRatio: number;
  endRatio: number;
  effect: RemotionEffect;
  targetIndex?: number;
  rationale: string;
}

export interface PptxFill {
  type: 'solid' | 'gradient' | 'image' | 'none';
  color?: string;
  opacity?: number;
  gradientAngleDeg?: number;
  gradientStops?: { position: number; color: string }[];
  imageUrl?: string;
}

export interface PptxTextRun {
  text: string;
  fontSizePx?: number;
  fontFamily?: string;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
}

export interface PptxTextParagraph {
  align?: 'left' | 'center' | 'right' | 'justify';
  bullet?: string;
  level?: number;
  spaceBeforePx?: number;
  spaceAfterPx?: number;
  lineHeight?: number;
  runs: PptxTextRun[];
}

export interface PptxTableCell {
  textParagraphs: PptxTextParagraph[];
  fill?: PptxFill;
  borderColor?: string;
  borderWidthPx?: number;
  verticalAlign?: 'top' | 'middle' | 'bottom';
  colSpan?: number;
  rowSpan?: number;
  skip?: boolean;
}

export interface PptxElement {
  id: string;
  kind: 'shape' | 'image' | 'table' | 'connector';
  x: number;
  y: number;
  width: number;
  height: number;
  rotationDeg?: number;
  flipH?: boolean;
  flipV?: boolean;
  shapeType?: string;
  fill?: PptxFill;
  strokeColor?: string;
  strokeWidthPx?: number;
  strokeDash?: string;
  headArrow?: boolean;
  tailArrow?: boolean;
  imageUrl?: string;
  cropRect?: { left: number; top: number; right: number; bottom: number };
  paragraphs?: PptxTextParagraph[];
  verticalAlign?: 'top' | 'middle' | 'bottom';
  paddingPx?: { top: number; right: number; bottom: number; left: number };
  tableColWidths?: number[];
  tableRows?: { height: number; cells: PptxTableCell[] }[];
}

export interface PptxSlideData {
  slideNumber: number;
  slideWidthPx: number;
  slideHeightPx: number;
  background: PptxFill;
  elements: PptxElement[];
  title: string;
  bodyText: string;
  notes?: string;
}

export type ReviewStatus = 'pending' | 'approved' | 'changes-requested';

export interface ReviewDecision {
  status: ReviewStatus;
  comment?: string;
  reviewedAt?: string;
}

export interface SceneReviewState {
  script: ReviewDecision;
  storyboard: ReviewDecision;
  voice: ReviewDecision;
}

export interface TeachingBeat {
  id: string;
  kind: 'diagram' | 'photo' | 'footage' | 'question' | 'answer';
  label: string;
  cueId?: string;
  holdSeconds?: number;
  deviceId?: string;
  peerId?: string;
  linkState?: 'idle' | 'advertising' | 'connected';
  media?: {url: string; credit: string; license?: string; source?: string; evidence?: boolean; inSec?: number; outSec?: number; muted?: boolean; fit?: 'cover' | 'contain'};
}

export interface SceneSpec {
  endScreen?:string;
  beats?: TeachingBeat[];
  wirelessShot?: import('../../previews/scene2/Storybook').Shot;
  illustratedBoard?: import('../utils/illustratedBoard').IllustratedBoard;
  id: string;
  index: number;
  title: string;
  sceneRole?: 'cover-introduction' | 'learning-preview';
  subtitle: string;
  chapterTitle?: string;
  domain: TechDomain;
  template: VisualTemplate;
  durationSeconds: number;
  keyPoints: string[];
  script: string;
  visualDescription?: string;
  remotionPrimitives?: RemotionPrimitive[];
  diagramData?: SceneDiagramData;
  pptxSlide?: PptxSlideData;
  pptxNotes?: string;
  tts: SceneTtsState;
  animation: SceneAnimationConfig;
  review?: SceneReviewState;
  sentenceCues?: SentenceEffectCue[];
  captions?: Caption[];
}

export interface BackgroundMusicConfig {
  url: string;
  fileName: string;
  volume: number;
  loop: boolean;
  licenseNote?: string;
}

export interface TtsEngineConfig {
  defaultProvider: 'openformosa' | 'ming-3.0' | 'omnivoice' | 'moss-tts';
  openformosa: {
    baseUrl: string;
    apiKey: string;
    model: string;
    voice: string;
  };
  mingTts: {
    baseUrl: string;
    apiKey: string;
    model: string;
    speaker: string;
    style: string;
  };
  omniVoice?: {
    baseUrl: string;
    apiKey: string;
    model: string;
    voice: string;
  };
  mossTts?: {
    baseUrl: string;
    apiKey: string;
    model: string;
    voice: string;
  };
  customVoice?: {
    profileId?: string;
    fileName: string;
    name: string;
    durationSec?: number;
    provider?: 'openformosa' | 'ming-3.0' | 'omnivoice' | 'moss-tts';
    remoteVoiceId?: string;
  };
}

export type VoiceProfileProvider = 'openformosa' | 'ming-3.0' | 'omnivoice' | 'moss-tts';
export type VoiceProfileTrainingStatus = 'untrained' | 'trained' | 'reference-only' | 'failed';

export interface VoiceProfile {
  id: string;
  name: string;
  fileName: string;
  durationSec?: number;
  createdAt: string;
  provider?: VoiceProfileProvider;
  model?: string;
  trainingStatus?: VoiceProfileTrainingStatus;
  remoteVoiceId?: string;
  trainedAt?: string;
  trainingNote?: string;
  referenceText?: string;
}

export interface VideoCaptionStyle {
  fontSize: number;
  fontWeight: 400 | 500 | 600 | 700 | 800;
  bottomOffset: number;
  maxWidth: number;
  backgroundOpacity: number;
}

export const DEFAULT_VIDEO_CAPTION_STYLE: VideoCaptionStyle = {
  fontSize: 60,
  fontWeight: 700,
  bottomOffset: 20,
  maxWidth: 1560,
  backgroundOpacity: 0.9,
};

export type VideoThemeId = 'amber-explainer' | 'blueprint' | 'chalkboard' | 'swiss-motion' | 'neon-tubes' | 'iso-daylight';

export interface ProductionReviewState {
  brief: ReviewDecision;
  final: ReviewDecision;
}

export interface TrainingProject {
  episode?: import('../utils/episode').Episode;
  illustratedReview?: {audience:string; approvedRevision?:string; stageModels?:import('../utils/illustratedStages').StageModels; events?:import('../utils/illustratedStages').StageEvent[]};
  id: string;
  title: string;
  subtitle: string;
  language?: ContentLanguage;
  topic?: string;
  odmMode?: boolean;
  scene3dMode?: Scene3dMode;
  brief?: TrainingBrief;
  domain: TechDomain;
  targetDurationSeconds: number;
  fps: number; // 30
  width: number; // 1920
  height: number; // 1080
  sourceType: 'topic-llm' | 'pptx' | 'pdf' | 'research-text';
  sourceFileName?: string;
  rawSourceText: string;
  researchSources?: ResearchSourceRecord[];
  backgroundMusic?: BackgroundMusicConfig;
  captionStyle?: Partial<VideoCaptionStyle>;
  videoTheme?: VideoThemeId;
  technicalTermsWhitelist?: {
    terms: string[];
    generatedAt?: string;
    reviewedAt?: string;
  };
  productionReview?: ProductionReviewState;
  llmConfig?: LlmConfig;
  ttsConfig: TtsEngineConfig;
  // When true, TTS is not auto-generated on open; the user starts it after reviewing the script.
  ttsDeferred?: boolean;
  colorScheme?: {
    preset: 'domain' | 'champagne' | 'blueprint' | 'sage' | 'coral' | 'mono' | 'custom';
    primary: string;
    secondary: string;
    surface: string;
    palette?: string[];
  };
  aiGenerationStages?: {
    input: {
      topic: string;
      rawText: string;
      sourceType: TrainingProject['sourceType'];
      sourceFileName?: string;
      odmMode?: boolean;
      scene3dMode?: Scene3dMode;
      language?: ContentLanguage;
      targetDurationSeconds?: number;
      fps?: number;
      width?: number;
      height?: number;
    };
    source: {
      topic: string;
      rawText: string;
      pptxSlideCount?: number;
      usedSources?: Array<{ kind: 'topic' | 'research' | 'pptx' | 'pdf'; label: string; chars: number }>;
      logicNotes?: string[];
    };
    outline: { title: string; subtitle: string; domain: TechDomain; scenes: Array<Partial<SceneSpec>> };
    remotionJson: { json: string };
  };
  scenes: SceneSpec[];
}

export interface SceneVisualQaResult {
  sceneIndex: number;
  sceneId: string;
  title: string;
  snapshotUrl: string;
  visualDescription: string;
  model?: string;
  score: number | null;
  passed: boolean;
  summary: string;
  mismatches: string[];
}

export interface VisualQaResult {
  passed: boolean;
  checkedScenes: number;
  matchedScenes: number;
  summary: string;
  scenes: SceneVisualQaResult[];
}

export interface MediaQaResult {
  audioExpected: boolean;
  audioStream: boolean;
  maxVolumeDb: number | null;
  visualQa?: VisualQaResult;
  passed: boolean;
  summary: string;
}

export type QualityIssueLevel = 'error' | 'warning' | 'info';

export interface QualityIssue {
  level: QualityIssueLevel;
  code: string;
  message: string;
  sceneIndex?: number;
  sceneId?: string;
}

export interface QualityReport {
  passed: boolean;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  issues: QualityIssue[];
}

export interface ScenePreviewStill {
  sceneIndex: number;
  sceneId: string;
  title: string;
  frame: number;
  imageUrl: string;
}

export interface RenderedVideoRecord {
  jobId: string;
  outputUrl: string;
  renderedAt: string;
  durationSeconds: number;
  sceneCount: number;
  isPreview?: boolean;
  previewSceneIndex?: number;
  mediaQa?: MediaQaResult;
}

export interface SavedProjectSummary {
  id: string;
  title: string;
  subtitle: string;
  domain: TechDomain;
  sceneCount: number;
  totalDurationSeconds: number;
  updatedAt: string;
  latestVideoUrl?: string;
  latestRenderedAt?: string;
  renders: RenderedVideoRecord[];
}

export interface SavedProjectRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  renders: RenderedVideoRecord[];
  project: TrainingProject;
}

export const TARGET_VIDEO_DURATION_SECONDS = 600; // 10 minutes
export const VIDEO_FPS = 30;
export const TARGET_TOTAL_FRAMES = TARGET_VIDEO_DURATION_SECONDS * VIDEO_FPS; // 18,000 frames

export const DOMAIN_META: Record<
  TechDomain,
  {
    label: string;
    shortLabel: string;
    accentColor: string;
    secondaryColor: string;
    description: string;
    badge: string;
  }
> = {
  'debug-logic': {
    label: 'Debug Common Logic (PC/Laptop)',
    shortLabel: 'Debug Logic',
    accentColor: '#00C2FF',
    secondaryColor: '#0071C5',
    description: 'EC/BIOS POST 時序、Power Rail 異常排查、PCIe/I2C/SPI 邏輯分析與 Root-Cause 決策樹',
    badge: 'PC DEBUG & BRING-UP',
  },
  wifi: {
    label: 'Wi-Fi Technology (802.11ax/be)',
    shortLabel: 'Wi-Fi Tech',
    accentColor: '#38BDF8',
    secondaryColor: '#0284C7',
    description: '筆電 CNVi / M.2 PCIe 無線架構、Wi-Fi 6E/7 OFDMA、320MHz 頻寬、MLO 多鏈路與天線隔離',
    badge: 'WI-FI 6E / 7 ARCHITECTURE',
  },
  bluetooth: {
    label: 'Bluetooth Technology (Classic / BLE)',
    shortLabel: 'Bluetooth',
    accentColor: '#60A5FA',
    secondaryColor: '#2563EB',
    description: 'BT Classic 與 BLE / LE Audio 協定棧、HCI UART/USB 傳輸、2.4GHz Wi-Fi/BT 共存機制',
    badge: 'BLUETOOTH & COEXISTENCE',
  },
  rf: {
    label: 'Radio Frequency (RF) Engineering',
    shortLabel: 'RF Tech',
    accentColor: '#A78BFA',
    secondaryColor: '#7C3AED',
    description: '筆電金屬機殼天線調諧、S11/S21 參數量測、USB3/DDR EMI 去敏化 (Desense) 與 SAR 法規測試',
    badge: 'RF & ANTENNA SYSTEM',
  },
};

export const TEMPLATE_LABELS: Record<VisualTemplate, string> = {
  'title-hero': '課程封面頁 (Cover Page)',
  'chapter-divider': '章節過場頁 (Chapter Transition)',
  'architecture-flow': '系統架構動態流',
  'signal-waveform': '訊號波形與時序',
  'protocol-timeline': '協定互動時間軸',
  'comparison-matrix': '技術規格對照表',
  'debug-checklist': '除錯決策檢查表',
  'packet-frame': '封包 / 訊框欄位拆解',
  'state-machine': '狀態機轉移圖',
  'code-log': '程式碼 / CLI / Log 判讀',
  'kpi-metrics': '關鍵效能指標卡',
  'fault-tree': '根因排查決策樹',
  'packet-simulator': '無線封包多通道模擬器 (A→B)',
  'ofdm-spectrum': 'OFDM 頻譜與副載波分配',
  'beamforming-array': '相控陣列與波束成形 (Beamforming)',
  'qam-constellation': 'QAM 星座圖與 EVM / SNR 干擾',
  'tradeoff-spectrum': '極端值對比與甜蜜點光譜 (Sweet Spot)',
  'golden-quote': '全畫面金句定錨頁 (Golden Rule)',
  'mlo-multilink': 'Wi-Fi 7 MLO 多鏈路聚合時序',
  'rf-link-budget': 'RF 鏈路預算與 SNR 餘裕儀表',
  'element-composed': 'AI 元素自由組合 (Element Composed)',
  'summary-takeaways': '重點總結與實作',
  'pptx-slide': 'PowerPoint 原版投影片',
};

export const EFFECT_LABELS: Record<RemotionEffect, string> = {
  'signal-pulse': '訊號脈衝傳輸 (Signal Pulse)',
  'glitch-alert': '異常抖動/雜訊警示 (Glitch Alert)',
  'cascade-reveal': '逐級時序推進 (Cascade Reveal)',
  'zoom-focus': '關鍵節點聚焦 (Zoom Focus)',
  'sweep-scan': '掃描線檢測 (Sweep Scan)',
  'packet-traffic': '網路模擬器封包流 (Packet Traffic A→B)',
};
