import { ASSET_ART_STYLES, getDefaultAssetArtStyle, type AssetArtStyle, type CharacterRecord } from './characterStudioLibrary';
import type { SceneSpec, TrainingProject } from '../types/training';
import { getCharacterStudioObjectPaths, getIllustratedObjectCatalogEntry, getStudioObjectSourceKey, type IllustratedProp, type IllustratedStudioAsset } from './illustratedBoard';
import { englishNameForCatalogId, inferAssetEnglishName, UNKNOWN_ENGLISH_ASSET_NAME } from './assetEnglishNames';

export interface MissingStudioAsset {
  sourceKey: string;
  label: string;
  kind: 'character' | 'object';
  objectId?: string;
  sceneIndex: number;
  scene: SceneSpec;
  prop: IllustratedProp;
}

export interface StudioAssetReuseResult {
  project: TrainingProject;
  linkedCount: number;
  missing: MissingStudioAsset[];
}

export interface StudioAssetUsage {
  sourceKey: string;
  label: string;
  kind: 'character' | 'object';
  objectId?: string;
  scene: SceneSpec;
  prop: IllustratedProp;
}

const ASSET_ALIASES: Record<string, string[]> = {
  'pc-laptop': ['pc', 'computer', 'laptop', 'notebook', '筆電', '筆記型電腦', '電腦'],
  'lab-table': ['desk', 'table', 'workbench', 'desktop furniture', '桌', '桌子', '桌面', '工作桌', '實驗桌'],
  'router-ap': ['router', 'access point', 'ap', 'wifi', 'wi-fi', '路由器', '無線基地台', '基地台'],
  'desk-monitor': ['monitor', 'screen', 'display', '螢幕', '顯示器'],
  'office-chair': ['chair', 'office chair', '椅', '椅子', '辦公椅'],
  'packet-box': ['packet', 'data packet', 'packet box', '封包', '資料封包箱'],
  'usb-dongle': ['usb', 'usb dongle', 'usb receiver', 'dongle', 'usb 裝置', 'usb 接收器'],
  'debug-board': ['board', 'circuit board', 'mainboard', 'debug board', '主機板', '除錯板'],
  oscilloscope: ['oscilloscope', 'scope', '示波器'],
  'desk-lamp': ['lamp', 'desk lamp', '檯燈', '燈'],
  notebook: ['notebook', 'journal', 'paper notebook', '筆記本'],
  'little-detective': ['detective', 'inspector', '偵探', '小偵探'],
  engineer: ['engineer', 'teacher', 'instructor', 'presenter', 'adult', '工程師', '講師', '老師', '成人'],
  student: ['student', 'child', 'kid', 'learner', 'pupil', '小學生', '學生', '兒童'],
};

function normalize(value: string): string {
  return value.toLocaleLowerCase().replace(/[\s_/-]+/g, '').replace(/[()（）【】\[\]{}.,，。:：;；!?！？]/g, '');
}

function getAssetTerms(asset: CharacterRecord): string[] {
  const semanticName = asset.name.replace(/\s*(AI\s*素材|generated\s*asset)$/i, '');
  return [asset.id, asset.name, asset.englishName || '', semanticName, asset.role, ...(ASSET_ALIASES[asset.id] || [])]
    .map(normalize)
    .filter(Boolean);
}

function getPropTerms(prop: IllustratedProp): string[] {
  const catalog = getIllustratedObjectCatalogEntry(prop.objectId);
  const terms = [prop.label, prop.objectId || '', prop.kind, ...(catalog ? [catalog.name, catalog.description, ...catalog.aliases] : [])];
  if (prop.kind === 'adult') terms.push('engineer', 'adult', '講師');
  if (prop.kind === 'child') terms.push('student', 'child', '小學生');
  return terms.map(normalize).filter(Boolean);
}

export function getStudioAssetEnglishName(usage: Pick<StudioAssetUsage, 'objectId' | 'label' | 'kind' | 'prop'>): string {
  const linkedId = usage.prop.studioAsset?.id;
  const storedEnglishName = usage.prop.studioAsset?.englishName;
  const inferred = inferAssetEnglishName(usage.prop.studioAsset?.name || usage.label, {
    id: linkedId,
    storedEnglishName,
    category: usage.kind === 'character' ? 'character' : usage.prop.studioAsset?.category || 'item',
  });
  if (inferred !== UNKNOWN_ENGLISH_ASSET_NAME) return inferred;
  const catalogEnglishName = englishNameForCatalogId(usage.objectId);
  if (catalogEnglishName) return catalogEnglishName;
  const catalog = getIllustratedObjectCatalogEntry(usage.objectId);
  const englishAlias = catalog?.aliases.find((alias) => /[A-Za-z]/.test(alias));
  if (englishAlias) return englishAlias;
  if (usage.kind === 'character' && usage.prop.kind === 'adult') return 'Adult character / instructor';
  if (usage.kind === 'character' && usage.prop.kind === 'child') return 'Child character / student';
  return UNKNOWN_ENGLISH_ASSET_NAME;
}

export function getStudioAssetScriptMention(usage: Pick<StudioAssetUsage, 'label' | 'objectId' | 'prop' | 'scene'>): string {
  const script = usage.scene.script.trim();
  if (!script) return 'No script mention available';
  const catalog = getIllustratedObjectCatalogEntry(usage.objectId);
  const candidates = [
    usage.label,
    usage.prop.studioAsset?.name || '',
    usage.objectId || '',
    getStudioAssetEnglishName({ ...usage, kind: usage.prop.kind === 'object' ? 'object' : 'character' }),
    ...(catalog?.aliases || []),
  ].map(normalize).filter((value) => value.length >= 2);
  const sentences = script.match(/[^。！？.!?]+[。！？.!?]?/g)?.map((sentence) => sentence.trim()).filter(Boolean) || [script];
  const matchingSentences = sentences.filter((sentence) => {
    const normalizedSentence = normalize(sentence);
    return candidates.some((candidate) => normalizedSentence.includes(candidate) || candidate.includes(normalizedSentence));
  });
  return (matchingSentences.join(' ') || script).slice(0, 600);
}

export function getStudioAssetArtStyle(usage: StudioAssetUsage, assets: CharacterRecord[]): AssetArtStyle {
  const matched = findReusableStudioAsset(usage.prop, assets);
  return matched?.artStyle || getDefaultAssetArtStyle(usage.kind === 'character' ? 'character' : 'item', usage.prop.label);
}

export function createStudioAssetPrompt(usage: StudioAssetUsage, artStyle: AssetArtStyle): string {
  const isObject = usage.kind === 'object';
  const catalogDescription = getIllustratedObjectCatalogEntry(usage.objectId)?.description;
  const subject = isObject && usage.label.trim() === '桌面'
    ? 'a physical desk or table (furniture), with a tabletop and legs; not a person or a computer desktop interface'
    : catalogDescription || usage.label;
  const sceneContext = isObject ? '' : [
    usage.scene.illustratedBoard?.setting,
    usage.scene.title,
    usage.scene.script,
    usage.scene.visualDescription,
    usage.scene.illustratedBoard?.props.map((prop) => prop.label).join(', '),
  ].filter(Boolean).join('\n');
  const stylePrompt = ASSET_ART_STYLES.find((style) => style.id === artStyle)?.prompt || ASSET_ART_STYLES[0].prompt;
  const englishName = getStudioAssetEnglishName(usage);
  const scriptMention = getStudioAssetScriptMention(usage);
  return [
    'Create one polished, production-ready isolated asset for a technical training video.',
    `English object name: ${englishName}.`,
    `Localized scene label: ${usage.label}.`,
    `How the object is mentioned in the script: ${scriptMention}`,
    `Required subject: ${subject}.`,
    `Asset type: ${isObject ? 'one recognizable inanimate object illustration' : 'one recognizable full-body character illustration'}.`,
    ...(isObject
      ? ['Show only the specified object. Do not include any person, human, face, body, character, or other object. Keep the object centered and clearly recognizable.']
      : [`Scene context:\n${sceneContext}`]),
    `Art style: ${stylePrompt}.`,
    'Transparent background. Center the complete subject with generous safe margin. No text, letters, labels, watermark, frame, shadow backdrop, or extra objects.',
  ].join('\n');
}

export function listStudioAssetUsages(project: TrainingProject): StudioAssetUsage[] {
  const usages = new Map<string, StudioAssetUsage>();
  project.scenes.forEach((scene) => {
    scene.illustratedBoard?.props.forEach((prop) => {
      const sourceKey = getStudioObjectSourceKey(prop);
      if (usages.has(sourceKey)) return;
      usages.set(sourceKey, {
        sourceKey,
        label: prop.studioAsset?.name || prop.label,
        kind: prop.kind === 'object' ? 'object' : 'character',
        objectId: prop.objectId,
        scene,
        prop,
      });
    });
  });
  return [...usages.values()];
}

export function findReusableStudioAsset(prop: IllustratedProp, assets: CharacterRecord[]): CharacterRecord | undefined {
  if (prop.studioAsset) {
    const linked = assets.find((asset) => asset.id === prop.studioAsset?.id);
    if (linked) return linked;
  }

  const expectedCategory = prop.kind === 'object' ? 'item' : 'character';
  const candidates = assets.filter((asset) => {
    const category = asset.category || 'character';
    return expectedCategory === 'item'
      ? category === 'item' || category === 'other'
      : category === 'character';
  });
  const propTerms = getPropTerms(prop);
  let best: CharacterRecord | undefined;
  let bestScore = 0;

  for (const asset of candidates) {
    const assetTerms = getAssetTerms(asset);
    let score = 0;
    for (const propTerm of propTerms) {
      for (const assetTerm of assetTerms) {
        if (propTerm === assetTerm) score = Math.max(score, 100);
        else if (propTerm.length >= 2 && assetTerm.length >= 2 && (propTerm.includes(assetTerm) || assetTerm.includes(propTerm))) {
          score = Math.max(score, 70);
        }
      }
    }
    if (prop.kind === 'adult' && asset.id === 'engineer') score = Math.max(score, 80);
    if (prop.kind === 'child' && asset.id === 'student') score = Math.max(score, 80);
    if (score > bestScore || (score === bestScore && score > 0 && asset.imageUrl && !best?.imageUrl)) {
      best = asset;
      bestScore = score;
    }
  }

  return bestScore >= 70 ? best : undefined;
}

export async function ensureStudioImageAssets(
  project: TrainingProject,
  assets: CharacterRecord[],
  generate: (usage: StudioAssetUsage, artStyle: AssetArtStyle) => Promise<CharacterRecord>,
): Promise<{ assets: CharacterRecord[]; generated: CharacterRecord[]; reused: CharacterRecord[] }> {
  let library = assets;
  const generated: CharacterRecord[] = [];
  const reused: CharacterRecord[] = [];

  for (const usage of listStudioAssetUsages(project)) {
    const artStyle = getStudioAssetArtStyle(usage, library);
    const reusable = findReusableStudioAsset(usage.prop, library);
    if (reusable?.imageUrl && (!reusable.artStyle || reusable.artStyle === artStyle)) {
      reused.push(reusable);
      continue;
    }
    const asset = await generate(usage, artStyle);
    library = [...library.filter((item) => item.id !== asset.id), asset];
    generated.push(asset);
  }

  return { assets: library, generated, reused };
}

function snapshotStudioAsset(asset: CharacterRecord, prop: IllustratedProp): IllustratedStudioAsset {
  return {
    id: asset.id,
    name: asset.name,
    englishName: asset.englishName,
    scriptMention: asset.scriptMention,
    category: asset.category || (prop.kind === 'object' ? 'item' : 'character'),
    style: asset.style,
    pose: asset.pose,
    skin: asset.skin,
    hair: asset.hair,
    shirt: asset.shirt,
    accent: asset.accent,
    artStyle: asset.artStyle,
    imageUrl: asset.imageUrl,
    modelUrl: asset.modelUrl,
    sketchfabUid: asset.sketchfabUid,
    sourceName: asset.sourceName,
    license: asset.license,
    licenseUrl: asset.licenseUrl,
    sketchfabUrl: asset.sketchfabUrl,
  };
}

export function linkReusableStudioAssets(project: TrainingProject, assets: CharacterRecord[]): StudioAssetReuseResult {
  const linkedKeys = new Map<string, CharacterRecord>();
  let linkedCount = 0;
  const missingByKey = new Map<string, MissingStudioAsset>();

  project.scenes.forEach((scene, sceneIndex) => {
    scene.illustratedBoard?.props.forEach((prop) => {
      const sourceKey = getStudioObjectSourceKey(prop);
      if (!missingByKey.has(sourceKey)) {
        const match = linkedKeys.get(sourceKey) || findReusableStudioAsset(prop, assets);
        if (match) linkedKeys.set(sourceKey, match);
        else missingByKey.set(sourceKey, {
          sourceKey,
          label: prop.label,
          kind: prop.kind === 'object' ? 'object' : 'character',
          objectId: prop.objectId,
          sceneIndex,
          scene,
          prop,
        });
      }
    });
  });

  const scenes = project.scenes.map((scene) => {
    if (!scene.illustratedBoard) return scene;
    const props = scene.illustratedBoard.props.map((prop) => {
      const asset = linkedKeys.get(getStudioObjectSourceKey(prop));
      if (!asset || prop.studioAsset?.id === asset.id) return prop;
      const studioAsset = snapshotStudioAsset(asset, prop);
      linkedCount += 1;
      return {
        ...prop,
        label: asset.name.slice(0, 18),
        color: prop.kind === 'object' ? asset.accent : asset.shirt,
        paths: prop.kind === 'object' ? getCharacterStudioObjectPaths(studioAsset) : prop.paths,
        endPaths: prop.kind === 'object' ? undefined : prop.endPaths,
        objectId: undefined,
        studioAsset,
      };
    });

    const diagramData = scene.diagramData;
    const modelScene = diagramData?.modelScene;
    if (!modelScene || modelScene.assets?.length) {
      return { ...scene, illustratedBoard: { ...scene.illustratedBoard, props } };
    }

    const reusedAssets = props.flatMap((prop, index) => {
      const modelUrl = prop.studioAsset?.modelUrl;
      if (!modelUrl) return [];
      return [{
        url: modelUrl,
        label: prop.studioAsset?.name || prop.label,
        targetSize: prop.kind === 'object' ? 2 : 2.6,
        position: [index * 1.6 - (props.filter((item) => item.studioAsset?.modelUrl).length - 1) * 0.8, -0.2, 0] as [number, number, number],
      }];
    });

    if (!reusedAssets.length) {
      return { ...scene, illustratedBoard: { ...scene.illustratedBoard, props } };
    }

    return {
      ...scene,
      illustratedBoard: { ...scene.illustratedBoard, props },
      diagramData: {
        ...diagramData,
        modelScene: { ...modelScene, assets: reusedAssets },
      },
    };
  });

  return { project: { ...project, scenes }, linkedCount, missing: [...missingByKey.values()] };
}
