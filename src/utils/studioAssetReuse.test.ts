import { describe, expect, it } from 'vitest';
import type { CharacterRecord } from '../components/CharacterStudio';
import type { IllustratedProp } from './illustratedBoard';
import { createEmptyProject } from './planGenerator';
import { createStudioAssetPrompt, ensureStudioImageAssets, findReusableStudioAsset, getStudioAssetEnglishName, getStudioAssetScriptMention, linkReusableStudioAssets, type StudioAssetUsage } from './studioAssetReuse';

const pcAsset: CharacterRecord = {
  id: 'pc-laptop',
  name: 'PC 筆電',
  category: 'item',
  role: '筆電／PC 客戶端',
  style: '3d',
  pose: 'standing',
  skin: '#CBD5E1',
  hair: '#0F172A',
  shirt: '#94A3B8',
  accent: '#38BDF8',
  builtIn: true,
};

function prop(label: string, objectId?: string): IllustratedProp {
  return {
    kind: 'object',
    label,
    color: '#94A3B8',
    from: [20, 20],
    to: [20, 20],
    paths: [{ d: 'M0 0H20V20H0Z', fill: '#94A3B8' }],
    objectId,
  };
}

describe('studioAssetReuse', () => {
  it('matches common PC aliases and catalog ids to the same shared asset', () => {
    expect(findReusableStudioAsset(prop('PC'), [pcAsset])?.id).toBe('pc-laptop');
    expect(findReusableStudioAsset(prop('筆記型電腦', 'laptop'), [pcAsset])?.id).toBe('pc-laptop');
  });

  it('resolves terminal assets to an English terminal name', () => {
    const project = createEmptyProject('debug-logic');
    project.scenes = [{ ...project.scenes[0], id: 'terminal-scene', index: 0, title: 'Terminal', script: '工程師在終端機輸入指令。' }];
    const usage: StudioAssetUsage = {
      sourceKey: 'source:object:終端機', label: '終端機 AI 素材', kind: 'object',
      scene: project.scenes[0], prop: prop('終端機'),
    };
    expect(getStudioAssetEnglishName(usage)).toBe('Computer terminal / command console');
  });

  it('does not return a Chinese label as the English object name', () => {
    const project = createEmptyProject('debug-logic');
    project.scenes = [{ ...project.scenes[0], id: 'watch-scene', index: 0, title: 'Watch', script: '桌上放著一支手錶。' }];
    const usage: StudioAssetUsage = {
      sourceKey: 'source:object:手錶', label: '手錶 AI 素材', kind: 'object',
      scene: project.scenes[0], prop: { ...prop('手錶'), studioAsset: { id: 'generated-watch', name: '手錶 AI 素材', englishName: '手錶', category: 'item', style: 'uploaded', pose: 'standing', skin: '#CBD5E1', hair: '#0F172A', shirt: '#94A3B8', accent: '#38BDF8' } },
    };
    expect(getStudioAssetEnglishName(usage)).toBe('Wristwatch');
  });

  it('provides an English object name and the exact script sentence to the image prompt', () => {
    const project = createEmptyProject('debug-logic');
    project.scenes = [{
      ...project.scenes[0],
      id: 'scene-context',
      index: 0,
      title: 'Laptop connection',
      script: '工程師拿起筆電。桌上的筆電透過 Wi-Fi 路由器連線。最後記錄結果。',
    }];
    const scene = project.scenes[0];
    const sceneProp = prop('筆電', 'laptop');
    const usage: StudioAssetUsage = {
      sourceKey: 'catalog:laptop', label: '筆電', kind: 'object', objectId: 'laptop', scene, prop: sceneProp,
    };

    expect(getStudioAssetEnglishName(usage)).toBe('Laptop computer (PC)');
    expect(getStudioAssetScriptMention(usage)).toContain('桌上的筆電透過 Wi-Fi 路由器連線。');
    expect(createStudioAssetPrompt(usage, 'technical-3d')).toContain('English object name: Laptop computer (PC).');
    expect(createStudioAssetPrompt(usage, 'technical-3d')).toContain('How the object is mentioned in the script:');
  });

  it('prefers an existing generated image over a same-name procedural fallback', () => {
    const generated = { ...pcAsset, id: 'generated-pc', name: 'PC AI 素材', imageUrl: '/characters/generated-pc.png', artStyle: 'technical-3d' as const };
    expect(findReusableStudioAsset(prop('PC'), [pcAsset, generated])?.id).toBe('generated-pc');
  });

  it('generates missing image assets once and reuses same-style generated assets next time', async () => {
    const project = createEmptyProject('debug-logic');
    project.scenes = [{
      ...project.scenes[0],
      id: 'scene-1',
      illustratedBoard: {
        setting: 'lab', before: 'before', after: 'after', background: '#0F172A',
        scenery: [{ d: 'M0 0H20V20H0Z', fill: '#0F172A' }],
        props: [prop('PC')],
      },
    }];
    let generationCount = 0;
    const first = await ensureStudioImageAssets(project, [pcAsset], async (_usage, artStyle) => {
      generationCount += 1;
      return { ...pcAsset, id: 'generated-pc', name: 'PC AI 素材', imageUrl: '/characters/generated-pc.png', artStyle };
    });
    const second = await ensureStudioImageAssets(project, first.assets, async () => {
      generationCount += 1;
      throw new Error('existing generated asset should be reused');
    });

    expect(first.generated).toHaveLength(1);
    expect(second.reused).toHaveLength(1);
    expect(generationCount).toBe(1);
  });

  it('links repeated props across scenes and reports only unknown assets as missing', () => {
    const project = createEmptyProject('debug-logic');
    project.scenes = [
      {
        ...project.scenes[0],
        id: 'scene-1',
        illustratedBoard: {
          setting: 'lab', before: 'before', after: 'after', background: '#0F172A',
          scenery: [{ d: 'M0 0H20V20H0Z', fill: '#0F172A' }],
          props: [prop('PC')],
        },
      },
      {
        ...project.scenes[0],
        id: 'scene-2',
        illustratedBoard: {
          setting: 'lab', before: 'before', after: 'after', background: '#0F172A',
          scenery: [{ d: 'M0 0H20V20H0Z', fill: '#0F172A' }],
          props: [prop('自訂測試儀')],
        },
      },
    ];

    const result = linkReusableStudioAssets(project, [pcAsset]);

    expect(result.linkedCount).toBe(1);
    expect(result.project.scenes[0].illustratedBoard?.props[0].studioAsset?.id).toBe('pc-laptop');
    expect(result.missing.map((item) => item.label)).toEqual(['自訂測試儀']);
  });
});
