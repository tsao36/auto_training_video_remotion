import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Check, Copy, Download, ImagePlus, Monitor, Plus, Search, Sparkles, Trash2, Upload, UserRound, Users } from 'lucide-react';
import { IMAGE_GENERATION_MODELS, type ImageGenerationModel } from '../utils/imageGeneration';
import { DEFAULT_GNAI_CONFIG, loadStoredGnaiImageApiKey } from '../utils/llmConfigStorage';
import { inferAssetEnglishName } from '../utils/assetEnglishNames';
import { ModelPreviewCanvas } from './ModelPreviewCanvas';
import { ModlyImageToAssetPanel } from './ModlyImageToAssetPanel';
import {
  ASSET_ART_STYLES,
  LIBRARY_UPDATED_EVENT,
  addCharacterStudioAsset,
  getCharacterStudioLibrary,
  getDefaultAssetArtStyle,
  loadCharacters,
  persistCharacterLibrary,
  removeCharacterStudioAsset,
  type AssetArtStyle,
  type CharacterPose,
  type CharacterRecord,
  type CharacterStyle,
  type StudioCategory,
} from '../utils/characterStudioLibrary';

export {
  ASSET_ART_STYLES,
  addCharacterStudioAsset,
  getCharacterStudioLibrary,
  getDefaultAssetArtStyle,
  removeCharacterStudioAsset,
};
export type { AssetArtStyle, CharacterPose, CharacterRecord, CharacterStyle, StudioCategory };

interface SketchfabResult {
  uid: string;
  name: string;
  username: string;
  thumbnail?: string;
  downloadable: boolean;
  license: string;
  faceCount?: number;
  vertexCount?: number;
  viewerUrl?: string;
}

function getAssetEnglishName(asset: CharacterRecord): string {
  return inferAssetEnglishName(asset.name, {
    id: asset.id,
    storedEnglishName: asset.englishName,
    category: asset.category || 'character',
  });
}

const SKIN_OPTIONS = ['#E6C7A8', '#C98E69', '#D9A27D', '#9C6644', '#6F4E37'];
const HAIR_OPTIONS = ['#45302B', '#30231F', '#5B3A29', '#7A4E32', '#1F2937', '#D4C1A5'];
const SHIRT_OPTIONS = ['#427D78', '#517884', '#A97835', '#D97757', '#6B808D', '#82916B'];

const CATEGORY_LABELS: Record<StudioCategory,string> = {
  character: '角色', background: '背景', item: '物品', other: '其他資產',
};

export function CharacterPreview({ character, large = false, fitContainer = false }: { character: CharacterRecord; large?: boolean; fitContainer?: boolean }) {
  const size = large ? 1.18 : 0.84;
  const presenting = character.pose === 'presenting';
  const inspecting = character.pose === 'inspecting';
  return (
    <div className={`relative grid min-h-0 min-w-0 place-items-center overflow-hidden ${fitContainer ? 'grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]' : ''}`} style={{ height: fitContainer ? '100%' : large ? 310 : 150, background: `radial-gradient(circle at 50% 58%, ${character.accent}28 0, transparent 42%), #0B0A09` }}>
      {character.imageUrl ? (
        <img src={character.imageUrl} alt={character.name} className="block h-full w-full min-h-0 min-w-0 object-contain p-4" />
      ) : character.category === 'background' ? (
        <svg viewBox="0 0 240 290" aria-label={`${character.name} 預覽`} style={{ width: '100%', height: '100%' }}>
          <rect width="240" height="290" fill="#0B1118"/><rect y="210" width="240" height="80" fill="#151F29"/><rect x="28" y="48" width="184" height="112" rx="8" fill="#10283A" stroke={character.accent} strokeOpacity=".7"/><path d="M48 132h144M66 68v72M174 68v72" stroke={character.accent} strokeOpacity=".45"/><circle cx="198" cy="28" r="8" fill={character.accent}/>
        </svg>
      ) : character.category === 'item' ? (
        <svg viewBox="0 0 240 290" aria-label={`${character.name} 預覽`} style={{ width: '88%', height: '88%' }}>
          <ellipse cx="120" cy="248" rx="92" ry="14" fill="#020617" opacity=".65"/>
          {character.id === 'desk-monitor' ? <>
            <path d="M52 62h136l18 16H34Z" fill="#64748B"/><path d="M88 180h64v54H88Z" fill="#334155"/><rect x="46" y="54" width="148" height="132" rx="8" fill="#CBD5E1"/><rect x="56" y="64" width="128" height="108" rx="3" fill="#0F172A"/><path d="M70 140h76M70 153h48" stroke={character.accent} strokeWidth="6" strokeLinecap="round"/>
          </> : character.id === 'office-chair' ? <>
            <path d="M82 54q0-12 12-12h52q12 0 12 12v94H82Z" fill={character.shirt}/><path d="M72 148h96l-12 38H84Z" fill="#334155"/><path d="M116 185h8v45h-8ZM120 224l-44 20m44-20 44 20m-44-20v26" stroke="#94A3B8" strokeWidth="9" strokeLinecap="round"/><circle cx="73" cy="247" r="8" fill="#64748B"/><circle cx="167" cy="247" r="8" fill="#64748B"/>
          </> : character.id === 'packet-box' ? <>
            <path d="m43 100 77-42 77 42v92l-77 42-77-42Z" fill={character.shirt}/><path d="m43 100 77 44 77-44m-77 44v90" fill="none" stroke={character.accent} strokeWidth="8" strokeLinejoin="round"/><path d="m91 74 77 44v30l-77-45Z" fill="#FFFFFF" fillOpacity=".18"/>
          </> : character.id === 'usb-dongle' ? <>
            <path d="M48 106h110q18 0 18 18v48q0 18-18 18H48Z" fill={character.shirt}/><path d="M176 120h28v56h-28Z" fill="#CBD5E1"/><path d="M190 132v12m0 12v12" stroke="#334155" strokeWidth="5"/><circle cx="80" cy="130" r="6" fill={character.accent}/>
          </> : character.id === 'debug-board' ? <>
            <rect x="42" y="62" width="156" height="166" rx="8" fill={character.shirt}/><rect x="88" y="102" width="68" height="66" rx="5" fill="#26333A" stroke={character.accent} strokeWidth="5"/><rect x="58" y="80" width="24" height="20" fill="#172B30"/><rect x="158" y="184" width="24" height="20" fill="#172B30"/><path d="M82 90h24v30m52 48h22v22m-80-46H65v40m90-34h22v-33" fill="none" stroke={character.accent} strokeWidth="4"/>
          </> : character.id === 'desk-lamp' ? <>
            <path d="M52 228h136v12H52Z" fill="#64748B"/><path d="m112 218-18-82 14-5 25 86Z" fill="#94A3B8"/><path d="m88 119 14-62q2-9 12-9h49l-18 70Z" fill={character.shirt}/><path d="m104 113 40 4" stroke={character.accent} strokeWidth="8"/>
          </> : character.id === 'notebook' ? <>
            <path d="M58 42h124v198H58Z" fill={character.shirt}/><path d="M72 54h98v174H72Z" fill="#F8FAFC"/><path d="M83 90h76m-76 25h76m-76 25h76m-76 25h56" stroke={character.accent} strokeWidth="5" strokeLinecap="round"/><path d="M64 54v174" stroke="#334155" strokeWidth="5" strokeDasharray="5 8"/>
          </> : /router|基地台|無線/i.test(character.name) ? <>
            <rect x="56" y="118" width="128" height="78" rx="12" fill="#27364A" stroke="#CBD5E1" strokeWidth="5"/><circle cx="120" cy="157" r="12" fill={character.accent}/><path d="M92 100q28-28 56 0M82 86q38-38 76 0" fill="none" stroke={character.accent} strokeWidth="5" strokeLinecap="round"/><circle cx="78" cy="176" r="5" fill="#34D399"/><circle cx="96" cy="176" r="5" fill="#34D399"/><path d="M76 196h88" stroke="#94A3B8" strokeWidth="8"/>
          </> : /示波|oscillo/i.test(character.name) ? <>
            <rect x="38" y="92" width="164" height="122" rx="10" fill="#334155" stroke="#CBD5E1" strokeWidth="5" />
            <rect x="58" y="112" width="124" height="68" rx="4" fill="#07111F" />
            <path d="M64 146h112" stroke="#334155" />
            <path d="M68 146q16-34 32 0t32 0t32 0t18 0" fill="none" stroke={character.accent} strokeWidth="4" />
            <circle cx="66" cy="196" r="6" fill="#FBBF24" />
            <circle cx="88" cy="196" r="6" fill="#64748B" />
          </> : /桌|table|椅|chair/i.test(character.name) ? <>
            <path d="M28 118h184l-18 34H46Z" fill={character.shirt}/><path d="M48 150h16l-12 96H38ZM176 150h16l14 96h-14Z" fill="#5B3A29"/><rect x="86" y="78" width="72" height="48" rx="5" fill="#CBD5E1"/><rect x="95" y="87" width="54" height="30" rx="2" fill="#0F172A"/><circle cx="122" cy="135" r="4" fill={character.accent}/>
          </> : <>
            <path d="M36 198h168l23 20H13Z" fill="#94A3B8"/><path d="M58 74h124l-10 124H68Z" fill="#27364A" stroke="#CBD5E1" strokeWidth="5"/><rect x="73" y="88" width="94" height="95" rx="4" fill="#0F172A"/><path d="M88 152h64M88 166h42" stroke={character.accent} strokeWidth="5" strokeLinecap="round"/>
          </>}
        </svg>
      ) : character.category === 'other' ? (
        <svg viewBox="0 0 240 290" aria-label={`${character.name} 預覽`} style={{ width: '88%', height: '88%' }}>
          <ellipse cx="120" cy="248" rx="92" ry="14" fill="#020617" opacity=".65"/><path d="M28 118h184l-18 34H46Z" fill={character.shirt}/><path d="M48 150h16l-12 96H38ZM176 150h16l14 96h-14Z" fill="#5B3A29"/><rect x="86" y="78" width="72" height="48" rx="5" fill="#CBD5E1"/><rect x="95" y="87" width="54" height="30" rx="2" fill="#0F172A"/><circle cx="122" cy="135" r="4" fill={character.accent}/>
        </svg>
      ) : (
        <svg viewBox="0 0 240 290" aria-label={`${character.name} 預覽`} style={{ width: large ? 210 : 145, height: '100%' }}>
          {character.style === '3d' && <ellipse cx="120" cy="266" rx="78" ry="12" fill="#000" opacity=".38" />}
          <g transform={`translate(120 135) scale(${size})`}>
            {inspecting && <g transform="translate(-76 -20)" opacity=".95"><circle r="31" fill="#DCEAFF" fillOpacity=".2" stroke={character.accent} strokeWidth="7" /><path d="M22 22 52 52" stroke={character.accent} strokeWidth="10" strokeLinecap="round" /></g>}
            <circle cy="-86" r="44" fill={character.skin} />
            <path d="M-44-96Q-43-143 2-146q48 2 44 48l-8 26q-18-18-26-47-26 34-56 23Z" fill={character.hair} />
            <circle cx="-17" cy="-82" r="3" fill="#372820" /><circle cx="18" cy="-82" r="3" fill="#372820" />
            <path d="M-11-60q12 8 24 0" fill="none" stroke="#805341" strokeWidth="3" strokeLinecap="round" />
            <path d="M-63 2Q-64-38-35-48H36q30 10 27 50l16 99H-80Z" fill={character.shirt} />
            <path d="M-35-48l35 28 36-28-8 38H-28Z" fill="#F8FAFC" fillOpacity=".12" />
            {presenting ? <>
              <path d="M55 12q42-31 68-58" fill="none" stroke={character.skin} strokeWidth="18" strokeLinecap="round" />
              <circle cx="128" cy="-48" r="10" fill={character.skin} />
            </> : <>
              <path d="M-58 12-82 92" stroke={character.shirt} strokeWidth="20" strokeLinecap="round" />
              <path d="M58 12 82 92" stroke={character.shirt} strokeWidth="20" strokeLinecap="round" />
            </>}
            <path d="M-48 150-53 222M48 150l5 72" stroke="#1E293B" strokeWidth="28" strokeLinecap="round" />
            {character.style === '3d' && character.id === 'little-detective' && <>
              <ellipse cy="-145" rx="42" ry="8" fill="#B88A45" /><path d="M-18-158h36l-4-22h-28Z" fill="#D0A45B" />
            </>}
          </g>
        </svg>
      )}
      {character.modelUrl && <span className="absolute right-2 top-2 rounded bg-cyan-400/15 px-2 py-1 text-[10px] font-bold text-cyan-200">GLB/GLTF 模型</span>}
    </div>
  );
}

export const CharacterStudio: React.FC = () => {
  const [characters, setCharacters] = useState<CharacterRecord[]>(loadCharacters);
  const [selectedId, setSelectedId] = useState(loadCharacters()[0]?.id || '');
  const [libraryCategory, setLibraryCategory] = useState<StudioCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [imageModel, setImageModel] = useState<ImageGenerationModel>('gpt-image-2');
  const [message, setMessage] = useState('');
  const [centerMode, setCenterMode] = useState<'preview' | 'image-to-asset'>('preview');
  const [previewMode, setPreviewMode] = useState<'3d' | '2d'>('3d');
  const modelInputRef = useRef<HTMLInputElement>(null);
  const [sketchfabConfigured, setSketchfabConfigured] = useState(false);
  const [sketchfabQuery, setSketchfabQuery] = useState('character humanoid');
  const [sketchfabResults, setSketchfabResults] = useState<SketchfabResult[]>([]);
  const [sketchfabLoading, setSketchfabLoading] = useState(false);
  const [sketchfabImporting, setSketchfabImporting] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/sketchfab/status')
      .then((response) => response.json())
      .then((data) => setSketchfabConfigured(Boolean(data.configured)))
      .catch(() => setSketchfabConfigured(false));
  }, []);
  useEffect(() => {
    const refreshLibrary = () => setCharacters(loadCharacters());
    window.addEventListener(LIBRARY_UPDATED_EVENT, refreshLibrary);
    return () => window.removeEventListener(LIBRARY_UPDATED_EVENT, refreshLibrary);
  }, []);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const selected = characters.find((item) => item.id === selectedId) || characters[0];

  useEffect(() => {
    if (!selected) return;
    const category = selected.category || 'character';
    const searchTerms: Record<StudioCategory,string> = {
      character: 'character humanoid', background: 'room background environment', item: 'laptop table router monitor USB oscilloscope desk object prop', other: 'object prop',
    };
    setSketchfabQuery(searchTerms[category]);
  }, [selected?.category]);
  const filtered = useMemo(() => characters.filter((item) => {
    const category = item.category || 'character';
    const matchesCategory = libraryCategory === 'all' || category === libraryCategory;
    return matchesCategory && `${item.name} ${item.role}`.toLowerCase().includes(query.trim().toLowerCase());
  }), [characters, query, libraryCategory]);

  const persistCustom = (next: CharacterRecord[]) => {
    persistCharacterLibrary(next);
  };

  const updateSelected = (patch: Partial<CharacterRecord>) => {
    if (!selected) return;
    const next = characters.map((item) => item.id === selected.id ? { ...item, ...patch } : item);
    setCharacters(next);
    persistCustom(next);
  };

  const createCharacter = () => {
    const id = `character-${Date.now()}`;
    const category = libraryCategory === 'all' ? 'character' : libraryCategory;
    const item: CharacterRecord = { id, name: `新${CATEGORY_LABELS[category]} ${characters.filter((entry) => !entry.builtIn).length + 1}`, category, role: `自訂${CATEGORY_LABELS[category]}`, style: category === 'character' ? 'vector' : '3d', pose: 'standing', skin: '#C98E69', hair: '#45302B', shirt: '#427D78', accent: '#22D3EE' };
    const next = [...characters, item];
    setCharacters(next); persistCustom(next); setSelectedId(id); setMessage('已建立新角色');
  };

  const duplicateSelected = () => {
    if (!selected) return;
    const id = `character-${Date.now()}`;
    const copy = { ...selected, id, name: `${selected.name} 副本`, builtIn: false };
    const next = [...characters, copy];
    setCharacters(next); persistCustom(next); setSelectedId(id); setMessage('已複製角色');
  };

  const deleteSelected = () => {
    if (!selected || selected.builtIn) return;
    if (!window.confirm(`確定要刪除「${selected.name}」？`)) return;
    const next = characters.filter((item) => item.id !== selected.id);
    setCharacters(next); persistCustom(next); setSelectedId(next[0]?.id || ''); setMessage('已刪除角色');
  };

  const uploadFile = async (file: File, field: 'model' | 'image') => {
    setUploading(true); setMessage('');
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('characterId', selected?.id || 'character');
      const response = await fetch(`/api/characters/upload?kind=${field}`, { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '上傳失敗');
      updateSelected(field === 'model' ? { modelUrl: data.url, style: 'uploaded' } : { imageUrl: data.url, style: 'uploaded' });
      setMessage(field === 'model' ? '3D 模型已上傳' : '參考圖片已上傳');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '上傳失敗');
    } finally {
      setUploading(false);
    }
  };

  const searchSketchfab = async () => {
    setSketchfabLoading(true); setMessage('');
    try {
      const response = await fetch(`/api/sketchfab/search?q=${encodeURIComponent(sketchfabQuery)}&limit=12&category=${encodeURIComponent(selected.category || 'character')}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Sketchfab 搜尋失敗');
      setSketchfabResults(Array.isArray(data.results) ? data.results : []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Sketchfab 搜尋失敗');
    } finally {
      setSketchfabLoading(false);
    }
  };

  const importSketchfabModel = async (model: SketchfabResult) => {
    setSketchfabImporting(model.uid); setMessage('');
    try {
      const response = await fetch(`/api/sketchfab/import/${encodeURIComponent(model.uid)}`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Sketchfab 模型匯入失敗');
      updateSelected({
        name: selected?.name === '小偵探' || !selected?.name ? data.name : selected.name,
        role: selected?.role || 'Sketchfab 角色',
        style: 'uploaded',
        modelUrl: data.url,
        sketchfabUid: data.uid,
        sourceName: data.username,
        license: data.license,
        licenseUrl: data.licenseUrl,
        sketchfabUrl: `https://sketchfab.com/3d-models/${data.uid}`,
      });
      setMessage(`已匯入「${data.name}」`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Sketchfab 模型匯入失敗');
    } finally {
      setSketchfabImporting(null);
    }
  };

  const copyCharacterId = async () => {
    if (!selected) return;
    await navigator.clipboard.writeText(selected.id);
    setMessage(`角色 ID 已複製：${selected.id}`);
  };

  const generateNewImage = async () => {
    if (!selected || generating) return;
    const artStyle = selected.artStyle || getDefaultAssetArtStyle(selected.category || 'character', selected.role);
    const stylePrompt = ASSET_ART_STYLES.find((style) => style.id === artStyle)?.prompt || ASSET_ART_STYLES[0].prompt;
    setGenerating(true);
    setMessage('');
    try {
      const response = await fetch('/api/characters/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: imageModel,
          prompt: [
            'Create one polished, production-ready isolated asset for a technical training video.',
            `Required subject: ${selected.name}.`,
            `English object name: ${getAssetEnglishName(selected)}.`,
            `How this object is mentioned in the script: ${selected.scriptMention || 'No script mention supplied'}.`,
            `Purpose and scene context: ${selected.role}.`,
            `Asset category: ${selected.category === 'character' ? 'one complete full-body character' : 'one recognizable inanimate object or environment element'}.`,
            `Art style: ${stylePrompt}.`,
            'Transparent background. Center the complete subject with generous safe margin. No text, letters, labels, watermark, frame, backdrop shadow, or extra objects.',
          ].join('\n'),
          llmConfig: {
            provider: 'intel-gnai',
            baseUrl: DEFAULT_GNAI_CONFIG.baseUrl,
            apiKey: loadStoredGnaiImageApiKey(),
            model: DEFAULT_GNAI_CONFIG.model,
          },
        }),
      });
      const data = await response.json() as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error || '圖片生成失敗');
      if (selected.builtIn) {
        const generated: CharacterRecord = {
          ...selected,
          id: `generated-${crypto.randomUUID()}`,
          name: `${selected.name} AI 素材`.slice(0, 80),
          englishName: getAssetEnglishName(selected),
          scriptMention: selected.scriptMention,
          role: `${selected.role} · LLM 生成共享圖片`,
          builtIn: false,
          sketchfabUid: undefined,
          sourceName: undefined,
          license: undefined,
          licenseUrl: undefined,
          sketchfabUrl: undefined,
          modelUrl: undefined,
          imageUrl: data.url,
          style: 'uploaded',
          artStyle,
        };
        const next = addCharacterStudioAsset(generated);
        setCharacters(next);
        setSelectedId(generated.id);
        setMessage(`「${generated.name}」已加入共享資產庫頂端，可供後續專案重複使用。`);
      } else {
        updateSelected({ imageUrl: data.url, modelUrl: undefined, style: 'uploaded', artStyle });
        setMessage(`已為「${selected.name}」生成新圖片並儲存至共享資產庫。`);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '圖片生成失敗，請重試。');
    } finally {
      setGenerating(false);
    }
  };

  if (!selected) return null;

  return (
    <div className="grid min-h-[620px] grid-cols-[240px_minmax(320px,1fr)_300px] overflow-hidden rounded-xl border border-slate-800 bg-[#131110]">
      <aside className="border-r border-slate-800 flex flex-col min-h-0">
        <div className="p-3 border-b border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold"><Users className="w-4 h-4 text-cyan-400" />角色與場景資產</div>
            <button type="button" onClick={createCharacter} className="p-2 rounded-md bg-cyan-400 text-slate-950 hover:bg-cyan-300" title="建立新角色"><Plus className="w-4 h-4" /></button>
          </div>
          <div className="relative"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜尋角色或資產" className="w-full rounded-md border border-slate-700 bg-slate-950 py-2 pl-8 pr-3 text-xs text-white" /></div>
          <div className="flex flex-wrap gap-1">
            {(['all','character','background','item','other'] as const).map((category)=><button key={category} type="button" onClick={()=>setLibraryCategory(category)} className={`rounded px-2 py-1 text-[10px] font-bold transition ${libraryCategory===category?'bg-cyan-400 text-slate-950':'border border-slate-700 text-slate-400 hover:text-slate-200'}`}>{category==='all'?'全部':CATEGORY_LABELS[category]}</button>)}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {filtered.map((character) => (
            <button key={character.id} type="button" onClick={() => setSelectedId(character.id)} className={`w-full rounded-lg border p-2 text-left transition ${character.id === selected.id ? 'border-cyan-400/70 bg-cyan-400/10' : 'border-slate-800 bg-slate-950/40 hover:border-slate-600'}`}>
              <div className="flex items-center gap-2.5">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-md" style={{ background: `linear-gradient(145deg, ${character.accent}35, #111827)` }}>{(character.category||'character')==='character'?<UserRound className="h-7 w-7" style={{color:character.accent}}/>:(character.category||'character')==='item'?<Box className="h-7 w-7" style={{color:character.accent}}/>:(character.category||'character')==='background'?<Monitor className="h-7 w-7" style={{color:character.accent}}/>:<ImagePlus className="h-7 w-7" style={{color:character.accent}}/>}</div>
                <div className="min-w-0"><div className="truncate text-xs font-bold text-white">{character.name}</div><div className="mt-1 truncate text-[10px] text-slate-400">{character.role}</div><div className="mt-1 text-[9px] text-slate-500">{character.imageUrl ? '已生成圖片' : character.builtIn ? `內建${CATEGORY_LABELS[character.category||'character']}` : character.style === 'uploaded' ? '已上傳資產' : `自訂${CATEGORY_LABELS[character.category||'character']}`}{character.artStyle ? ` · ${ASSET_ART_STYLES.find((style) => style.id === character.artStyle)?.label}` : ''}</div></div>
              </div>
            </button>
          ))}
        </div>
      </aside>

      <main className="min-w-0 p-4 border-r border-slate-800 overflow-y-auto">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/70 p-1">
            <button
              type="button"
              onClick={() => setCenterMode('preview')}
              className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
                centerMode === 'preview'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              資產預覽
            </button>
            <button
              type="button"
              onClick={() => setCenterMode('image-to-asset')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition ${
                centerMode === 'image-to-asset'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              圖片轉資產 (Modly 3D)
            </button>
          </div>
          {centerMode === 'preview' && (
            <div className="flex items-center gap-2">
              {selected.modelUrl && (
                <div className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('3d')}
                    className={`rounded px-2 py-1 font-bold ${previewMode === '3d' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'}`}
                  >
                    3D 模型
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('2d')}
                    className={`rounded px-2 py-1 font-bold ${previewMode === '2d' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'}`}
                  >
                    2D 參考圖
                  </button>
                </div>
              )}
              <button type="button" onClick={() => void copyCharacterId()} className="rounded-md border border-slate-700 p-2 text-slate-300 hover:text-cyan-300" title="複製角色 ID"><Copy className="h-4 w-4" /></button>
              <button type="button" onClick={duplicateSelected} className="rounded-md border border-slate-700 p-2 text-slate-300 hover:text-cyan-300" title="複製角色"><Download className="h-4 w-4" /></button>
            </div>
          )}
        </div>
        {centerMode === 'image-to-asset' ? (
          <ModlyImageToAssetPanel
            defaultCategory={libraryCategory === 'all' ? 'item' : libraryCategory}
            onAssetCreated={(asset, createdMessage) => {
              const next = addCharacterStudioAsset(asset);
              setCharacters(next);
              setSelectedId(asset.id);
              setPreviewMode(asset.modelUrl ? '3d' : '2d');
              setCenterMode('preview');
              setMessage(createdMessage);
            }}
          />
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between text-[10px] text-slate-400">
              <span>{CATEGORY_LABELS[selected.category || 'character']} · {selected.style === 'vector' ? '向量外觀' : selected.style === '3d' ? '立體模型外觀' : '上傳資產預覽'}</span>
              {selected.sourceName && <span className="text-cyan-300/80">來源：{selected.sourceName}</span>}
            </div>
            <div className="mb-3 grid gap-2 border border-slate-800 bg-slate-950/50 p-3 sm:grid-cols-2">
              <div className="min-w-0"><div className="text-[10px] font-semibold text-slate-500">ENGLISH OBJECT NAME</div><div className="mt-1 break-words text-xs font-semibold text-amber-200">{getAssetEnglishName(selected)}</div></div>
              <div className="min-w-0"><div className="text-[10px] font-semibold text-slate-500">MENTIONED IN SCRIPT</div><div className="mt-1 line-clamp-3 break-words text-[11px] leading-relaxed text-cyan-100">{selected.scriptMention || 'No project script reference yet. Generate or edit this asset to add one.'}</div></div>
            </div>
            <div className="overflow-hidden rounded-lg border border-slate-800">
              {selected.modelUrl && previewMode === '3d' ? (
                <ModelPreviewCanvas modelUrl={selected.modelUrl} height={310} />
              ) : (
                <CharacterPreview character={selected} large />
              )}
            </div>
            {message && <div className="mt-3 flex items-center gap-2 rounded-md border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-300"><Check className="h-3.5 w-3.5 text-cyan-400" />{message}</div>}
          </>
        )}
      </main>

      <aside className="overflow-y-auto p-4 space-y-4">
        <div><label className="mb-1 block text-[11px] text-slate-400">資產類別</label><select value={selected.category || 'character'} onChange={(event)=>updateSelected({category:event.target.value as StudioCategory})} className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white">{(['character','background','item','other'] as const).map(category=><option key={category} value={category}>{CATEGORY_LABELS[category]}</option>)}</select></div>
        <div><label className="mb-1 block text-[11px] text-slate-400">名稱</label><input value={selected.name} onChange={(event) => updateSelected({ name: event.target.value })} className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></div>
        <div><label className="mb-1 block text-[11px] text-slate-400">English object name</label><input value={getAssetEnglishName(selected)} onChange={(event) => updateSelected({ englishName: event.target.value })} placeholder="Laptop computer (PC)" className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-600" /></div>
        <div><label className="mb-1 block text-[11px] text-slate-400">How it is mentioned in the script</label><textarea value={selected.scriptMention || ''} onChange={(event) => updateSelected({ scriptMention: event.target.value })} rows={3} placeholder="Paste or review the exact narration sentence that refers to this object" className="w-full resize-y rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-relaxed text-white placeholder:text-slate-600" /></div>
        <div><label className="mb-1 block text-[11px] text-slate-400">用途／定位</label><input value={selected.role} onChange={(event) => updateSelected({ role: event.target.value })} className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></div>
        <div className="grid grid-cols-2 gap-3"><div><label className="mb-1 block text-[11px] text-slate-400">外觀風格</label><select value={selected.style} onChange={(event) => updateSelected({ style: event.target.value as CharacterStyle })} className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"><option value="vector">向量 2D</option><option value="3d">立體人物</option><option value="uploaded">上傳資產</option></select></div><div><label className="mb-1 block text-[11px] text-slate-400">預設姿勢</label><select value={selected.pose} onChange={(event) => updateSelected({ pose: event.target.value as CharacterPose })} className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"><option value="standing">站立</option><option value="presenting">講解</option><option value="inspecting">觀察</option></select></div></div>
        <div><label className="mb-1 block text-[11px] text-slate-400">美術生成風格</label><select value={selected.artStyle || getDefaultAssetArtStyle(selected.category || 'character', selected.role)} onChange={(event) => updateSelected({ artStyle: event.target.value as AssetArtStyle })} disabled={generating} className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white disabled:opacity-50">{ASSET_ART_STYLES.map((style) => <option key={style.id} value={style.id}>{style.label}</option>)}</select></div>
        <div className="space-y-2 rounded-md border border-cyan-500/20 bg-cyan-500/[0.04] p-3">
          <label className="block text-[11px] text-slate-400" htmlFor="studio-image-model">AI 圖片模型</label>
          <select id="studio-image-model" value={imageModel} onChange={(event) => setImageModel(event.target.value as ImageGenerationModel)} disabled={generating} className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white disabled:opacity-50">{IMAGE_GENERATION_MODELS.map((model) => <option key={model} value={model}>{model}</option>)}</select>
          <button type="button" onClick={() => void generateNewImage()} disabled={generating || uploading} className="flex w-full items-center justify-center gap-2 rounded-md bg-cyan-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"><Sparkles className={`h-3.5 w-3.5 ${generating ? 'animate-pulse' : ''}`} />{generating ? '生成新圖片中…' : '依所選風格生成新圖片'}</button>
          <p className="text-[10px] leading-relaxed text-slate-500">生成結果會成為此共享資產的新圖片，後續專案會使用同一版本。</p>
        </div>
        <div><div className="mb-2 text-[11px] text-slate-400">膚色</div><div className="flex flex-wrap gap-2">{SKIN_OPTIONS.map((color) => <button key={color} type="button" aria-label={`膚色 ${color}`} onClick={() => updateSelected({ skin: color })} className={`h-7 w-7 rounded-full border-2 ${selected.skin === color ? 'border-cyan-300' : 'border-slate-700'}`} style={{ background: color }} />)}</div></div>
        <div><div className="mb-2 text-[11px] text-slate-400">髮色</div><div className="flex flex-wrap gap-2">{HAIR_OPTIONS.map((color) => <button key={color} type="button" aria-label={`髮色 ${color}`} onClick={() => updateSelected({ hair: color })} className={`h-7 w-7 rounded-full border-2 ${selected.hair === color ? 'border-cyan-300' : 'border-slate-700'}`} style={{ background: color }} />)}</div></div>
        <div><div className="mb-2 text-[11px] text-slate-400">服裝色</div><div className="flex flex-wrap gap-2">{SHIRT_OPTIONS.map((color) => <button key={color} type="button" aria-label={`服裝色 ${color}`} onClick={() => updateSelected({ shirt: color })} className={`h-7 w-7 rounded-full border-2 ${selected.shirt === color ? 'border-cyan-300' : 'border-slate-700'}`} style={{ background: color }} />)}</div></div>
        <div className="grid grid-cols-2 gap-2">
          <input ref={imageInputRef} type="file" accept=".png,.jpg,.jpeg,.webp,.svg,image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value=''; if (file) void uploadFile(file, 'image'); }} />
          <input ref={modelInputRef} type="file" accept=".glb,.gltf" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value=''; if (file) void uploadFile(file, 'model'); }} />
          <button type="button" disabled={uploading} onClick={() => imageInputRef.current?.click()} className="flex items-center justify-center gap-1.5 rounded-md border border-slate-700 px-2 py-2 text-xs text-slate-200 hover:border-cyan-400"><ImagePlus className="h-3.5 w-3.5" />參考圖</button>
          <button type="button" disabled={uploading} onClick={() => modelInputRef.current?.click()} className="flex items-center justify-center gap-1.5 rounded-md border border-slate-700 px-2 py-2 text-xs text-slate-200 hover:border-cyan-400"><Upload className="h-3.5 w-3.5" />上傳 GLB</button>
        </div>
        {selected.sketchfabUid && <div className="rounded-md border border-slate-800 bg-slate-950/60 p-2 text-[10px] leading-relaxed text-slate-400"><div className="font-bold text-slate-300">Sketchfab 出處</div><div>{selected.sourceName}</div><div>{selected.license}</div>{selected.sketchfabUrl && <a href={selected.sketchfabUrl} target="_blank" rel="noreferrer" className="block truncate text-cyan-300 underline">查看模型</a>}{selected.licenseUrl && <a href={selected.licenseUrl} target="_blank" rel="noreferrer" className="block truncate text-cyan-300 underline">查看授權</a>}<div className="break-all">UID: {selected.sketchfabUid}</div></div>}
        {!selected.builtIn && <button type="button" onClick={deleteSelected} className="flex w-full items-center justify-center gap-2 rounded-md border border-red-900/70 px-3 py-2 text-xs text-red-300 hover:bg-red-950/40"><Trash2 className="h-3.5 w-3.5" />刪除資產</button>}
        <div className="border-t border-slate-800 pt-4">
          <div className="mb-2 flex items-center justify-between"><div><div className="text-xs font-bold text-slate-200">Sketchfab 模型庫</div><div className="mt-0.5 text-[10px] text-slate-500">搜尋角色或場景資產模型</div></div></div>
          {!sketchfabConfigured ? (
            <div className="rounded-md border border-amber-900/60 bg-amber-950/20 p-3 text-[11px] leading-relaxed text-amber-200">尚未設定 <span className="font-mono">SKETCHFAB_API_KEY</span>。請在伺服器環境加入金鑰後重新啟動 API。</div>
          ) : (
            <div className="space-y-2">
              <div className="flex gap-2"><input value={sketchfabQuery} onChange={(event) => setSketchfabQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void searchSketchfab(); }} className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white" /><button type="button" onClick={() => void searchSketchfab()} disabled={sketchfabLoading} className="rounded-md bg-cyan-400 px-2.5 text-xs font-bold text-slate-950 disabled:opacity-50">{sketchfabLoading ? '搜尋中' : '搜尋'}</button></div>
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {sketchfabResults.map((model) => (
                  <div key={model.uid} className="grid grid-cols-[64px_minmax(0,1fr)] gap-2 rounded-md border border-slate-800 bg-slate-950/60 p-2">
                    {model.thumbnail ? <img src={model.thumbnail} alt="" className="h-16 w-16 rounded object-cover" /> : <div className="h-16 w-16 rounded bg-slate-800" />}
                    <div className="min-w-0"><div className="truncate text-[11px] font-bold text-slate-100">{model.name}</div><div className="mt-1 truncate text-[9px] text-slate-500">{model.username}</div><div className="mt-1 truncate text-[9px] text-slate-500">{model.license}</div><button type="button" onClick={() => void importSketchfabModel(model)} disabled={sketchfabImporting === model.uid} className="mt-2 rounded border border-cyan-500/40 px-2 py-1 text-[9px] font-bold text-cyan-300 disabled:opacity-50">{sketchfabImporting === model.uid ? '匯入中...' : `匯入${CATEGORY_LABELS[selected.category || 'character']}`}</button></div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
