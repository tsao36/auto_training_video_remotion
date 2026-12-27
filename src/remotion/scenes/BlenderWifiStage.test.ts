import { expect, it } from 'vitest';
import type { SceneSpec } from '../../types/training';
import { resolveScene3dObjects } from './BlenderWifiStage';

it('selects only the visible cover props, not narration or stale objects', () => {
  const cover = {
    visualDescription: '舞台：一輛玩具車中央慢速移動，車上有小風車開始轉動。放大鏡道具從右側滑入。鏡頭由廣角緩慢推進到中景，接著向右平移呈現放大鏡特寫。',
    title: '牆內小偵探',
    script: '準備好當小偵探了嗎？',
    keyPoints: ['房間'],
    diagramData: { modelScene: { preset: 'abstract-3d', objects: [{ kind: 'obstacle' }] } },
  } as SceneSpec;
  expect(resolveScene3dObjects(cover).map(({ kind }) => kind)).toEqual(['toy-car', 'windmill', 'magnifying-glass']);
});