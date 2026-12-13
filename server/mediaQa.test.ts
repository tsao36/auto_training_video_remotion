import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SceneSpec } from '../src/types/training';
import {
  buildSceneSnapshotTasks,
  inspectRenderedMedia,
  inspectSceneVisuals,
  parseMaxVolumeDb,
} from './mediaQa';

describe('mediaQa', () => {
  it('parses audible peak dB from ffmpeg volumedetect output', () => {
    const sample = `
[Parsed_volumedetect_0 @ 000001] n_samples: 441000
[Parsed_volumedetect_0 @ 000001] mean_volume: -18.4 dB
[Parsed_volumedetect_0 @ 000001] max_volume: -2.7 dB
`;
    expect(parseMaxVolumeDb(sample)).toBeCloseTo(-2.7, 1);
  });

  it('parses -inf dB as -Infinity', () => {
    const sample = `[Parsed_volumedetect_0 @ 000001] max_volume: -inf dB`;
    expect(parseMaxVolumeDb(sample)).toBe(Number.NEGATIVE_INFINITY);
  });

  it('returns null when max_volume is absent', () => {
    expect(parseMaxVolumeDb('no volume line here')).toBeNull();
  });

  it('fails gracefully when rendered file does not exist', () => {
    const res = inspectRenderedMedia('C:/nonexistent-file-12345.mp4', { expectAudio: true });
    expect(res.passed).toBe(false);
    expect(res.audioStream).toBe(false);
  });

  it('plans one midpoint snapshot using the visual description for every scene', () => {
    const scenes = [
      {
        id: 'scene-1',
        title: 'Opening',
        durationSeconds: 4,
        visualDescription: '  Large title on the left and antenna on the right.  ',
        script: 'Opening script',
        tts: { status: 'ready', actualDurationSec: 6 },
      },
      {
        id: 'scene-2',
        title: 'Signal',
        durationSeconds: 2,
        visualDescription: 'Waveform crosses the screen.',
        script: 'Signal script',
        tts: { status: 'pending' },
      },
    ] as SceneSpec[];

    expect(buildSceneSnapshotTasks(scenes)).toEqual([
      expect.objectContaining({ sceneId: 'scene-1', frame: 90, visualDescription: 'Large title on the left and antenna on the right.' }),
      expect.objectContaining({ sceneId: 'scene-2', frame: 210, visualDescription: 'Waveform crosses the screen.' }),
    ]);
  });

  it('captures and AI-compares every scene, while failing an empty visual description', async () => {
    const scenes = [
      {
        id: 'scene-1', title: 'First', durationSeconds: 2,
        visualDescription: 'A visible antenna', script: 'First script', tts: { status: 'pending' },
      },
      {
        id: 'scene-2', title: 'Second', durationSeconds: 2,
        visualDescription: '', script: 'Second script', tts: { status: 'pending' },
      },
    ] as unknown as SceneSpec[];
    const snapshotDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'media-qa-'));
    const captured: string[] = [];
    const evaluated: string[] = [];

    try {
      const result = await inspectSceneVisuals({
        scenes,
        snapshotDirectory,
        snapshotUrlBase: '/output/qa/test',
        captureSnapshot: async (task, outputPath) => {
          captured.push(task.sceneId);
          fs.writeFileSync(outputPath, 'png');
        },
        evaluateSnapshot: async (task) => {
          evaluated.push(task.visualDescription);
          return {
            passed: true,
            score: 91,
            summary: 'Matches',
            mismatches: [],
            model: 'test-vision',
          };
        },
      });

      expect(captured).toEqual(['scene-1', 'scene-2']);
      expect(evaluated).toEqual(['A visible antenna']);
      expect(result.checkedScenes).toBe(2);
      expect(result.matchedScenes).toBe(1);
      expect(result.passed).toBe(false);
      expect(result.scenes[1].summary).toContain('畫面對應');
    } finally {
      fs.rmSync(snapshotDirectory, { recursive: true, force: true });
    }
  });
});
