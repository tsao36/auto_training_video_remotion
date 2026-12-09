import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Check, Copy, Download, ImagePlus, Monitor, Plus, Search, Trash2, Upload, UserRound, Users } from 'lucide-react';

export type CharacterStyle = 'vector' | '3d' | 'uploaded';
export type CharacterPose = 'standing' | 'presenting' | 'inspecting';
export type StudioCategory = 'character' | 'background' | 'item' | 'other';

export interface CharacterRecord {
  id: string;
  name: string;
  role: string;
  style: CharacterStyle;
  pose: CharacterPose;
  skin: string;
  hair: string;
  shirt: string;
  accent: string;
  modelUrl?: string;
  imageUrl?: string;
  builtIn?: boolean;
  sketchfabUid?: string;
  sourceName?: string;
  license?: string;
  category?: StudioCategory;
}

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

const STORAGE_KEY = 'remotion.character-library.v1';
const LIBRARY_UPDATED_EVENT = 'remotion:character-library-updated';

function persistCharacterLibrary(characters: CharacterRecord[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(characters));
  window.dispatchEvent(new Event(LIBRARY_UPDATED_EVENT));
}

const BUILT_IN_CHARACTERS: CharacterRecord[] = [
  { id: 'little-detective', name: '小偵探', category: 'character', role: '好奇的學生偵探', style: '3d', pose: 'inspecting', skin: '#E6C7A8', hair: '#5B3A29', shirt: '#A97835', accent: '#22D3EE', builtIn: true },
  { id: 'engineer', name: '工程師', category: 'character', role: '系統與網路講師', style: 'vector', pose: 'presenting', skin: '#C98E69', hair: '#45302B', shirt: '#427D78', accent: '#38BDF8', builtIn: true },
  { id: 'student', name: '小學生', category: 'character', role: '課堂學習者', style: 'vector', pose: 'standing', skin: '#D9A27D', hair: '#30231F', shirt: '#D97757', accent: '#FBBF24', builtIn: true },
];

const BUILT_IN_ASSETS: CharacterRecord[] = [
  { id: 'engineering-lab-bg', name: '工程實驗室背景', category: 'background', role: '暗色科技工作室', style: 'vector', pose: 'standing', skin: '#64748B', hair: '#0F172A', shirt: '#1E293B', accent: '#22D3EE', builtIn: true },
  { id: 'pc-laptop', name: 'PC 筆電', category: 'item', role: '筆電／PC 客戶端', style: '3d', pose: 'standing', skin: '#CBD5E1', hair: '#0F172A', shirt: '#94A3B8', accent: '#38BDF8', builtIn: true },
  { id: 'lab-table', name: '實驗桌', category: 'item', role: '設備與筆電桌面', style: '3d', pose: 'standing', skin: '#C98E69', hair: '#45302B', shirt: '#8B6548', accent: '#F59E0B', builtIn: true },
  { id: 'router-ap', name: 'Wi-Fi 無線基地台', category: 'item', role: 'AP／路由器／訊號源', style: '3d', pose: 'standing', skin: '#94A3B8', hair: '#0F172A', shirt: '#CBD5E1', accent: '#22D3EE', builtIn: true },
  { id: 'desk-monitor', name: '桌上螢幕', category: 'item', role: '介面展示與桌面使用情境', style: '3d', pose: 'standing', skin: '#CBD5E1', hair: '#0F172A', shirt: '#334155', accent: '#38BDF8', builtIn: true },
  { id: 'office-chair', name: '辦公椅', category: 'item', role: '工程師／辦公桌情境', style: '3d', pose: 'standing', skin: '#94A3B8', hair: '#0F172A', shirt: '#475569', accent: '#64748B', builtIn: true },
  { id: 'packet-box', name: '資料封包箱', category: 'item', role: '封包、資料流與傳輸示意', style: '3d', pose: 'standing', skin: '#CBD5E1', hair: '#0F172A', shirt: '#0EA5E9', accent: '#38BDF8', builtIn: true },
  { id: 'usb-dongle', name: 'USB 裝置', category: 'item', role: 'USB4／外接裝置／硬體介面', style: '3d', pose: 'standing', skin: '#CBD5E1', hair: '#0F172A', shirt: '#64748B', accent: '#22D3EE', builtIn: true },
  { id: 'debug-board', name: '除錯主機板', category: 'item', role: '硬體除錯與訊號量測', style: '3d', pose: 'standing', skin: '#86EFAC', hair: '#14532D', shirt: '#166534', accent: '#34D399', builtIn: true },
  { id: 'oscilloscope', name: '示波器', category: 'item', role: '訊號量測與波形除錯', style: '3d', pose: 'standing', skin: '#CBD5E1', hair: '#0F172A', shirt: '#334155', accent: '#FBBF24', builtIn: true },
  { id: 'desk-lamp', name: '檯燈', category: 'item', role: '桌面照明與聚焦場景', style: '3d', pose: 'standing', skin: '#E2E8F0', hair: '#0F172A', shirt: '#F59E0B', accent: '#FBBF24', builtIn: true },
  { id: 'notebook', name: '筆記本', category: 'item', role: '筆記、流程與除錯紀錄', style: 'vector', pose: 'standing', skin: '#E2E8F0', hair: '#0F172A', shirt: '#93C5FD', accent: '#60A5FA', builtIn: true },
];

const BUILT_IN_LIBRARY = [...BUILT_IN_CHARACTERS, ...BUILT_IN_ASSETS];

const SKIN_OPTIONS = ['#E6C7A8', '#C98E69', '#D9A27D', '#9C6644', '#6F4E37'];
const HAIR_OPTIONS = ['#45302B', '#30231F', '#5B3A29', '#7A4E32', '#1F2937', '#D4C1A5'];
const SHIRT_OPTIONS = ['#427D78', '#517884', '#A97835', '#D97757', '#6B808D', '#82916B'];

function loadCharacters(): CharacterRecord[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as CharacterRecord[];
    const saved = (Array.isArray(raw) ? raw : []).map((item) => {
      const legacyCategory = (item as CharacterRecord).category as string | undefined;
      const category: StudioCategory = legacyCategory === 'laptop' || legacyCategory === 'table'
        ? 'item'
        : legacyCategory === 'character' || legacyCategory === 'background' || legacyCategory === 'item' || legacyCategory === 'other'
          ? legacyCategory
          : 'character';
      return { ...item, category } as CharacterRecord;
    });
    const overrides = new Map(saved.filter((item) => item.builtIn).map((item) => [item.id, item]));
    const builtIns = BUILT_IN_LIBRARY.map((item) => ({ ...item, ...overrides.get(item.id) }));
    const custom = saved.filter((item) => !item.builtIn);
    return [...builtIns, ...custom];
  } catch {
    return BUILT_IN_LIBRARY;
  }
}

export function getCharacterStudioLibrary(): CharacterRecord[] {
  return loadCharacters();
}

export function addCharacterStudioAsset(asset: CharacterRecord): CharacterRecord[] {
  const next = [...loadCharacters().filter((item) => item.id !== asset.id), asset];
  persistCharacterLibrary(next);
  return next;
}

export function removeCharacterStudioAsset(assetId: string): CharacterRecord[] {
  const remaining = loadCharacters().filter((item) => item.builtIn || item.id !== assetId);
  persistCharacterLibrary(remaining);
  return remaining;
}

const CATEGORY_LABELS: Record<StudioCategory,string> = {
  character: '角色', background: '背景', item: '物品', other: '其他資產',
};

export function CharacterPreview({ character, large = false }: { character: CharacterRecord; large?: boolean }) {
  const size = large ? 1.18 : 0.84;
  const presenting = character.pose === 'presenting';
  const inspecting = character.pose === 'inspecting';
  return (
    <div className="relative grid place-items-center overflow-hidden" style={{ height: large ? 310 : 150, background: `radial-gradient(circle at 50% 58%, ${character.accent}28 0, transparent 42%), #0B0A09` }}>
      {character.imageUrl ? (
        <img src={character.imageUrl} alt={character.name} className="max-h-[88%] max-w-[88%] object-contain" />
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
  const [message, setMessage] = useState('');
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
                <div className="min-w-0"><div className="truncate text-xs font-bold text-white">{character.name}</div><div className="mt-1 truncate text-[10px] text-slate-400">{character.role}</div><div className="mt-1 text-[9px] text-slate-500">{character.builtIn ? `內建${CATEGORY_LABELS[character.category||'character']}` : character.style === 'uploaded' ? '已上傳資產' : `自訂${CATEGORY_LABELS[character.category||'character']}`}</div></div>
              </div>
            </button>
          ))}
        </div>
      </aside>

      <main className="min-w-0 p-4 border-r border-slate-800">
        <div className="mb-3 flex items-center justify-between">
          <div><div className="text-sm font-bold text-white">資產預覽</div><div className="mt-0.5 text-[10px] text-slate-400">{CATEGORY_LABELS[selected.category || 'character']} · {selected.style === 'vector' ? '向量外觀' : selected.style === '3d' ? '立體模型外觀' : '上傳資產預覽'}</div></div>
          <div className="flex gap-2"><button type="button" onClick={() => void copyCharacterId()} className="rounded-md border border-slate-700 p-2 text-slate-300 hover:text-cyan-300" title="複製角色 ID"><Copy className="h-4 w-4" /></button><button type="button" onClick={duplicateSelected} className="rounded-md border border-slate-700 p-2 text-slate-300 hover:text-cyan-300" title="複製角色"><Download className="h-4 w-4" /></button></div>
        </div>
        <div className="overflow-hidden rounded-lg border border-slate-800"><CharacterPreview character={selected} large /></div>
        {message && <div className="mt-3 flex items-center gap-2 rounded-md border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-300"><Check className="h-3.5 w-3.5 text-cyan-400" />{message}</div>}
      </main>

      <aside className="overflow-y-auto p-4 space-y-4">
        <div><label className="mb-1 block text-[11px] text-slate-400">資產類別</label><select value={selected.category || 'character'} onChange={(event)=>updateSelected({category:event.target.value as StudioCategory})} className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white">{(['character','background','item','other'] as const).map(category=><option key={category} value={category}>{CATEGORY_LABELS[category]}</option>)}</select></div>
        <div><label className="mb-1 block text-[11px] text-slate-400">名稱</label><input value={selected.name} onChange={(event) => updateSelected({ name: event.target.value })} className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></div>
        <div><label className="mb-1 block text-[11px] text-slate-400">用途／定位</label><input value={selected.role} onChange={(event) => updateSelected({ role: event.target.value })} className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></div>
        <div className="grid grid-cols-2 gap-3"><div><label className="mb-1 block text-[11px] text-slate-400">外觀風格</label><select value={selected.style} onChange={(event) => updateSelected({ style: event.target.value as CharacterStyle })} className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"><option value="vector">向量 2D</option><option value="3d">立體人物</option><option value="uploaded">上傳資產</option></select></div><div><label className="mb-1 block text-[11px] text-slate-400">預設姿勢</label><select value={selected.pose} onChange={(event) => updateSelected({ pose: event.target.value as CharacterPose })} className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"><option value="standing">站立</option><option value="presenting">講解</option><option value="inspecting">觀察</option></select></div></div>
        <div><div className="mb-2 text-[11px] text-slate-400">膚色</div><div className="flex flex-wrap gap-2">{SKIN_OPTIONS.map((color) => <button key={color} type="button" aria-label={`膚色 ${color}`} onClick={() => updateSelected({ skin: color })} className={`h-7 w-7 rounded-full border-2 ${selected.skin === color ? 'border-cyan-300' : 'border-slate-700'}`} style={{ background: color }} />)}</div></div>
        <div><div className="mb-2 text-[11px] text-slate-400">髮色</div><div className="flex flex-wrap gap-2">{HAIR_OPTIONS.map((color) => <button key={color} type="button" aria-label={`髮色 ${color}`} onClick={() => updateSelected({ hair: color })} className={`h-7 w-7 rounded-full border-2 ${selected.hair === color ? 'border-cyan-300' : 'border-slate-700'}`} style={{ background: color }} />)}</div></div>
        <div><div className="mb-2 text-[11px] text-slate-400">服裝色</div><div className="flex flex-wrap gap-2">{SHIRT_OPTIONS.map((color) => <button key={color} type="button" aria-label={`服裝色 ${color}`} onClick={() => updateSelected({ shirt: color })} className={`h-7 w-7 rounded-full border-2 ${selected.shirt === color ? 'border-cyan-300' : 'border-slate-700'}`} style={{ background: color }} />)}</div></div>
        <div className="grid grid-cols-2 gap-2">
          <input ref={imageInputRef} type="file" accept=".png,.jpg,.jpeg,.webp,.svg,image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value=''; if (file) void uploadFile(file, 'image'); }} />
          <input ref={modelInputRef} type="file" accept=".glb,.gltf" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value=''; if (file) void uploadFile(file, 'model'); }} />
          <button type="button" disabled={uploading} onClick={() => imageInputRef.current?.click()} className="flex items-center justify-center gap-1.5 rounded-md border border-slate-700 px-2 py-2 text-xs text-slate-200 hover:border-cyan-400"><ImagePlus className="h-3.5 w-3.5" />參考圖</button>
          <button type="button" disabled={uploading} onClick={() => modelInputRef.current?.click()} className="flex items-center justify-center gap-1.5 rounded-md border border-slate-700 px-2 py-2 text-xs text-slate-200 hover:border-cyan-400"><Upload className="h-3.5 w-3.5" />上傳 GLB</button>
        </div>
        {selected.sketchfabUid && <div className="rounded-md border border-slate-800 bg-slate-950/60 p-2 text-[10px] leading-relaxed text-slate-400"><div className="font-bold text-slate-300">Sketchfab 出處</div><div>{selected.sourceName}</div><div>{selected.license}</div><div className="break-all">UID: {selected.sketchfabUid}</div></div>}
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
