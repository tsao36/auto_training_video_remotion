import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { RemotionCreateBrief, RemotionCreateJob } from '../src/types/remotionCreate';

const jobs = new Map<string, RemotionCreateJob>();
const processes = new Map<string, ChildProcess>();
const RUNNER_PATH = process.env.REMOTION_CREATE_RUNNER?.trim() || '';

function resolveCopilotCliEntry(jobsDir: string): string | null {
  const rootDir = path.resolve(jobsDir, '..', '..');
  const entry = path.join(rootDir, 'node_modules', '@github', 'copilot', 'npm-loader.js');
  return fs.existsSync(entry) ? entry : null;
}

const asText = (value: unknown, fallback = '') =>
  typeof value === 'string' ? value.trim() : fallback;

const asNumber = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export function normalizeRemotionCreateBrief(input: unknown): RemotionCreateBrief {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const caption = (raw.caption && typeof raw.caption === 'object'
    ? raw.caption
    : {}) as Record<string, unknown>;
  const prompt = asText(raw.prompt);
  const title = asText(raw.title, 'Untitled Remotion Create');
  const durationSeconds = asNumber(raw.durationSeconds, 60);
  const width = asNumber(raw.width, 1920);
  const height = asNumber(raw.height, 1080);
  const fps = asNumber(raw.fps, 30);
  const narration = ['none', 'tts', 'provided-audio'].includes(String(raw.narration))
    ? raw.narration as RemotionCreateBrief['narration']
    : 'none';
  const editableInputs = Array.isArray(raw.editableInputs)
    ? raw.editableInputs.map((value) => asText(value)).filter(Boolean).slice(0, 24)
    : ['title', 'primary copy', 'accent color', 'caption size'];
  const requestedFontSize = asNumber(caption.fontSize, 60);

  if (!prompt) throw new Error('A non-empty Remotion Create prompt is required.');
  if (durationSeconds < 1 || durationSeconds > 1200) {
    throw new Error('The video duration must be between 1 and 1200 seconds.');
  }
  if (width < 320 || width > 7680 || height < 320 || height > 4320) {
    throw new Error('Invalid video dimensions.');
  }
  if (fps < 24 || fps > 60) throw new Error('The frame rate must be between 24 and 60.');

  return {
    title: title.slice(0, 160),
    prompt: prompt.slice(0, 12_000),
    durationSeconds: Math.round(durationSeconds),
    width: Math.round(width),
    height: Math.round(height),
    fps: Math.round(fps),
    narration,
    narrationScript: asText(raw.narrationScript) || undefined,
    style: asText(raw.style, 'technical documentary').slice(0, 500),
    caption: {
      enabled: caption.enabled !== false,
      fontSize: requestedFontSize >= 40 && requestedFontSize <= 80 ? Math.round(requestedFontSize) : 60,
      progressLine: false,
    },
    editableInputs: [...new Set(editableInputs)],
  };
}

export function buildRemotionCreatePrompt(brief: RemotionCreateBrief): string {
  return `Follow the workspace Remotion instructions and use the remotion-create skill workflow.\n\n` +
    `Create the requested video in the project directory supplied by the runner. ` +
    `Do not infer values that conflict with this brief. Keep composition inputs editable in Remotion Studio.\n\n` +
    `## UI Authored Brief\n\n\`\`\`json\n${JSON.stringify(brief, null, 2)}\n\`\`\`\n\n` +
    `## Required Delivery\n` +
    `- Implement and typecheck the composition before export.\n` +
    `- Preserve the caption rules: no running progress line and font size ${brief.caption.fontSize}px at 1920x1080.\n` +
    `- Write result.json in the project directory with projectDir, compositionId, and a studioCommand. ` +
    `Only include studioUrl when a Studio server was started and its URL was verified reachable.\n`;
}

function writeJob(job: RemotionCreateJob, jobsDir: string): void {
  jobs.set(job.id, job);
  fs.writeFileSync(path.join(jobsDir, job.id, 'job.json'), JSON.stringify(job, null, 2));
}

function readRunnerResult(job: RemotionCreateJob, jobsDir: string): RemotionCreateJob['output'] | undefined {
  const resultPaths = [path.join(job.projectDir, 'result.json'), path.join(jobsDir, job.id, 'result.json')];
  const resultPath = resultPaths.find((candidate) => fs.existsSync(candidate));
  if (!resultPath) return undefined;
  try {
    const result = JSON.parse(fs.readFileSync(resultPath, 'utf8')) as RemotionCreateJob['output'];
    if (!result || typeof result !== 'object') return undefined;
    return {
      projectDir: result.projectDir || job.projectDir,
      studioCommand: result.studioCommand || 'npm run studio',
      compositionId: result.compositionId,
    };
  } catch {
    return undefined;
  }
}

export function createRemotionCreateJob(input: unknown, jobsDir: string): RemotionCreateJob {
  const brief = normalizeRemotionCreateBrief(input);
  const id = `remotion-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const jobDir = path.join(jobsDir, id);
  const projectDir = path.join(jobDir, 'project');
  fs.mkdirSync(path.join(projectDir, 'src'), { recursive: true });
  const rootDir = path.resolve(jobsDir, '..', '..');
  const workspaceInstructions = path.join(rootDir, '.github', 'copilot-instructions.md');
  if (fs.existsSync(workspaceInstructions)) {
    fs.mkdirSync(path.join(projectDir, '.github'), { recursive: true });
    fs.copyFileSync(workspaceInstructions, path.join(projectDir, '.github', 'copilot-instructions.md'));
  }
  const briefPath = path.join(jobDir, 'brief.json');
  const promptPath = path.join(jobDir, 'prompt.md');
  fs.writeFileSync(briefPath, JSON.stringify(brief, null, 2));
  fs.writeFileSync(promptPath, buildRemotionCreatePrompt(brief));
  const runnerConfigured = Boolean(RUNNER_PATH || resolveCopilotCliEntry(jobsDir));
  const job: RemotionCreateJob = {
    id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: runnerConfigured ? 'queued' : 'ready',
    brief,
    briefPath,
    promptPath,
    projectDir,
    runnerConfigured,
  };
  writeJob(job, jobsDir);
  if (runnerConfigured) launchRemotionCreateJob(job, jobsDir);
  return getRemotionCreateJob(id, jobsDir) || job;
}

function launchRemotionCreateJob(job: RemotionCreateJob, jobsDir: string): void {
  const running = {
    ...job,
    updatedAt: new Date().toISOString(),
    status: 'running' as const,
  };
  writeJob(running, jobsDir);
  const copilotCliEntry = resolveCopilotCliEntry(jobsDir);
  const rootDir = path.resolve(jobsDir, '..', '..');
  const command = RUNNER_PATH || process.execPath;
  const args = RUNNER_PATH
    ? [job.promptPath, job.projectDir]
    : [
        copilotCliEntry as string,
        '--trust-folder',
        '--sandbox',
        '--no-ask-user',
        '--allow-tool=write',
        '--allow-tool=shell',
        '--deny-tool=shell(git push)',
        '--deny-tool=shell(rm -rf)',
        '-p',
        fs.readFileSync(job.promptPath, 'utf8'),
      ];
  const child = spawn(command, args, {
    cwd: RUNNER_PATH ? rootDir : job.projectDir,
    env: {
      ...process.env,
      npm_config_cache: path.join(job.projectDir, '.npm-cache'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  processes.set(job.id, child);
  const logPath = path.join(jobsDir, job.id, 'runner.log');
  child.stdout?.pipe(fs.createWriteStream(logPath, { flags: 'a' }));
  child.stderr?.pipe(fs.createWriteStream(logPath, { flags: 'a' }));
  child.once('error', (error) => {
    writeJob({ ...running, status: 'error', error: error.message, updatedAt: new Date().toISOString() }, jobsDir);
    processes.delete(job.id);
  });
  child.once('close', (code, signal) => {
    processes.delete(job.id);
    const current = getRemotionCreateJob(job.id, jobsDir);
    if (current?.status === 'cancelled') return;
    writeJob({
      ...running,
      status: code === 0 ? 'done' : 'error',
      error: code === 0 ? undefined : `Runner exited with code ${code ?? 'unknown'}${signal ? ` (${signal})` : ''}.`,
      output: readRunnerResult(job, jobsDir),
      updatedAt: new Date().toISOString(),
    }, jobsDir);
  });
}

export function getRemotionCreateJob(id: string, jobsDir: string): RemotionCreateJob | null {
  const memoryJob = jobs.get(id);
  if (memoryJob) return { ...memoryJob };
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  const jobPath = path.join(jobsDir, safeId, 'job.json');
  if (!safeId || !fs.existsSync(jobPath)) return null;
  const job = JSON.parse(fs.readFileSync(jobPath, 'utf8')) as RemotionCreateJob;
  jobs.set(safeId, job);
  return { ...job };
}

export function cancelRemotionCreateJob(id: string, jobsDir: string): RemotionCreateJob | null {
  const job = getRemotionCreateJob(id, jobsDir);
  if (!job) return null;
  processes.get(id)?.kill();
  const cancelled: RemotionCreateJob = {
    ...job,
    status: 'cancelled',
    updatedAt: new Date().toISOString(),
  };
  writeJob(cancelled, jobsDir);
  return cancelled;
}

export function readRemotionCreatePrompt(id: string, jobsDir: string): string | null {
  const job = getRemotionCreateJob(id, jobsDir);
  if (!job || !fs.existsSync(job.promptPath)) return null;
  return fs.readFileSync(job.promptPath, 'utf8');
}
