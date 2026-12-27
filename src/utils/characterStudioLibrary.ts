import { inferAssetEnglishName } from './assetEnglishNames';

export type CharacterStyle = 'vector' | '3d' | 'uploaded';
export type CharacterPose = 'standing' | 'presenting' | 'inspecting';
export type StudioCategory = 'character' | 'background' | 'item' | 'other';
export type AssetArtStyle = 'editorial-vector' | 'technical-3d' | 'flat-isometric' | 'clay-render' | 'blueprint';

export const ASSET_ART_STYLES: Array<{ id: AssetArtStyle; label: string; prompt: string }> = [
  { id: 'editorial-vector', label: '精緻向量插畫', prompt: 'clean editorial vector illustration, precise silhouette, restrained warm-neutral palette with one cyan accent, subtle dimensional depth' },
  { id: 'technical-3d', label: '技術 3D', prompt: 'polished technical 3D product illustration, realistic materials, soft studio lighting, clean industrial design' },
  { id: 'flat-isometric', label: '等角扁平', prompt: 'flat isometric illustration, crisp geometric shapes, soft shadows, consistent 30-degree perspective' },
  { id: 'clay-render', label: '柔和黏土', prompt: 'premium clay render, soft rounded forms, matte materials, gentle studio lighting and playful proportions' },
  { id: 'blueprint', label: '工程藍圖', prompt: 'technical blueprint illustration, cyan and white linework, precise engineering details, clean dark transparent field' },
];

export function getDefaultAssetArtStyle(category: StudioCategory, role?: string): AssetArtStyle {
  if (category === 'character') return 'editorial-vector';
  if (/board|board|電路|主機|diagram|藍圖/i.test(role || '')) return 'blueprint';
  return 'technical-3d';
}

export interface CharacterRecord {
  id: string;
  name: string;
  englishName?: string;
  scriptMention?: string;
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
  licenseUrl?: string;
  sketchfabUrl?: string;
  category?: StudioCategory;
  artStyle?: AssetArtStyle;
}

export const STORAGE_KEY = 'remotion.character-library.v1';
export const LIBRARY_UPDATED_EVENT = 'remotion:character-library-updated';

export function persistCharacterLibrary(characters: CharacterRecord[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(characters));
  window.dispatchEvent(new Event(LIBRARY_UPDATED_EVENT));
}

export const BUILT_IN_CHARACTERS: CharacterRecord[] = [
  { id: 'little-detective', name: '小偵探', category: 'character', role: '好奇的學生偵探', style: '3d', pose: 'inspecting', skin: '#E6C7A8', hair: '#5B3A29', shirt: '#A97835', accent: '#22D3EE', builtIn: true },
  { id: 'engineer', name: '工程師', category: 'character', role: '系統與網路講師', style: 'vector', pose: 'presenting', skin: '#C98E69', hair: '#45302B', shirt: '#427D78', accent: '#38BDF8', builtIn: true },
  { id: 'student', name: '小學生', category: 'character', role: '課堂學習者', style: 'vector', pose: 'standing', skin: '#D9A27D', hair: '#30231F', shirt: '#D97757', accent: '#FBBF24', builtIn: true },
];

export const BUILT_IN_ASSETS: CharacterRecord[] = [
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

export const BUILT_IN_LIBRARY = [...BUILT_IN_CHARACTERS, ...BUILT_IN_ASSETS];

export function loadCharacters(): CharacterRecord[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as CharacterRecord[];
    const saved = (Array.isArray(raw) ? raw : []).map((item) => {
      const legacyCategory = (item as CharacterRecord).category as string | undefined;
      const category: StudioCategory = legacyCategory === 'laptop' || legacyCategory === 'table'
        ? 'item'
        : legacyCategory === 'character' || legacyCategory === 'background' || legacyCategory === 'item' || legacyCategory === 'other'
          ? legacyCategory
          : 'character';
      return {
        ...item,
        category,
        englishName: inferAssetEnglishName(item.name, {
          id: item.id,
          storedEnglishName: item.englishName,
          category,
        }),
      } as CharacterRecord;
    });
    const overrides = new Map(saved.filter((item) => item.builtIn).map((item) => [item.id, item]));
    const builtIns = BUILT_IN_LIBRARY.map((item) => ({ ...item, ...overrides.get(item.id) }));
    const custom = saved.filter((item) => !item.builtIn).sort((left, right) => {
      const leftGenerated = Number(Boolean(left.id.startsWith('generated-') || left.imageUrl));
      const rightGenerated = Number(Boolean(right.id.startsWith('generated-') || right.imageUrl));
      return rightGenerated - leftGenerated || left.name.localeCompare(right.name, 'zh-TW');
    });
    return [...custom, ...builtIns];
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
