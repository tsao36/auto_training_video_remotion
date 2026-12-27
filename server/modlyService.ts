import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const WORKSPACE_ROOT = process.cwd();
const MODLY_DIR = path.join(WORKSPACE_ROOT, '.modly');
const MODLY_API_DIR = path.join(MODLY_DIR, 'api');
const MODLY_VENV_PYTHON = process.platform === 'win32'
  ? path.join(MODLY_API_DIR, '.venv', 'Scripts', 'python.exe')
  : path.join(MODLY_API_DIR, '.venv', 'bin', 'python');

const FOREIGN_PYTHON_ENV = new Set([
  'PYTHONHOME',
  'PYTHONPATH',
  'PYTHONSTARTUP',
  'PYTHONUSERBASE',
  'PIP_USER',
  'PIP_TARGET',
  'PIP_PREFIX',
  'PIP_REQUIRE_VIRTUALENV',
  'VIRTUAL_ENV',
  'CONDA_PREFIX',
]);

export interface ModlyModelInfo {
  id: string;
  name: string;
  installed: boolean;
  active: boolean;
  description?: string;
}

export interface ModlyStatusResponse {
  installed: boolean;
  apiUrl: string;
  reachable: boolean;
  health?: Record<string, unknown>;
  activeModel: { id?: string; name?: string; status?: string; [key: string]: unknown } | null;
  models: ModlyModelInfo[];
  error?: string;
}

export interface ModlyRunStatusResponse {
  runId: string;
  status: string;
  progress: number;
  step: string;
  workspacePath?: string;
  outputUrl?: string;
  error?: string;
  raw?: Record<string, unknown>;
}

function getModlyUserDataDir(): string {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'Modly');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Modly');
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'Modly');
}

export function resolveModlyApiUrl(): string {
  const envUrl = process.env.MODLY_API_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  try {
    const portFile = path.join(getModlyUserDataDir(), 'api-port');
    const port = Number.parseInt(fs.readFileSync(portFile, 'utf8').trim(), 10);
    if (Number.isInteger(port) && port > 0 && port < 65536) {
      return `http://127.0.0.1:${port}`;
    }
  } catch {
    // Fall back to default Modly port.
  }
  return 'http://127.0.0.1:8765';
}

export function isModlyInstalled(): boolean {
  return fs.existsSync(path.join(MODLY_API_DIR, 'main.py')) && fs.existsSync(MODLY_VENV_PYTHON);
}

async function fetchJson<T>(url: string, init?: RequestInit, timeoutMs = 4000): Promise<T> {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Modly API HTTP ${response.status}: ${text.slice(0, 300)}`);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

export function normalizeModlyModels(rawList: unknown, activeId?: string): ModlyModelInfo[] {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const id = String(item.id || item.model_id || '').trim();
      const name = String(item.name || item.label || id).trim();
      const installed = Boolean(item.installed ?? item.downloaded ?? item.ready ?? false);
      return {
        id,
        name: name || id,
        installed,
        active: Boolean(activeId && id === activeId),
        description: typeof item.description === 'string' ? item.description : undefined,
      };
    })
    .filter((item) => Boolean(item.id));
}

export async function getModlyStatus(): Promise<ModlyStatusResponse> {
  const installed = isModlyInstalled();
  const apiUrl = resolveModlyApiUrl();

  try {
    const health = await fetchJson<Record<string, unknown>>(`${apiUrl}/health`, undefined, 2500);
    const [rawModels, activeModel] = await Promise.all([
      fetchJson<unknown>(`${apiUrl}/model/all`, undefined, 3000).catch(() => []),
      fetchJson<Record<string, unknown>>(`${apiUrl}/model/status`, undefined, 3000).catch(() => null),
    ]);
    const activeId = typeof activeModel?.id === 'string' ? activeModel.id : undefined;
    const models = normalizeModlyModels(rawModels, activeId);
    return {
      installed,
      apiUrl,
      reachable: true,
      health,
      activeModel,
      models,
    };
  } catch (error) {
    return {
      installed,
      apiUrl,
      reachable: false,
      activeModel: null,
      models: [],
      error: error instanceof Error ? error.message : '無法連線至 Modly API',
    };
  }
}

function loadModlyDesktopSettings(): Record<string, string> {
  try {
    const settingsPath = path.join(getModlyUserDataDir(), 'settings.json');
    if (!fs.existsSync(settingsPath)) return {};
    const parsed = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value.trim()) {
        result[key] = value.trim();
      }
    }
    return result;
  } catch {
    return {};
  }
}

function resolveModlyPython(settings: Record<string, string>): string {
  const candidates: string[] = [];
  if (settings.dependenciesDir) {
    candidates.push(
      process.platform === 'win32'
        ? path.join(settings.dependenciesDir, 'venv', 'Scripts', 'python.exe')
        : path.join(settings.dependenciesDir, 'venv', 'bin', 'python'),
    );
  }
  candidates.push(
    process.platform === 'win32'
      ? path.join(getModlyUserDataDir(), 'dependencies', 'venv', 'Scripts', 'python.exe')
      : path.join(getModlyUserDataDir(), 'dependencies', 'venv', 'bin', 'python'),
  );
  candidates.push(MODLY_VENV_PYTHON);
  return candidates.find((candidate) => fs.existsSync(candidate)) || MODLY_VENV_PYTHON;
}

export async function startModlyApi(): Promise<ModlyStatusResponse> {
  const initial = await getModlyStatus();
  if (initial.reachable) return initial;
  if (!initial.installed) {
    return {
      ...initial,
      error: '找不到本地 .modly/api/.venv 環境，請先完成 Modly 安裝。',
    };
  }

  const settings = loadModlyDesktopSettings();
  const pythonExecutable = resolveModlyPython(settings);
  const parsedUrl = new URL(initial.apiUrl);
  const host = parsedUrl.hostname || '127.0.0.1';
  const port = parsedUrl.port || '8765';

  const cleanEnv: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (!FOREIGN_PYTHON_ENV.has(key)) {
      cleanEnv[key] = value;
    }
  }
  cleanEnv.PYTHONUNBUFFERED = '1';
  cleanEnv.PYTHONIOENCODING = 'utf-8';
  cleanEnv.MODELS_DIR = cleanEnv.MODELS_DIR || settings.modelsDir || path.join(os.homedir(), '.modly', 'models');
  cleanEnv.WORKSPACE_DIR = cleanEnv.WORKSPACE_DIR || settings.workspaceDir || path.join(os.homedir(), '.modly', 'workspace');
  if (!cleanEnv.EXTENSIONS_DIR && settings.extensionsDir) {
    cleanEnv.EXTENSIONS_DIR = settings.extensionsDir;
  }
  if (!cleanEnv.HF_TOKEN && settings.hfToken) {
    cleanEnv.HF_TOKEN = settings.hfToken;
    cleanEnv.HUGGING_FACE_HUB_TOKEN = settings.hfToken;
  }

  const child = spawn(
    pythonExecutable,
    ['-m', 'uvicorn', 'main:app', '--host', host, '--port', port],
    {
      cwd: MODLY_API_DIR,
      env: cleanEnv,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    },
  );
  child.unref();

  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const next = await getModlyStatus();
    if (next.reachable) return next;
  }

  return {
    ...(await getModlyStatus()),
    error: '已嘗試啟動 Modly API，但在 10 秒內尚未回應。可手動執行 start-modly.bat 查看日誌。',
  };
}

export function sanitizeSlug(input: string, fallback = 'modly-asset'): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export function extractWorkspacePath(status: Record<string, unknown>): string | undefined {
  const sceneCandidate = status.scene_candidate;
  if (sceneCandidate && typeof sceneCandidate === 'object') {
    const candidatePath = (sceneCandidate as Record<string, unknown>).workspace_path;
    if (typeof candidatePath === 'string' && candidatePath.trim()) {
      return validateWorkspacePath(candidatePath.trim());
    }
  }
  const outputUrl = typeof status.output_url === 'string' ? status.output_url.trim() : '';
  if (!outputUrl) return undefined;
  let pathname = outputUrl;
  try {
    if (/^https?:\/\//i.test(outputUrl)) {
      pathname = new URL(outputUrl).pathname;
    }
  } catch {
    pathname = outputUrl;
  }
  const prefix = '/workspace/';
  const relative = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname.replace(/^\/+/, '');
  return validateWorkspacePath(decodeURIComponent(relative));
}

export function validateWorkspacePath(workspacePath: string): string {
  const normalized = workspacePath.replace(/\\/g, '/');
  const parts = normalized.split('/');
  if (
    !workspacePath
    || workspacePath.startsWith('/')
    || workspacePath.startsWith('\\')
    || /^[a-zA-Z]:/.test(workspacePath)
    || parts.some((part) => part === '..')
  ) {
    throw new Error(`Invalid Modly workspace path: ${workspacePath}`);
  }
  return workspacePath;
}

export async function startModlyImageTo3D(options: {
  fileBuffer: Buffer;
  originalName: string;
  mimeType: string;
  charactersDir: string;
  assetName?: string;
  modelId?: string;
  params?: Record<string, unknown>;
}): Promise<{ runId: string; modelId: string; sourceImageUrl: string; apiUrl: string }> {
  const extension = path.extname(options.originalName || '').toLowerCase() || '.png';
  const allowed = new Set(['.png', '.jpg', '.jpeg', '.webp']);
  if (!allowed.has(extension)) {
    throw new Error('Modly 3D 生成僅支援 PNG、JPG、JPEG 或 WEBP 圖片。');
  }

  const status = await getModlyStatus();
  if (!status.reachable) {
    throw new Error('無法連線至 Modly API，請先點擊「啟動 Modly API」或開啟 Modly 桌面應用程式。');
  }

  const resolvedModelId = (
    options.modelId?.trim()
    || (typeof status.activeModel?.id === 'string' ? status.activeModel.id : '')
    || status.models.find((m) => m.installed)?.id
    || ''
  ).trim();

  if (!resolvedModelId) {
    throw new Error('Modly 尚未安裝任何 3D 生成模型擴充套件。請先在 Modly 桌面版安裝一個模型（例如 Hunyuan3D 2 Mini 或 TripoSG），或先使用「直接轉為 2D 物件資產」。');
  }

  const slug = sanitizeSlug(options.assetName || path.basename(options.originalName, extension), 'modly-source');
  const sourceFileName = `${slug}-${crypto.randomBytes(6).toString('hex')}${extension}`;
  fs.mkdirSync(options.charactersDir, { recursive: true });
  fs.writeFileSync(path.join(options.charactersDir, sourceFileName), options.fileBuffer);
  const sourceImageUrl = `/characters/${sourceFileName}`;

  const form = new FormData();
  form.append('model_id', resolvedModelId);
  form.append('params', JSON.stringify(options.params || {}));
  form.append(
    'image',
    new Blob([new Uint8Array(options.fileBuffer)], { type: options.mimeType || 'image/png' }),
    options.originalName || sourceFileName,
  );

  const started = await fetchJson<Record<string, unknown>>(
    `${status.apiUrl}/workflow-runs/from-image`,
    { method: 'POST', body: form },
    30_000,
  );

  const runId = typeof started.run_id === 'string' ? started.run_id : '';
  if (!runId) {
    throw new Error(`Modly 未回傳 run_id：${JSON.stringify(started).slice(0, 200)}`);
  }

  return {
    runId,
    modelId: resolvedModelId,
    sourceImageUrl,
    apiUrl: status.apiUrl,
  };
}

export async function getModlyRunStatus(runId: string): Promise<ModlyRunStatusResponse> {
  const apiUrl = resolveModlyApiUrl();
  const data = await fetchJson<Record<string, unknown>>(
    `${apiUrl}/workflow-runs/${encodeURIComponent(runId)}`,
    undefined,
    10_000,
  );
  const status = String(data.status || 'unknown');
  const progress = typeof data.progress === 'number' ? data.progress : 0;
  const step = typeof data.step === 'string' ? data.step : '';
  const error = typeof data.error === 'string' ? data.error : undefined;
  let workspacePath: string | undefined;
  if (status === 'done') {
    workspacePath = extractWorkspacePath(data);
  }
  return {
    runId,
    status,
    progress,
    step,
    workspacePath,
    outputUrl: typeof data.output_url === 'string' ? data.output_url : undefined,
    error,
    raw: data,
  };
}

export async function cancelModlyRun(runId: string): Promise<Record<string, unknown>> {
  const apiUrl = resolveModlyApiUrl();
  return fetchJson<Record<string, unknown>>(
    `${apiUrl}/workflow-runs/${encodeURIComponent(runId)}/cancel`,
    { method: 'POST' },
    10_000,
  );
}

export async function importModlyRunAsGlb(options: {
  runId: string;
  charactersDir: string;
  assetName?: string;
}): Promise<{ modelUrl: string; fileName: string; sizeBytes: number; workspacePath: string }> {
  const run = await getModlyRunStatus(options.runId);
  if (run.status !== 'done') {
    throw new Error(`Modly 任務尚未完成（目前狀態：${run.status}）`);
  }
  if (!run.workspacePath) {
    throw new Error('Modly 任務完成但未提供輸出模型路徑。');
  }

  const apiUrl = resolveModlyApiUrl();
  const exportUrl = `${apiUrl}/export/glb?path=${encodeURIComponent(run.workspacePath)}`;
  const response = await fetch(exportUrl, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`匯出 GLB 失敗 (HTTP ${response.status}): ${detail.slice(0, 200)}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length === 0) {
    throw new Error('Modly 匯出的 GLB 檔案為空。');
  }

  const slug = sanitizeSlug(options.assetName || 'modly-3d', 'modly-3d');
  const fileName = `modly-${slug}-${crypto.randomBytes(6).toString('hex')}.glb`;
  fs.mkdirSync(options.charactersDir, { recursive: true });
  fs.writeFileSync(path.join(options.charactersDir, fileName), buffer);

  return {
    modelUrl: `/characters/${fileName}`,
    fileName,
    sizeBytes: buffer.length,
    workspacePath: run.workspacePath,
  };
}
