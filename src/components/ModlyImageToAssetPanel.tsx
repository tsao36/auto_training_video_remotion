import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  CheckCircle2,
  Cpu,
  ImagePlus,
  Loader2,
  Play,
  RefreshCw,
  Square,
  Upload,
  AlertCircle,
} from 'lucide-react';
import type { CharacterRecord, StudioCategory } from './CharacterStudio';
import { inferAssetEnglishName } from '../utils/assetEnglishNames';

interface ModlyModelInfo {
  id: string;
  name: string;
  installed: boolean;
  active: boolean;
  description?: string;
}

interface ModlyStatusResponse {
  installed: boolean;
  apiUrl: string;
  reachable: boolean;
  activeModel?: { id?: string; name?: string; status?: string } | null;
  models: ModlyModelInfo[];
  error?: string;
}

interface ModlyRunState {
  runId: string;
  modelId: string;
  sourceImageUrl: string;
  status: string;
  progress: number;
  step: string;
}

interface ModlyImageToAssetPanelProps {
  defaultCategory?: StudioCategory;
  onAssetCreated: (asset: CharacterRecord, message: string) => void;
}

const CATEGORY_OPTIONS: Array<{ value: StudioCategory; label: string }> = [
  { value: 'item', label: '物品 / 場景物件 (Object)' },
  { value: 'character', label: '角色 (Character)' },
  { value: 'background', label: '背景 (Background)' },
  { value: 'other', label: '其他資產 (Other)' },
];

// Raw TripoSG output is ~3M triangles (~55 MB GLB), too heavy for smooth Remotion
// playback. Ask Modly to decimate it to a Remotion-friendly budget.
export const TRIPOSG_TARGET_FACES = 100_000;

export function getModlyGenerationParams(modelId?: string): Record<string, unknown> {
  if (modelId?.toLowerCase().startsWith('triposg')) {
    return { faces: TRIPOSG_TARGET_FACES };
  }
  return {};
}

async function parseJsonSafe<T>(response: Response): Promise<T> {
  const raw = await response.text();
  if (!raw.trim()) {
    throw new Error(
      `後端 API 回傳空內容 (HTTP ${response.status})。請確認本地開發伺服器 (npm run dev:server) 正在執行，或重新整理目前頁面。`,
    );
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(`後端 API 回傳非 JSON 內容 (HTTP ${response.status})：${raw.slice(0, 120)}`);
  }
}

export const ModlyImageToAssetPanel: React.FC<ModlyImageToAssetPanelProps> = ({
  defaultCategory = 'item',
  onAssetCreated,
}) => {
  const [modlyStatus, setModlyStatus] = useState<ModlyStatusResponse | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [startingApi, setStartingApi] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState('');

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [dragActive, setDragActive] = useState(false);

  const [assetName, setAssetName] = useState('');
  const [englishName, setEnglishName] = useState('');
  const [category, setCategory] = useState<StudioCategory>(defaultCategory);
  const [role, setRole] = useState('Remotion 場景自訂物件資產');

  const [busyMode, setBusyMode] = useState<'idle' | 'uploading-2d' | 'modly-3d' | 'importing-glb'>('idle');
  const [activeRun, setActiveRun] = useState<ModlyRunState | null>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<number | null>(null);

  const clearPollTimer = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshModlyStatus = useCallback(async () => {
    setCheckingStatus(true);
    try {
      const response = await fetch('/api/modly/status');
      const data = await parseJsonSafe<ModlyStatusResponse>(response);
      setModlyStatus(data);
      const installedModels = (data.models || []).filter((m) => m.installed);
      setSelectedModelId((current) => {
        if (current && installedModels.some((m) => m.id === current)) return current;
        if (data.activeModel?.id) return data.activeModel.id;
        return installedModels[0]?.id || data.models?.[0]?.id || '';
      });
    } catch {
      setModlyStatus({
        installed: false,
        apiUrl: 'http://127.0.0.1:8765',
        reachable: false,
        models: [],
        error: '無法連線至本地 API 伺服器',
      });
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    void refreshModlyStatus();
    return () => clearPollTimer();
  }, [refreshModlyStatus, clearPollTimer]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const handleSelectFile = (nextFile: File | undefined | null) => {
    if (!nextFile) return;
    setError('');
    setInfo('');
    setFile(nextFile);
    const baseName = nextFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (!assetName.trim() && baseName) {
      setAssetName(baseName);
    }
  };

  const handleStartModlyApi = async () => {
    setStartingApi(true);
    setError('');
    setInfo('正在啟動本地 Modly FastAPI 服務…');
    try {
      const response = await fetch('/api/modly/start', { method: 'POST' });
      const data = await parseJsonSafe<ModlyStatusResponse>(response);
      setModlyStatus(data);
      if (data.reachable) {
        setInfo('Modly API 已啟動並連線成功。');
        const installedModels = (data.models || []).filter((m) => m.installed);
        if (data.activeModel?.id) setSelectedModelId(data.activeModel.id);
        else if (installedModels[0]?.id) setSelectedModelId(installedModels[0].id);
      } else {
        setError(data.error || '無法啟動 Modly API');
        setInfo('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '啟動 Modly API 失敗');
      setInfo('');
    } finally {
      setStartingApi(false);
    }
  };

  const buildCharacterRecord = (params: {
    imageUrl: string;
    modelUrl?: string;
    sourceName?: string;
  }): CharacterRecord => {
    const finalName = assetName.trim() || file?.name.replace(/\.[^.]+$/, '') || '自訂圖片資產';
    const id = `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    return {
      id,
      name: finalName,
      englishName: englishName.trim() || inferAssetEnglishName(finalName, { id, category }),
      role: role.trim() || (params.modelUrl ? 'Modly 圖片轉 3D 物件' : '上傳圖片物件資產'),
      category,
      style: 'uploaded',
      pose: 'standing',
      skin: '#CBD5E1',
      hair: '#0F172A',
      shirt: '#334155',
      accent: '#22D3EE',
      imageUrl: params.imageUrl,
      modelUrl: params.modelUrl,
      sourceName: params.sourceName,
      artStyle: params.modelUrl ? 'technical-3d' : 'editorial-vector',
      builtIn: false,
    };
  };

  const handleCreate2DAsset = async () => {
    if (!file || busyMode !== 'idle') return;
    setBusyMode('uploading-2d');
    setError('');
    setInfo('正在上傳圖片並建立 Character Studio 物件資產…');
    try {
      const slug = (assetName.trim() || file.name.replace(/\.[^.]+$/, '') || 'object')
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .slice(0, 48) || 'object';
      const form = new FormData();
      form.append('file', file);
      form.append('characterId', slug);
      const response = await fetch('/api/characters/upload?kind=image', { method: 'POST', body: form });
      const data = await parseJsonSafe<{ url?: string; error?: string }>(response);
      if (!response.ok || !data.url) {
        throw new Error(data.error || '圖片上傳失敗');
      }
      const record = buildCharacterRecord({
        imageUrl: data.url,
        sourceName: 'Uploaded Image Asset',
      });
      setFile(null);
      setAssetName('');
      setEnglishName('');
      setInfo('');
      onAssetCreated(record, `已建立 Remotion 物件資產「${record.name}」，可直接於場景中使用。`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '建立資產失敗');
      setInfo('');
    } finally {
      setBusyMode('idle');
    }
  };

  const finishModlyImport = useCallback(
    async (run: ModlyRunState) => {
      setBusyMode('importing-glb');
      setInfo('3D 模型生成完成，正在匯出 GLB 並寫入 Remotion 資產庫…');
      try {
        const response = await fetch(`/api/modly/runs/${encodeURIComponent(run.runId)}/import`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: assetName.trim() || file?.name.replace(/\.[^.]+$/, '') }),
        });
        const data = await parseJsonSafe<{ modelUrl?: string; sizeBytes?: number; error?: string }>(response);
        if (!response.ok || !data.modelUrl) {
          throw new Error(data.error || 'GLB 模型匯入失敗');
        }
        const record = buildCharacterRecord({
          imageUrl: run.sourceImageUrl,
          modelUrl: data.modelUrl,
          sourceName: `Modly (${run.modelId})`,
        });
        setActiveRun(null);
        setFile(null);
        setAssetName('');
        setEnglishName('');
        setInfo('');
        setBusyMode('idle');
        const kb = data.sizeBytes ? ` (${Math.round(data.sizeBytes / 1024)} KB)` : '';
        onAssetCreated(record, `已透過 Modly 轉成 3D 物件「${record.name}」${kb} 並加入 Character Studio！`);
      } catch (err) {
        setError(err instanceof Error ? err.message : '匯入 3D 模型失敗');
        setInfo('');
        setActiveRun(null);
        setBusyMode('idle');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assetName, englishName, category, role, file, onAssetCreated],
  );

  // CPU-only TripoSG runs can take over an hour; one dropped status request must not
  // abandon a run that Modly is still computing.
  const pollFailuresRef = useRef(0);
  const MAX_CONSECUTIVE_POLL_FAILURES = 15;

  const pollRun = useCallback(
    async (run: ModlyRunState) => {
      try {
        const response = await fetch(`/api/modly/runs/${encodeURIComponent(run.runId)}`);
        const data = await parseJsonSafe<{
          status?: string;
          progress?: number;
          step?: string;
          error?: string;
        }>(response);
        if (!response.ok) {
          throw new Error(data.error || '查詢 Modly 進度失敗');
        }
        const nextRun: ModlyRunState = {
          ...run,
          status: data.status || 'running',
          progress: typeof data.progress === 'number' ? data.progress : run.progress,
          step: data.step || run.step,
        };
        pollFailuresRef.current = 0;
        setActiveRun(nextRun);

        if (nextRun.status === 'done') {
          clearPollTimer();
          await finishModlyImport(nextRun);
          return;
        }
        if (nextRun.status === 'error' || nextRun.status === 'cancelled' || nextRun.status === 'interrupted') {
          clearPollTimer();
          setError(data.error || `Modly 任務結束：${nextRun.status}`);
          setInfo('');
          setActiveRun(null);
          setBusyMode('idle');
          return;
        }

        pollTimerRef.current = window.setTimeout(() => {
          void pollRun(nextRun);
        }, 2000);
      } catch (err) {
        clearPollTimer();
        pollFailuresRef.current += 1;
        if (pollFailuresRef.current < MAX_CONSECUTIVE_POLL_FAILURES) {
          // Transient failure (proxy hiccup, Modly busy): back off and keep tracking the run.
          const delay = Math.min(30_000, 2000 * 2 ** (pollFailuresRef.current - 1));
          pollTimerRef.current = window.setTimeout(() => {
            void pollRun(run);
          }, delay);
          return;
        }
        pollFailuresRef.current = 0;
        setError(err instanceof Error ? err.message : '輪詢 Modly 狀態時發生錯誤');
        setInfo('');
        setActiveRun(null);
        setBusyMode('idle');
      }
    },
    [clearPollTimer, finishModlyImport],
  );

  const handleConvertWithModly = async () => {
    if (!file || busyMode !== 'idle') return;
    setBusyMode('modly-3d');
    setError('');
    setInfo('正在上傳圖片至 Modly 並啟動 3D 模型生成…');
    try {
      const form = new FormData();
      form.append('image', file);
      if (assetName.trim()) form.append('name', assetName.trim());
      if (selectedModelId) form.append('modelId', selectedModelId);
      const generationParams = getModlyGenerationParams(selectedModelId || modlyStatus?.activeModel?.id);
      if (Object.keys(generationParams).length > 0) {
        form.append('params', JSON.stringify(generationParams));
      }

      const response = await fetch('/api/modly/generate', { method: 'POST', body: form });
      const data = await parseJsonSafe<{
        runId?: string;
        modelId?: string;
        sourceImageUrl?: string;
        error?: string;
      }>(response);
      if (!response.ok || !data.runId || !data.sourceImageUrl) {
        throw new Error(data.error || '無法啟動 Modly 生成任務');
      }

      const initialRun: ModlyRunState = {
        runId: data.runId,
        modelId: data.modelId || selectedModelId || 'auto',
        sourceImageUrl: data.sourceImageUrl,
        status: 'running',
        progress: 5,
        step: 'Modly 正在處理圖片與建立 3D 網格…',
      };
      setActiveRun(initialRun);
      setInfo('');
      pollFailuresRef.current = 0;
      pollTimerRef.current = window.setTimeout(() => {
        void pollRun(initialRun);
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Modly 生成啟動失敗');
      setInfo('');
      setBusyMode('idle');
    }
  };

  const handleCancelRun = async () => {
    if (!activeRun) return;
    clearPollTimer();
    try {
      await fetch(`/api/modly/runs/${encodeURIComponent(activeRun.runId)}/cancel`, { method: 'POST' });
    } catch {
      // Ignore cancel network errors.
    }
    setActiveRun(null);
    setBusyMode('idle');
    setInfo('已取消 Modly 3D 生成任務。');
  };

  const installedModels = (modlyStatus?.models || []).filter((m) => m.installed);
  const canRunModly3D = Boolean(file && modlyStatus?.reachable && installedModels.length > 0 && busyMode === 'idle');

  return (
    <div className="space-y-4">
      {/* Modly Engine Status Bar */}
      <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className={`h-4 w-4 ${modlyStatus?.reachable ? 'text-emerald-400' : 'text-amber-400'}`} />
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <span>Modly 本地 3D 引擎</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    modlyStatus?.reachable
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {modlyStatus?.reachable ? '已連線' : modlyStatus?.installed ? '已安裝（未啟動）' : '未偵測'}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                API：{modlyStatus?.apiUrl || 'http://127.0.0.1:8765'}
                {modlyStatus?.reachable && ` · 已安裝 3D 模型：${installedModels.length}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!modlyStatus?.reachable && modlyStatus?.installed && (
              <button
                type="button"
                onClick={() => void handleStartModlyApi()}
                disabled={startingApi}
                className="flex items-center gap-1.5 rounded-md bg-cyan-400 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
              >
                {startingApi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                {startingApi ? '啟動中…' : '啟動 Modly API'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void refreshModlyStatus()}
              disabled={checkingStatus}
              className="flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1.5 text-[11px] text-slate-300 hover:border-cyan-400 disabled:opacity-50"
              title="重新偵測 Modly 狀態"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
              重新偵測
            </button>
          </div>
        </div>

        {modlyStatus?.reachable && installedModels.length > 0 && (
          <div className="mt-3 flex items-center gap-2">
            <label htmlFor="modly-model-select" className="shrink-0 text-[11px] text-slate-400">
              3D 生成模型
            </label>
            <select
              id="modly-model-select"
              value={selectedModelId}
              onChange={(event) => setSelectedModelId(event.target.value)}
              disabled={busyMode !== 'idle'}
              className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white disabled:opacity-50"
            >
              {installedModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name} {model.active ? '(目前啟用)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {modlyStatus?.reachable && installedModels.length === 0 && (
          <div className="mt-2.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] leading-relaxed text-amber-200">
            Modly API 已啟動，但尚未下載任何 3D 模型擴充套件。請執行 <span className="font-mono">start-modly.bat --desktop</span> 並在 Models 頁面安裝（如 Hunyuan3D 2 Mini 或 TripoSG），或先使用下方「直接建立為 Remotion 2D 物件資產」。
          </div>
        )}
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragActive(false);
          const dropped = event.dataTransfer.files?.[0];
          if (dropped) handleSelectFile(dropped);
        }}
        onClick={() => busyMode === 'idle' && fileInputRef.current?.click()}
        className={`relative flex min-h-[190px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-4 text-center transition ${
          dragActive
            ? 'border-cyan-400 bg-cyan-400/10'
            : 'border-slate-700 bg-slate-950/50 hover:border-cyan-400/60'
        } ${busyMode !== 'idle' ? 'pointer-events-none opacity-75' : ''}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => {
            handleSelectFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        {previewUrl ? (
          <div className="flex flex-col items-center gap-2">
            <img
              src={previewUrl}
              alt="上傳預覽"
              className="max-h-40 max-w-full rounded-md border border-slate-800 bg-slate-900/80 object-contain p-1"
            />
            <div className="text-xs font-semibold text-slate-200">{file?.name}</div>
            <div className="text-[10px] text-slate-400">
              {file ? `${Math.round(file.size / 1024)} KB · 點擊或拖曳其他圖片可更換` : ''}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-cyan-400/10 text-cyan-300">
              <Upload className="h-5 w-5" />
            </div>
            <div className="text-xs font-bold text-white">拖曳圖片到此處，或點擊選擇圖片</div>
            <div className="text-[11px] text-slate-400">支援 PNG、JPG、WEBP，自動轉換為 Character Studio 與 Remotion 影片可用物件</div>
          </div>
        )}
      </div>

      {/* Asset Metadata */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">資產名稱</label>
          <input
            value={assetName}
            onChange={(event) => setAssetName(event.target.value)}
            placeholder="例如：Wi-Fi 8 路由器、測試主機板"
            disabled={busyMode !== 'idle'}
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600 disabled:opacity-50"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">資產類別</label>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value as StudioCategory)}
            disabled={busyMode !== 'idle'}
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white disabled:opacity-50"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">English object name（選填）</label>
          <input
            value={englishName}
            onChange={(event) => setEnglishName(event.target.value)}
            placeholder="Auto-inferred if blank"
            disabled={busyMode !== 'idle'}
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600 disabled:opacity-50"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">用途／定位</label>
          <input
            value={role}
            onChange={(event) => setRole(event.target.value)}
            placeholder="場景物件說明"
            disabled={busyMode !== 'idle'}
            className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600 disabled:opacity-50"
          />
        </div>
      </div>

      {/* Active Modly Run Progress */}
      {activeRun && (
        <div className="space-y-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-bold text-cyan-200">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {activeRun.step || 'Modly 正在生成 3D 模型…'}
            </span>
            <span className="font-mono text-[11px] text-cyan-300">{Math.round(activeRun.progress)}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full bg-cyan-400 transition-all duration-500"
              style={{ width: `${Math.max(5, Math.min(100, activeRun.progress))}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span>Run ID: {activeRun.runId}</span>
            <button
              type="button"
              onClick={() => void handleCancelRun()}
              className="flex items-center gap-1 rounded border border-red-500/40 px-2 py-0.5 text-red-300 hover:bg-red-950/40"
            >
              <Square className="h-2.5 w-2.5" />
              取消任務
            </button>
          </div>
        </div>
      )}

      {/* Feedback */}
      {error && (
        <div className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-200">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}
      {info && !error && (
        <div className="flex items-center gap-2 rounded-md border border-cyan-500/30 bg-cyan-950/20 px-3 py-2 text-xs text-cyan-200">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <span>{info}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => void handleConvertWithModly()}
          disabled={!canRunModly3D}
          className="flex items-center justify-center gap-2 rounded-md bg-cyan-400 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busyMode === 'modly-3d' || busyMode === 'importing-glb' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Box className="h-4 w-4" />
          )}
          {busyMode === 'modly-3d'
            ? 'Modly 生成 3D 中…'
            : busyMode === 'importing-glb'
              ? '匯入 GLB 中…'
              : '用 Modly 轉為 3D 物件 (GLB)'}
        </button>

        <button
          type="button"
          onClick={() => void handleCreate2DAsset()}
          disabled={!file || busyMode !== 'idle'}
          className="flex items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-bold text-slate-100 hover:border-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busyMode === 'uploading-2d' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ImagePlus className="h-4 w-4 text-cyan-300" />
          )}
          {busyMode === 'uploading-2d' ? '建立中…' : '直接建立為 Remotion 2D 物件'}
        </button>
      </div>
    </div>
  );
};
