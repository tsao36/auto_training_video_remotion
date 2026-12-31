import {EpisodeBuilder} from './EpisodeBuilder';
import type {Production} from '../utils/episode';
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  Film,
  FolderOpen,
  Layers,
  Loader2,
  Mic,
  Palette,
  Play,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Tv,
  Upload,
  UserRound,
} from 'lucide-react';
import { CONTENT_LANGUAGES, DEFAULT_CONTENT_LANGUAGE, DOMAIN_META, SavedProjectSummary, type ContentLanguage, type VideoThemeId } from '../types/training';
import { getVideoTheme, isVideoThemeId, VIDEO_THEMES } from '../utils/videoThemes';
import { formatDuration } from '../utils/planGenerator';
import { CHAT_MODEL_IDS } from '../utils/llmModelCatalog';
import type { StageEvent, StageModels } from '../utils/illustratedStages';

const SourceWizard = lazy(()=>import('./SourceWizardModal').then(m=>({default:m.SourceWizardModal})));
const SettingsPanel = lazy(() => import('./SettingsPanel').then((m) => ({ default: m.SettingsPanel })));
const RemotionPlayground = lazy(() => import('./RemotionPlayground').then((m) => ({ default: m.RemotionPlayground })));
const ReferenceVideoPromptBuilder = lazy(() =>
  import('./ReferenceVideoPromptBuilder').then((m) => ({ default: m.ReferenceVideoPromptBuilder }))
);
const SceneCreationPreview = lazy(() =>
  import('./SceneCreationPreview').then((m) => ({ default: m.SceneCreationPreview }))
);
const CharacterStudio = lazy(() => import('./CharacterStudio').then((m) => ({ default: m.CharacterStudio })));

const TabLoadingFallback: React.FC = () => (
  <div className="flex items-center justify-center py-16 text-xs text-slate-400 gap-2">
    <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
    <span>載入模組中…</span>
  </div>
);

const creationKey='illustrated-creation-v1';
type CreationDraft={topic:string;audience:string;seconds:number;language:ContentLanguage;videoTheme?:VideoThemeId;models:StageModels;events:StageEvent[]};
function loadCreation():CreationDraft|undefined {
  try{const saved=JSON.parse(sessionStorage.getItem(creationKey)??'null');return Array.isArray(saved?.events)&&saved.events.some((event:StageEvent)=>event?.scriptPreview?.scenes?.length)?saved:undefined;}catch{return;}
}

interface ProjectDashboardProps {
  projects: SavedProjectSummary[];
  loading: boolean;
  onRefresh: () => void;
  onOpenProject: (projectId: string) => Promise<void>;
  onOpenPlayer: (projectId?: string) => void;
  onDeleteProject: (projectId: string) => Promise<void>;
  onIllustrate: (topic:string, seconds:number, audience:string, language:ContentLanguage, models:StageModels, videoTheme:VideoThemeId, report:(event:StageEvent)=>void,history:StageEvent[],sceneNumber?:number,correction?:string,production?:Production) => Promise<void>;
  onDeck: (project:import('../types/training').TrainingProject,notice?:string)=>Promise<void>;
  onImportPackage: (file: File) => Promise<void>;
}

type FilterMode = 'all' | 'rendered' | 'draft';
type SortField = 'updatedAt' | 'title' | 'sceneCount' | 'totalDurationSeconds';
type SortDirection = 'asc' | 'desc';

const SORT_OPTIONS: { key: SortField; label: string }[] = [
  { key: 'updatedAt', label: '最近更新' },
  { key: 'title', label: '專案名稱' },
  { key: 'sceneCount', label: '場景數量' },
  { key: 'totalDurationSeconds', label: '影片長度' },
];

const FILTERS: { key: FilterMode; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'rendered', label: '已輸出影片' },
  { key: 'draft', label: '草稿' },
];

const formatTimestamp = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('zh-TW', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const ProjectDashboard: React.FC<ProjectDashboardProps> = ({
  projects,
  loading,
  onRefresh,
  onOpenProject,
  onOpenPlayer,
  onDeleteProject,
  onIllustrate,
  onDeck,
  onImportPackage,
}) => {
  const [query, setQuery] = useState('');
  const [restored]=useState(loadCreation);
  const [wizard,showWizard]=useState(false);
  const [longForm,setLongForm]=useState(!restored);
  const [topic,setTopic]=useState(restored?.topic??'');
  const [audience,setAudience]=useState(restored?.audience??'');
  const [seconds,setSeconds]=useState(restored?.seconds??300);
  const [language,setLanguage]=useState<ContentLanguage>(restored?.language??DEFAULT_CONTENT_LANGUAGE);
  const [videoTheme,setVideoTheme]=useState<VideoThemeId>(isVideoThemeId(restored?.videoTheme)?restored.videoTheme:'amber-explainer');
  const [showStyles,setShowStyles]=useState(false);
  const [drawing,setDrawing]=useState(false);
  const [drawError,setDrawError]=useState('');
  const [models,setModels]=useState<StageModels>(restored?.models??{});
  const [events,setEvents]=useState<StageEvent[]>(restored?.events??[]);
  const [storageIssue,setStorageIssue]=useState(false);
  const [creationStartedAt,setCreationStartedAt]=useState<number|null>(null);
  const [creationElapsedSec,setCreationElapsedSec]=useState(0);
  const [creationCompleted,setCreationCompleted]=useState(false);
  const resumable=events.some(event=>event.scriptPreview);
  useEffect(() => {
    if (!drawing || creationStartedAt === null) return;
    const updateElapsed = () => setCreationElapsedSec(Math.max(0, Math.floor((Date.now() - creationStartedAt) / 1000)));
    updateElapsed();
    const timer = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(timer);
  }, [drawing, creationStartedAt]);

  const draftSceneCount = events.find((event) => event.scriptPreview)?.scriptPreview?.scenes.length || 0;
  const passedSceneCount = useMemo(() => {
    const passed = new Set<number>();
    events.forEach((event) => {
      if (event.state === 'passed' && event.sceneNumbers?.length === 1) passed.add(event.sceneNumbers[0]);
    });
    return passed.size;
  }, [events]);
  const creationProgress = creationCompleted
    ? 100
    : draftSceneCount > 0
      ? 15 + Math.round((passedSceneCount / draftSceneCount) * 85)
      : drawing ? 5 : 0;

  const formatElapsed = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return hours > 0
      ? `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  async function startCreation(sceneNumber?:number, correction?:string){
    if(drawing||topic.trim().length<2)return;
    const history=resumable?events:[];
    let current=history;
    setEvents(history);setDrawing(true);setDrawError('');setCreationCompleted(false);setCreationStartedAt(Date.now());setCreationElapsedSec(0);
    try{
      await onIllustrate(topic.trim(),seconds,audience.trim(),language,models,videoTheme,event=>{
        current=[...current,event];setEvents(current);
        try{sessionStorage.setItem(creationKey,JSON.stringify({topic,audience,seconds,language,videoTheme,models,events:current}));setStorageIssue(false);}catch{setStorageIssue(true);}
      },history,sceneNumber,correction);
      if(sceneNumber===undefined) {
        sessionStorage.removeItem(creationKey);
        setCreationCompleted(true);
      }
    }catch(error){setDrawError(error instanceof Error?error.message:'分鏡生成失敗');}finally{setDrawing(false);}
  }
  const [filter, setFilter] = useState<FilterMode>('all');
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const importFileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'projects' | 'reference-prompt' | 'characters' | 'voices' | 'playground' | 'settings'>('projects');
  const [sortField, setSortField] = useState<SortField>('updatedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = projects.filter((p) => {
      const rendered = p.renders.length > 0;
      if (filter === 'rendered' && !rendered) return false;
      if (filter === 'draft' && rendered) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        (DOMAIN_META[p.domain]?.shortLabel.toLowerCase().includes(q) ?? false)
      );
    });

    return [...matches].sort((a, b) => {
      let comparison = 0;
      if (sortField === 'title') {
        comparison = a.title.localeCompare(b.title, 'zh-TW', { numeric: true, sensitivity: 'base' });
      } else if (sortField === 'updatedAt') {
        comparison = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      } else {
        comparison = a[sortField] - b[sortField];
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [projects, query, filter, sortField, sortDirection]);

  const handleOpen = async (id: string) => {
    setOpeningId(id);
    try {
      await onOpenProject(id);
    } finally {
      setOpeningId(null);
    }
  };

  const handleDelete = (item: SavedProjectSummary) => {
    if (!window.confirm(`確定要刪除「${item.title}」嗎？此動作無法復原。`)) return;
    void onDeleteProject(item.id);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0E0D0C] text-slate-100 overflow-hidden">
      <header className="min-h-14 shrink-0 border-b border-slate-800/90 bg-[#151310] px-4 py-2 flex flex-wrap items-center justify-between gap-3 sm:px-6 sm:py-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <Film className="w-4 h-4 text-slate-950" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-white tracking-wide leading-tight">Remotion Tech Training Studio</h1>
            <div className="text-[11px] text-slate-400">專案總覽</div>
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:shrink-0">
          <button
            type="button"
            onClick={() => onOpenPlayer()}
            disabled={projects.length === 0}
            title="進入播放器模式，連續播放所有草稿與已輸出影片"
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-40"
          >
            <Tv className="w-3.5 h-3.5 text-cyan-400" />
            播放器模式 ({projects.length})
          </button>
          <input
            ref={importFileRef}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              setImporting(true);
              try {
                await onImportPackage(file);
              } finally {
                setImporting(false);
              }
            }}
          />
          <button
            type="button"
            onClick={() => importFileRef.current?.click()}
            disabled={importing}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-40"
          >
            {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 text-cyan-400" />}
            匯入專案 ZIP
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="w-full mx-auto px-6 py-8 space-y-8">
          {tab==='projects' && <div className="flex flex-wrap gap-2 text-sm">
            {['長篇教學 · 10–20 分鐘','快速插畫 · 30 秒–10 分鐘'].map((name,i)=><button key={name} disabled={drawing} type="button" aria-pressed={longForm===(i===0)} onClick={()=>setLongForm(i===0)} className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300 aria-pressed:border-cyan-400 aria-pressed:bg-cyan-950 aria-pressed:text-cyan-100">{name}</button>)}
            <button type="button" className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300" onClick={()=>showWizard(true)}>逐頁簡報與進階精靈</button>
          </div>}
          {wizard&&<Suspense fallback={<TabLoadingFallback/>}><SourceWizard isOpen onClose={()=>showWizard(false)} onProjectCreated={onDeck}/></Suspense>}
          {tab==='projects'&&longForm&&<EpisodeBuilder onProduce={(production,theme,models,report)=>onIllustrate(production.episode.brief.topic,production.episode.outline.chapters.reduce((sum,c)=>sum+c.seconds,0),production.episode.outline.audience,production.episode.brief.language,models,theme,report,[],undefined,undefined,production)}/>}
          {tab==='projects' && !longForm && <form className="flex flex-wrap items-end gap-3" onSubmit={event=>{event.preventDefault();void startCreation();}}>
            <h2 className="w-full text-lg font-semibold text-white">建立小偵探風格教學影片</h2>
            <fieldset disabled={drawing||resumable} className="contents"><label className="grid flex-1 min-w-48 gap-2 text-sm font-bold text-slate-200">教學主題<input required minLength={2} maxLength={240} disabled={drawing} value={topic} onChange={event=>setTopic(event.target.value)} placeholder="輸入主題，例如：平板怎麼上網" className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-white"/></label>
            <label className="grid gap-2 text-xs text-slate-300">片長<select disabled={drawing} value={seconds} onChange={event=>setSeconds(Number(event.target.value))} className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm"><option value={30}>30 秒</option><option value={60}>1 分鐘</option><option value={300}>5 分鐘</option><option value={600}>10 分鐘</option></select></label>
            <label className="grid gap-2 text-xs text-slate-300">目標觀眾（選填）<input value={audience} onChange={event=>setAudience(event.target.value)} maxLength={120} disabled={drawing} placeholder="由主題推定" className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white"/></label>
            <label className="grid min-w-48 gap-2 text-xs text-slate-300">腳本語言與地區用語<select id="creation-language" aria-describedby="creation-language-help" value={language} onChange={event=>setLanguage(event.target.value as ContentLanguage)} disabled={drawing} className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white">{CONTENT_LANGUAGES.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select><span id="creation-language-help" className="max-w-64 leading-relaxed text-slate-400">{language==='zh-TW'?'台灣用語，例如「衍生」，不使用中國大陸用語「派生」。':language==='zh-CN'?'中國大陸用語，例如「派生」，不混用台灣用語「衍生」。':'腳本會以所選語言生成。'}</span></label>
            <div className="relative grid gap-2 text-xs text-slate-300">
              <span>藝術風格</span>
              <button type="button" aria-expanded={showStyles} aria-controls="creation-art-styles" onClick={()=>setShowStyles(!showStyles)} className="flex min-w-48 items-center gap-2 rounded border border-slate-600 bg-slate-900 px-3 py-2 text-left text-sm text-white hover:border-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"><Palette size={16} className="text-cyan-300"/><span className="flex-1">{getVideoTheme(videoTheme).name}</span><ChevronDown size={16} aria-hidden="true"/></button>
              {showStyles&&<div id="creation-art-styles" className="absolute left-0 top-full z-30 mt-1 max-h-80 w-80 max-w-[calc(100vw-3rem)] overflow-y-auto rounded border border-slate-600 bg-slate-950 p-2 shadow-xl">
                {VIDEO_THEMES.map(theme=><button type="button" key={theme.id} aria-pressed={videoTheme===theme.id} onClick={()=>{setVideoTheme(theme.id);setShowStyles(false);}} className={`flex w-full items-center gap-3 rounded px-2 py-2 text-left hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 ${videoTheme===theme.id?'bg-slate-800':''}`}><span className="flex shrink-0 gap-1" aria-hidden="true">{theme.previewColors.map(color=><span key={color} className="h-4 w-4 rounded-full border border-white/30" style={{backgroundColor:color}} />)}</span><span className="min-w-0"><span className="block font-semibold text-slate-100">{theme.name}</span><span className="block text-xs leading-4 text-slate-400">{theme.description}</span></span></button>)}
                <a href="https://github.com/lemomo-ai/lemo-opuscar#licence" target="_blank" rel="noreferrer" className="mt-2 block border-t border-slate-700 px-2 pt-2 text-xs text-cyan-300 underline">Lemo-Opuscar 啟發式風格與授權（非原作重製）</a>
              </div>}
            </div>
            </fieldset><button disabled={drawing||topic.trim().length<2} className="flex items-center gap-2 rounded bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50">{drawing?<Loader2 size={16} className="animate-spin"/>:<Film size={16}/>} {drawing?'生成中…':resumable?'續作未完成分鏡':'生成教學分鏡'}</button>
            {resumable&&!drawing&&<button type="button" className="text-sm underline" onClick={()=>{if(window.confirm('清除這次腳本與分鏡進度？')){sessionStorage.removeItem(creationKey);setEvents([]);setDrawError('');setStorageIssue(false);}}}>重新開始</button>}
            {storageIssue&&<p role="alert">分頁儲存空間不可用，進度只保留在目前畫面，請勿重新整理。</p>}
            {drawError&&<p role="alert" className="w-full text-sm text-red-300">{drawError}</p>}
            {(drawing || creationStartedAt !== null) && (
              <div className="w-full rounded-lg border border-slate-700 bg-slate-950/70 px-4 py-3" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={creationProgress} aria-label="專案建立進度">
                <div className="mb-2 flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-cyan-300">
                    {drawing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                    <span>{drawing ? '專案建立中' : '專案建立完成'}</span>
                    {draftSceneCount > 0 && <span className="font-normal text-slate-400">· {passedSceneCount}/{draftSceneCount} 幕已完成</span>}
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="flex items-center gap-1.5 text-slate-300"><Clock className="h-3.5 w-3.5 text-slate-500" />已耗時 {formatElapsed(creationElapsedSec)}</span>
                    <span className="min-w-10 text-right font-bold text-cyan-400">{creationProgress}%</span>
                  </div>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-[width] duration-500" style={{ width: `${creationProgress}%` }} />
                </div>
              </div>
            )}
            <ol aria-label="影片製作階段" className="grid w-full gap-4 border-y border-slate-700 py-4 sm:grid-cols-2 xl:grid-cols-4">
              {(['script','boards'] as const).map((stage,index)=>{const latest=events.filter(event=>event.stage===stage).at(-1);return <li key={stage}><label className="grid gap-2 text-sm font-semibold">{index+1}. {stage==='script'?'腳本規劃':'插畫分鏡'}<select aria-label={stage==='script'?'腳本模型':'分鏡模型'} disabled={drawing} value={models[stage]??''} onChange={event=>setModels({...models,[stage]:event.target.value})} className="min-w-0 rounded border border-slate-600 bg-slate-900 p-2"><option value="">自動選擇模型</option>{CHAT_MODEL_IDS.map(model=><option key={model}>{model}</option>)}</select></label><p className="mt-1 text-xs text-slate-300">{latest?.detail??(drawing&&stage==='script'?'等待模型回應':'尚未開始')}</p></li>;})}
              <li className="text-sm font-semibold">3. 全幕審閱<p className="mt-2 text-xs font-normal text-slate-300">人工核准</p></li><li className="text-sm font-semibold">4. 輸出影片<p className="mt-2 text-xs font-normal text-slate-300">Remotion · 待核准後啟動</p></li>
            </ol>
            {(events.length > 0 || drawing) && (
              <Suspense fallback={<TabLoadingFallback />}>
                <SceneCreationPreview events={events} running={drawing} onRedraw={(number,correction)=>void startCreation(number,correction)} onResume={()=>void startCreation()}/>
              </Suspense>
            )}
          </form>}
          <div role="tablist" aria-label="總覽分頁" className="flex items-center gap-1 overflow-x-auto border-b border-slate-800">
            {([
              { key: 'projects', label: '專案', icon: <FolderOpen className="w-3.5 h-3.5" /> },
              { key: 'reference-prompt', label: 'Video Agent Brief', icon: <Film className="w-3.5 h-3.5" /> },
              { key: 'characters', label: '角色工作室', icon: <UserRound className="w-3.5 h-3.5" /> },
              { key: 'voices', label: 'TTS 聲線工作室', icon: <Mic className="w-3.5 h-3.5" /> },
              { key: 'playground', label: 'Remotion Playground', icon: <Sparkles className="w-3.5 h-3.5" /> },
              { key: 'settings', label: '設定', icon: <Settings className="w-3.5 h-3.5" /> },
            ] as const).map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`px-3.5 py-2 -mb-px shrink-0 whitespace-nowrap text-xs font-semibold flex items-center gap-1.5 border-b-2 transition ${
                  tab === t.key
                    ? 'border-cyan-400 text-cyan-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'settings' ? (
            <Suspense fallback={<TabLoadingFallback />}>
              <SettingsPanel />
            </Suspense>
          ) : tab === 'reference-prompt' ? (
            <Suspense fallback={<TabLoadingFallback />}>
              <ReferenceVideoPromptBuilder />
            </Suspense>
          ) : tab === 'voices' ? (
            <Suspense fallback={<TabLoadingFallback />}>
              <SettingsPanel mode="voices" />
            </Suspense>
          ) : tab === 'characters' ? (
            <Suspense fallback={<TabLoadingFallback />}>
              <CharacterStudio />
            </Suspense>
          ) : tab === 'playground' ? (
            <Suspense fallback={<TabLoadingFallback />}>
              <RemotionPlayground />
            </Suspense>
          ) : (
          <>
          <section aria-labelledby="dash-projects">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-cyan-400" />
                <h2 id="dash-projects" className="text-sm font-bold text-slate-100">
                  選擇要編輯的專案 ({projects.length})
                </h2>
                <button
                  type="button"
                  onClick={onRefresh}
                  aria-label="重新整理專案列表"
                  className="p-2 rounded text-slate-400 hover:text-cyan-300 hover:bg-slate-800 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2"
                  />
                  <input
                    type="text"
                    aria-label="搜尋專案"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="搜尋專案名稱..."
                    className="w-56 pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <select
                    value={sortField}
                    onChange={(event) => setSortField(event.target.value as SortField)}
                    aria-label="專案排列欄位"
                    className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 outline-none focus:border-cyan-400"
                  >
                    {SORT_OPTIONS.map((option) => (
                      <option key={option.key} value={option.key}>{option.label}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setSortDirection((current) => current === 'asc' ? 'desc' : 'asc')}
                    aria-label={sortDirection === 'asc' ? '切換為降序' : '切換為升序'}
                    title={sortDirection === 'asc' ? '升序，點擊切換為降序' : '降序，點擊切換為升序'}
                    className="grid h-8 w-8 place-items-center rounded-md border border-slate-700 bg-slate-900 text-slate-300 transition hover:border-cyan-500/60 hover:text-cyan-300"
                  >
                    {sortDirection === 'asc' ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
                  </button>
                  {FILTERS.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      aria-pressed={filter === f.key}
                      onClick={() => setFilter(f.key)}
                      className={`px-2.5 py-1.5 rounded-md font-semibold transition ${
                        filter === f.key
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {loading && projects.length === 0 ? (
              <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                載入專案列表中...
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-16 text-center space-y-2 rounded-xl border border-dashed border-slate-800">
                <Film className="w-8 h-8 text-slate-600 mx-auto" aria-hidden="true" />
                <div className="text-sm font-semibold text-slate-300">
                  {projects.length === 0 ? '尚無任何專案' : '找不到符合的專案'}
                </div>
                <div className="text-xs text-slate-400">
                  {projects.length === 0
                    ? '輸入教學主題即可建立第一份插畫分鏡。'
                    : '請嘗試其他搜尋關鍵字或篩選條件。'}
                </div>
              </div>
            ) : (
              <ul className="grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
                {filtered.map((item) => {
                  const meta = DOMAIN_META[item.domain] || DOMAIN_META['debug-logic'];
                  const rendered = item.renders.length > 0;
                  return (
                    <li
                      key={item.id}
                      className="flex flex-col rounded-xl border border-slate-800 bg-[#131110] hover:border-slate-600 transition p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="px-1.5 py-0.5 rounded text-[11px] font-bold"
                            style={{ backgroundColor: `${meta.accentColor}22`, color: meta.accentColor }}
                          >
                            {meta.shortLabel}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                              rendered
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {rendered ? `${item.renders.length} 個影片版本` : '草稿'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          aria-label={`刪除專案 ${item.title}`}
                          className="p-2 -m-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <h3 className="mt-3 text-sm font-semibold text-slate-100 line-clamp-2 min-h-[2.5rem]">
                        {item.title}
                      </h3>

                      <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <Layers className="w-3 h-3" aria-hidden="true" />
                          {item.sceneCount} 幕
                        </span>
                        <span className="flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {formatDuration(item.totalDurationSeconds)}
                        </span>
                        <span className="ml-auto">
                          {item.latestRenderedAt
                            ? `輸出於 ${formatTimestamp(item.latestRenderedAt)}`
                            : `儲存於 ${formatTimestamp(item.updatedAt)}`}
                        </span>
                      </div>

                      <div className="mt-4 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={openingId === item.id}
                          onClick={() => void handleOpen(item.id)}
                          className="flex-1 py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                        >
                          {openingId === item.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Edit3 className="w-3.5 h-3.5" />
                          )}
                          編輯專案
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPlayer(item.id)}
                          title={rendered ? '在播放器模式觀看已輸出 MP4 或預覽草稿' : '在播放器模式即時播放此草稿'}
                          className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition"
                        >
                          <Play
                            className={`w-3.5 h-3.5 ${
                              rendered ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          />
                          {rendered ? '播放影片' : '播放草稿'}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          </>
          )}
        </div>
      </main>
    </div>
  );
};
