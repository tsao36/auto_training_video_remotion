import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Film,
  FolderOutput,
  Loader2,
  Mic,
  Music,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
  Video,
  Youtube,
} from 'lucide-react';
import {
  CONTENT_LANGUAGES,
  ContentLanguage,
  VideoThemeId,
  VoiceProfile,
  VoiceProfileProvider,
} from '../types/training';
import { VIDEO_THEMES } from '../utils/videoThemes';
import { listVoiceProfiles } from '../utils/voiceProfiles';
import {
  ASPECT_RATIO_PRESETS,
  BgmMode,
  buildArtStyleOptions,
  buildReferenceVideoAgentPrompt,
  CaptionPosition,
  createDefaultReferenceVideoConfig,
  extractYouTubeVideoId,
  NarrationMode,
  parseMarkdownVideoScenes,
  NarrationTone,
  REFERENCE_ASPECT_OPTIONS,
  ReferenceAspectKey,
  ReferenceVideoPromptConfig,
  STUDIO_EDITABLE_INPUT_OPTIONS,
  VideoContentSourceMode,
  VideoPacing,
} from '../utils/referenceVideoPrompt';
import { getCharacterStudioLibrary } from '../utils/characterStudioLibrary';
import { readIllustratedPlan, type StageEvent } from '../utils/illustratedStages';

interface MusicTrackItem {
  fileName: string;
  workspacePath: string;
  url?: string;
  source: 'public/music' | 'bgmusic';
}

interface LocalVideoItem {
  fileName: string;
  workspacePath: string;
  url?: string;
  sizeBytes: number;
}

interface ReferenceVideoHandoffResult {
  id: string;
  directory: string;
  briefPath: string;
  promptPath: string;
  prompt: string;
}

const inputCls =
  'w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 transition';
const labelCls = 'block text-[11px] font-medium text-slate-300 mb-1';
const sectionCls = 'p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-3.5';

const formatBytes = (bytes: number) => {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const ReferenceVideoPromptBuilder: React.FC = () => {
  const [config, setConfig] = useState<ReferenceVideoPromptConfig>(() => createDefaultReferenceVideoConfig());
  const [voiceProfiles, setVoiceProfiles] = useState<VoiceProfile[]>([]);
  const [musicTracks, setMusicTracks] = useState<MusicTrackItem[]>([]);
  const [localVideos, setLocalVideos] = useState<LocalVideoItem[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingMusic, setUploadingMusic] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [creatingHandoff, setCreatingHandoff] = useState(false);
  const [handoff, setHandoff] = useState<ReferenceVideoHandoffResult | null>(null);
  const [generatingScenes, setGeneratingScenes] = useState(false);
  const [generationStatus, setGenerationStatus] = useState('');

  const videoUploadRef = useRef<HTMLInputElement>(null);
  const musicUploadRef = useRef<HTMLInputElement>(null);
  const markdownUploadRef = useRef<HTMLInputElement>(null);

  const update = <K extends keyof ReferenceVideoPromptConfig>(
    key: K,
    value: ReferenceVideoPromptConfig[K]
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const loadWorkspaceAssets = async () => {
    setLoadingAssets(true);
    try {
      const [profiles, musicResp, videosResp] = await Promise.all([
        listVoiceProfiles().catch(() => [] as VoiceProfile[]),
        fetch('/api/music/list')
          .then((r) => (r.ok ? r.json() : { tracks: [] }))
          .catch(() => ({ tracks: [] })),
        fetch('/api/reference-videos')
          .then((r) => (r.ok ? r.json() : { videos: [] }))
          .catch(() => ({ videos: [] })),
      ]);

      setVoiceProfiles(profiles);
      const tracks = Array.isArray(musicResp.tracks) ? (musicResp.tracks as MusicTrackItem[]) : [];
      setMusicTracks(tracks);
      const videos = Array.isArray(videosResp.videos) ? (videosResp.videos as LocalVideoItem[]) : [];
      setLocalVideos(videos);

      setConfig((prev) => {
        const next = { ...prev };
        if (!next.voiceProfileId && profiles.length > 0) {
          const mossProfile = profiles.find((p) => p.provider === 'moss-tts') || profiles[0];
          next.voiceProfileId = mossProfile.id;
          if (mossProfile.provider) next.ttsProvider = mossProfile.provider;
        }
        if (next.bgmMode === 'library' && tracks.length > 0 && !tracks.some((t) => t.workspacePath === next.bgmPath)) {
          const lofi = tracks.find((t) => /lofi/i.test(t.fileName)) || tracks[0];
          next.bgmPath = lofi.workspacePath;
        }
        return next;
      });
    } finally {
      setLoadingAssets(false);
    }
  };

  useEffect(() => {
    void loadWorkspaceAssets();
  }, []);

  const youtubeId = useMemo(
    () => (config.referenceSourceType === 'youtube' ? extractYouTubeVideoId(config.referenceUrl) : null),
    [config.referenceSourceType, config.referenceUrl]
  );

  const generatedPrompt = useMemo(
    () => buildReferenceVideoAgentPrompt(config, voiceProfiles),
    [config, voiceProfiles]
  );
  const displayedPrompt = handoff?.prompt || generatedPrompt;

  useEffect(() => {
    setHandoff(null);
    setCopied(false);
  }, [config, voiceProfiles]);

  const hasReference =
    config.referenceSourceType === 'youtube'
      ? config.referenceUrl.trim().length > 0
      : config.referenceLocalPath.trim().length > 0;
  const hasTopic = config.topic.trim().length > 0 || config.title.trim().length > 0;
  const hasScenePlan = config.sceneDrafts.length > 0;
  const hasContent = config.contentSourceMode === 'markdown'
    ? hasScenePlan
    : hasTopic;

  const artStyles = useMemo(() => buildArtStyleOptions(getCharacterStudioLibrary()), []);
  const artStyleId = artStyles.find(({ patch }) =>
    patch.visualStyleMode === config.visualStyleMode
    && (patch.videoTheme === undefined || patch.videoTheme === config.videoTheme)
    && (patch.visualStyleMode !== 'custom' || patch.customVisualStyle === config.customVisualStyle)
  )?.id ?? '';

  const toggleAspect = (key: ReferenceAspectKey) => {
    setConfig((prev) => ({
      ...prev,
      referenceAspects: prev.referenceAspects.includes(key)
        ? prev.referenceAspects.filter((k) => k !== key)
        : [...prev.referenceAspects, key],
    }));
  };

  const toggleEditableInput = (item: string) => {
    setConfig((prev) => ({
      ...prev,
      editableInputs: prev.editableInputs.includes(item)
        ? prev.editableInputs.filter((v) => v !== item)
        : [...prev.editableInputs, item],
    }));
  };

  const handleUploadReferenceVideo = async (file: File) => {
    setUploadingVideo(true);
    setStatusMessage(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const resp = await fetch('/api/reference-videos/upload', { method: 'POST', body: form });
      const data = (await resp.json().catch(() => ({}))) as {
        workspacePath?: string;
        fileName?: string;
        url?: string;
        sizeBytes?: number;
        error?: string;
      };
      if (!resp.ok || !data.workspacePath) {
        throw new Error(data.error || '參考影片上傳失敗');
      }
      setLocalVideos((prev) => [
        {
          fileName: data.fileName || file.name,
          workspacePath: data.workspacePath!,
          url: data.url,
          sizeBytes: data.sizeBytes ?? file.size,
        },
        ...prev.filter((v) => v.workspacePath !== data.workspacePath),
      ]);
      setConfig((prev) => ({
        ...prev,
        referenceSourceType: 'local-file',
        referenceLocalPath: data.workspacePath!,
      }));
      setStatusMessage({ kind: 'ok', text: `已上傳參考影片至 ${data.workspacePath}` });
    } catch (err) {
      setStatusMessage({ kind: 'error', text: err instanceof Error ? err.message : '參考影片上傳失敗' });
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleUploadMusic = async (file: File) => {
    setUploadingMusic(true);
    setStatusMessage(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const resp = await fetch('/api/music/upload', { method: 'POST', body: form });
      const data = (await resp.json().catch(() => ({}))) as {
        url?: string;
        fileName?: string;
        error?: string;
      };
      if (!resp.ok || !data.url) {
        throw new Error(data.error || '音樂上傳失敗');
      }
      const workspacePath = `public${data.url}`;
      const storedName = data.url.split('/').pop() || data.fileName || file.name;
      setMusicTracks((prev) => [
        { fileName: storedName, workspacePath, url: data.url, source: 'public/music' },
        ...prev.filter((t) => t.workspacePath !== workspacePath),
      ]);
      setConfig((prev) => ({
        ...prev,
        bgmMode: 'library',
        bgmPath: workspacePath,
      }));
      setStatusMessage({ kind: 'ok', text: `已匯入背景音樂：${workspacePath}` });
    } catch (err) {
      setStatusMessage({ kind: 'error', text: err instanceof Error ? err.message : '音樂上傳失敗' });
    } finally {
      setUploadingMusic(false);
    }
  };

  const copyPrompt = async () => {
    await navigator.clipboard.writeText(displayedPrompt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const downloadPrompt = () => {
    const slug =
      (config.compositionId || config.title || config.topic || 'reference-video')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase() || 'reference-video';
    const url = URL.createObjectURL(new Blob([displayedPrompt], { type: 'text/markdown;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${slug}-agent-prompt.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleMarkdownFile = async (file: File) => {
    const markdownContent = await file.text();
    const parsed = parseMarkdownVideoScenes(markdownContent);
    setConfig((prev) => ({
      ...prev,
      contentSourceMode: 'markdown',
      markdownFileName: file.name,
      markdownContent,
      title: parsed.title || prev.title,
      topic: parsed.title || prev.topic,
      sceneDrafts: parsed.scenes,
      chapterCount: parsed.scenes.length || prev.chapterCount,
    }));
    setGenerationStatus(parsed.scenes.length > 0 ? `已解析 ${parsed.scenes.length} 幕，可在下方編輯。` : 'Markdown 已載入，但未解析到場景。請使用 ## 場景標題。');
  };

  const generateSceneDrafts = async () => {
    if (config.topic.trim().length < 2) return;
    setGeneratingScenes(true);
    setGenerationStatus('正在生成腳本...');
    setStatusMessage(null);
    try {
      const response = await fetch('/api/llm/illustrated-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
        body: JSON.stringify({
          topic: config.topic.trim(),
          durationSeconds: config.durationSeconds,
          audience: config.audience,
          language: config.language,
          videoTheme: config.videoTheme,
        }),
      });
      const plan = await readIllustratedPlan(response, (event: StageEvent) => {
        setGenerationStatus(event.detail || '正在生成分鏡...');
      });
      setConfig((prev) => ({
        ...prev,
        title: prev.title || plan.title,
        contentSourceMode: 'subject',
        chapterCount: plan.scenes.length,
        sceneDrafts: plan.scenes.map((scene) => ({
          title: scene.title,
          script: scene.script,
          visualIntent: scene.visualDescription,
          durationSeconds: scene.durationSeconds,
          illustratedBoard: scene.illustratedBoard,
        })),
      }));
      setGenerationStatus(`已生成 ${plan.scenes.length} 幕腳本與分鏡，請在交接前確認。`);
    } catch (err) {
      const message = err instanceof Error ? err.message : '腳本與分鏡生成失敗';
      setGenerationStatus(message);
      setStatusMessage({ kind: 'error', text: message });
    } finally {
      setGeneratingScenes(false);
    }
  };

  const updateSceneDraft = (index: number, patch: Partial<(typeof config.sceneDrafts)[number]>) => {
    setConfig((prev) => ({
      ...prev,
      sceneDrafts: prev.sceneDrafts.map((scene, sceneIndex) => sceneIndex === index ? { ...scene, ...patch } : scene),
    }));
  };

  const createHandoff = async () => {
    setCreatingHandoff(true);
    setStatusMessage(null);
    try {
      const response = await fetch('/api/reference-video/handoffs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config, voiceProfiles }),
      });
      const data = await response.json() as { handoff?: ReferenceVideoHandoffResult; error?: string };
      if (!response.ok || !data.handoff) {
        throw new Error(data.error || '建立 Agent 交接檔失敗');
      }
      setHandoff(data.handoff);
      // The handoff is already saved, so a blocked clipboard is not a failure.
      const onClipboard = await navigator.clipboard.writeText(data.handoff.prompt).then(() => true, () => false);
      setStatusMessage({
        kind: 'ok',
        text: `已建立 Agent 交接檔：${data.handoff.briefPath}${onClipboard ? '，Prompt 已複製，貼給 AI Agent 即可。' : '，請按右側按鈕複製 Prompt。'}`,
      });
    } catch (err) {
      setStatusMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : '建立 Agent 交接檔失敗',
      });
    } finally {
      setCreatingHandoff(false);
    }
  };

  const applyPreset = (preset: 'wifi8-style' | 'short-explainer') => {
    const preferredVoice = voiceProfiles.find((p) => p.provider === 'moss-tts') || voiceProfiles[0];
    const lofiTrack = musicTracks.find((t) => /lofi/i.test(t.fileName)) || musicTracks[0];

    if (preset === 'wifi8-style') {
      setConfig((prev) => ({
        ...prev,
        referenceEnabled: true,
        referenceSourceType: 'youtube',
        referenceUrl: prev.referenceUrl || 'https://youtu.be/uMhdcq2rqUU',
        referenceAspects: ['visual-style', 'pacing-chapters', 'diagrams-callouts', 'narration-tone'],
        durationSeconds: 300,
        chapterCount: 10,
        width: 1920,
        height: 1080,
        fps: 30,
        pacing: 'balanced',
        visualStyleMode: 'match-reference',
        captionsEnabled: true,
        captionFontSize: 60,
        captionPosition: 'bottom-band',
        narrationMode: 'tts',
        ttsProvider: preferredVoice?.provider || 'moss-tts',
        voiceProfileId: preferredVoice?.id || '',
        narrationTone: 'natural-conversational',
        bgmMode: 'library',
        bgmPath: lofiTrack?.workspacePath || 'public/music/danyvin-lofi-chill-638526.mp3',
        bgmVolume: 0.12,
        bgmLoop: true,
        useMcpAnalysis: true,
        openStudioPreview: true,
        renderFinalMp4: true,
      }));
    } else {
      setConfig((prev) => ({
        ...prev,
        durationSeconds: 60,
        chapterCount: 4,
        width: 1920,
        height: 1080,
        fps: 30,
        pacing: 'fast',
        captionsEnabled: true,
        captionFontSize: 64,
        narrationMode: 'tts',
        narrationTone: 'energetic-explainer',
        bgmMode: 'library',
        bgmPath: lofiTrack?.workspacePath || 'public/music/danyvin-lofi-chill-638526.mp3',
        bgmVolume: 0.15,
        bgmLoop: true,
      }));
    }
  };

  return (
    <section aria-labelledby="ref-video-prompt-heading" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="ref-video-prompt-heading" className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" /> Video Agent 影片規劃與交接
          </h2>
          <p className="mt-1 text-[11px] text-slate-400">
            填好主題、片長與美術風格，按一下按鈕即可交給 AI Agent；其他設定都有預設值。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadWorkspaceAssets()}
            title="重新整理聲線、背景音樂與本機影片列表"
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-300 flex items-center gap-1 transition"
          >
            <RefreshCw className={`w-3 h-3 ${loadingAssets ? 'animate-spin' : ''}`} /> 重新整理資源
          </button>
          <button
            type="button"
            onClick={() => {
              setConfig(createDefaultReferenceVideoConfig());
              setStatusMessage(null);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] font-semibold text-slate-400 hover:text-slate-200 flex items-center gap-1 transition"
          >
            <RotateCcw className="w-3 h-3" /> 重設
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`px-3 py-2 rounded-lg border text-xs ${
            statusMessage.kind === 'error'
              ? 'bg-rose-950/30 border-rose-500/40 text-rose-200'
              : 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.18fr_0.82fr] items-start">
        {/* Left column: All adjustable parameters */}
        <div className="space-y-4">
          <div className={sectionCls}>
            <div>
              <label htmlFor="source-subject" className={labelCls}>影片主題</label>
              <textarea
                id="source-subject"
                rows={3}
                value={config.topic}
                onChange={(e) => update('topic', e.target.value)}
                placeholder="輸入要教的主題、核心問題，以及觀眾看完後應該能做到什麼..."
                className={`${inputCls} resize-y`}
              />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="spec-duration" className={labelCls}>目標片長（秒）</label>
                <input
                  id="spec-duration"
                  type="number"
                  min={5}
                  max={1800}
                  value={config.durationSeconds}
                  onChange={(e) => update('durationSeconds', Number(e.target.value) || 30)}
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="art-style" className={labelCls}>美術風格</label>
                <select
                  id="art-style"
                  value={artStyleId}
                  onChange={(e) => {
                    const option = artStyles.find((item) => item.id === e.target.value);
                    if (option) setConfig((prev) => ({ ...prev, ...option.patch }));
                  }}
                  className={inputCls}
                >
                  {!artStyleId && <option value="">使用進階設定中的風格</option>}
                  {[...new Set(artStyles.map((item) => item.group))].map((group) => (
                    <optgroup key={group} label={group}>
                      {artStyles.filter((item) => item.group === group).map((item) => (
                        <option key={item.id} value={item.id}>{item.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void createHandoff()}
              disabled={creatingHandoff || !hasContent}
              className="h-11 w-full rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40 text-slate-950 text-sm font-bold flex items-center justify-center gap-2 transition"
            >
              {creatingHandoff ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderOutput className="w-4 h-4" />}
              {creatingHandoff ? '正在建立...' : '建立影片任務'}
            </button>
          </div>

          <details className="space-y-4">
            <summary className="text-xs font-bold text-slate-300 cursor-pointer">更多設定（腳本、參考影片、旁白、音樂…）</summary>
            <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyPreset('wifi8-style')}
            className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-[11px] font-semibold text-cyan-200 transition"
          >
            套用 5 分鐘技術解說範本 (MOSS + Lofi)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('short-explainer')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 transition"
          >
            套用 60 秒快節奏範本
          </button>
            </div>

          {/* 1. Content Source */}
          <div className={sectionCls}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> 1. 影片內容來源
              </h3>
              <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5">
                <button
                  type="button"
                  onClick={() => update('contentSourceMode', 'subject' as VideoContentSourceMode)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                    config.contentSourceMode === 'subject'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  由主題生成腳本
                </button>
                <button
                  type="button"
                  onClick={() => update('contentSourceMode', 'markdown' as VideoContentSourceMode)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                    config.contentSourceMode === 'markdown'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  匯入 Markdown
                </button>
              </div>
            </div>

            {config.contentSourceMode === 'markdown' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="flex-1 min-w-[220px]">
                    <label htmlFor="source-markdown-file" className={labelCls}>Markdown 腳本 / 分鏡檔</label>
                    <input
                      id="source-markdown-file"
                      type="file"
                      accept=".md,.markdown,text/markdown,text/plain"
                      ref={markdownUploadRef}
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (file) void handleMarkdownFile(file);
                      }}
                    />
                    <div className="flex h-9 items-center rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs text-slate-300">
                      {config.markdownFileName || '尚未選擇 Markdown 檔案'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => markdownUploadRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-cyan-400" /> 匯入 .md
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const parsed = parseMarkdownVideoScenes(config.markdownContent);
                      setConfig((prev) => ({
                        ...prev,
                        title: parsed.title || prev.title,
                        topic: parsed.title || prev.topic,
                        sceneDrafts: parsed.scenes,
                        chapterCount: parsed.scenes.length || prev.chapterCount,
                      }));
                      setGenerationStatus(parsed.scenes.length > 0 ? `已解析 ${parsed.scenes.length} 幕。` : '請使用 ## 場景標題拆分 Markdown。');
                    }}
                    disabled={!config.markdownContent.trim()}
                    className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-semibold text-cyan-300 disabled:opacity-40"
                  >
                    重新解析
                  </button>
                </div>
                <div>
                  <label htmlFor="source-markdown-content" className={labelCls}>或直接貼上 Markdown</label>
                  <textarea
                    id="source-markdown-content"
                    rows={8}
                    value={config.markdownContent}
                    onChange={(event) => update('markdownContent', event.target.value)}
                    placeholder={'# 影片標題\n\n## 1: 開場問題\n腳本內容...\n\nVisual: 畫面與動態說明\n\n## 2: 核心原理\n...'}
                    className={`${inputCls} resize-y font-mono`}
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="target-audience" className={labelCls}>目標觀眾</label>
                <input
                  id="target-audience"
                  type="text"
                  value={config.audience}
                  onChange={(e) => update('audience', e.target.value)}
                  placeholder="例如：無線通訊工程師 / 系統驗證團隊"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="target-lang" className={labelCls}>語言與地區用語</label>
                <select
                  id="target-lang"
                  value={config.language}
                  onChange={(e) => update('language', e.target.value as ContentLanguage)}
                  className={inputCls}
                >
                  {CONTENT_LANGUAGES.map((lang) => (
                    <option key={lang.value} value={lang.value}>{lang.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="visual-mode" className={labelCls}>視覺風格策略</label>
                <select
                  id="visual-mode"
                  value={!config.referenceEnabled && config.visualStyleMode === 'match-reference' ? 'theme-preset' : config.visualStyleMode}
                  onChange={(e) =>
                    update('visualStyleMode', e.target.value as ReferenceVideoPromptConfig['visualStyleMode'])
                  }
                  className={inputCls}
                >
                  {config.referenceEnabled && <option value="match-reference">完全仿照參考影片視覺風格</option>}
                  <option value="theme-preset">套用內建 Studio 主題風格</option>
                  <option value="custom">自訂視覺風格描述</option>
                  <option value="lemo-opuscar">Lemo-Opuscar 風格（需 Agent 安裝外掛）</option>
                </select>
              </div>
              {(config.visualStyleMode === 'theme-preset' || (config.visualStyleMode === 'match-reference' && !config.referenceEnabled)) && (
                <div>
                  <label htmlFor="visual-theme" className={labelCls}>Studio 內建主題</label>
                  <select
                    id="visual-theme"
                    value={config.videoTheme}
                    onChange={(e) => update('videoTheme', e.target.value as VideoThemeId)}
                    className={inputCls}
                  >
                    {VIDEO_THEMES.map((theme) => (
                      <option key={theme.id} value={theme.id}>
                        {theme.name} — {theme.description}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {config.visualStyleMode === 'lemo-opuscar' && (
                <div>
                  <label htmlFor="visual-lemo" className={labelCls}>Lemo-Opuscar 風格名稱（選填）</label>
                  <input
                    id="visual-lemo"
                    type="text"
                    value={config.lemoOpuscarStyle}
                    onChange={(e) => update('lemoOpuscarStyle', e.target.value)}
                    placeholder="例如：Isometric Infographic、Blueprint；留空由 Agent 挑選"
                    className={inputCls}
                  />
                  <a href="https://github.com/lemomo-ai/lemo-opuscar" target="_blank" rel="noreferrer" className="mt-1 inline-block text-[11px] text-cyan-400 hover:underline">
                    瀏覽風格清單與授權
                  </a>
                </div>
              )}
              {(config.visualStyleMode === 'custom' || (config.visualStyleMode === 'match-reference' && config.referenceEnabled)) && (
                <div>
                  <label htmlFor="visual-custom" className={labelCls}>
                    {config.visualStyleMode === 'custom' ? '自訂視覺風格描述' : '額外視覺微調（選填）'}
                  </label>
                  <input
                    id="visual-custom"
                    type="text"
                    value={config.customVisualStyle}
                    onChange={(e) => update('customVisualStyle', e.target.value)}
                    placeholder="例如：高對比淺底深藍工程圖表、關鍵數據以琥珀色高亮"
                    className={inputCls}
                  />
                </div>
              )}
            </div>

            {config.contentSourceMode === 'subject' && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[11px] text-slate-400">
                    LLM 會依時長、語言與視覺主題產生腳本和逐幕分鏡；生成後仍可逐幕修改。
                  </p>
                  <button
                    type="button"
                    onClick={() => void generateSceneDrafts()}
                    disabled={generatingScenes || config.topic.trim().length < 2}
                    className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    {generatingScenes ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {generatingScenes ? '生成腳本與分鏡中...' : hasScenePlan ? '重新生成腳本與分鏡' : '生成腳本與分鏡'}
                  </button>
                </div>
            )}

            {generationStatus && (
              <div role="status" className="rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-300">
                {generationStatus}
              </div>
            )}

            {config.sceneDrafts.length > 0 && (
              <div className="space-y-2.5 border-t border-slate-800 pt-3">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-[11px] font-bold text-slate-200">可編輯場景草案（{config.sceneDrafts.length} 幕）</h4>
                  <span className="text-[10px] text-slate-500">這些內容會成為 Agent 的權威腳本與分鏡</span>
                </div>
                <div className="max-h-[32rem] space-y-2 overflow-y-auto pr-1">
                  {config.sceneDrafts.map((scene, index) => (
                    <div key={`${index}-${scene.title}`} className="rounded-lg border border-slate-800 bg-slate-950/80 p-3 space-y-2">
                      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_5rem]">
                        <label className={labelCls}>
                          第 {index + 1} 幕標題
                          <input
                            value={scene.title}
                            onChange={(event) => updateSceneDraft(index, { title: event.target.value })}
                            className={inputCls}
                          />
                        </label>
                        <label className={labelCls}>
                          秒數
                          <input
                            type="number"
                            min={1}
                            value={scene.durationSeconds ?? ''}
                            placeholder="自動"
                            onChange={(event) => updateSceneDraft(index, {
                              durationSeconds: event.target.value ? Number(event.target.value) : undefined,
                            })}
                            className={inputCls}
                          />
                        </label>
                      </div>
                      <label className={labelCls}>
                        口播腳本
                        <textarea
                          rows={2}
                          value={scene.script}
                          onChange={(event) => updateSceneDraft(index, { script: event.target.value })}
                          className={`${inputCls} resize-y`}
                        />
                      </label>
                      <label className={labelCls}>
                        畫面 / 分鏡方向
                        <textarea
                          rows={2}
                          value={scene.visualIntent ?? ''}
                          onChange={(event) => updateSceneDraft(index, { visualIntent: event.target.value })}
                          className={`${inputCls} resize-y`}
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 2. Optional Reference Video */}
          <div className={sectionCls}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <h3 className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5" /> 2. 選用參考影片
                </h3>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.referenceEnabled}
                    onChange={(event) => update('referenceEnabled', event.target.checked)}
                    className="accent-cyan-400"
                  />
                  啟用參考分析
                </label>
              </div>
              <div className={`inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 ${config.referenceEnabled ? '' : 'opacity-40 pointer-events-none'}`}>
                <button
                  type="button"
                  onClick={() => update('referenceSourceType', 'youtube')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition ${
                    config.referenceSourceType === 'youtube'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Youtube className="w-3.5 h-3.5" /> YouTube 連結
                </button>
                <button
                  type="button"
                  onClick={() => update('referenceSourceType', 'local-file')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition ${
                    config.referenceSourceType === 'local-file'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" /> 本機影片檔案
                </button>
              </div>
            </div>

            {config.referenceSourceType === 'youtube' ? (
              <div className="space-y-2.5">
                <div>
                  <label htmlFor="ref-youtube-url" className={labelCls}>
                    YouTube 影片連結或影片 ID
                  </label>
                  <input
                    id="ref-youtube-url"
                    type="text"
                    value={config.referenceUrl}
                    onChange={(e) => update('referenceUrl', e.target.value)}
                    placeholder="例如：https://youtu.be/uMhdcq2rqUU 或 https://www.youtube.com/watch?v=..."
                    className={inputCls}
                  />
                </div>
                {youtubeId && (
                  <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-950/90 border border-slate-800">
                    <img
                      src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
                      alt="YouTube reference preview"
                      className="w-28 h-16 object-cover rounded border border-slate-700 shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-200">
                        已偵測 YouTube ID：<code className="text-cyan-300">{youtubeId}</code>
                      </div>
                      <a
                        href={`https://www.youtube.com/watch?v=${youtubeId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" /> 在新分頁檢視參考影片
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="flex-1 min-w-[220px]">
                    <label htmlFor="ref-local-select" className={labelCls}>
                      從工作區選擇現有影片
                    </label>
                    <select
                      id="ref-local-select"
                      value={localVideos.some((v) => v.workspacePath === config.referenceLocalPath) ? config.referenceLocalPath : ''}
                      onChange={(e) => {
                        if (e.target.value) update('referenceLocalPath', e.target.value);
                      }}
                      className={inputCls}
                    >
                      <option value="">-- 選擇工作區中的影片 --</option>
                      {localVideos.map((v) => (
                        <option key={v.workspacePath} value={v.workspacePath}>
                          {v.workspacePath} ({formatBytes(v.sizeBytes)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={uploadingVideo}
                    onClick={() => videoUploadRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition disabled:opacity-50"
                  >
                    {uploadingVideo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 text-cyan-400" />}
                    {uploadingVideo ? '上傳中...' : '上傳參考影片'}
                  </button>
                  <input
                    ref={videoUploadRef}
                    type="file"
                    accept=".mp4,.mov,.webm,.mkv,video/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void handleUploadReferenceVideo(file);
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="ref-local-path" className={labelCls}>
                    或直接輸入工作區相對路徑
                  </label>
                  <input
                    id="ref-local-path"
                    type="text"
                    value={config.referenceLocalPath}
                    onChange={(e) => update('referenceLocalPath', e.target.value)}
                    placeholder="例如：out/Wifi8_NPCA_Tsao_Lofi.mp4 或 video_training/demo.mp4"
                    className={inputCls}
                  />
                </div>
              </div>
            )}

            <div>
              <span className={labelCls}>要參考的影片要素（可複選）</span>
              <div className="flex flex-wrap gap-1.5">
                {REFERENCE_ASPECT_OPTIONS.map((option) => {
                  const active = config.referenceAspects.includes(option.key);
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => toggleAspect(option.key)}
                      aria-pressed={active}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition ${
                        active
                          ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="ref-timestamps" className={labelCls}>
                  重點參考時間點（選填）
                </label>
                <input
                  id="ref-timestamps"
                  type="text"
                  value={config.referenceTimestamps}
                  onChange={(e) => update('referenceTimestamps', e.target.value)}
                  placeholder="例如：0:45 基準比較圖、1:22 放大標註框"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="ref-notes" className={labelCls}>
                  參考風格補充說明（選填）
                </label>
                <input
                  id="ref-notes"
                  type="text"
                  value={config.referenceNotes}
                  onChange={(e) => update('referenceNotes', e.target.value)}
                  placeholder="例如：保留乾淨簡報感、使用左右對照卡片與定格放大"
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* 3. Agent-only content notes */}
          <div className={sectionCls}>
            <h3 className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5" /> 3. 給 Agent 的內容補充
            </h3>
            <p className="text-[11px] text-slate-400">以下欄位只寫入交接檔給 Agent，不影響上方的腳本與分鏡生成。</p>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="target-title" className={labelCls}>影片標題</label>
                <input
                  id="target-title"
                  type="text"
                  value={config.title}
                  onChange={(e) => update('title', e.target.value)}
                  placeholder="例如：Wi-Fi 8 NPCA 實測與原理解析"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="target-pacing" className={labelCls}>教學節奏</label>
                <select
                  id="target-pacing"
                  value={config.pacing}
                  onChange={(e) => update('pacing', e.target.value as VideoPacing)}
                  className={inputCls}
                >
                  <option value="fast">快節奏重點精華</option>
                  <option value="balanced">標準教學節奏</option>
                  <option value="deep-dive">深度工程拆解</option>
                </select>
              </div>
              {config.sceneDrafts.length === 0 && (
              <div>
                <label htmlFor="target-chapters" className={labelCls}>章節 / 場景數</label>
                <input
                  id="target-chapters"
                  type="number"
                  min={1}
                  max={30}
                  value={config.chapterCount}
                  onChange={(e) => update('chapterCount', Number(e.target.value) || 1)}
                  className={inputCls}
                />
              </div>
              )}
            </div>
            {config.contentSourceMode === 'markdown' && (
            <div>
              <label htmlFor="target-topic" className={labelCls}>教學主題與核心目標</label>
              <textarea
                id="target-topic"
                rows={2}
                value={config.topic}
                onChange={(e) => update('topic', e.target.value)}
                placeholder="說明這支新影片要教什麼、觀眾看完後應該學會什麼..."
                className={`${inputCls} resize-y`}
              />
            </div>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="target-keypoints" className={labelCls}>必涵蓋重點（每行一項，選填）</label>
                <textarea
                  id="target-keypoints"
                  rows={3}
                  value={config.keyPoints}
                  onChange={(e) => update('keyPoints', e.target.value)}
                  placeholder={'主頻道擁塞如何造成延遲\nNPCA 切換至非主頻道的條件\n開啟前後 Ping 數據比較'}
                  className={`${inputCls} resize-y`}
                />
              </div>
              <div>
                <label htmlFor="target-media" className={labelCls}>欲納入的實測素材路徑（每行一項，選填）</label>
                <textarea
                  id="target-media"
                  rows={3}
                  value={config.sourceMediaPaths}
                  onChange={(e) => update('sourceMediaPaths', e.target.value)}
                  placeholder={'public/wifi8-demo/segment-0103.mp4\npublic/wifi8-demo/segment-0107.mp4'}
                  className={`${inputCls} resize-y`}
                />
              </div>
            </div>
          </div>

          {/* 4. Frame & Captions */}
          <div className={sectionCls}>
            <h3 className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" /> 4. 畫面比例與字幕
            </h3>
              <div>
                <label htmlFor="spec-aspect" className={labelCls}>解析度與畫面比例</label>
                <select
                  id="spec-aspect"
                  value={`${config.width}x${config.height}`}
                  onChange={(e) => {
                    const [w, h] = e.target.value.split('x').map(Number);
                    setConfig((prev) => ({ ...prev, width: w, height: h }));
                  }}
                  className={inputCls}
                >
                  {ASPECT_RATIO_PRESETS.map((item) => (
                    <option key={item.id} value={`${item.width}x${item.height}`}>
                      {item.label} ({item.width}×{item.height})
                    </option>
                  ))}
                </select>
              </div>
            <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.captionsEnabled}
                    onChange={(e) => update('captionsEnabled', e.target.checked)}
                    className="accent-cyan-400"
                  />
                  顯示字幕
                </label>
                <span className="text-[10px] text-slate-500">
                  已套用工作區規則：禁止字幕內或正下方顯示進度條 / 卡拉OK線
                </span>
              </div>
              {config.captionsEnabled && (
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <label htmlFor="caption-size" className={`${labelCls} flex justify-between`}>
                      <span>字幕大小（1920×1080 基準：40–80px）</span>
                      <output className="font-mono text-cyan-300">{config.captionFontSize}px</output>
                    </label>
                    <input
                      id="caption-size"
                      type="range"
                      min={40}
                      max={80}
                      value={config.captionFontSize}
                      onChange={(e) => update('captionFontSize', Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                  <div>
                    <label htmlFor="caption-pos" className={labelCls}>字幕版面位置</label>
                    <select
                      id="caption-pos"
                      value={config.captionPosition}
                      onChange={(e) => update('captionPosition', e.target.value as CaptionPosition)}
                      className={inputCls}
                    >
                      <option value="bottom-band">底部獨立深色字幕帶（推薦）</option>
                      <option value="lower-third">畫面下方浮動字幕條</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 5. Narration & TTS */}
          <div className={sectionCls}>
            <h3 className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5" /> 5. 語音旁白與 TTS 設定
            </h3>
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label htmlFor="narration-mode" className={labelCls}>旁白方式</label>
                <select
                  id="narration-mode"
                  value={config.narrationMode}
                  onChange={(e) => update('narrationMode', e.target.value as NarrationMode)}
                  className={inputCls}
                >
                  <option value="tts">AI TTS 合成旁白</option>
                  <option value="provided-audio">使用既有錄音檔</option>
                  <option value="none">無旁白</option>
                </select>
              </div>
              {config.narrationMode === 'tts' && (
                <>
                  {!voiceProfiles.some((p) => p.id === config.voiceProfileId && p.provider) && (
                  <div>
                    <label htmlFor="tts-provider" className={labelCls}>TTS 模型</label>
                    <select
                      id="tts-provider"
                      value={config.ttsProvider}
                      onChange={(e) => update('ttsProvider', e.target.value as VoiceProfileProvider)}
                      className={inputCls}
                    >
                      <option value="moss-tts">MOSS-TTS（最自然零樣本克隆）</option>
                      <option value="openformosa">OpenFormosa (BlueMagpie-TTS)</option>
                      <option value="ming-3.0">Ming-3.0-TTS</option>
                      <option value="omnivoice">OmniVoice</option>
                    </select>
                  </div>
                  )}
                  <div>
                    <label htmlFor="tts-voice-profile" className={labelCls}>聲線 Profile</label>
                    <select
                      id="tts-voice-profile"
                      value={config.voiceProfileId}
                      onChange={(e) => {
                        const picked = voiceProfiles.find((p) => p.id === e.target.value);
                        setConfig((prev) => ({
                          ...prev,
                          voiceProfileId: e.target.value,
                          ...(picked?.provider ? { ttsProvider: picked.provider } : {}),
                        }));
                      }}
                      className={inputCls}
                    >
                      <option value="">使用模型預設聲線 / 自訂名稱</option>
                      {voiceProfiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.provider || 'custom'})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>

            {config.narrationMode === 'tts' && (
              <>
                <div className="grid gap-3 md:grid-cols-3">
                  {!config.voiceProfileId && (
                    <div>
                      <label htmlFor="tts-custom-voice" className={labelCls}>指定聲線名稱（選填）</label>
                      <input
                        id="tts-custom-voice"
                        type="text"
                        value={config.customVoiceName}
                        onChange={(e) => update('customVoiceName', e.target.value)}
                        placeholder="例如：tsao MOSS"
                        className={inputCls}
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="tts-tone" className={labelCls}>口播語氣</label>
                    <select
                      id="tts-tone"
                      value={config.narrationTone}
                      onChange={(e) => update('narrationTone', e.target.value as NarrationTone)}
                      className={inputCls}
                    >
                      <option value="natural-conversational">自然流暢對話感</option>
                      <option value="technical-instructor">專業工程講師</option>
                      <option value="energetic-explainer">活潑 YouTube 解說</option>
                      <option value="calm-documentary">沉穩紀錄片風格</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="tts-speed" className={`${labelCls} flex justify-between`}>
                      <span>語速</span>
                      <output className="font-mono text-cyan-300">{config.ttsSpeed.toFixed(2)}x</output>
                    </label>
                    <input
                      id="tts-speed"
                      type="range"
                      min={0.85}
                      max={1.25}
                      step={0.05}
                      value={config.ttsSpeed}
                      onChange={(e) => update('ttsSpeed', Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>
                {config.sceneDrafts.length === 0 && (
                <div>
                  <label htmlFor="tts-script" className={labelCls}>自訂口播腳本 / 大綱（選填，留空由 AI 依主題撰寫）</label>
                  <textarea
                    id="tts-script"
                    rows={3}
                    value={config.narrationScript}
                    onChange={(e) => update('narrationScript', e.target.value)}
                    placeholder="可貼上口播稿或逐幕大綱..."
                    className={`${inputCls} resize-y`}
                  />
                </div>
                )}
              </>
            )}
          </div>

          {/* 6. Background Music */}
          <div className={sectionCls}>
            <h3 className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5" /> 6. 背景音樂 (BGM)
            </h3>
            <div className="grid gap-3 md:grid-cols-3 items-end">
              <div>
                <label htmlFor="bgm-mode" className={labelCls}>背景音樂模式</label>
                <select
                  id="bgm-mode"
                  value={config.bgmMode}
                  onChange={(e) => update('bgmMode', e.target.value as BgmMode)}
                  className={inputCls}
                >
                  <option value="library">使用工作區音樂庫</option>
                  {config.bgmMode === 'custom' && <option value="custom">使用進階設定的自訂路徑</option>}
                  <option value="none">不使用背景音樂</option>
                </select>
              </div>
              {config.bgmMode === 'library' && (
                <div className="md:col-span-2 flex items-end gap-2">
                  <div className="flex-1 min-w-0">
                    <label htmlFor="bgm-track" className={labelCls}>選擇背景音樂</label>
                    <select
                      id="bgm-track"
                      value={config.bgmPath}
                      onChange={(e) => update('bgmPath', e.target.value)}
                      className={inputCls}
                    >
                      {musicTracks.length === 0 && (
                        <option value="public/music/danyvin-lofi-chill-638526.mp3">
                          danyvin-lofi-chill-638526.mp3 (Lofi)
                        </option>
                      )}
                      {musicTracks.map((track) => (
                        <option key={track.workspacePath} value={track.workspacePath}>
                          {track.fileName} ({track.source})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={uploadingMusic}
                    onClick={() => musicUploadRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1 transition disabled:opacity-50 shrink-0"
                  >
                    {uploadingMusic ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 text-cyan-400" />}
                    匯入音樂
                  </button>
                  <input
                    ref={musicUploadRef}
                    type="file"
                    accept=".mp3,.wav,.m4a,.ogg,.aac,audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void handleUploadMusic(file);
                    }}
                  />
                </div>
              )}
            </div>
            {config.bgmMode !== 'none' && (
              <div className="flex flex-wrap items-center gap-5 pt-1">
                <div className="w-60">
                  <label htmlFor="bgm-volume" className={`${labelCls} flex justify-between`}>
                    <span>背景音樂音量</span>
                    <output className="font-mono text-cyan-300">{Math.round(config.bgmVolume * 100)}%</output>
                  </label>
                  <input
                    id="bgm-volume"
                    type="range"
                    min={0}
                    max={0.35}
                    step={0.01}
                    value={config.bgmVolume}
                    onChange={(e) => update('bgmVolume', Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 7. Agent Workflow */}
          <div className={sectionCls}>
            <h3 className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> 7. AI Agent 執行流程
            </h3>
            <div className="flex flex-wrap gap-4">
              {config.referenceEnabled && (
              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.useMcpAnalysis}
                  onChange={(e) => update('useMcpAnalysis', e.target.checked)}
                  className="accent-cyan-400"
                />
                要求 Agent 使用 MCP 影片分析工具（逐字稿 / 抽幀 / 視覺解讀）
              </label>
              )}
              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.openStudioPreview}
                  onChange={(e) => update('openStudioPreview', e.target.checked)}
                  className="accent-cyan-400"
                />
                完成後開啟 Remotion Studio 預覽
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.renderFinalMp4}
                  onChange={(e) => update('renderFinalMp4', e.target.checked)}
                  className="accent-cyan-400"
                />
                自動輸出最終 MP4 並以 ffprobe 驗證
              </label>
            </div>
            <div>
              <label htmlFor="extra-instructions" className={labelCls}>其他補充指示（選填）</label>
              <textarea
                id="extra-instructions"
                rows={2}
                value={config.extraInstructions}
                onChange={(e) => update('extraInstructions', e.target.value)}
                placeholder="例如：保留實測數據真實性、避免過度浮誇動畫、最後一章加入總結對照表..."
                className={`${inputCls} resize-y`}
              />
            </div>
          </div>

          {/* Advanced settings: defaults work for most videos */}
          <details className={sectionCls}>
            <summary className="text-xs font-bold text-cyan-300 cursor-pointer">技術參數（預設值通常即可）</summary>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="spec-fps" className={labelCls}>幀率 (FPS)</label>
                <select
                  id="spec-fps"
                  value={config.fps}
                  onChange={(e) => update('fps', Number(e.target.value))}
                  className={inputCls}
                >
                  {[24, 25, 30, 60].map((v) => (
                    <option key={v} value={v}>{v} fps</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="bgm-custom-path" className={labelCls}>自訂 BGM 路徑（選填）</label>
                <input
                  id="bgm-custom-path"
                  type="text"
                  value={config.bgmMode === 'custom' ? config.bgmPath : ''}
                  onChange={(e) => {
                    const path = e.target.value;
                    setConfig((prev) => ({
                      ...prev,
                      bgmMode: path ? 'custom' : 'library',
                      bgmPath: path || musicTracks[0]?.workspacePath || createDefaultReferenceVideoConfig().bgmPath,
                    }));
                  }}
                  placeholder="例如：public/music/danyvin-lofi-chill-638526.mp3"
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="spec-comp-id" className={labelCls}>Composition ID（選填）</label>
                <input
                  id="spec-comp-id"
                  type="text"
                  value={config.compositionId}
                  onChange={(e) => update('compositionId', e.target.value)}
                  placeholder="留空將由標題自動產生，例如 Wifi8NpcaExplainer"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="spec-output" className={labelCls}>輸出 MP4 路徑（選填）</label>
                <input
                  id="spec-output"
                  type="text"
                  value={config.outputFileName}
                  onChange={(e) => update('outputFileName', e.target.value)}
                  placeholder="例如：out/MyTrainingVideo.mp4"
                  className={inputCls}
                />
              </div>
            </div>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.bgmLoop}
                    onChange={(e) => update('bgmLoop', e.target.checked)}
                    className="accent-cyan-400"
                  />
                  循環播放背景音樂
                </label>
            <div>
              <span className={labelCls}>於 Remotion Studio 暴露的可調參數</span>
              <div className="flex flex-wrap gap-1.5">
                {STUDIO_EDITABLE_INPUT_OPTIONS.map((item) => {
                  const selected = config.editableInputs.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleEditableInput(item)}
                      aria-pressed={selected}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition ${
                        selected
                          ? 'bg-indigo-500/20 border-indigo-400/60 text-indigo-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>
          </details>
          </details>
        </div>

        {/* Right column: Sticky Generated Prompt Output */}
        <aside className="xl:sticky xl:top-6 space-y-3 p-4 rounded-xl bg-[#0d0c0b] border border-cyan-500/30 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> AI Agent 影片交接
              </h3>
              <p className="text-[10px] text-slate-400 mt-0.5">
                建立工作區 brief.json 後，Prompt 只保留執行指令，所有設定集中由檔案控管。
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-[10px]">
            <span
              className={`px-2 py-0.5 rounded-full font-semibold ${
                config.referenceEnabled && hasReference
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {config.referenceEnabled && hasReference ? '✓ 已指定參考影片' : '○ 不使用參考影片'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full font-semibold ${
                hasContent
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {hasContent ? (hasScenePlan ? `✓ 已準備 ${config.sceneDrafts.length} 幕內容` : '✓ 已指定內容來源') : '• 尚未填寫主題或 Markdown'}
            </span>
            <span className={`px-2 py-0.5 rounded-full font-semibold ${handoff ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-300'}`}>
              {handoff ? '✓ 已建立工作區交接檔' : '預覽完整 Prompt'}
            </span>
            <span className="px-2 py-0.5 rounded-full font-semibold bg-slate-800 text-slate-300">
              {displayedPrompt.length.toLocaleString()} 字元
            </span>
          </div>

          {handoff && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-2.5 text-[10px] text-emerald-200 space-y-1">
              <div>Brief：<code>{handoff.briefPath}</code></div>
              <div>Prompt：<code>{handoff.promptPath}</code></div>
            </div>
          )}

          <pre
            aria-label="產生的 AI Agent Prompt"
            className="max-h-[55vh] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3.5 text-[11px] leading-relaxed whitespace-pre-wrap text-slate-200 font-mono select-all"
          >
            {displayedPrompt}
          </pre>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void copyPrompt()}
              className="h-9 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 transition"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '已複製 Prompt！' : '複製 Prompt 給 AI Agent'}
            </button>
            <button
              type="button"
              onClick={downloadPrompt}
              className="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              下載 .md 檔
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
};
