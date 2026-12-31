import {projectFrames,sceneTimeline} from '../src/utils/teachingTimeline';
import {illustratedRevision} from '../src/utils/illustratedReview';
import cors from 'cors';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import JSZip from 'jszip';
import { bundle } from '@remotion/bundler';
import { makeCancelSignal, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { parseSrt } from '@remotion/captions';
import { getAudioDurationSec } from './audioDuration';
import {
  compareSceneSnapshotWithLlm,
  generateVideoPlanWithLlm,
  generateIllustratedPlan,
  planEpisode,
  getEnvLlmStatus,
  isChildAudience,
  regenerateSceneWithLlm,
  resolveLlmConfig,
  reviewProjectMetaphorsWithLlm,
} from './llmGenerator';
import {episodeIssues} from '../src/utils/episode';
import { generateImage } from './imageGeneration';
import {
  cancelModlyRun,
  getModlyRunStatus,
  getModlyStatus,
  importModlyRunAsGlb,
  startModlyApi,
  startModlyImageTo3D,
} from './modlyService';
import { loadLocalEnv } from './loadEnv';
import { combineMediaQa, inspectRenderedMedia, inspectSceneVisuals } from './mediaQa';
import { edgeSentenceCaptions, generateAlignedCaptions } from './captionAlignment';
import { parsePptxBuffer } from './pptxParser';
import { enrichScenesWithOnlineImages } from './onlineImageSearch';
import { resolveRevealTarget, revealInFileExplorer } from './revealFile';
import { researchSource } from './sourceResearch';
import { importProjectPackage } from './projectImport';
import { resolveRemotionBrowserExecutable } from './remotionBrowser';
import { applyRenderProgress } from './renderState';
import {
  cancelRemotionCreateJob,
  createRemotionCreateJob,
  getRemotionCreateJob,
  readRemotionCreatePrompt,
} from './remotionCreateJobs';
import { createReferenceVideoHandoff } from './referenceVideoHandoff';
import { ensurePoppingTechnicalTermsPrimitive, generateCaptionsFromScript } from '../src/utils/captions';
import {
  alignMetaphorWithScript,
  buildScriptAnchoredMetaphor,
  hasEverydayMetaphor,
  sanitizeMetaphorScene,
} from '../src/utils/metaphorInference';
import { evaluateProjectQuality } from '../src/utils/qualityLinter';
import { splitScriptIntoSentences } from '../src/utils/sentenceEffects';
import {
  DEFAULT_CONTENT_LANGUAGE,
  getContentLanguage,
  LlmConfig,
  MediaQaResult,
  RenderedVideoRecord,
  SavedProjectRecord,
  SavedProjectSummary,
  ScenePreviewStill,
  SceneSpec,
  TrainingProject,
  VIDEO_FPS,
  VoiceProfile,
  VoiceProfileProvider,
} from '../src/types/training';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const loadedEnvFiles = loadLocalEnv(ROOT_DIR);
if (loadedEnvFiles.length > 0) {
  console.log(`[env] Loaded ${loadedEnvFiles.join(', ')}`);
}
const AUDIO_DIR = path.join(ROOT_DIR, 'public', 'audio');
const MUSIC_DIR = path.join(ROOT_DIR, 'public', 'music');
const BGMUSIC_DIR = path.join(ROOT_DIR, 'bgmusic');
const PPTX_MEDIA_DIR = path.join(ROOT_DIR, 'public', 'pptx-media');
const REFERENCE_IMAGES_DIR = path.join(ROOT_DIR, 'public', 'reference-images');
const REFERENCE_VIDEOS_DIR = path.join(ROOT_DIR, 'public', 'reference-videos');
const IMPORTED_MEDIA_DIR = path.join(ROOT_DIR, 'public', 'imported');
const CHARACTERS_DIR = path.join(ROOT_DIR, 'public', 'characters');
const OUTPUT_DIR = path.join(ROOT_DIR, 'output');

const COMMERCIAL_SAFE_SKETCHFAB_LICENSES = new Set(['cc0', 'by', 'by-sa']);

function sketchfabLicenseSlug(details: any): string {
  return String(details?.license?.slug || '').trim().toLowerCase();
}

function assertCommercialSafeSketchfabLicense(details: any): void {
  const slug = sketchfabLicenseSlug(details);
  if (slug && !COMMERCIAL_SAFE_SKETCHFAB_LICENSES.has(slug)) {
    throw new Error(`Sketchfab 授權不適合商業用途自動匯入：${details?.license?.label || slug}`);
  }
}

function writeSketchfabManifest(filePath: string, details: any, uid: string, format: 'glb' | 'gltf', modelUrl: string): void {
  const manifestPath = `${filePath}.${format}.attribution.json`;
  fs.writeFileSync(manifestPath, JSON.stringify({
    uid,
    name: details.name,
    creator: details.user?.displayName || details.user?.username || 'Unknown',
    creatorUsername: details.user?.username || null,
    license: details.license?.label || details.license?.fullName || details.license?.slug || 'Unknown',
    licenseSlug: sketchfabLicenseSlug(details) || null,
    licenseUrl: details.license?.url || null,
    modelUrl: `https://sketchfab.com/3d-models/${details.uid || uid}`,
    source: 'Sketchfab',
    format,
    localUrl: modelUrl,
    importedAt: new Date().toISOString(),
  }, null, 2));
}
const PREVIEW_STILLS_DIR = path.join(OUTPUT_DIR, 'previews');
const PROJECTS_DIR = path.join(ROOT_DIR, 'projects');
const REMOTION_CREATE_JOBS_DIR = path.join(ROOT_DIR, 'output', 'remotion-create-jobs');
// Not served statically: voice samples are private reference recordings.
const VOICE_SAMPLES_DIR = path.join(ROOT_DIR, 'voice-samples');
const VOICE_SAMPLE_FILE_RE = /^[a-f0-9]{16}\.(wav|mp3|m4a|ogg|webm)$/;

fs.mkdirSync(VOICE_SAMPLES_DIR, { recursive: true });
fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(MUSIC_DIR, { recursive: true });
fs.mkdirSync(PPTX_MEDIA_DIR, { recursive: true });
fs.mkdirSync(REFERENCE_IMAGES_DIR, { recursive: true });
fs.mkdirSync(REFERENCE_VIDEOS_DIR, { recursive: true });
fs.mkdirSync(IMPORTED_MEDIA_DIR, { recursive: true });
fs.mkdirSync(CHARACTERS_DIR, { recursive: true });
fs.mkdirSync(OUTPUT_DIR, { recursive: true });
fs.mkdirSync(PREVIEW_STILLS_DIR, { recursive: true });
fs.mkdirSync(PROJECTS_DIR, { recursive: true });
fs.mkdirSync(REMOTION_CREATE_JOBS_DIR, { recursive: true });

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use('/audio', express.static(AUDIO_DIR));
app.use('/music', express.static(MUSIC_DIR));
app.use('/pptx-media', express.static(PPTX_MEDIA_DIR));
app.use('/reference-images', express.static(REFERENCE_IMAGES_DIR));
app.use('/reference-videos', express.static(REFERENCE_VIDEOS_DIR));
app.use('/imported', express.static(IMPORTED_MEDIA_DIR));
app.use('/characters', express.static(CHARACTERS_DIR));
app.use('/output', express.static(OUTPUT_DIR));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });
const packageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 250 * 1024 * 1024 } });

interface RenderJob {
  id: string;
  status: 'bundling' | 'rendering' | 'qa' | 'done' | 'error';
  progress: number;
  outputUrl?: string;
  mediaQa?: MediaQaResult;
  error?: string;
  cancel?: () => void;
  cancelled?: boolean;
}

interface PreviewStillsJob {
  id: string;
  status: 'bundling' | 'rendering' | 'done' | 'error';
  progress: number;
  totalScenes: number;
  completedScenes: number;
  stills: ScenePreviewStill[];
  error?: string;
}

const renderJobs = new Map<string, RenderJob>();
const statusDir = path.join(PROJECTS_DIR, '.episode-cache', 'renders');
function saveRenderStatus(id: string, job: RenderJob) {
  renderJobs.set(id, job);
  try {
    fs.mkdirSync(statusDir, { recursive: true });
    const temp = path.join(statusDir, id + '.tmp');
    fs.writeFileSync(temp, JSON.stringify(job));
    fs.renameSync(temp, path.join(statusDir, id + '.json'));
  } catch (error) {
    console.warn('Unable to checkpoint render status', error);
  }
}
function readRenderStatus(id: string): RenderJob | undefined {
  if (renderJobs.has(id)) return renderJobs.get(id);
  if (!/^render-\d+$/.test(id)) return;
  try {
    const job = JSON.parse(fs.readFileSync(path.join(statusDir, id + '.json'), 'utf8')) as RenderJob;
    if (job.status === 'done' || job.status === 'error') return job;
    return { ...job, status: 'error', error: '伺服器已重新啟動。已保存專案與配音，請重新輸出 MP4。' };
  } catch {
    return;
  }
}
const previewStillsJobs = new Map<string, PreviewStillsJob>();
const MAX_CONCURRENT_RENDERS = Math.max(1, Number(process.env.REMOTION_MAX_CONCURRENT_RENDERS) || 2);
const REMOTION_RENDER_TOKEN = process.env.REMOTION_RENDER_TOKEN?.trim() || '';
const REMOTION_ENTRY = path.join(ROOT_DIR, 'src', 'remotion', 'index.ts');
const REMOTION_BROWSER_EXECUTABLE = resolveRemotionBrowserExecutable({
  override: process.env.REMOTION_BROWSER_EXECUTABLE,
});
let remotionBundlePromise: Promise<string> | null = null;

function getRemotionBundle(): Promise<string> {
  if (!remotionBundlePromise) {
    remotionBundlePromise = bundle({
      entryPoint: REMOTION_ENTRY,
      webpackOverride: (config) => ({
        ...config,
        resolve: {
          ...config.resolve,
          alias: {
            ...config.resolve?.alias,
            '@': path.join(ROOT_DIR, 'src'),
          },
        },
      }),
    }).catch((error) => {
      remotionBundlePromise = null;
      throw error;
    });
  }
  return remotionBundlePromise;
}

function isRenderAuthorized(req: express.Request): boolean {
  if (!REMOTION_RENDER_TOKEN) return true;
  return req.headers['x-remotion-token'] === REMOTION_RENDER_TOKEN;
}

function activeRenderCount(): number {
  return [...renderJobs.values()].filter((job) =>
    job.status === 'bundling' || job.status === 'rendering' || job.status === 'qa'
  ).length;
}

function createSilentOrToneWav(durationSec: number, filepath: string) {
  const sampleRate = 22050;
  const numSamples = Math.max(sampleRate, Math.round(durationSec * sampleRate));
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Subtle soft chime at start of scene (0.25s) followed by clean silence
  const chimeSamples = Math.min(numSamples, Math.round(0.25 * sampleRate));
  for (let i = 0; i < chimeSamples; i++) {
    const env = Math.sin((i / chimeSamples) * Math.PI);
    const val = Math.sin((2 * Math.PI * 528 * i) / sampleRate) * 0.08 * env;
    buffer.writeInt16LE(Math.round(val * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filepath, buffer);
}

app.get('/api/palette/random', async (_req, res) => {
  try {
    const limit = 24;
    const offset = Math.floor(Math.random() * 24);
    const upstream = await fetch(`https://www.colorpalettegenerator.ai/api/v1/palettes/recent?offset=${offset}&limit=${limit}`, {
      signal: AbortSignal.timeout(15_000),
      headers: { Accept: 'application/json' },
    });

    if (!upstream.ok) {
      res.status(upstream.status).json({ error: `Color Palette API 回應 ${upstream.status}` });
      return;
    }

    const payload = await upstream.json() as {
      data?: Array<{ name?: string; colors?: Record<string, { hex?: string }> }>;
    };
    const brands = payload.data || [];
    if (brands.length === 0) {
      res.status(502).json({ error: 'Color Palette API 未回傳品牌資料' });
      return;
    }

    const brand = brands[Math.floor(Math.random() * brands.length)];
    const roles = ['primary', 'secondary', 'accent', 'background', 'textPrimary'];
    const colors = roles
      .map((role) => brand.colors?.[role]?.hex)
      .filter((color): color is string => typeof color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(color));

    const unique = [...new Set(colors)].slice(0, 5);
    if (unique.length < 2) {
      res.status(502).json({ error: 'API 回傳的配色不足' });
      return;
    }

    while (unique.length < 5) {
      unique.push(unique[unique.length % 2 === 0 ? 0 : 1] || unique[0]);
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({ name: brand.name || 'Random brand palette', colors: unique.slice(0, 5), source: 'colorpalettegenerator.ai' });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : '無法連線至 Color Palette API' });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'remotion-tech-training-api' });
});

function sanitizeProjectId(id: string): string {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function getProjectFilePath(id: string): string {
  const safeId = sanitizeProjectId(id);
  if (!safeId) throw new Error('無效的專案 ID');
  return path.join(PROJECTS_DIR, `${safeId}.json`);
}

function readSavedProject(id: string): SavedProjectRecord | null {
  const filePath = getProjectFilePath(id);
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf-8');
  const record = JSON.parse(raw) as SavedProjectRecord;
  return {
    ...record,
    project: normalizeProjectPresentation(record.project),
  };
}

function normalizeProjectPresentation(project: TrainingProject): TrainingProject {
  const childAudience = isChildAudience(project.brief?.audience);
  const normalizeScenes = <T extends Partial<SceneSpec>>(scenes: T[] = []): T[] =>
    scenes.map((scene) => {
      if (!scene.script) return scene;
      const configuredDuration = Number(scene.durationSeconds) || 0;
      const ttsDuration = Number(scene.tts?.actualDurationSec) || 0;
      const durationSeconds = ttsDuration > 0 ? ttsDuration : configuredDuration;
      let normalizedScene: T = {
        ...scene,
        captions: !scene.captions?.length && durationSeconds > 0
          ? generateCaptionsFromScript(scene.script, durationSeconds)
          : scene.captions,
        remotionPrimitives: ensurePoppingTechnicalTermsPrimitive(
          scene.script,
          scene.remotionPrimitives
        ),
      };
      const keepsIntentionalLayout =
        scene.template === 'title-hero' ||
        scene.template === 'chapter-divider' ||
        scene.template === 'golden-quote' ||
        scene.template === 'summary-takeaways' ||
        scene.template === 'pptx-slide';
      if (childAudience && !keepsIntentionalLayout && hasEverydayMetaphor(scene.script)) {
        const existingMetaphor = sanitizeMetaphorScene(scene.diagramData?.metaphorScene);
        const metaphor = existingMetaphor
          ? alignMetaphorWithScript(existingMetaphor, scene.script, scene.title, scene.keyPoints)
          : buildScriptAnchoredMetaphor(scene.script, scene.title, scene.keyPoints);
        if (metaphor) {
          normalizedScene = {
            ...normalizedScene,
            template: 'element-composed',
            diagramData: {
              ...(scene.diagramData || {}),
              metaphorScene: metaphor,
            },
          };
        }
      }
      return normalizedScene;
    });

  const stages = project.aiGenerationStages;
  let remotionJson = stages?.remotionJson;
  if (remotionJson?.json) {
    try {
      const parsed = JSON.parse(remotionJson.json) as { scenes?: Array<Partial<SceneSpec>> };
      remotionJson = {
        ...remotionJson,
        json: JSON.stringify({ ...parsed, scenes: normalizeScenes(parsed.scenes) }, null, 2),
      };
    } catch {
      remotionJson = stages?.remotionJson;
    }
  }

  return {
    ...project,
    scenes: normalizeScenes(project.scenes) as SceneSpec[],
    aiGenerationStages: stages
      ? {
          ...stages,
          outline: {
            ...stages.outline,
            scenes: normalizeScenes(stages.outline.scenes),
          },
          remotionJson: remotionJson || stages.remotionJson,
        }
      : undefined,
  };
}

function writeSavedProject(project: TrainingProject, newRender?: RenderedVideoRecord): SavedProjectRecord {
  const safeId = sanitizeProjectId(project.id);
  if (!safeId) throw new Error('無效的專案 ID');
  const normalizedProject = normalizeProjectPresentation(project);
  const existing = readSavedProject(safeId);
  const now = new Date().toISOString();

  // Strip sensitive API keys if any? Keep structure consistent with existing project files.
  const renders = existing?.renders ? [...existing.renders] : [];
  if (newRender) {
    renders.unshift(newRender);
  }

  const record: SavedProjectRecord = {
    id: safeId,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    renders,
    project: {
      ...normalizedProject,
      id: safeId,
    },
  };

  const projectPath = getProjectFilePath(safeId);
  const tempPath = `${projectPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(tempPath, JSON.stringify(record, null, 2), 'utf-8');
    fs.renameSync(tempPath, projectPath);
  } catch (error) {
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    throw error;
  }
  return record;
}

function toProjectSummary(record: SavedProjectRecord): SavedProjectSummary {
  const scenes = record.project.scenes || [];
  const totalDurationSeconds = projectFrames(scenes,record.project.fps||30)/(record.project.fps||30);
  const renders = record.renders || [];
  const latestFullRender = renders.find((r) => !r.isPreview) || renders[0];

  return {
    id: record.id,
    title: record.project.title || '未命名專案',
    subtitle: record.project.subtitle || '',
    domain: record.project.domain || 'debug-logic',
    sceneCount: scenes.length,
    totalDurationSeconds,
    updatedAt: record.updatedAt,
    latestVideoUrl: latestFullRender?.outputUrl,
    latestRenderedAt: latestFullRender?.renderedAt,
    renders,
  };
}

app.get('/api/projects', (_req, res) => {
  try {
    const files = fs.readdirSync(PROJECTS_DIR).filter((f) => f.endsWith('.json'));
    const summaries: SavedProjectSummary[] = [];
    for (const file of files) {
      try {
        const raw = fs.readFileSync(path.join(PROJECTS_DIR, file), 'utf-8');
        const record = JSON.parse(raw) as SavedProjectRecord;
        if (record?.id && record?.project) {
          summaries.push(toProjectSummary(record));
        }
      } catch (err) {
        console.warn(`Failed to parse project file ${file}:`, err);
      }
    }
    summaries.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    res.json({ projects: summaries });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : '無法讀取專案列表' });
  }
});

app.get('/api/projects/:id', (req, res) => {
  try {
    const record = readSavedProject(req.params.id);
    if (!record) {
      res.status(404).json({ error: '找不到指定的專案' });
      return;
    }
    res.json({ record });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : '讀取專案失敗' });
  }
});

app.post('/api/projects/import', packageUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Choose a project ZIP package to import.' });
      return;
    }
    const imported = await importProjectPackage({ buffer: req.file.buffer, importedMediaDir: IMPORTED_MEDIA_DIR });
    const record = writeSavedProject(imported.project);
    res.json({ record, summary: toProjectSummary(record), assetCount: imported.assetCount });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Project package import failed.' });
  }
});

app.post('/api/projects', (req, res) => {
  try {
    const body = req.body as { project?: TrainingProject } | TrainingProject;
    const project = 'project' in body && body.project ? body.project : (body as TrainingProject);
    if (!project?.id || !Array.isArray(project.scenes)) {
      res.status(400).json({ error: '缺少有效的專案資料' });
      return;
    }
    const record = writeSavedProject(project);
    res.json({ record, summary: toProjectSummary(record) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : '儲存專案失敗' });
  }
});

app.post('/api/reference-video/handoffs', (req, res) => {
  try {
    const handoff = createReferenceVideoHandoff(req.body, ROOT_DIR);
    res.status(201).json({ handoff });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : '建立 Agent 交接檔失敗' });
  }
});

app.post('/api/remotion-create/jobs', (req, res) => {
  try {
    const job = createRemotionCreateJob(req.body, REMOTION_CREATE_JOBS_DIR);
    res.status(202).json({
      job,
      prompt: readRemotionCreatePrompt(job.id, REMOTION_CREATE_JOBS_DIR),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : '建立 Remotion Create 任務失敗' });
  }
});

app.get('/api/remotion-create/jobs/:id', (req, res) => {
  const job = getRemotionCreateJob(req.params.id, REMOTION_CREATE_JOBS_DIR);
  if (!job) {
    res.status(404).json({ error: '找不到 Remotion Create 任務' });
    return;
  }
  res.json({ job });
});

app.get('/api/remotion-create/jobs/:id/prompt', (req, res) => {
  const prompt = readRemotionCreatePrompt(req.params.id, REMOTION_CREATE_JOBS_DIR);
  if (!prompt) {
    res.status(404).json({ error: '找不到 Remotion Create 提示' });
    return;
  }
  res.type('text/markdown').send(prompt);
});

app.post('/api/remotion-create/jobs/:id/cancel', (req, res) => {
  const job = cancelRemotionCreateJob(req.params.id, REMOTION_CREATE_JOBS_DIR);
  if (!job) {
    res.status(404).json({ error: '找不到 Remotion Create 任務' });
    return;
  }
  res.json({ job });
});

app.delete('/api/projects/:id', (req, res) => {
  try {
    const filePath = getProjectFilePath(req.params.id);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: '找不到指定的專案' });
      return;
    }
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        fs.unlinkSync(filePath);
        lastError = undefined;
        break;
      } catch (err) {
        lastError = err;
        const code = (err as NodeJS.ErrnoException).code;
        if (code !== 'EBUSY' && code !== 'EPERM' && code !== 'EACCES') throw err;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 80);
      }
    }
    if (lastError) throw lastError;
    const importedMediaPath = path.join(IMPORTED_MEDIA_DIR, sanitizeProjectId(req.params.id) || '');
    if (importedMediaPath.startsWith(IMPORTED_MEDIA_DIR + path.sep)) {
      fs.rmSync(importedMediaPath, { recursive: true, force: true });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : '刪除專案失敗' });
  }
});

app.post('/api/files/reveal', (req, res) => {
  try {
    const body = req.body as {
      kind?: 'output' | 'project';
      outputUrl?: string;
      projectId?: string;
    };
    if (body?.kind !== 'output' && body?.kind !== 'project') {
      res.status(400).json({ error: '缺少有效的檔案類型 (output 或 project)' });
      return;
    }
    const target = resolveRevealTarget({
      kind: body.kind,
      outputUrl: body.outputUrl,
      projectId: body.projectId,
      outputDir: OUTPUT_DIR,
      projectsDir: PROJECTS_DIR,
    });
    if (!fs.existsSync(target.filePath)) {
      res.status(404).json({ error: `找不到實際檔案：${target.fileName}` });
      return;
    }
    revealInFileExplorer(target.filePath);
    res.json({ ok: true, filePath: target.filePath, fileName: target.fileName });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : '無法開啟檔案總管' });
  }
});

// Check whether server-side .env / environment already provides GNAI_TOKEN (never returns the token itself)
app.get('/api/llm/status', (_req, res) => {
  res.json(getEnvLlmStatus());
});

app.post('/api/research-sources', async (req, res) => {
  try {
    const consent = req.body?.consent === true;
    const urls = Array.isArray(req.body?.urls)
      ? req.body.urls.filter((url: unknown): url is string => typeof url === 'string' && url.trim().length > 0).slice(0, 6)
      : [];
    if (!consent) {
      res.status(400).json({ error: 'Explicit source access consent is required.' });
      return;
    }
    if (urls.length === 0) {
      res.status(400).json({ error: 'At least one source URL is required.' });
      return;
    }

    const settled = await Promise.allSettled(urls.map((url: string) => researchSource(url)));
    const sources = settled.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
    const errors = settled.flatMap((result, index) => result.status === 'rejected'
      ? [{ url: urls[index], error: result.reason instanceof Error ? result.reason.message : 'Source could not be read.' }]
      : []);
    res.json({ sources, errors });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Source research failed.' });
  }
});

app.get('/api/sketchfab/status', (_req, res) => {
  res.json({ configured: Boolean(process.env.SKETCHFAB_API_KEY?.trim()) });
});

app.get('/api/sketchfab/search', async (req, res) => {
  try {
    const apiKey = process.env.SKETCHFAB_API_KEY?.trim();
    if (!apiKey) return res.status(503).json({ error: '尚未設定 SKETCHFAB_API_KEY' });
    const query = String(req.query.q || '').trim();
    const limit = Math.max(1, Math.min(24, Number(req.query.limit) || 12));
    const url = new URL('https://api.sketchfab.com/v3/search');
    url.searchParams.set('type', 'models');
    url.searchParams.set('downloadable', 'true');
    url.searchParams.set('count', String(limit));
    if (query) url.searchParams.set('q', query);
    const category = String(req.query.category || '').trim();
    if (category === 'character') url.searchParams.set('categories', 'characters');
    const response = await fetch(url, { headers: { Authorization: `Token ${apiKey}` } });
    if (!response.ok) {
      if (response.status === 401) throw new Error('Sketchfab API 金鑰無效');
      if (response.status === 429) throw new Error('Sketchfab API 查詢次數已達上限');
      throw new Error(`Sketchfab 搜尋失敗 (${response.status})`);
    }
    const data = await response.json() as { results?: any[] };
    const results = (data.results || []).map((model) => ({
      uid: model.uid,
      name: model.name,
      username: model.user?.displayName || model.user?.username || 'Unknown',
      thumbnail: model.thumbnails?.images?.slice().sort((a: any, b: any) => (b.width || 0) - (a.width || 0))[0]?.url || model.thumbnails?.images?.[0]?.url,
      downloadable: Boolean(model.isDownloadable),
      license: model.license?.label || model.license?.fullName || model.license?.slug || 'Sketchfab',
      faceCount: model.faceCount,
      vertexCount: model.vertexCount,
      viewerUrl: model.viewerUrl,
    }));
    return res.json({ results });
  } catch (error) {
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Sketchfab 搜尋失敗' });
  }
});

app.post('/api/sketchfab/import/:uid', async (req, res) => {
  try {
    const apiKey = process.env.SKETCHFAB_API_KEY?.trim();
    if (!apiKey) return res.status(503).json({ error: '尚未設定 SKETCHFAB_API_KEY' });
    const uid = String(req.params.uid).replace(/[^a-zA-Z0-9]/g, '');
    if (!uid) return res.status(400).json({ error: '無效的 Sketchfab 模型 ID' });
    const headers = { Authorization: `Token ${apiKey}` };
    const detailsResponse = await fetch(`https://api.sketchfab.com/v3/models/${uid}`, { headers });
    if (!detailsResponse.ok) throw new Error(detailsResponse.status === 404 ? '找不到 Sketchfab 模型' : `無法取得模型資訊 (${detailsResponse.status})`);
    const details = await detailsResponse.json() as any;
    if (!details.isDownloadable) throw new Error('此 Sketchfab 模型不允許下載');
    assertCommercialSafeSketchfabLicense(details);

    const downloadResponse = await fetch(`https://api.sketchfab.com/v3/models/${uid}/download`, { headers });
    if (!downloadResponse.ok) throw new Error(downloadResponse.status === 403 ? '沒有下載此模型的權限' : `無法取得下載連結 (${downloadResponse.status})`);
    const links = await downloadResponse.json() as { glb?: { url: string }; gltf?: { url: string } };
    const preferred = links.glb?.url ? { url: links.glb.url, format: 'glb' } : links.gltf?.url ? { url: links.gltf.url, format: 'gltf' } : null;
    if (!preferred) throw new Error('此模型沒有 GLB 或 GLTF 格式');

    const assetResponse = await fetch(preferred.url);
    if (!assetResponse.ok) throw new Error(`模型下載失敗 (${assetResponse.status})`);
    const buffer = Buffer.from(await assetResponse.arrayBuffer());
    const safeName = details.name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'sketchfab-model';

    if (preferred.format === 'glb' && !((buffer[0] === 0x50 && buffer[1] === 0x4B) || buffer.length < 4)) {
      const fileName = `${uid}-${safeName}.glb`;
      const filePath = path.join(CHARACTERS_DIR, fileName);
      const modelUrl = `/characters/${fileName}`;
      fs.writeFileSync(filePath, buffer);
      writeSketchfabManifest(filePath, details, uid, 'glb', modelUrl);
      return res.json({ url: modelUrl, uid, name: details.name, license: details.license?.label || details.license?.slug || 'Sketchfab', licenseUrl: details.license?.url || null, username: details.user?.displayName || details.user?.username || 'Unknown', format: 'glb' });
    }

    const zip = await JSZip.loadAsync(buffer);
    const entries = Object.values(zip.files).filter((entry) => !entry.dir);
    const gltfEntry = entries.find((entry) => entry.name.toLowerCase().endsWith('.gltf'));
    const glbEntry = entries.find((entry) => entry.name.toLowerCase().endsWith('.glb'));
    if (glbEntry) {
      const glbBuffer = await glbEntry.async('nodebuffer');
      const fileName = `${uid}-${safeName}.glb`;
      const filePath = path.join(CHARACTERS_DIR, fileName);
      const modelUrl = `/characters/${fileName}`;
      fs.writeFileSync(filePath, glbBuffer);
      writeSketchfabManifest(filePath, details, uid, 'glb', modelUrl);
      return res.json({ url: modelUrl, uid, name: details.name, license: details.license?.label || details.license?.slug || 'Sketchfab', licenseUrl: details.license?.url || null, username: details.user?.displayName || details.user?.username || 'Unknown', format: 'glb' });
    }
    if (!gltfEntry) throw new Error('下載檔案不是可匯入的 GLB 或 GLTF');

    const folderName = `${uid}-${safeName}`;
    const folderPath = path.join(CHARACTERS_DIR, folderName);
    fs.mkdirSync(folderPath, { recursive: true });
    await Promise.all(entries.map(async (entry) => {
      const target = path.resolve(folderPath, entry.name);
      if (!target.startsWith(path.resolve(folderPath))) return;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, await entry.async('nodebuffer'));
    }));
    const modelUrl = `/characters/${folderName}/${gltfEntry.name.replace(/\\/g, '/')}`;
    writeSketchfabManifest(path.join(folderPath, gltfEntry.name), details, uid, 'gltf', modelUrl);
    return res.json({ url: modelUrl, uid, name: details.name, license: details.license?.label || details.license?.slug || 'Sketchfab', licenseUrl: details.license?.url || null, username: details.user?.displayName || details.user?.username || 'Unknown', format: 'gltf' });
  } catch (error) {
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Sketchfab 模型匯入失敗' });
  }
});

app.post('/api/characters/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: '未收到角色檔案' });
    const kind = req.query.kind === 'model' ? 'model' : 'image';
    const characterId = String(req.body.characterId || 'character')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 64) || 'character';
    const extension = path.extname(req.file.originalname || '').toLowerCase();
    const allowedExtensions = kind === 'model'
      ? new Set(['.glb', '.gltf'])
      : new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg']);
    if (!allowedExtensions.has(extension)) {
      return res.status(400).json({ error: kind === 'model' ? '只支援 GLB 或 GLTF 模型' : '只支援 PNG、JPG、JPEG、WEBP 或 SVG 圖片' });
    }
    const fileName = `${characterId}-${crypto.randomBytes(8).toString('hex')}${extension}`;
    const filePath = path.join(CHARACTERS_DIR, fileName);
    fs.writeFileSync(filePath, req.file.buffer);
    return res.json({ url: `/characters/${fileName}`, fileName });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : '角色檔案儲存失敗' });
  }
});

app.get('/api/modly/status', async (_req, res) => {
  try {
    const status = await getModlyStatus();
    return res.json(status);
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : '無法取得 Modly 狀態' });
  }
});

app.post('/api/modly/start', async (_req, res) => {
  try {
    const status = await startModlyApi();
    return res.status(status.reachable ? 200 : 503).json(status);
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : '啟動 Modly API 失敗' });
  }
});

app.post('/api/modly/generate', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: '請先上傳要轉換的圖片檔案' });
    const assetName = typeof req.body.name === 'string' ? req.body.name.trim() : undefined;
    const modelId = typeof req.body.modelId === 'string' ? req.body.modelId.trim() : undefined;
    let params: Record<string, unknown> = {};
    if (typeof req.body.params === 'string' && req.body.params.trim()) {
      try {
        const parsed = JSON.parse(req.body.params);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          params = parsed as Record<string, unknown>;
        }
      } catch {
        return res.status(400).json({ error: 'Modly 參數格式須為有效的 JSON 物件' });
      }
    }
    const result = await startModlyImageTo3D({
      fileBuffer: req.file.buffer,
      originalName: req.file.originalname || 'upload.png',
      mimeType: req.file.mimetype || 'image/png',
      charactersDir: CHARACTERS_DIR,
      assetName,
      modelId,
      params,
    });
    return res.json(result);
  } catch (error) {
    return res.status(400).json({ error: error instanceof Error ? error.message : 'Modly 3D 生成啟動失敗' });
  }
});

app.get('/api/modly/runs/:runId', async (req, res) => {
  try {
    const runId = String(req.params.runId || '').trim();
    if (!runId) return res.status(400).json({ error: '缺少 runId' });
    const status = await getModlyRunStatus(runId);
    return res.json(status);
  } catch (error) {
    return res.status(502).json({ error: error instanceof Error ? error.message : '查詢 Modly 任務失敗' });
  }
});

app.post('/api/modly/runs/:runId/cancel', async (req, res) => {
  try {
    const runId = String(req.params.runId || '').trim();
    if (!runId) return res.status(400).json({ error: '缺少 runId' });
    const result = await cancelModlyRun(runId);
    return res.json({ ok: true, result });
  } catch (error) {
    return res.status(502).json({ error: error instanceof Error ? error.message : '取消 Modly 任務失敗' });
  }
});

app.post('/api/modly/runs/:runId/import', async (req, res) => {
  try {
    const runId = String(req.params.runId || '').trim();
    if (!runId) return res.status(400).json({ error: '缺少 runId' });
    const assetName = typeof req.body?.name === 'string' ? req.body.name.trim() : undefined;
    const imported = await importModlyRunAsGlb({
      runId,
      charactersDir: CHARACTERS_DIR,
      assetName,
    });
    return res.json(imported);
  } catch (error) {
    return res.status(502).json({ error: error instanceof Error ? error.message : '匯入 Modly 3D 模型失敗' });
  }
});

app.post('/api/characters/generate-image', async (req, res) => {
  try {
    const body = req.body as { model?: unknown; prompt?: unknown; llmConfig?: Partial<LlmConfig> };
    if (typeof body.prompt !== 'string' || !body.prompt.trim() || body.prompt.length > 5000) {
      res.status(400).json({ error: '圖片描述必須為 1–5000 字。' });
      return;
    }
    const config = resolveLlmConfig(body.llmConfig, 'planning');
    if (config.provider !== 'intel-gnai') {
      res.status(400).json({ error: '這些圖片模型需使用 Intel GNAI provider。' });
      return;
    }
    if (!process.env.GNAI_IMAGE_URL) {
      let baseUrl: URL;
      try {
        baseUrl = new URL(config.baseUrl);
      } catch {
        res.status(400).json({ error: 'GNAI_URL 格式無效。' });
        return;
      }
      if (baseUrl.protocol !== 'https:' || baseUrl.hostname !== 'gnai.intel.com') {
        res.status(400).json({ error: '圖片模型僅允許連線至 Intel GNAI HTTPS；自訂閘道請由伺服器設定 GNAI_IMAGE_URL。' });
        return;
      }
    }
    const generated = await generateImage({
      baseUrl: config.baseUrl,
      apiKey: config.apiKey,
      model: body.model as 'gpt-image-1.5' | 'gpt-image-2' | 'gpt-image-2.5-sunburst',
      prompt: body.prompt,
      endpointOverride: process.env.GNAI_IMAGE_URL,
    });
    const fileName = `generated-${crypto.randomUUID()}.png`;
    fs.writeFileSync(path.join(CHARACTERS_DIR, fileName), generated.png, { flag: 'wx' });
    res.json({ url: `/characters/${fileName}`, fileName, revisedPrompt: generated.revisedPrompt });
  } catch (error) {
    const message = error instanceof Error ? error.message : '圖片生成失敗。';
    const status = /尚未設定/.test(message) ? 503 : /模型|prompt|PNG|base64|25 MB/.test(message) ? 400 : 502;
    res.status(status).json({ error: message });
  }
});

app.get('/api/music/list', (_req, res) => {
  try {
    const allowedExt = new Set(['.mp3', '.wav', '.m4a', '.ogg', '.aac']);
    const seen = new Set<string>();
    const tracks: Array<{ fileName: string; workspacePath: string; url?: string; source: 'public/music' | 'bgmusic' }> = [];

    for (const [dir, source, urlPrefix] of [
      [MUSIC_DIR, 'public/music', '/music/'],
      [BGMUSIC_DIR, 'bgmusic', undefined],
    ] as const) {
      if (!fs.existsSync(dir)) continue;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (!allowedExt.has(ext) || seen.has(entry.name)) continue;
        seen.add(entry.name);
        tracks.push({
          fileName: entry.name,
          workspacePath: `${source}/${entry.name}`,
          ...(urlPrefix ? { url: `${urlPrefix}${encodeURIComponent(entry.name)}` } : {}),
          source,
        });
      }
    }

    tracks.sort((a, b) => a.fileName.localeCompare(b.fileName));
    res.json({ tracks });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to list background music.' });
  }
});

app.get('/api/reference-videos', (_req, res) => {
  try {
    const allowedExt = new Set(['.mp4', '.mov', '.webm', '.mkv']);
    const dirs: Array<{ dir: string; prefix: string; urlPrefix?: string }> = [
      { dir: REFERENCE_VIDEOS_DIR, prefix: 'public/reference-videos', urlPrefix: '/reference-videos/' },
      { dir: path.join(ROOT_DIR, 'video_training'), prefix: 'video_training' },
      { dir: path.join(ROOT_DIR, 'public', 'wifi8-demo'), prefix: 'public/wifi8-demo' },
      { dir: path.join(ROOT_DIR, 'out'), prefix: 'out' },
    ];
    const videos: Array<{ fileName: string; workspacePath: string; url?: string; sizeBytes: number }> = [];

    for (const { dir, prefix, urlPrefix } of dirs) {
      if (!fs.existsSync(dir)) continue;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (!allowedExt.has(ext)) continue;
        const fullPath = path.join(dir, entry.name);
        const stat = fs.statSync(fullPath);
        videos.push({
          fileName: entry.name,
          workspacePath: `${prefix}/${entry.name}`,
          ...(urlPrefix ? { url: `${urlPrefix}${encodeURIComponent(entry.name)}` } : {}),
          sizeBytes: stat.size,
        });
      }
    }

    videos.sort((a, b) => a.workspacePath.localeCompare(b.workspacePath));
    res.json({ videos });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to list reference videos.' });
  }
});

app.post('/api/reference-videos/upload', packageUpload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: '請選擇要上傳的參考影片檔案 (.mp4 / .mov / .webm / .mkv)' });
      return;
    }
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const allowedExt = new Set(['.mp4', '.mov', '.webm', '.mkv']);
    if (!allowedExt.has(ext)) {
      res.status(400).json({ error: '參考影片僅支援 MP4、MOV、WebM 或 MKV 格式' });
      return;
    }
    const safeStem = path
      .basename(req.file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'reference-video';
    const hash = crypto.createHash('sha256').update(req.file.buffer).digest('hex').slice(0, 10);
    const fileName = `${safeStem}-${hash}${ext}`;
    const filePath = path.join(REFERENCE_VIDEOS_DIR, fileName);
    if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, req.file.buffer);
    res.json({
      fileName,
      originalName: path.basename(req.file.originalname),
      workspacePath: `public/reference-videos/${fileName}`,
      url: `/reference-videos/${encodeURIComponent(fileName)}`,
      sizeBytes: req.file.size,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : '參考影片上傳失敗' });
  }
});

app.post('/api/music/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Choose an audio file to import.' });
      return;
    }
    const extension = path.extname(req.file.originalname).toLowerCase();
    const allowedExtensions = new Set(['.mp3', '.wav', '.m4a', '.ogg', '.aac']);
    if (!allowedExtensions.has(extension) || !req.file.mimetype.startsWith('audio/')) {
      res.status(400).json({ error: 'Background music must be an MP3, WAV, M4A, OGG, or AAC audio file.' });
      return;
    }
    const hash = crypto.createHash('sha256').update(req.file.buffer).digest('hex').slice(0, 20);
    const fileName = `${hash}${extension}`;
    const filePath = path.join(MUSIC_DIR, fileName);
    if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, req.file.buffer);
    res.json({
      url: `/music/${fileName}`,
      fileName: path.basename(req.file.originalname),
      bytes: req.file.size,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Music import failed.' });
  }
});

// LLM Auto-Generate full video script + matching Remotion graphics & effects
app.post('/api/episode/plan',async(req,res)=>{
  try{res.json(await planEpisode(req.body));}
  catch(error){res.status(422).json({error:error instanceof Error?error.message:'規劃失敗'});}
});

app.post('/api/llm/illustrated-plan', async (req,res)=>{
  const topic=typeof req.body.topic==='string'?req.body.topic.trim():'';
  const duration=Number(req.body.durationSeconds??300);
  if(topic.length<2||topic.length>240||!Number.isFinite(duration)||duration<5||duration>1800){res.status(400).json({error:'主題需為 2–240 字，時長需介於 5–1800 秒。'});return;}
  const audience=req.body.audience??'';
  if(typeof audience!=='string'||audience.length>120){res.status(400).json({error:'目標觀眾限 120 字。'});return;}
  const models=req.body.stageModels??{};
  if(typeof models!=='object'||Array.isArray(models)||Object.values(models).some(model=>typeof model!=='string'||model.length>150)){res.status(400).json({error:'階段模型名稱無效'});return;}
  const stream=req.get('Accept')==='application/x-ndjson';
  const emit=(event:unknown)=>{if(stream&&!res.destroyed)res.write(JSON.stringify(event)+'\n');};
  if(stream){res.set({'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store','X-Accel-Buffering':'no'});res.flushHeaders();}
  try {
    const language=typeof req.body.language==='string'?req.body.language:undefined;
    const plan=await generateIllustratedPlan(topic,duration,req.body.llmConfig,audience.trim(),models,event=>emit({type:'stage',event}),req.body.resume,req.body.redraw,language,req.body.videoTheme,req.body.episode);
    if(stream){emit({type:'result',plan});res.end();}else res.json(plan);
  }catch(error){const message=error instanceof Error?error.message:'插畫分鏡生成失敗';if(stream){emit({type:'error',error:message});res.end();}else res.status(422).json({error:message});}
});
app.post('/api/llm/generate-plan', async (req, res) => {
  try {
    const {
      topic,
      durationSeconds,
      domain,
      videoTheme,
      autoOnlineImages,
      rawText,
      pptxSlides,
      defaultTtsProvider,
      language,
      odmMode,
      scene3dMode,
      brief,
      colorPalette,
      llmConfig,
    } = req.body;
    if (!topic || String(topic).trim().length < 2) {
      res.status(400).json({ error: '請輸入影片主題 (topic)' });
      return;
    }
    const result = await generateVideoPlanWithLlm({
      topic: String(topic).trim(),
      durationSeconds: Number(durationSeconds) || 60,
      domain: domain === 'auto' || !domain ? 'auto' : domain,
      videoTheme: videoTheme === 'auto' || !videoTheme ? 'auto' : videoTheme,
      rawText,
      pptxSlides,
      defaultTtsProvider: defaultTtsProvider || 'openformosa',
      language: getContentLanguage(language || DEFAULT_CONTENT_LANGUAGE).value,
      odmMode: Boolean(odmMode),
      scene3dMode: scene3dMode === 'blender-models' ? 'blender-models' : 'procedural',
      brief: brief && typeof brief === 'object'
        ? {
            audience: typeof brief.audience === 'string' ? brief.audience.trim() : 'Professionals',
            objective: typeof brief.objective === 'string' ? brief.objective.trim() : '',
            sourceUrls: Array.isArray(brief.sourceUrls)
              ? brief.sourceUrls.filter((url: unknown): url is string => typeof url === 'string').slice(0, 12)
              : [],
          }
        : undefined,
      colorPalette: Array.isArray(colorPalette)
        ? colorPalette.filter((color): color is string => typeof color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(color)).slice(0, 5)
        : undefined,
      llmConfig,
    });

    if (autoOnlineImages !== false && (!pptxSlides || pptxSlides.length === 0)) {
      try {
        const enriched = await enrichScenesWithOnlineImages({
          topic: String(topic).trim(),
          scenes: result.scenes,
          referenceImagesDir: REFERENCE_IMAGES_DIR,
          overwriteExisting: false,
        });
        result.scenes = enriched.scenes;
        if (enriched.matchedScenes.length > 0) {
          result.note = `${result.note} • ${enriched.note}`;
        }
      } catch (imgErr) {
        console.warn('Auto online image enrichment skipped:', imgErr);
      }
    }

    res.json(result);
  } catch (err) {
    console.error('LLM generate-plan error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate plan' });
  }
});

// LLM Edit Logic: sync Remotion graphics/effects to edited script, or rewrite script without reading graphic
app.post('/api/llm/regenerate-scene', async (req, res) => {
  try {
    const { topic, scene, action, customPrompt, language, odmMode, scene3dMode, llmConfig, rawText, allScenes, audience } = req.body;
    if (!scene) {
      res.status(400).json({ error: 'Missing scene payload' });
      return;
    }
    const result = await regenerateSceneWithLlm({
      topic: topic || scene.title || 'Technical Training',
      scene,
      action: action || 'sync-visual-to-script',
      customPrompt: typeof customPrompt === 'string' ? customPrompt : undefined,
      rawText,
      language: getContentLanguage(language || DEFAULT_CONTENT_LANGUAGE).value,
      odmMode: Boolean(odmMode),
      scene3dMode: scene3dMode === 'blender-models' ? 'blender-models' : 'procedural',
      llmConfig,
      allScenes: Array.isArray(allScenes) ? allScenes : undefined,
      audience: typeof audience === 'string' ? audience : undefined,
    });
    res.json(result);
  } catch (err) {
    console.error('LLM regenerate-scene error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to regenerate scene' });
  }
});

// Automatic online check for technical reference images across all scenes
app.post('/api/images/enrich-scenes', async (req, res) => {
  try {
    const { topic, scenes, overwriteExisting } = req.body;
    if (!Array.isArray(scenes) || scenes.length === 0) {
      res.status(400).json({ error: '專案缺少場景陣列 (scenes)' });
      return;
    }
    const result = await enrichScenesWithOnlineImages({
      topic: String(topic || 'Technical Training').trim(),
      scenes,
      referenceImagesDir: REFERENCE_IMAGES_DIR,
      overwriteExisting: Boolean(overwriteExisting),
    });
    res.json(result);
  } catch (err) {
    console.error('Online image enrichment error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to search online reference images' });
  }
});

// Manual upload of a reference diagram image for a specific scene
app.post('/api/teaching-media', upload.single('media'), (req,res)=>{
  const bytes=req.file?.buffer;
  const format=!bytes ? null : bytes.toString('hex',0,8)==='89504e470d0a1a0a'?'png':bytes.toString('hex',0,3)==='ffd8ff'?'jpg':bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'?'webp':bytes.toString('ascii',4,8)==='ftyp'?'mp4':null;
  if(!bytes||!format){res.status(400).json({error:'請上傳 PNG、JPEG、WebP 或 MP4。'});return;}
  const filename=`teaching-${crypto.createHash('sha256').update(bytes).digest('hex')}.${format}`;
  fs.mkdirSync(REFERENCE_IMAGES_DIR,{recursive:true});
  fs.writeFileSync(path.join(REFERENCE_IMAGES_DIR,filename),bytes);
  res.json({url:`/reference-images/${filename}`,kind:format==='mp4'?'footage':'photo'});
});

app.post('/api/images/upload-reference', upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: '請上傳圖片檔案 (.png / .jpg / .webp / .svg)' });
      return;
    }
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.svg'].includes(ext) ? ext : '.png';
    const hash = crypto.createHash('sha256').update(req.file.buffer).digest('hex').slice(0, 16);
    const fileName = `upload-${hash}${safeExt}`;
    fs.mkdirSync(REFERENCE_IMAGES_DIR, { recursive: true });
    fs.writeFileSync(path.join(REFERENCE_IMAGES_DIR, fileName), req.file.buffer);
    const title = String(req.body?.title || path.basename(req.file.originalname || 'Reference Diagram', ext)).slice(0, 72);
    res.json({
      referenceImage: {
        localUrl: `/reference-images/${fileName}`,
        title,
        caption: title,
        license: 'User Uploaded',
        attribution: 'Custom Reference',
        sourceType: 'user-upload',
        backgroundTone: 'light',
      },
    });
  } catch (err) {
    console.error('Reference image upload error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to upload reference image' });
  }
});

// One-click full-project metaphor review & upgrade across all scenes
app.post('/api/llm/review-metaphors', async (req, res) => {
  try {
    const { topic, scenes, language, llmConfig } = req.body;
    if (!Array.isArray(scenes) || scenes.length === 0) {
      res.status(400).json({ error: '專案缺少場景陣列 (scenes)' });
      return;
    }
    const result = await reviewProjectMetaphorsWithLlm({
      topic: String(topic || 'Technical Training').trim(),
      scenes,
      language: getContentLanguage(language || DEFAULT_CONTENT_LANGUAGE).value,
      llmConfig,
    });
    res.json(result);
  } catch (err) {
    console.error('LLM review-metaphors error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to review project metaphors' });
  }
});

// Parse PPTX or PDF upload into structured slides
app.post('/api/parse-document', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    const baseTitle = path.basename(req.file.originalname, ext);

    if (ext === '.pptx') {
      const parsedPptx = await parsePptxBuffer(req.file.buffer, req.file.originalname, PPTX_MEDIA_DIR);
      res.json({
        title: parsedPptx.title,
        slides: parsedPptx.slides,
        rawText: parsedPptx.rawText,
        isPptx: true,
      });
      return;
    }

    if (ext === '.pdf') {
      const parsed = await pdfParse(req.file.buffer);
      const rawText = parsed.text || '';
      const chunks = rawText
        .split(/\n{2,}/)
        .map((c) => c.trim())
        .filter((c) => c.length > 20);

      const slides = chunks.slice(0, 10).map((chunk, i) => {
        const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
        return {
          title: lines[0]?.slice(0, 64) || `PDF Section ${i + 1}`,
          body: lines.slice(1).join(' ') || lines[0] || '',
        };
      });

      res.json({ title: baseTitle, slides, rawText });
      return;
    }

    res.status(400).json({ error: 'Unsupported file type. Please upload .pptx or .pdf' });
  } catch (err) {
    console.error('Parse error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to parse document' });
  }
});

// Voice profiles: named ~10–15s reference recordings trained or used for voice cloning
const VOICE_PROFILES_FILE = path.join(VOICE_SAMPLES_DIR, 'profiles.json');

function readVoiceProfiles(): VoiceProfile[] {
  try {
    const parsed = JSON.parse(fs.readFileSync(VOICE_PROFILES_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeVoiceProfiles(list: VoiceProfile[]) {
  fs.writeFileSync(VOICE_PROFILES_FILE, JSON.stringify(list, null, 2));
}

function cleanVoiceName(raw: unknown, fallback: string): string {
  const name = typeof raw === 'string' ? raw.trim().slice(0, 40) : '';
  return name || fallback;
}

const DEFAULT_OPENFORMOSA_URL = 'http://127.0.0.1:8001/v1/tts';
const LOCAL_TTS_TIMEOUT_MS = 10 * 60 * 1000;

function resolveOpenFormosaUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  // Migrate legacy placeholder URL to the local OpenFormosa/BlueMagpie-TTS server.
  if (!trimmed || /^https?:\/\/openformosa\.com\/api\/v1\/tts\/?$/i.test(trimmed)) {
    return DEFAULT_OPENFORMOSA_URL;
  }
  return trimmed;
}

/**
 * Posts JSON and collects the binary response without undici's 300s headersTimeout,
 * which otherwise aborts queued CPU TTS synthesis requests.
 */
function postJsonForBuffer(
  urlStr: string,
  headers: Record<string, string>,
  payload: unknown,
  timeoutMs = LOCAL_TTS_TIMEOUT_MS
): Promise<{ status: number; buffer: Buffer }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr);
    const body = Buffer.from(JSON.stringify(payload), 'utf8');
    const transport = parsed.protocol === 'https:' ? https : http;
    const req = transport.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        headers: {
          ...headers,
          'Content-Length': String(body.length),
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        res.on('end', () => {
          resolve({ status: res.statusCode ?? 500, buffer: Buffer.concat(chunks) });
        });
        res.on('error', reject);
      }
    );
    req.on('timeout', () => {
      const err = new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`) as NodeJS.ErrnoException;
      err.code = 'ETIMEDOUT';
      req.destroy(err);
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

app.get('/api/tts/health', async (req, res) => {
  const rawUrl = typeof req.query.baseUrl === 'string' ? req.query.baseUrl : '';
  const baseUrl = resolveOpenFormosaUrl(rawUrl);
  const healthUrl = baseUrl.replace(/\/v1\/tts\/?$/i, '/health').replace(/\/+$/, '');
  try {
    const resp = await fetch(healthUrl, { signal: AbortSignal.timeout(3000) });
    if (!resp.ok) {
      res.json({ ok: false, baseUrl, error: `HTTP ${resp.status}` });
      return;
    }
    const data = await resp.json().catch(() => ({}));
    res.json({ ok: true, baseUrl, ...data });
  } catch {
    res.json({
      ok: false,
      baseUrl,
      error: '本地 BlueMagpie-TTS 伺服器未啟動，請執行專案根目錄的 start-bluemagpie.bat',
    });
  }
});

type ActiveTtsStage =
  | 'checking-cache'
  | 'connecting-engine'
  | 'synthesizing'
  | 'fallback-edge'
  | 'fallback-silent'
  | 'measuring-audio';

interface ActiveTtsJob {
  sceneId: string;
  provider: VoiceProfileProvider | 'browser-fallback';
  voice: string;
  textChars: number;
  stage: ActiveTtsStage;
  stageLabel: string;
  startedAt: number;
  stageStartedAt: number;
  updatedAt: number;
  engineUrl?: string;
}

const activeTtsJobs = new Map<string, ActiveTtsJob>();

function updateActiveTtsJob(
  key: string,
  stage: ActiveTtsStage,
  stageLabel: string,
  extra?: Partial<ActiveTtsJob>
) {
  const existing = activeTtsJobs.get(key);
  if (!existing) return;
  const now = Date.now();
  activeTtsJobs.set(key, {
    ...existing,
    ...extra,
    stage,
    stageLabel,
    stageStartedAt: existing.stage === stage ? existing.stageStartedAt : now,
    updatedAt: now,
  });
}

app.get('/api/tts/status', async (req, res) => {
  const jobs = Array.from(activeTtsJobs.values());
  const rawUrl =
    typeof req.query.baseUrl === 'string' && req.query.baseUrl
      ? req.query.baseUrl
      : jobs.find((j) => j.provider === 'openformosa' && j.engineUrl)?.engineUrl || '';

  let engineStatus: Record<string, unknown> | null = null;
  if (rawUrl || jobs.some((j) => j.provider === 'openformosa')) {
    const baseUrl = resolveOpenFormosaUrl(rawUrl);
    if (baseUrl) {
      const statusUrl = baseUrl.replace(/\/v1\/tts\/?$/i, '/status').replace(/\/+$/, '');
      try {
        const resp = await fetch(statusUrl, { signal: AbortSignal.timeout(1500) });
        if (resp.ok) {
          engineStatus = (await resp.json().catch(() => null)) as Record<string, unknown> | null;
        }
      } catch {
        // Ignore transient timeout while engine is busy
      }
    }
  }

  res.json({
    ok: true,
    serverTimeMs: Date.now(),
    activeJobs: jobs,
    engineStatus,
  });
});

app.get('/api/voice-profiles', (_req, res) => {
  res.json({ profiles: readVoiceProfiles() });
});

app.post('/api/voice-profiles', upload.single('file'), (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: '請選擇音檔' });
      return;
    }
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    if (!['wav', 'mp3', 'm4a', 'ogg', 'webm'].includes(ext)) {
      res.status(400).json({ error: '僅支援 WAV / MP3 / M4A / OGG / WEBM 音檔' });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      res.status(400).json({ error: '音檔不可超過 10 MB' });
      return;
    }
    const id = crypto.randomBytes(8).toString('hex');
    let storedExt = ext;
    let storedBuffer = file.buffer;
    if (ext !== 'wav') {
      const tempInput = path.join(VOICE_SAMPLES_DIR, `${id}-input.${ext}`);
      const tempWav = path.join(VOICE_SAMPLES_DIR, `${id}-normalized.wav`);
      try {
        fs.writeFileSync(tempInput, file.buffer);
        const converted = spawnSync(
          'ffmpeg',
          ['-y', '-i', tempInput, '-ac', '1', '-ar', '24000', '-sample_fmt', 's16', tempWav],
          { windowsHide: true }
        );
        if (converted.status === 0 && fs.existsSync(tempWav) && fs.statSync(tempWav).size > 44) {
          storedExt = 'wav';
          storedBuffer = fs.readFileSync(tempWav);
        }
      } catch {
        // Preserve the original upload when FFmpeg is unavailable.
      } finally {
        fs.rmSync(tempInput, { force: true });
        fs.rmSync(tempWav, { force: true });
      }
    }
    const durationSec = storedExt === 'wav' || storedExt === 'mp3'
      ? getAudioDurationSec(storedBuffer, storedExt)
      : null;
    if (durationSec !== null && (durationSec < 3 || durationSec > 30)) {
      res.status(400).json({ error: `音檔長度需介於 3–30 秒（建議約 10 秒），目前為 ${durationSec.toFixed(1)} 秒` });
      return;
    }
    const fileName = `${id}.${storedExt}`;
    fs.writeFileSync(path.join(VOICE_SAMPLES_DIR, fileName), storedBuffer);
    const rawProvider = req.body?.provider;
    const provider: VoiceProfileProvider | undefined =
      rawProvider === 'openformosa' ||
      rawProvider === 'ming-3.0' ||
      rawProvider === 'omnivoice' ||
      rawProvider === 'moss-tts'
        ? rawProvider
        : undefined;
    const referenceText =
      typeof req.body?.referenceText === 'string' && req.body.referenceText.trim()
        ? req.body.referenceText.trim().slice(0, 500)
        : undefined;
    const profile: VoiceProfile = {
      id,
      name: cleanVoiceName(req.body?.name, path.basename(file.originalname, path.extname(file.originalname))),
      fileName,
      durationSec: durationSec ?? undefined,
      createdAt: new Date().toISOString(),
      provider,
      trainingStatus: 'untrained',
      referenceText,
    };
    writeVoiceProfiles([...readVoiceProfiles(), profile]);
    res.json({ ok: true, profile });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : '上傳失敗' });
  }
});

// Train / enroll a voice profile against the user's chosen TTS model (with local zero-shot fallback)
app.post('/api/voice-profiles/:id/train', async (req, res) => {
  let copiedSamplePath: string | null = null;
  try {
    const list = readVoiceProfiles();
    const sourceProfile = list.find((p) => p.id === req.params.id);
    if (!sourceProfile || !VOICE_SAMPLE_FILE_RE.test(sourceProfile.fileName)) {
      res.status(404).json({ error: '找不到此聲線' });
      return;
    }
    const samplePath = path.join(VOICE_SAMPLES_DIR, sourceProfile.fileName);
    if (!fs.existsSync(samplePath)) {
      res.status(404).json({ error: '找不到聲線音檔' });
      return;
    }

    const {
      provider = 'openformosa',
      openformosa,
      mingTts,
      omniVoice,
      mossTts,
      referenceText,
      language = DEFAULT_CONTENT_LANGUAGE,
      createNew = false,
      newName,
    } = req.body as {
      provider?: VoiceProfileProvider;
      openformosa?: { baseUrl?: string; apiKey?: string; model?: string; voice?: string };
      mingTts?: { baseUrl?: string; apiKey?: string; model?: string; speaker?: string; style?: string };
      omniVoice?: { baseUrl?: string; apiKey?: string; model?: string; voice?: string };
      mossTts?: { baseUrl?: string; apiKey?: string; model?: string; voice?: string };
      referenceText?: string;
      language?: string;
      createNew?: boolean;
      newName?: string;
    };

    const chosenProvider: VoiceProfileProvider =
      provider === 'ming-3.0'
        ? 'ming-3.0'
        : provider === 'omnivoice'
        ? 'omnivoice'
        : provider === 'moss-tts'
        ? 'moss-tts'
        : 'openformosa';
    const audioBase64 = fs.readFileSync(samplePath).toString('base64');
    const audioFormat = path.extname(samplePath).slice(1);
    const refText = (typeof referenceText === 'string' && referenceText.trim()) || sourceProfile.referenceText || undefined;
    const ttsLanguage = getContentLanguage(language).value;

    const modelName =
      chosenProvider === 'ming-3.0'
        ? mingTts?.model || 'inclusionAI/Ming-3.0-tts'
        : chosenProvider === 'omnivoice'
        ? omniVoice?.model || 'k2-fsa/OmniVoice'
        : chosenProvider === 'moss-tts'
        ? mossTts?.model || 'OpenMOSS-Team/MOSS-TTS-v1.5'
        : openformosa?.model || 'OpenFormosa/BlueMagpie-TTS';

    const providerShortName =
      chosenProvider === 'ming-3.0'
        ? 'Ming-3.0'
        : chosenProvider === 'omnivoice'
        ? 'OmniVoice'
        : chosenProvider === 'moss-tts'
        ? 'MOSS-TTS'
        : 'OpenFormosa';

    let targetProfile: VoiceProfile = sourceProfile;
    if (createNew) {
      const newId = crypto.randomBytes(8).toString('hex');
      const newFileName = `${newId}.${audioFormat}`;
      copiedSamplePath = path.join(VOICE_SAMPLES_DIR, newFileName);
      fs.copyFileSync(samplePath, copiedSamplePath);
      const fallbackName = `${sourceProfile.name} (${providerShortName})`.slice(0, 40);
      targetProfile = {
        id: newId,
        name: cleanVoiceName(newName, fallbackName),
        fileName: newFileName,
        durationSec: sourceProfile.durationSec,
        createdAt: new Date().toISOString(),
        provider: chosenProvider,
        trainingStatus: 'untrained',
        referenceText: refText,
      };
    }

    let remoteVoiceId: string | undefined;
    let trainingStatus: VoiceProfile['trainingStatus'] = 'reference-only';
    let trainingNote = '';

    const baseUrl =
      chosenProvider === 'ming-3.0'
        ? mingTts?.baseUrl?.trim()
        : chosenProvider === 'omnivoice'
        ? omniVoice?.baseUrl?.trim()
        : chosenProvider === 'moss-tts'
        ? mossTts?.baseUrl?.trim()
        : resolveOpenFormosaUrl(openformosa?.baseUrl);
    const apiKey =
      chosenProvider === 'ming-3.0'
        ? mingTts?.apiKey?.trim()
        : chosenProvider === 'omnivoice'
        ? omniVoice?.apiKey?.trim()
        : openformosa?.apiKey?.trim();
    const providerDisplayName =
      chosenProvider === 'ming-3.0'
        ? 'Ming-3.0-TTS'
        : chosenProvider === 'omnivoice'
        ? 'OmniVoice'
        : chosenProvider === 'moss-tts'
        ? 'MOSS-TTS'
        : 'OpenFormosa (BlueMagpie-TTS)';

    if (chosenProvider === 'moss-tts') {
      trainingNote = 'MOSS-TTS 使用零樣本聲音複製，合成時會直接附帶此參考音檔；不需要遠端訓練。';
    } else if (baseUrl) {
      const cloneUrl = `${baseUrl.replace(/\/+$/, '')}/voices/clone`;
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
        const body =
          chosenProvider === 'ming-3.0'
            ? {
                name: targetProfile.name,
                speaker_name: targetProfile.name,
                model: modelName,
                language: ttsLanguage,
                reference_audio: audioBase64,
                reference_audio_format: audioFormat,
                ...(refText ? { reference_text: refText } : {}),
              }
            : {
                voice_id: `${chosenProvider === 'omnivoice' ? 'ov' : 'bm'}-${targetProfile.id}`,
                name: targetProfile.name,
                model: modelName,
                language: ttsLanguage,
                audio: audioBase64,
                audio_format: audioFormat,
                reference_audio: audioBase64,
                reference_audio_format: audioFormat,
                ...(refText ? { reference_text: refText } : {}),
              };
        const resp = await fetch(cloneUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(60000),
        });
        if (resp.ok) {
          const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
          const returnedId =
            (typeof data.voice_id === 'string' && data.voice_id) ||
            (typeof data.speaker_id === 'string' && data.speaker_id) ||
            (typeof data.voice === 'string' && data.voice) ||
            (typeof data.id === 'string' && data.id) ||
            undefined;
          remoteVoiceId = returnedId || `vp-${targetProfile.id}`;
          trainingStatus = 'trained';
          trainingNote =
            (typeof data.note === 'string' && data.note) ||
            `已透過 ${providerDisplayName} 完成聲線訓練`;
        } else {
          const errData = (await resp.json().catch(() => ({}))) as { error?: string };
          trainingNote = `${providerDisplayName} 訓練端點回應 HTTP ${resp.status}${errData.error ? ` (${errData.error})` : ''}，已改用本地參考聲線模式`;
        }
      } catch {
        trainingNote =
          chosenProvider === 'openformosa'
            ? `無法連線至本地 BlueMagpie-TTS (${baseUrl})，請先執行 start-bluemagpie.bat；目前暫存為本地參考聲線`
            : `無法連線至 ${providerDisplayName} 訓練端點 (${baseUrl})，已改用本地參考聲線模式`;
      }
    } else {
      trainingNote = '尚未設定 TTS API 端點，已建立本地參考聲線（設定端點後合成時將自動附帶錄音）';
    }

    targetProfile.provider = chosenProvider;
    targetProfile.model = modelName;
    targetProfile.trainingStatus = trainingStatus;
    targetProfile.remoteVoiceId = remoteVoiceId;
    targetProfile.trainedAt = new Date().toISOString();
    targetProfile.trainingNote = trainingNote;
    if (refText) targetProfile.referenceText = refText;

    if (createNew) {
      list.push(targetProfile);
    }
    writeVoiceProfiles(list);
    res.json({ ok: true, profile: targetProfile, createdNew: Boolean(createNew) });
  } catch (err) {
    if (copiedSamplePath) {
      fs.rmSync(copiedSamplePath, { force: true });
    }
    res.status(500).json({ error: err instanceof Error ? err.message : '訓練聲線失敗' });
  }
});

app.patch('/api/voice-profiles/:id', (req, res) => {
  const list = readVoiceProfiles();
  const profile = list.find((p) => p.id === req.params.id);
  if (!profile) {
    res.status(404).json({ error: '找不到此聲線' });
    return;
  }
  profile.name = cleanVoiceName(req.body?.name, profile.name);
  writeVoiceProfiles(list);
  res.json({ ok: true, profile });
});

app.delete('/api/voice-profiles/:id', (req, res) => {
  const list = readVoiceProfiles();
  const profile = list.find((p) => p.id === req.params.id);
  if (!profile) {
    res.status(404).json({ error: '找不到此聲線' });
    return;
  }
  fs.rmSync(path.join(VOICE_SAMPLES_DIR, profile.fileName), { force: true });
  writeVoiceProfiles(list.filter((p) => p.id !== profile.id));
  res.json({ ok: true });
});

app.get('/api/voice-profiles/:id/audio', (req, res) => {
  const profile = readVoiceProfiles().find((p) => p.id === req.params.id);
  if (!profile || !VOICE_SAMPLE_FILE_RE.test(profile.fileName)) {
    res.status(404).json({ error: '找不到此聲線' });
    return;
  }
  res.sendFile(path.join(VOICE_SAMPLES_DIR, profile.fileName));
});

interface TtsSynthesizeResult {
  ok: true;
  mode: 'cached' | 'openformosa' | 'ming-3.0' | 'omnivoice' | 'moss-tts' | 'neural-fallback' | 'local-fallback';
  note: string;
  audioUrl: string;
  durationSec: number;
  captions?: import('@remotion/captions').Caption[];
}

const inFlightTtsRequests = new Map<string, Promise<TtsSynthesizeResult>>();

function resolveMossTtsUrl(raw?: string): string {
  const base = (raw || 'http://127.0.0.1:8003/v1/audio/speech').trim().replace(/\/+$/, '');
  if (/\/v1\/audio\/speech$/i.test(base)) return base;
  if (/\/v1$/i.test(base)) return `${base}/audio/speech`;
  return `${base}/v1/audio/speech`;
}

// Synthesize TTS using a configured engine (with a local fallback for offline preview).
app.post('/api/tts/synthesize', async (req, res) => {
  try {
    const {
      sceneId,
      text: rawText,
      provider,
      voiceId,
      language = DEFAULT_CONTENT_LANGUAGE,
      speed = 1.0,
      durationSeconds = 60,
      openformosa,
      mingTts,
      omniVoice,
      mossTts,
      customVoice,
      skipCache = false,
    } = req.body as {
      sceneId: string;
      text: string;
      provider: VoiceProfileProvider | 'browser-fallback';
      voiceId?: string;
      language?: string;
      speed?: number;
      durationSeconds?: number;
      openformosa?: { baseUrl?: string; apiKey?: string; model?: string; voice?: string };
      mingTts?: { baseUrl?: string; apiKey?: string; model?: string; speaker?: string; style?: string };
      omniVoice?: { baseUrl?: string; apiKey?: string; model?: string; voice?: string };
      mossTts?: { baseUrl?: string; apiKey?: string; model?: string; voice?: string };
      customVoice?: {
        profileId?: string;
        fileName?: string;
        provider?: VoiceProfileProvider;
        remoteVoiceId?: string;
      };
      skipCache?: boolean;
    };

    const text = splitScriptIntoSentences(rawText || '').join('\n\n') || rawText || '';
    const storedProfile = customVoice?.profileId
      ? readVoiceProfiles().find((p) => p.id === customVoice.profileId)
      : undefined;
    const resolvedFileName = storedProfile?.fileName || customVoice?.fileName;
    const resolvedRemoteVoiceId =
      (storedProfile?.provider === provider ? storedProfile?.remoteVoiceId : undefined) ||
      (customVoice?.provider === provider ? customVoice?.remoteVoiceId : undefined);
    const resolvedRefText = storedProfile?.referenceText;

    const voiceSampleFile =
      resolvedFileName && VOICE_SAMPLE_FILE_RE.test(resolvedFileName)
        ? path.join(VOICE_SAMPLES_DIR, resolvedFileName)
        : null;
    const referenceAudio =
      voiceSampleFile && fs.existsSync(voiceSampleFile)
        ? {
            reference_audio: fs.readFileSync(voiceSampleFile).toString('base64'),
            reference_audio_format: path.extname(voiceSampleFile).slice(1),
            ...(resolvedRefText ? { reference_text: resolvedRefText } : {}),
          }
        : null;

    const mossReferenceAudio = referenceAudio
      ? `data:audio/${referenceAudio.reference_audio_format === 'm4a' ? 'mp4' : referenceAudio.reference_audio_format};base64,${referenceAudio.reference_audio}`
      : undefined;
    const ttsLanguage = getContentLanguage(language).value;
    const safeId = (sceneId || `scene-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
    const isVoicePreview = safeId.startsWith('voice-preview-');
    const engine = provider==='ming-3.0'?mingTts:provider==='omnivoice'?omniVoice:provider==='moss-tts'?mossTts:openformosa;
    const ttsCacheVersion = 'v6|'+JSON.stringify([engine?.baseUrl,engine?.model,mingTts?.style,resolvedRefText])+'|';
    const cacheHash = crypto
      .createHash('sha1')
      .update(
        `${ttsCacheVersion}${provider}|${ttsLanguage}|${resolvedRemoteVoiceId || voiceId || ''}|${referenceAudio ? resolvedFileName : ''}|${speed}|${text || ''}`
      )
      .digest('hex')
      .slice(0, 14);
    const cachedMp3 = `tts-${cacheHash}.mp3`;
    const cachedMp3Path = path.join(AUDIO_DIR, cachedMp3);
    // Only reuse cached Edge-TTS MP3 when browser-fallback was explicitly requested;
    // never let a stale fallback MP3 shadow OpenFormosa/Ming-3.0 or custom voice previews.
    if (
      !skipCache &&
      !isVoicePreview &&
      provider === 'browser-fallback' &&
      !referenceAudio &&
      !resolvedRemoteVoiceId &&
      fs.existsSync(cachedMp3Path) &&
      fs.statSync(cachedMp3Path).size > 512
    ) {
      const cachedBuf = fs.readFileSync(cachedMp3Path);
      const measuredDuration = getAudioDurationSec(cachedBuf, 'mp3') ?? durationSeconds;
      res.json({
        ok: true,
        mode: 'cached',
        note: '使用快取語音音軌',
        audioUrl: `/audio/${cachedMp3}`,
        durationSec: measuredDuration,
        captions: fs.existsSync(`${cachedMp3Path}.cues.json`) ? JSON.parse(fs.readFileSync(`${cachedMp3Path}.cues.json`,'utf8')) : generateAlignedCaptions(text, measuredDuration, cachedMp3Path),
      });
      return;
    }

    const wavFileName = `${safeId}-${cacheHash}.wav`;
    const wavFilePath = path.join(AUDIO_DIR, wavFileName);
    const mp3FileName = cachedMp3;
    const mp3FilePath = cachedMp3Path;

    // Reuse cached WAV for OpenFormosa / Ming-3.0 / OmniVoice when the exact same scene, voice, speed, and script already succeeded.
    if (
      !skipCache &&
      !isVoicePreview &&
      (provider === 'openformosa' || provider === 'ming-3.0' || provider === 'omnivoice' || provider === 'moss-tts') &&
      fs.existsSync(wavFilePath) &&
      fs.statSync(wavFilePath).size > 512
    ) {
      const cachedBuf = fs.readFileSync(wavFilePath);
      const measuredDuration = getAudioDurationSec(cachedBuf, 'wav') ?? durationSeconds;
      res.json({
        ok: true,
        mode: 'cached',
        note: '使用快取語音音軌',
        audioUrl: `/audio/${wavFileName}`,
        durationSec: measuredDuration,
        captions: generateAlignedCaptions(text, measuredDuration, wavFilePath),
      });
      return;
    }

    const dedupeKey = `${provider}|${safeId}|${cacheHash}`;
    const existingInFlight = !skipCache ? inFlightTtsRequests.get(dedupeKey) : undefined;
    if (existingInFlight) {
      const sharedResult = await existingInFlight;
      res.json(sharedResult);
      return;
    }

    const jobTrackingKey = `${dedupeKey}|${Date.now()}`;
    const openformosaUrl = resolveOpenFormosaUrl(openformosa?.baseUrl);
    const omniVoiceUrl = omniVoice?.baseUrl?.trim() || 'http://127.0.0.1:8002/v1/tts';
    const mossTtsUrl = resolveMossTtsUrl(mossTts?.baseUrl);
    const now = Date.now();
    activeTtsJobs.set(jobTrackingKey, {
      sceneId: sceneId || safeId,
      provider,
      voice:
        resolvedRemoteVoiceId ||
        voiceId ||
        (provider === 'omnivoice'
          ? omniVoice?.voice
          : provider === 'moss-tts'
          ? mossTts?.voice
          : provider === 'ming-3.0'
          ? mingTts?.speaker
          : openformosa?.voice) ||
        'default',
      textChars: (text || '').length,
      stage: 'checking-cache',
      stageLabel: '檢查快取與準備合成任務...',
      startedAt: now,
      stageStartedAt: now,
      updatedAt: now,
      engineUrl:
        provider === 'openformosa'
          ? openformosaUrl
          : provider === 'omnivoice'
          ? omniVoiceUrl
          : provider === 'moss-tts'
          ? mossTtsUrl
          : mingTts?.baseUrl,
    });

    const synthesizeTask = (async (): Promise<TtsSynthesizeResult> => {
      let finalFileName = wavFileName;
      let mode: 'openformosa' | 'ming-3.0' | 'omnivoice' | 'moss-tts' | 'neural-fallback' | 'local-fallback' = 'local-fallback';
      let note = '';

      if (
        provider === 'openformosa' &&
        openformosaUrl &&
        (ttsLanguage === 'zh-TW' || ttsLanguage === 'en-US')
      ) {
        try {
          updateActiveTtsJob(
            jobTrackingKey,
            'synthesizing',
            `正在透過 OpenFormosa (BlueMagpie-TTS) 合成語音 (${(text || '').length} 字)...`
          );
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (openformosa?.apiKey) headers.Authorization = `Bearer ${openformosa.apiKey}`;
          const resp = await postJsonForBuffer(openformosaUrl, headers, {
            model: openformosa?.model || 'OpenFormosa/BlueMagpie-TTS',
            voice: resolvedRemoteVoiceId || voiceId || openformosa?.voice || 'hung_yi_lee',
            input: text,
            speed,
            response_format: 'wav',
            ...referenceAudio,
          });
          if (resp.status >= 200 && resp.status < 300) {
            fs.writeFileSync(wavFilePath, resp.buffer);
            mode = 'openformosa';
          } else {
            note = `OpenFormosa (BlueMagpie-TTS) HTTP ${resp.status} — 已使用神經網路語音合成`;
          }
        } catch (e) {
          const errCode = (e as NodeJS.ErrnoException | undefined)?.code;
          note =
            errCode === 'ETIMEDOUT'
              ? `OpenFormosa (BlueMagpie-TTS) 推論逾時 (${openformosaUrl}) — 已使用神經網路語音合成`
              : `OpenFormosa (BlueMagpie-TTS) 本地端點未啟動 (${openformosaUrl}) — 已使用神經網路語音合成`;
        }
      } else if (provider === 'ming-3.0' && mingTts?.baseUrl) {
        try {
          updateActiveTtsJob(
            jobTrackingKey,
            'synthesizing',
            `正在透過 Ming-3.0-TTS 合成語音 (${(text || '').length} 字)...`
          );
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (mingTts.apiKey) headers.Authorization = `Bearer ${mingTts.apiKey}`;
          const resp = await postJsonForBuffer(mingTts.baseUrl, headers, {
            model: mingTts.model || 'inclusionAI/Ming-3.0-tts',
            text,
            speaker: resolvedRemoteVoiceId || voiceId || mingTts.speaker || 'ming-tech-zh-en',
            style: mingTts.style || 'professional-training',
            language: ttsLanguage,
            speed,
            ...referenceAudio,
          });
          if (resp.status >= 200 && resp.status < 300) {
            fs.writeFileSync(wavFilePath, resp.buffer);
            mode = 'ming-3.0';
          } else {
            note = `Ming-3.0-TTS HTTP ${resp.status} — 已使用神經網路語音合成`;
          }
        } catch (e) {
          const errCode = (e as NodeJS.ErrnoException | undefined)?.code;
          note =
            errCode === 'ETIMEDOUT'
              ? `Ming-3.0-TTS 推論逾時 — 已使用神經網路語音合成`
              : `Ming-3.0-TTS 本地端點未啟動 — 已使用神經網路語音合成`;
        }
      } else if (provider === 'moss-tts' && mossTtsUrl) {
        try {
          updateActiveTtsJob(
            jobTrackingKey,
            'synthesizing',
            `正在透過 MOSS-TTS 合成語音${referenceAudio ? '（自訂聲線）' : ''} (${(text || '').length} 字)...`
          );
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (mossTts?.apiKey) headers.Authorization = `Bearer ${mossTts.apiKey}`;
          const mossLanguage = getContentLanguage(ttsLanguage).promptName;
          const resp = await postJsonForBuffer(mossTtsUrl, headers, {
            model: mossTts?.model || 'OpenMOSS-Team/MOSS-TTS-v1.5',
            voice: resolvedRemoteVoiceId || voiceId || mossTts?.voice || 'default',
            input: text,
            language: mossLanguage,
            response_format: 'wav',
            ...(mossReferenceAudio
              ? {
                  ref_audio: mossReferenceAudio,
                  ...(referenceAudio?.reference_text ? { ref_text: referenceAudio.reference_text } : {}),
                }
              : {}),
          });
          if (resp.status >= 200 && resp.status < 300) {
            fs.writeFileSync(wavFilePath, resp.buffer);
            mode = 'moss-tts';
          } else {
            note = `MOSS-TTS HTTP ${resp.status} — 已使用神經網路語音合成`;
          }
        } catch (e) {
          const errCode = (e as NodeJS.ErrnoException | undefined)?.code;
          note =
            errCode === 'ETIMEDOUT'
              ? `MOSS-TTS 推論逾時 (${mossTtsUrl}) — 已使用神經網路語音合成`
              : `MOSS-TTS 端點未啟動 (${mossTtsUrl}) — 已使用神經網路語音合成`;
        }
      } else if (provider === 'omnivoice' && omniVoiceUrl) {
        try {
          updateActiveTtsJob(
            jobTrackingKey,
            'synthesizing',
            `正在透過 OmniVoice 合成語音 (${(text || '').length} 字)...`
          );
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (omniVoice?.apiKey) headers.Authorization = `Bearer ${omniVoice.apiKey}`;
          const resp = await postJsonForBuffer(omniVoiceUrl, headers, {
            model: omniVoice?.model || 'k2-fsa/OmniVoice',
            text,
            input: text,
            voice: resolvedRemoteVoiceId || voiceId || omniVoice?.voice || 'default',
            language: ttsLanguage,
            speed,
            response_format: 'wav',
            ...referenceAudio,
          });
          if (resp.status >= 200 && resp.status < 300) {
            fs.writeFileSync(wavFilePath, resp.buffer);
            mode = 'omnivoice';
          } else {
            note = `OmniVoice HTTP ${resp.status} — 已使用神經網路語音合成`;
          }
        } catch (e) {
          const errCode = (e as NodeJS.ErrnoException | undefined)?.code;
          note =
            errCode === 'ETIMEDOUT'
              ? `OmniVoice 推論逾時 (${omniVoiceUrl}) — 已使用神經網路語音合成`
              : `OmniVoice 本地端點未啟動 (${omniVoiceUrl}) — 已使用神經網路語音合成`;
        }
      } else {
        note =
          provider === 'openformosa'
            ? ttsLanguage === 'zh-TW' || ttsLanguage === 'en-US'
              ? 'OpenFormosa API 未設定或無法連線，已切換至所選語言的神經網路語音'
              : 'OpenFormosa 不支援此語言，已切換至對應的神經網路語音'
            : provider === 'omnivoice'
            ? 'OmniVoice 本地端點未設定或無法連線，已切換至所選語言的神經網路語音'
            : provider === 'moss-tts'
            ? 'MOSS-TTS 端點未設定或無法連線，已切換至所選語言的神經網路語音'
            : 'Ming-3.0-TTS 本地端點未連線，已切換至所選語言的神經網路語音';
      }

      if (mode === 'local-fallback') {
        try {
          updateActiveTtsJob(
            jobTrackingKey,
            'fallback-edge',
            `正在使用快速神經網路語音 (Edge TTS) 合成 (${(text || '').length} 字)...`
          );
          const edgeVoice = getContentLanguage(ttsLanguage).edgeVoice;
          const tts = new MsEdgeTTS();
          await tts.setMetadata(edgeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,{sentenceBoundaryEnabled:true});
          const ratePct = Math.round((speed - 1) * 100);
          const rateStr = ratePct >= 0 ? `+${ratePct}%` : `${ratePct}%`;
          const sanitizedText = (text || '')
            .replace(/</g, ' ')
            .replace(/>/g, ' ')
            .trim() || '請輸入旁白內容';
          const { audioStream,metadataStream } = tts.toStream(sanitizedText, { rate: rateStr });
          const metadata:string[]=[];
          metadataStream?.on('data',chunk=>metadata.push(chunk.toString()));
          metadataStream?.on('error',()=>{metadata.length=0;});
          const chunks: Buffer[] = [];
          for await (const chunk of audioStream) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const audioBuf = Buffer.concat(chunks);
          if (audioBuf.length > 0) {
            fs.writeFileSync(mp3FilePath, audioBuf);
            const cues=edgeSentenceCaptions(metadata);
            if(cues.length)fs.writeFileSync(`${mp3FilePath}.cues.json`,JSON.stringify(cues));
            finalFileName = mp3FileName;
            mode = 'neural-fallback';
            if (referenceAudio) note += ' (備援語音無法複製自訂聲線)';
          } else {
            throw new Error('Empty audio stream');
          }
        } catch (edgeErr) {
          console.warn('Neural TTS fallback failed, using local silent WAV:', edgeErr);
          updateActiveTtsJob(
            jobTrackingKey,
            'fallback-silent',
            '正在生成離線靜音時序軌...'
          );
          const wordCount = Math.max(10, text.length);
          const estDuration = Math.min(durationSeconds, Math.max(5, Math.round(wordCount / 5)));
          createSilentOrToneWav(estDuration, wavFilePath);
          note += ' (離線模式：已生成靜音時序軌)';
        }
      }

      updateActiveTtsJob(jobTrackingKey, 'measuring-audio', '正在量測語音實測長度並校正場景時長...');
      const finalFilePath = path.join(AUDIO_DIR, finalFileName);
      let measuredDuration = durationSeconds;
      if (fs.existsSync(finalFilePath)) {
        const finalBuf = fs.readFileSync(finalFilePath);
        measuredDuration =
          getAudioDurationSec(finalBuf, path.extname(finalFileName)) ?? durationSeconds;
      }

      return {
        ok: true,
        mode,
        note,
        audioUrl: `/audio/${finalFileName}`,
        durationSec: measuredDuration,
        captions: fs.existsSync(`${finalFilePath}.cues.json`) ? JSON.parse(fs.readFileSync(`${finalFilePath}.cues.json`,'utf8')) : generateAlignedCaptions(text, measuredDuration, finalFilePath),
      };
    })();

    if (!skipCache) {
      inFlightTtsRequests.set(dedupeKey, synthesizeTask);
    }
    try {
      const result = await synthesizeTask;
      res.json(result);
    } finally {
      activeTtsJobs.delete(jobTrackingKey);
      if (!skipCache && inFlightTtsRequests.get(dedupeKey) === synthesizeTask) {
        inFlightTtsRequests.delete(dedupeKey);
      }
    }
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'TTS synthesis failed' });
  }
});

// Validate project quality before preview/render
app.post('/api/validate', (req, res) => {
  try {
    const body = req.body as {
      project?: Pick<TrainingProject, 'scenes' | 'language' | 'title'>;
      requireAudio?: boolean;
    };
    const project = body.project || (body as unknown as Pick<TrainingProject, 'scenes' | 'language' | 'title'>);
    if (!project || !Array.isArray(project.scenes)) {
      res.status(400).json({ error: '缺少有效的專案場景資料' });
      return;
    }
    const report = evaluateProjectQuality(project, {
      requireAudio: Boolean(body.requireAudio),
    });
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : '品質驗證失敗' });
  }
});

// Render midpoint PNG preview stills for every scene
app.post('/api/preview-stills', async (req, res) => {
  try {
    if (!isRenderAuthorized(req)) {
      res.status(401).json({ error: 'Invalid render token' });
      return;
    }
    if (activeRenderCount() + previewStillsJobs.size >= MAX_CONCURRENT_RENDERS) {
      res.status(429).json({ error: `Render queue limit reached (${MAX_CONCURRENT_RENDERS} active)` });
      return;
    }
    const { projectTitle, scenes, captionStyle, videoTheme, technicalTermsWhitelist, scene3dMode, language } = req.body as {
      projectTitle: string;
      scenes: SceneSpec[];
      captionStyle?: TrainingProject['captionStyle'];
      videoTheme?: TrainingProject['videoTheme'];
      technicalTermsWhitelist?: string[];
      scene3dMode?: TrainingProject['scene3dMode'];
      language?: TrainingProject['language'];
    };
    if (!Array.isArray(scenes) || scenes.length === 0) {
      res.status(400).json({ error: '沒有可預覽的場景' });
      return;
    }

    const jobId = `stills-${Date.now()}`;
    previewStillsJobs.set(jobId, {
      id: jobId,
      status: 'bundling',
      progress: 0,
      totalScenes: scenes.length,
      completedScenes: 0,
      stills: [],
    });
    res.json({ jobId });

    (async () => {
      try {
        const bundleLocation = await getRemotionBundle();
        const job = previewStillsJobs.get(jobId);
        if (job) job.progress = 20;

        const inputProps = {
          projectTitle: projectTitle || 'Technical Training',
          scenes,
          audioBaseUrl: 'http://localhost:3001',
          captionStyle,
          videoTheme,
          technicalTermsWhitelist: technicalTermsWhitelist ?? [],
          scene3dMode: scene3dMode ?? 'procedural',
          language,
        };

        const composition = await selectComposition({
          serveUrl: bundleLocation,
          id: 'TechTrainingVideo',
          inputProps,
          ...(REMOTION_BROWSER_EXECUTABLE ? { browserExecutable: REMOTION_BROWSER_EXECUTABLE } : {}),
        });

        const jobDir = path.join(PREVIEW_STILLS_DIR, jobId);
        fs.mkdirSync(jobDir, { recursive: true });

        const previewJob = previewStillsJobs.get(jobId);
        if (previewJob) {
          previewJob.status = 'rendering';
          previewJob.progress = 20;
        }

        const stills: ScenePreviewStill[] = [];
        let cursor = 0;

        for (let i = 0; i < scenes.length; i++) {
          const scene = scenes[i];
          const frames = sceneTimeline(scene, VIDEO_FPS).frames;
          const midpointFrame = cursor + Math.floor(frames / 2);
          cursor += frames;

          const safeSceneId = (scene.id || `scene-${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, '');
          const fileName = `${String(i + 1).padStart(2, '0')}-${safeSceneId}.png`;
          const outputPath = path.join(jobDir, fileName);

          await renderStill({
            composition,
            serveUrl: bundleLocation,
            output: outputPath,
            frame: midpointFrame,
            inputProps,
            imageFormat: 'png',
            ...(REMOTION_BROWSER_EXECUTABLE ? { browserExecutable: REMOTION_BROWSER_EXECUTABLE } : {}),
          });

          stills.push({
            sceneIndex: i,
            sceneId: scene.id,
            title: scene.title || `Scene ${i + 1}`,
            frame: midpointFrame,
            imageUrl: `/output/previews/${jobId}/${fileName}`,
          });

          const current = previewStillsJobs.get(jobId);
          if (current) {
            current.completedScenes = i + 1;
            current.stills = [...stills];
            current.progress = 20 + Math.round(((i + 1) / scenes.length) * 80);
          }
        }

        previewStillsJobs.set(jobId, {
          id: jobId,
          status: 'done',
          progress: 100,
          totalScenes: scenes.length,
          completedScenes: scenes.length,
          stills,
        });
      } catch (err) {
        console.error('Preview stills render failed:', err);
        previewStillsJobs.set(jobId, {
          id: jobId,
          status: 'error',
          progress: 0,
          totalScenes: scenes.length,
          completedScenes: 0,
          stills: [],
          error: err instanceof Error ? err.message : '場景靜態預覽產生失敗',
        });
      }
    })();
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : '無法啟動場景預覽' });
  }
});

app.post('/api/captions/srt', upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: '請上傳 .srt 或 .vtt 字幕檔' });
    return;
  }
  try {
    const input = req.file.buffer.toString('utf8');
    const parsed = parseSrt({ input, strict: false });
    res.json({ captions: parsed.captions });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : '字幕解析失敗' });
  }
});

app.get('/api/preview-stills/:jobId', (req, res) => {
  const job = previewStillsJobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: 'Preview job not found' });
    return;
  }
  res.json(job);
});

// Start Remotion MP4 Render Job
app.post('/api/render', async (req, res) => {
  try {
    if (!isRenderAuthorized(req)) {
      res.status(401).json({ error: 'Invalid render token' });
      return;
    }
    if (activeRenderCount() >= MAX_CONCURRENT_RENDERS) {
      res.status(429).json({ error: `Render queue limit reached (${MAX_CONCURRENT_RENDERS} active)` });
      return;
    }
    const { projectTitle, scenes, previewOnlySceneIndex, project } = req.body as {
      projectTitle: string;
      scenes: SceneSpec[];
      previewOnlySceneIndex?: number;
      project?: TrainingProject;
    };

    if(!Array.isArray(scenes)||!scenes.length || (previewOnlySceneIndex!==undefined && (!Number.isInteger(previewOnlySceneIndex)||!scenes[previewOnlySceneIndex]))) {
      res.status(400).json({error:'場景或預覽幕次無效。'});
      return;
    }
    if(previewOnlySceneIndex===undefined&&project?.episode){
      const problems=episodeIssues({...project,scenes});
      if(problems.length){res.status(409).json({error:problems.join('、')});return;}
    }
    if (previewOnlySceneIndex === undefined && (project?.illustratedReview || scenes.some(scene=>scene.illustratedBoard))) {
      if (!project?.illustratedReview?.approvedRevision || project.illustratedReview.approvedRevision !== await illustratedRevision({...project,title:projectTitle,scenes})) {
        res.status(409).json({error:'請先檢視並核准目前版本的分鏡圖。'});
        return;
      }
    }
    const renderStarted=Date.now();
    const jobId = `render-${renderStarted}`;
    const { cancelSignal, cancel } = makeCancelSignal();
    saveRenderStatus(jobId, { id: jobId, status: 'bundling', progress: 0, cancel });
    res.json({ jobId });

    // Run async render in background
    (async () => {
      try {
        const bundleLocation = await getRemotionBundle();
        const job = renderJobs.get(jobId);
        if (job) job.progress = 20;
        if (job?.cancelled) throw new Error('Render cancelled');

        const isPreview = typeof previewOnlySceneIndex === 'number' && Boolean(scenes[previewOnlySceneIndex]);
        const selectedScenes = isPreview
          ? [scenes[previewOnlySceneIndex!]]
          : scenes;

        const inputProps = {
          projectTitle,
          scenes: selectedScenes,
          audioBaseUrl: 'http://localhost:3001',
          captionStyle: project?.captionStyle,
          videoTheme: project?.videoTheme,
          backgroundMusic: project?.backgroundMusic,
          technicalTermsWhitelist: project?.technicalTermsWhitelist?.terms ?? [],
          scene3dMode: project?.scene3dMode ?? 'procedural',
          language: project?.language,
        };

        const composition = await selectComposition({
          serveUrl: bundleLocation,
          id: 'TechTrainingVideo',
          inputProps,
          ...(REMOTION_BROWSER_EXECUTABLE ? { browserExecutable: REMOTION_BROWSER_EXECUTABLE } : {}),
        });

        const outFile = `${jobId}.mp4`;
        const outputLocation = path.join(OUTPUT_DIR, outFile);

        saveRenderStatus(jobId, { id: jobId, status: 'rendering', progress: 20, cancel });

        await renderMedia({
          composition,
          serveUrl: bundleLocation,
          ...(REMOTION_BROWSER_EXECUTABLE ? { browserExecutable: REMOTION_BROWSER_EXECUTABLE } : {}),
          codec: 'h264',
          imageFormat: 'png',
          colorSpace: 'bt709',
          outputLocation,
          inputProps,
          cancelSignal,
          onProgress: ({ progress }) => {
            const job = renderJobs.get(jobId);
            if (job) applyRenderProgress(job, progress);
          },
        });

        // Post-render audio + per-scene visual QA verification
        saveRenderStatus(jobId, { id: jobId, status: 'qa', progress: 97 });
        const expectAudio = Boolean(project?.backgroundMusic?.url) || selectedScenes.some(
          (s) => Boolean(s?.tts?.audioUrl && s?.tts?.status === 'ready')
        );
        const audioQa = inspectRenderedMedia(outputLocation, { expectAudio });
        const visualQa = await inspectSceneVisuals({
          scenes: selectedScenes,
          snapshotDirectory: path.join(OUTPUT_DIR, 'qa', jobId),
          snapshotUrlBase: `/output/qa/${jobId}`,
          captureSnapshot: async (task, imagePath) => {
            await renderStill({
              composition,
              serveUrl: bundleLocation,
              output: imagePath,
              frame: Math.min(composition.durationInFrames - 1, task.frame),
              inputProps,
              imageFormat: 'png',
              ...(REMOTION_BROWSER_EXECUTABLE ? { browserExecutable: REMOTION_BROWSER_EXECUTABLE } : {}),
            });
          },
          evaluateSnapshot: (task, imagePath) => compareSceneSnapshotWithLlm({
            imagePath,
            visualDescription: task.visualDescription,
            sceneTitle: task.title,
            sceneScript: task.script,
            llmConfig: project?.llmConfig,
          }),
        });
        const mediaQa = combineMediaQa(audioQa, visualQa);

        const outputUrl = `/output/${outFile}`;
        if (project?.id) {
          try {
            const renderedDuration = projectFrames(selectedScenes,project.fps||30)/(project.fps||30);
            const latest = readSavedProject(project.id);
            writeSavedProject(latest&&Date.parse(latest.updatedAt)>renderStarted?latest.project:project, {
              jobId,
              outputUrl,
              renderedAt: new Date().toISOString(),
              durationSeconds: renderedDuration,
              sceneCount: selectedScenes.length,
              isPreview,
              previewSceneIndex: isPreview ? previewOnlySceneIndex : undefined,
              mediaQa,
            });
          } catch (saveErr) {
            console.warn('Failed to persist rendered project record:', saveErr);
          }
        }

        saveRenderStatus(jobId, {
          id: jobId,
          status: 'done',
          progress: 100,
          outputUrl,
          mediaQa,
        });
      } catch (err) {
        const job = renderJobs.get(jobId);
        if (job?.cancelled) {
          saveRenderStatus(jobId, {
            id: jobId,
            status: 'error',
            progress: job?.progress || 0,
            cancelled: true,
            error: 'Render cancelled',
          });
        } else {
          console.error('Remotion render failed:', err);
          saveRenderStatus(jobId, {
            id: jobId,
            status: 'error',
            progress: 0,
            error: err instanceof Error ? err.message : 'Render failed',
          });
        }
      }
    })();
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to start render' });
  }
});

app.post('/api/render/:jobId/cancel', (req, res) => {
  if (!isRenderAuthorized(req)) {
    res.status(401).json({ error: 'Invalid render token' });
    return;
  }
  const job = renderJobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }
  if (!job.cancel) {
    res.status(409).json({ error: 'Job cannot be cancelled' });
    return;
  }
  job.cancelled = true;
  job.cancel();
  res.json({ ok: true });
});

app.get('/api/render/:jobId', (req, res) => {
  const job = readRenderStatus(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }
  res.json(job);
});

const PORT = 3001;
function cleanExpiredOutputFiles(): void {
  const now = Date.now();
  const previewMaxAgeMs = 24 * 60 * 60 * 1000;
  const mp4MaxAgeMs = 7 * 24 * 60 * 60 * 1000;

  for (const entry of fs.readdirSync(PREVIEW_STILLS_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(PREVIEW_STILLS_DIR, entry.name);
    const stat = fs.statSync(dir);
    if (now - stat.mtimeMs > previewMaxAgeMs) fs.rmSync(dir, { recursive: true, force: true });
  }

  for (const entry of fs.readdirSync(OUTPUT_DIR, { withFileTypes: true })) {
    if (!entry.isFile() || path.extname(entry.name).toLowerCase() !== '.mp4') continue;
    const file = path.join(OUTPUT_DIR, entry.name);
    const stat = fs.statSync(file);
    if (now - stat.mtimeMs > mp4MaxAgeMs) fs.rmSync(file, { force: true });
  }
}

cleanExpiredOutputFiles();
setInterval(cleanExpiredOutputFiles, 60 * 60 * 1000).unref();

app.listen(PORT, () => {
  console.log(`Remotion Tech Training API running at http://localhost:${PORT}`);
});
