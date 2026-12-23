import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Search, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { addCharacterStudioAsset, ASSET_ART_STYLES, CharacterPreview, CharacterRecord, getCharacterStudioLibrary, removeCharacterStudioAsset, type AssetArtStyle } from './CharacterStudio';
import type { SceneSpec } from '../types/training';
import { getCharacterStudioObjectPaths, getIllustratedObjectCatalogEntry, getStudioObjectSourceKey, type IllustratedProp } from '../utils/illustratedBoard';
import { createStudioAssetPrompt, findReusableStudioAsset, getStudioAssetArtStyle, getStudioAssetEnglishName, getStudioAssetScriptMention } from '../utils/studioAssetReuse';
import { Person } from '../remotion/components/EverydayTableau';
import { IMAGE_GENERATION_MODELS, ImageGenerationModel } from '../utils/imageGeneration';
import { DEFAULT_GNAI_CONFIG } from '../utils/llmConfigStorage';

export interface StudioObjectReplacement {
  sourceKey: string;
  asset: CharacterRecord;
}

interface ObjectUsage {
  sourceKey: string;
  label: string;
  briefContext: string;
  kind: 'character' | 'object';
  scenes: number[];
  studioAssetId?: string;
  objectId?: string;
  previewProp: IllustratedProp;
  scene: SceneSpec;
  prop: IllustratedProp;
}

interface RemotionObjectManagerModalProps {
  projectTitle: string;
  scenes: SceneSpec[];
  gnaiImageApiKey: string;
  saving: boolean;
  onClose: () => void;
  onSave: (replacements: StudioObjectReplacement[]) => Promise<void>;
}

const CATEGORY_LABELS = { character: '角色', background: '背景', item: '物件', other: '其他資產' } as const;
const HIDDEN_BUILT_IN_OBJECTS_KEY = 'remotion.object-manager.hidden-built-ins.v1';

function getObjectBriefContext(prop: IllustratedProp, sceneScript: string): string {
  if (prop.kind !== 'object') return `場景中的角色或人物：${prop.label}`;
  if (prop.label.trim() === '桌面') return '實體桌面或工作桌家具，不是電腦桌面介面';
  const catalogEntry = getIllustratedObjectCatalogEntry(prop.objectId);
  if (catalogEntry?.description) return catalogEntry.description;
  if (prop.studioAsset) return `連結的物件素材：${prop.studioAsset.name}`;

  const script = sceneScript.trim();
  if (!script) return `場景中的物件：${prop.label}`;
  const sentences = script.split(/(?<=[。！？.!?])/).map((sentence) => sentence.trim()).filter(Boolean);
  const matchingSentence = sentences.find((sentence) => sentence.includes(prop.label.trim()));
  const context = matchingSentence || script;
  return `劇本：${context}`;
}

function getObjectPreviewViewBox(paths: IllustratedProp['paths']): string {
  const coordinates = paths.flatMap(({ d }) => (d.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number));
  const minimum = coordinates.length ? Math.min(...coordinates) : -24;
  const maximum = coordinates.length ? Math.max(...coordinates) : 24;
  const center = (minimum + maximum) / 2;
  const extent = Math.max(24, ((maximum - minimum) / 2) * 1.15);
  return `${center - extent} ${center - extent} ${extent * 2} ${extent * 2}`;
}

const CurrentObjectPreview: React.FC<{ prop: IllustratedProp }> = ({ prop }) => {
  if (prop.studioAsset?.imageUrl) {
    return <img src={prop.studioAsset.imageUrl} alt={`${prop.label}目前外觀`} className="h-full w-full object-contain" />;
  }
  if (prop.kind !== 'object') {
    return (
      <svg viewBox="-110 -115 220 330" className="h-full w-full" role="img" aria-label={`${prop.label}目前外觀`}>
        <Person
          x={0}
          y={prop.kind === 'adult' ? -57 : -40}
          size={prop.kind === 'adult' ? 0.72 : 0.58}
          long={prop.studioAsset?.pose === 'presenting' || prop.kind === 'adult'}
          shirt={prop.studioAsset?.shirt || prop.color}
          hair={prop.studioAsset?.hair}
          skin={prop.studioAsset?.skin}
        />
      </svg>
    );
  }

  const paths = prop.studioAsset ? getCharacterStudioObjectPaths(prop.studioAsset) : prop.paths;
  const viewBox = prop.studioAsset ? '0 0 100 80' : getObjectPreviewViewBox(paths);
  return (
    <svg viewBox={viewBox} className="h-full w-full" role="img" aria-label={`${prop.label}目前外觀`}>
      {paths.map((shape, index) => (
        <path key={index} d={shape.d} fill={shape.fill} stroke="#323d3e" strokeWidth="2.5" strokeLinejoin="round" />
      ))}
    </svg>
  );
};

export const RemotionObjectManagerModal: React.FC<RemotionObjectManagerModalProps> = ({
  projectTitle,
  scenes,
  gnaiImageApiKey,
  saving,
  onClose,
  onSave,
}) => {
  const library = useMemo(getCharacterStudioLibrary, []);
  const [characters, setCharacters] = useState(library);
  const usages = useMemo(() => {
    const inventory = new Map<string, ObjectUsage>();
    scenes.forEach((scene, sceneIndex) => {
      scene.illustratedBoard?.props.forEach((prop) => {
        const sourceKey = getStudioObjectSourceKey(prop);
        const usage = inventory.get(sourceKey) || {
          sourceKey,
          label: prop.studioAsset?.name || prop.label,
          briefContext: getObjectBriefContext(prop, scene.script),
          kind: prop.kind === 'object' ? 'object' : 'character',
          scenes: [],
          studioAssetId: prop.studioAsset?.id,
          objectId: prop.objectId,
          previewProp: prop,
          scene,
          prop,
        };
        if (!usage.scenes.includes(sceneIndex)) usage.scenes.push(sceneIndex);
        inventory.set(sourceKey, usage);
      });
    });
    return [...inventory.values()];
  }, [scenes]);
  const [activeKey, setActiveKey] = useState(usages[0]?.sourceKey || '');
  const [search, setSearch] = useState('');
  const [selectedAssets, setSelectedAssets] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [uploadMessage, setUploadMessage] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [imageModel, setImageModel] = useState<ImageGenerationModel>('gpt-image-2');
  const [generatingImage, setGeneratingImage] = useState(false);
  const [generatingAssetKey, setGeneratingAssetKey] = useState<string | null>(null);
  const [generatingSharedAssets, setGeneratingSharedAssets] = useState(false);
  const [imagePrompts, setImagePrompts] = useState<Record<string, string>>({});
  const [assetArtStyles, setAssetArtStyles] = useState<Record<string, AssetArtStyle>>(() => Object.fromEntries(
    usages.map((usage) => [usage.sourceKey, getStudioAssetArtStyle(usage, library)])
  ));
  const [hiddenBuiltInObjects, setHiddenBuiltInObjects] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HIDDEN_BUILT_IN_OBJECTS_KEY) || '[]');
      return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const activeUsage = usages.find((usage) => usage.sourceKey === activeKey);
  const activeScene = activeUsage ? scenes[activeUsage.scenes[0]] : undefined;
  const activeArtStyle = activeUsage ? assetArtStyles[activeKey] || getStudioAssetArtStyle(activeUsage, characters) : 'editorial-vector';
  const defaultImagePrompt = activeUsage && activeScene ? createStudioAssetPrompt(activeUsage, activeArtStyle) : '';
  const imagePrompt = imagePrompts[activeKey] ?? defaultImagePrompt;

  useEffect(() => {
    const reusableSelections = Object.fromEntries(usages.flatMap((usage) => {
      if (usage.studioAssetId) return [];
      const match = findReusableStudioAsset(usage.previewProp, characters.filter((asset) => !hiddenBuiltInObjects.includes(asset.id)));
      return match ? [[usage.sourceKey, match.id]] : [];
    }));
    if (Object.keys(reusableSelections).length) {
      setSelectedAssets((current) => ({ ...reusableSelections, ...current }));
    }
  }, [characters, hiddenBuiltInObjects, usages]);

  const deleteAsset = (asset: CharacterRecord) => {
    if (asset.builtIn) {
      if (!window.confirm(`從物件替換清單移除內建物件「${asset.name}」？可稍後還原。`)) return;
      const next = [...hiddenBuiltInObjects, asset.id];
      try {
        localStorage.setItem(HIDDEN_BUILT_IN_OBJECTS_KEY, JSON.stringify(next));
      } catch {
        setUploadError('無法儲存變更，請檢查瀏覽器儲存空間。');
        return;
      }
      setHiddenBuiltInObjects(next);
    } else {
      if (!window.confirm(`確定要從 Character Studio 素材庫刪除「${asset.name}」？`)) return;
      setCharacters(removeCharacterStudioAsset(asset.id));
    }
    setSelectedAssets((current) => {
      const next = { ...current };
      Object.entries(next).forEach(([sourceKey, assetId]) => {
        if (assetId === asset.id) delete next[sourceKey];
      });
      return next;
    });
    setUploadError('');
    setUploadMessage(asset.builtIn ? `已從替換清單移除「${asset.name}」。` : `已刪除資產「${asset.name}」。`);
  };

  const restoreBuiltInObjects = () => {
    try {
      localStorage.removeItem(HIDDEN_BUILT_IN_OBJECTS_KEY);
      setHiddenBuiltInObjects([]);
      setUploadError('');
      setUploadMessage('已還原替換清單中的內建物件。');
    } catch {
      setUploadError('無法還原內建物件，請檢查瀏覽器儲存空間。');
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingDraft) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, savingDraft]);

  const availableAssets = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return characters.filter((asset) => {
      const matchesKind = activeUsage?.kind === 'object'
        ? asset.category === 'item' || asset.category === 'other'
        : asset.category === 'character';
      return matchesKind && !hiddenBuiltInObjects.includes(asset.id) && `${asset.name} ${asset.role}`.toLocaleLowerCase().includes(query);
    });
  }, [activeUsage?.kind, characters, hiddenBuiltInObjects, search]);

  const replacements = useMemo(() => Object.entries(selectedAssets).flatMap(([sourceKey, assetId]) => {
    const usage = usages.find((item) => item.sourceKey === sourceKey);
    if (!usage) return [];
    const asset = characters.find((item) => item.id === assetId);
    return asset && usage.studioAssetId !== asset.id ? [{ sourceKey, asset }] : [];
  }), [characters, selectedAssets, usages]);

  const uploadAssetToCharacterStudio = async (file: File) => {
    const extension = file.name.split('.').pop()?.toLowerCase();
    const isModel = extension === 'glb' || extension === 'gltf';
    if (!isModel && !['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(extension || '')) {
      setUploadError('支援 PNG、JPG、JPEG、WEBP、SVG、GLB、GLTF。');
      return;
    }
    setUploadingAsset(true);
    setUploadError('');
    setUploadMessage('');
    try {
      const id = `upload-${Date.now()}`;
      const form = new FormData();
      form.append('file', file);
      form.append('characterId', id);
      const response = await fetch(`/api/characters/upload?kind=${isModel ? 'model' : 'image'}`, { method: 'POST', body: form });
      const data = await response.json() as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error || '上傳失敗');

      const category = activeUsage?.kind === 'character' ? 'character' : 'item';
      const asset: CharacterRecord = {
        id,
        name: file.name.replace(/\.[^.]+$/, '').trim().slice(0, 40) || '上傳資產',
        role: category === 'character' ? '上傳角色素材' : '上傳物件素材',
        category,
        style: 'uploaded',
        pose: 'standing',
        skin: '#C98E69',
        hair: '#45302B',
        shirt: '#427D78',
        accent: '#22D3EE',
        ...(isModel ? { modelUrl: data.url } : { imageUrl: data.url }),
      };
      setCharacters(addCharacterStudioAsset(asset));
      if (activeUsage) setSelectedAssets((current) => ({ ...current, [activeKey]: asset.id }));
      setUploadMessage(isModel
        ? `${asset.name} 已加入 Character Studio；GLB/GLTF 尚未由 2D Remotion 插畫 renderer 繪製。`
        : `${asset.name} 已加入並選取；圖片可用於 Remotion 畫面。`);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : '上傳失敗，請重試。');
    } finally {
      setUploadingAsset(false);
    }
  };

  const requestGeneratedAsset = async (usage: ObjectUsage, prompt: string, artStyle: AssetArtStyle): Promise<CharacterRecord> => {
    const response = await fetch('/api/characters/generate-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: imageModel,
        prompt,
        llmConfig: {
          provider: 'intel-gnai',
          baseUrl: DEFAULT_GNAI_CONFIG.baseUrl,
          apiKey: gnaiImageApiKey,
          model: DEFAULT_GNAI_CONFIG.model,
        },
      }),
    });
    const data = await response.json() as { url?: string; revisedPrompt?: string; error?: string };
    if (!response.ok || !data.url) throw new Error(`${usage.label}：${data.error || '圖片生成失敗。'}`);

    const asset: CharacterRecord = {
      id: `generated-${crypto.randomUUID()}`,
      name: `${usage.label} AI 素材`.slice(0, 40),
      englishName: getStudioAssetEnglishName(usage),
      scriptMention: getStudioAssetScriptMention(usage),
      role: `跨專案共享${usage.kind === 'character' ? '角色' : '物件'}素材`,
      category: usage.kind === 'character' ? 'character' : 'item',
      style: 'uploaded',
      pose: 'standing',
      skin: '#C98E69',
      hair: '#45302B',
      shirt: '#427D78',
      accent: '#22D3EE',
      artStyle,
      imageUrl: data.url,
    };
    setCharacters(addCharacterStudioAsset(asset));
    setSelectedAssets((current) => ({ ...current, [usage.sourceKey]: asset.id }));
    return asset;
  };

  const generateSceneAsset = async (usage: ObjectUsage | undefined = activeUsage) => {
    if (!usage || generatingImage || generatingSharedAssets) return;
    const artStyle = assetArtStyles[usage.sourceKey] || getStudioAssetArtStyle(usage, characters);
    const prompt = usage.sourceKey === activeKey
      ? imagePrompt.trim()
      : createStudioAssetPrompt(usage, artStyle);
    if (!prompt) return;

    setGeneratingImage(true);
    setGeneratingAssetKey(usage.sourceKey);
    setUploadError('');
    setUploadMessage('');
    try {
      const asset = await requestGeneratedAsset(usage, prompt, artStyle);
      setUploadMessage(`${asset.name} 已加入 Character Studio 並選取；按「套用並儲存影片」更新此專案。`);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : '圖片生成失敗，請重試。');
    } finally {
      setGeneratingImage(false);
      setGeneratingAssetKey(null);
    }
  };

  const generateMissingSharedAssets = async () => {
    if (generatingSharedAssets || generatingImage || !usages.length) return;
    setGeneratingSharedAssets(true);
    setUploadError('');
    setUploadMessage('');
    let generatedCount = 0;
    let matchedCount = 0;

    try {
      for (const usage of usages) {
        const artStyle = assetArtStyles[usage.sourceKey] || getStudioAssetArtStyle(usage, characters);
        const library = getCharacterStudioLibrary();
        const match = usage.studioAssetId
          ? library.find((asset) => asset.id === usage.studioAssetId)
          : findReusableStudioAsset(usage.previewProp, library.filter((asset) => !hiddenBuiltInObjects.includes(asset.id)));
        if (match?.imageUrl && (!match.artStyle || match.artStyle === artStyle)) {
          setSelectedAssets((current) => ({ ...current, [usage.sourceKey]: match.id }));
          matchedCount += 1;
          continue;
        }

        setGeneratingAssetKey(usage.sourceKey);
        await requestGeneratedAsset(usage, createStudioAssetPrompt(usage, artStyle), artStyle);
        generatedCount += 1;
      }
      setUploadMessage(`已重用 ${matchedCount} 個既有圖片資產，並先生成 ${generatedCount} 個缺少或不同風格的共享資產。按「套用並儲存影片」完成此專案替換。`);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : '共享資產生成失敗，請重試。');
    } finally {
      setGeneratingAssetKey(null);
      setGeneratingSharedAssets(false);
    }
  };

  const handleSave = async () => {
    if (!replacements.length || savingDraft) return;
    setSaveError('');
    setSavingDraft(true);
    try {
      await onSave(replacements);
      onClose();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : '物件替換儲存失敗，請重試。');
    } finally {
      setSavingDraft(false);
    }
  };

  const currentAsset = activeUsage
    ? characters.find((asset) => asset.id === activeUsage.studioAssetId)
    : undefined;
  const selectedAsset = characters.find((asset) => asset.id === selectedAssets[activeKey]) || currentAsset;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-2 sm:p-5"
      onMouseDown={(event) => { if (event.target === event.currentTarget && !savingDraft) onClose(); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="remotion-object-manager-title"
        className="grid h-[min(900px,94vh)] w-full max-w-[1320px] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden border border-slate-700 bg-[#131110] shadow-2xl shadow-black/50 select-text"
      >
        <header className="flex items-center justify-between gap-4 border-b border-slate-800 bg-[#1A1713] px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2 id="remotion-object-manager-title" className="truncate text-base font-bold text-white sm:text-lg">影片物件替換</h2>
            <p className="mt-0.5 truncate text-xs text-slate-400">{projectTitle} · {usages.length} 個可替換項目</p>
          </div>
          <button type="button" onClick={onClose} disabled={savingDraft} aria-label="關閉物件替換視窗" title="關閉" className="shrink-0 rounded border border-slate-700 p-2 text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-50">
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="grid min-h-0 grid-rows-[minmax(190px,.75fr)_minmax(0,1.25fr)] lg:grid-cols-[350px_minmax(0,1fr)] lg:grid-rows-1">
          <aside className="min-h-0 overflow-y-auto border-b border-slate-800 p-3 sm:p-4 lg:border-b-0 lg:border-r">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-200">目前影片使用</h3>
              <span className="text-[10px] text-slate-500">按「更換」選擇目標</span>
            </div>
            {usages.length ? (
              <div className="space-y-1.5">
                {usages.map((usage) => {
                  const active = usage.sourceKey === activeKey;
                  const isObject = usage.kind === 'object';
                  return (
                    <div key={usage.sourceKey} className={`flex items-center gap-2 border px-2.5 py-2 ${active ? 'border-cyan-500/60 bg-cyan-500/[0.08]' : 'border-slate-800 bg-slate-950/35'}`}>
                      <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-sm border border-slate-800 bg-slate-950 p-1">
                        <CurrentObjectPreview prop={usage.previewProp} />
                      </div>
                      <button type="button" onClick={() => setActiveKey(usage.sourceKey)} className="min-w-0 flex-1 text-left" aria-pressed={active}>
                        <span className="block truncate text-xs font-semibold text-slate-100">{usage.label}</span>
                        <span className="mt-0.5 block truncate text-[10px] font-medium text-amber-200/90" title="Object name in English">EN: {getStudioAssetEnglishName(usage)}</span>
                        <span className="mt-0.5 line-clamp-2 block text-[10px] leading-relaxed text-cyan-300/80" title={getStudioAssetScriptMention(usage)}>Script: {getStudioAssetScriptMention(usage)}</span>
                        <span className="mt-0.5 block truncate text-[10px] text-slate-500" title={usage.studioAssetId ? `已連結 Character Studio 資產 ${usage.studioAssetId}` : usage.objectId ? `Remotion 物件目錄：${usage.objectId}` : '目前使用 Remotion 自訂 SVG，尚未連結 Character Studio 資產'}>
                          {usage.scenes.map((index) => `S${index + 1}`).join(', ')} · {isObject ? '物件' : '角色'} · {usage.studioAssetId ? 'Character Studio' : usage.objectId ? `Remotion 物件目錄 · ${usage.objectId}` : 'Remotion 自訂 SVG'}
                        </span>
                      </button>
                      <div className="grid shrink-0 grid-cols-1 gap-1.5">
                        <select
                          value={assetArtStyles[usage.sourceKey] || getStudioAssetArtStyle(usage, characters)}
                          onChange={(event) => {
                            const style = event.target.value as AssetArtStyle;
                            setAssetArtStyles((current) => ({ ...current, [usage.sourceKey]: style }));
                            setImagePrompts((current) => {
                              const next = { ...current };
                              delete next[usage.sourceKey];
                              return next;
                            });
                          }}
                          aria-label={`${usage.label}美術風格`}
                          disabled={generatingImage || generatingSharedAssets}
                          className="max-w-28 border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10px] text-slate-200 disabled:opacity-50"
                        >
                          {ASSET_ART_STYLES.map((style) => <option key={style.id} value={style.id}>{style.label}</option>)}
                        </select>
                        <div className="flex justify-end gap-1">
                          <button type="button" onClick={() => void generateSceneAsset(usage)} disabled={generatingImage || generatingSharedAssets} aria-label={`為${usage.label}生成新圖片`} title={`依所選風格為「${usage.label}」生成新圖片`} className="flex items-center gap-1 border border-cyan-500/40 px-1.5 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-50">
                            <Sparkles className={`h-3 w-3 ${generatingAssetKey === usage.sourceKey ? 'animate-pulse' : ''}`} />{generatingAssetKey === usage.sourceKey ? '生成中' : '新圖'}
                          </button>
                          <button type="button" onClick={() => setActiveKey(usage.sourceKey)} aria-label={`更換${usage.label}`} title={`更換${usage.label}`} className={`rounded px-1.5 py-1 text-[10px] font-semibold ${active ? 'bg-cyan-400 text-slate-950' : 'border border-slate-700 text-slate-300 hover:border-cyan-500/60 hover:text-cyan-200'}`}>
                            更換
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="border border-slate-800 bg-slate-950/40 p-3 text-xs leading-relaxed text-slate-400">這個專案尚無結構化角色或物件分鏡，請先建立插畫分鏡。</p>
            )}

            <div className="mt-4 border-t border-slate-800 pt-3">
              <h3 className="mb-2 text-xs font-bold text-slate-300">Remotion 動畫元件</h3>
              {scenes.some((scene) => scene.remotionPrimitives?.length) ? (
                <div className="flex flex-wrap gap-1.5">
                  {scenes.flatMap((scene, index) => (scene.remotionPrimitives || []).map((primitive) => (
                    <span key={`${index}:${primitive}`} title={`場景 ${index + 1}`} className="rounded-sm border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[9px] text-slate-300">{primitive}<span className="ml-1.5 text-cyan-300">S{index + 1}</span></span>
                  )))}
                </div>
              ) : (
                <p className="text-[10px] text-slate-500">沒有額外動畫元件。</p>
              )}
            </div>
          </aside>

          <main className="min-h-0 overflow-y-auto p-3 sm:p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white">Character Studio 資產</h3>
                <p className="mt-1 text-[11px] text-slate-400">{activeUsage ? `${activeUsage.kind === 'object' ? '選擇物件' : '選擇角色'} · 取代「${activeUsage.label}」` : '先從左側選擇影片物件'}</p>
                {hiddenBuiltInObjects.length > 0 && <button type="button" onClick={restoreBuiltInObjects} className="mt-1 text-[11px] text-cyan-200 hover:text-cyan-100">還原內建物件</button>}
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <label className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜尋資產" aria-label="搜尋 Character Studio 資產" className="w-full border border-slate-700 bg-slate-950 py-2 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none" />
                </label>
                <button type="button" onClick={() => void generateMissingSharedAssets()} disabled={!usages.length || generatingSharedAssets || generatingImage || uploadingAsset} title="先生成每個已識別物件的共享圖片資產；已有相同風格的生成圖片才重用" className="flex shrink-0 items-center gap-1.5 border border-cyan-500/50 bg-cyan-500/10 px-2.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-50">
                  <Sparkles className={`h-3.5 w-3.5 ${generatingSharedAssets ? 'animate-pulse' : ''}`} />{generatingSharedAssets ? '逐項生成中…' : '先生成全部物件圖片'}
                </button>
                <input
                  ref={uploadInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.svg,.glb,.gltf,image/png,image/jpeg,image/webp,image/svg+xml,model/gltf-binary,model/gltf+json"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void uploadAssetToCharacterStudio(file);
                  }}
                />
                <button type="button" onClick={() => uploadInputRef.current?.click()} disabled={uploadingAsset || generatingImage} title="支援 PNG、JPG、JPEG、WEBP、SVG、GLB、GLTF" className="flex shrink-0 items-center gap-1.5 border border-cyan-500/40 px-2.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-50">
                  <Upload className="h-3.5 w-3.5" />{uploadingAsset ? '上傳中' : '上傳至 Character Studio'}
                </button>
              </div>
            </div>
            {(uploadError || uploadMessage) && <p role={uploadError ? 'alert' : 'status'} className={`mb-3 text-[11px] ${uploadError ? 'text-rose-300' : 'text-emerald-300'}`}>{uploadError || uploadMessage}</p>}

            <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
              <span className="text-[10px] font-semibold text-slate-400">依此場景語意生成圖片</span>
              <label className="sr-only" htmlFor="object-image-model">圖片生成模型</label>
              <select id="object-image-model" value={imageModel} onChange={(event) => setImageModel(event.target.value as ImageGenerationModel)} disabled={generatingImage} className="min-w-0 flex-1 border border-slate-700 bg-slate-950 px-2 py-2 text-[11px] text-slate-200 sm:flex-none">
                {IMAGE_GENERATION_MODELS.map((model) => <option key={model} value={model}>{model}</option>)}
              </select>
              <button type="button" onClick={() => void generateSceneAsset()} disabled={!activeUsage || !activeScene || !imagePrompt.trim() || generatingImage || uploadingAsset} title="透過 Intel GNAI 依場景語意生成圖片；可能產生 API 費用" className="flex shrink-0 items-center gap-1.5 bg-cyan-400 px-3 py-2 text-[11px] font-bold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50">
                <Sparkles className={`h-3.5 w-3.5 ${generatingImage ? 'animate-pulse' : ''}`} />{generatingImage ? '生成中…' : '生成圖片'}
              </button>
              <span className="w-full text-[10px] text-slate-500 sm:w-auto">Intel GNAI provider · 呼叫模型可能產生費用</span>
              <div className="w-full">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label htmlFor="object-image-prompt" className="text-[11px] font-semibold text-slate-300">圖片生成提示詞</label>
                  <button type="button" onClick={() => setImagePrompts((current) => ({ ...current, [activeKey]: defaultImagePrompt }))} disabled={!activeUsage || generatingImage || imagePrompt === defaultImagePrompt} className="text-[11px] text-cyan-200 hover:text-cyan-100 disabled:cursor-not-allowed disabled:opacity-40">重設提示詞</button>
                </div>
                <textarea id="object-image-prompt" value={imagePrompt} onChange={(event) => { const value = event.target.value; setImagePrompts((current) => ({ ...current, [activeKey]: value })); }} disabled={!activeUsage || !activeScene || generatingImage} rows={4} className="w-full resize-y border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs leading-relaxed text-slate-200 focus:border-cyan-400 focus:outline-none disabled:opacity-50" />
              </div>
            </div>

            {activeUsage && (
              <div className="mb-4 flex min-w-0 items-center gap-3 border-y border-slate-800 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-semibold text-slate-500">目前</div>
                  <div className="truncate text-xs font-semibold text-slate-200">{activeUsage.label}</div>
                  <div className="mt-1 truncate text-[10px] text-slate-400" title={activeUsage.studioAssetId ? `Character Studio 資產 ID：${activeUsage.studioAssetId}` : activeUsage.objectId ? `Remotion 物件目錄 ID：${activeUsage.objectId}` : 'Remotion 分鏡 props 中的 paths，自訂 SVG 向量，未對應 Character Studio 資產'}>
                    {activeUsage.studioAssetId
                      ? `Character Studio · ${currentAsset?.name || activeUsage.label}`
                      : activeUsage.objectId
                      ? `Remotion 物件目錄 · ${activeUsage.objectId}`
                      : `Remotion 自訂 SVG ${activeUsage.kind === 'object' ? '道具路徑' : '人物插畫'} · 未連結`}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-cyan-400" />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-semibold text-slate-500">替換為</div>
                  <div className="truncate text-xs font-semibold text-cyan-200">{selectedAsset?.name || '從下方選擇資產'}</div>
                </div>
                {selectedAsset && <div className="hidden h-12 w-16 shrink-0 overflow-hidden border border-slate-800 sm:block"><CharacterPreview character={selectedAsset} fitContainer /></div>}
              </div>
            )}

            {activeUsage ? availableAssets.length ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {availableAssets.map((asset) => {
                  const selected = selectedAssets[activeKey] === asset.id;
                  const alreadyUsed = !selectedAssets[activeKey] && currentAsset?.id === asset.id;
                  return (
                    <div key={asset.id} className={`group relative overflow-hidden border text-left transition ${selected ? 'border-cyan-400 bg-cyan-500/[0.08]' : 'border-slate-800 bg-slate-950/35 hover:border-slate-600'}`}>
                      {(!asset.builtIn || asset.category === 'item' || asset.category === 'other') && (
                        <button type="button" onClick={() => deleteAsset(asset)} aria-label={`${asset.builtIn ? '移除內建物件' : '刪除資產'} ${asset.name}`} title={`${asset.builtIn ? '從此清單移除內建物件' : '刪除資產'} ${asset.name}`} className="absolute right-2 top-2 z-10 grid h-8 w-8 place-items-center border border-slate-700 bg-slate-950/90 text-slate-300 hover:border-red-500/70 hover:text-red-300">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      <button type="button" aria-pressed={selected || alreadyUsed} onClick={() => { setSelectedAssets((current) => ({ ...current, [activeKey]: asset.id })); setSaveError(''); }} className="block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400">
                      <div className="h-[120px] overflow-hidden border-b border-slate-800"><CharacterPreview character={asset} fitContainer /></div>
                      <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                        <span className="min-w-0"><span className="block truncate text-xs font-semibold text-slate-100">{asset.name}</span><span className="mt-0.5 block truncate text-[10px] text-slate-500">{CATEGORY_LABELS[asset.category || 'character']} · {asset.role}</span></span>
                        <span className={`shrink-0 rounded-sm px-2 py-1 text-[10px] font-bold ${selected ? 'bg-cyan-400 text-slate-950' : alreadyUsed ? 'border border-slate-700 text-slate-400' : 'border border-cyan-500/40 text-cyan-200 group-hover:bg-cyan-500/10'}`}>{selected ? <Check className="h-3.5 w-3.5" /> : alreadyUsed ? '目前使用' : '選擇'}</span>
                      </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="border border-slate-800 bg-slate-950/40 p-4 text-xs text-slate-400">沒有符合條件的資產。請到 Character Studio 建立或匯入相同類別的資產。</p>
            ) : (
              <p className="border border-slate-800 bg-slate-950/40 p-4 text-xs text-slate-400">從左側選擇一個角色或物件，即可查看相容的 Character Studio 資產。</p>
            )}
          </main>
        </div>

        <footer className="flex flex-col gap-2 border-t border-slate-800 bg-[#100F0D] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div aria-live="polite" className={`min-w-0 text-[11px] ${saveError ? 'text-rose-300' : 'text-slate-400'}`}>{saveError || (replacements.length ? `${replacements.length} 個替換將套用至影片並儲存。` : '選擇替代資產後即可儲存變更。')}</div>
          <div className="flex shrink-0 justify-end gap-2">
            <button type="button" onClick={onClose} disabled={savingDraft} className="border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500 disabled:opacity-50">取消</button>
            <button type="button" onClick={() => void handleSave()} disabled={!replacements.length || saving || savingDraft} className="flex items-center justify-center gap-2 bg-cyan-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-45">{saving || savingDraft ? '儲存中…' : '套用並儲存影片'}</button>
          </div>
        </footer>
      </section>
    </div>
  );
};