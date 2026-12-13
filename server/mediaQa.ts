import {sceneTimeline} from '../src/utils/teachingTimeline';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  MediaQaResult,
  SceneSpec,
  SceneVisualQaResult,
  VisualQaResult,
  VIDEO_FPS,
} from '../src/types/training';

export const SILENCE_THRESHOLD_DB = -60;

export interface SceneSnapshotTask {
  sceneIndex: number;
  sceneId: string;
  title: string;
  frame: number;
  visualDescription: string;
  script: string;
}

export function buildSceneSnapshotTasks(scenes: SceneSpec[]): SceneSnapshotTask[] {
  let cursor = 0;
  return scenes.flatMap((scene, sceneIndex) => {
    const {frames,events} = sceneTimeline(scene, VIDEO_FPS);
    const start = cursor;
    const task: SceneSnapshotTask = {
      sceneIndex,
      sceneId: scene.id,
      title: scene.title || `Scene ${sceneIndex + 1}`,
      frame: cursor + Math.floor(frames / 2),
      visualDescription: scene.visualDescription?.trim() || '',
      script: scene.script,
    };
    cursor += frames;
    const offsets = new Set([task.frame - start]);
    for (const {frame} of events) for (const offset of [frame-1,frame]) if (offset >= 0 && offset < frames) offsets.add(offset);
    return [...offsets].sort((a,b)=>a-b).map(offset=>({...task,frame:start+offset,visualDescription:events.filter(event=>event.frame<=offset).at(-1)?.beat.label || task.visualDescription}));
  });
}

export interface SceneSnapshotAiVerdict {
  passed: boolean;
  score: number;
  summary: string;
  mismatches: string[];
  model?: string;
}

export interface InspectSceneVisualsOptions {
  scenes: SceneSpec[];
  snapshotDirectory: string;
  snapshotUrlBase: string;
  captureSnapshot: (task: SceneSnapshotTask, outputPath: string) => Promise<void>;
  evaluateSnapshot: (task: SceneSnapshotTask, imagePath: string) => Promise<SceneSnapshotAiVerdict>;
}

export async function inspectSceneVisuals(
  options: InspectSceneVisualsOptions
): Promise<VisualQaResult> {
  fs.mkdirSync(options.snapshotDirectory, { recursive: true });
  const tasks = buildSceneSnapshotTasks(options.scenes);
  const results: SceneVisualQaResult[] = [];

  for (const task of tasks) {
    const safeSceneId = (task.sceneId || `scene-${task.sceneIndex + 1}`)
      .replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `${String(task.sceneIndex + 1).padStart(3, '0')}-${safeSceneId}${options.scenes[task.sceneIndex].beats?.length ? `-${task.frame}` : ''}.png`;
    const imagePath = path.join(options.snapshotDirectory, fileName);
    const snapshotUrl = `${options.snapshotUrlBase.replace(/\/$/, '')}/${fileName}`;

    try {
      await options.captureSnapshot(task, imagePath);
      if (!task.visualDescription) {
        results.push({
          sceneIndex: task.sceneIndex,
          sceneId: task.sceneId,
          title: task.title,
          snapshotUrl,
          visualDescription: '',
          score: null,
          passed: false,
          summary: '缺少「畫面對應」描述，無法進行快照比對。',
          mismatches: ['畫面對應欄位為空。'],
        });
        continue;
      }

      const verdict = await options.evaluateSnapshot(task, imagePath);
      results.push({
        sceneIndex: task.sceneIndex,
        sceneId: task.sceneId,
        title: task.title,
        snapshotUrl,
        visualDescription: task.visualDescription,
        model: verdict.model,
        score: verdict.score,
        passed: verdict.passed,
        summary: verdict.summary,
        mismatches: verdict.mismatches,
      });
    } catch (error) {
      results.push({
        sceneIndex: task.sceneIndex,
        sceneId: task.sceneId,
        title: task.title,
        snapshotUrl,
        visualDescription: task.visualDescription,
        score: null,
        passed: false,
        summary: error instanceof Error ? error.message : '場景快照 AI 比對失敗。',
        mismatches: [],
      });
    }
  }

  const matchedScenes = results.filter((result) => result.passed).length;
  const passed = results.length > 0 && matchedScenes === results.length;
  return {
    passed,
    checkedScenes: results.length,
    matchedScenes,
    summary: passed
      ? `AI 視覺驗證通過：${matchedScenes}/${results.length} 個場景快照符合畫面對應。`
      : `AI 視覺驗證未通過：${matchedScenes}/${results.length} 個場景快照符合畫面對應。`,
    scenes: results,
  };
}

export function combineMediaQa(
  audioQa: MediaQaResult,
  visualQa: VisualQaResult
): MediaQaResult {
  return {
    ...audioQa,
    visualQa,
    passed: audioQa.passed && visualQa.passed,
    summary: `${audioQa.summary} ${visualQa.summary}`,
  };
}

function commandExists(command: string): boolean {
  const result = spawnSync(command, ['-version'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  return !result.error && result.status === 0;
}

export function parseMaxVolumeDb(diagnosticOutput: string): number | null {
  const match = diagnosticOutput.match(/max_volume:\s*(-?(?:\d+(?:\.\d+)?|inf))\s*dB/i);
  if (!match) return null;
  if (match[1].toLowerCase() === '-inf' || match[1].toLowerCase() === 'inf') {
    return Number.NEGATIVE_INFINITY;
  }
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

export interface InspectMediaOptions {
  expectAudio: boolean;
  ffprobeBin?: string;
  ffmpegBin?: string;
}

/**
 * Post-render audio verification using ffprobe + ffmpeg volumedetect.
 * Fails when audio is expected but either no audio stream exists or peak volume <= -60 dB.
 */
export function inspectRenderedMedia(
  outputPath: string,
  options: InspectMediaOptions
): MediaQaResult {
  const expected = options.expectAudio;
  const ffprobe = options.ffprobeBin || 'ffprobe';
  const ffmpeg = options.ffmpegBin || 'ffmpeg';

  if (!fs.existsSync(outputPath)) {
    return {
      audioExpected: expected,
      audioStream: false,
      maxVolumeDb: null,
      passed: false,
      summary: `找不到輸出的影片檔案：${outputPath}`,
    };
  }

  if (!commandExists(ffprobe) || !commandExists(ffmpeg)) {
    return {
      audioExpected: expected,
      audioStream: false,
      maxVolumeDb: null,
      passed: true,
      summary: '系統未安裝 ffmpeg / ffprobe，已略過渲染後音訊分貝驗證。',
    };
  }

  const probe = spawnSync(
    ffprobe,
    [
      '-v',
      'error',
      '-select_streams',
      'a',
      '-show_entries',
      'stream=index',
      '-of',
      'csv=p=0',
      outputPath,
    ],
    { encoding: 'utf8', windowsHide: true }
  );

  const audioStream = Boolean((probe.stdout || '').trim());
  if (!audioStream) {
    return {
      audioExpected: expected,
      audioStream: false,
      maxVolumeDb: null,
      passed: !expected,
      summary: expected
        ? '預期應包含配音音軌，但輸出的 MP4 沒有音訊串流。'
        : '靜音影片驗證通過（無音訊串流）。',
    };
  }

  const volume = spawnSync(
    ffmpeg,
    [
      '-hide_banner',
      '-i',
      outputPath,
      '-map',
      '0:a:0',
      '-af',
      'volumedetect',
      '-f',
      'null',
      '-',
    ],
    { encoding: 'utf8', windowsHide: true }
  );

  const diagnostic = `${volume.stdout || ''}\n${volume.stderr || ''}`;
  const maxVolumeDb = parseMaxVolumeDb(diagnostic);
  const audible = maxVolumeDb !== null && maxVolumeDb > SILENCE_THRESHOLD_DB;

  return {
    audioExpected: expected,
    audioStream: true,
    maxVolumeDb,
    passed: expected ? audible : true,
    summary: expected
      ? audible
        ? `音訊驗證通過（峰值音量 ${maxVolumeDb!.toFixed(1)} dB）。`
        : `音訊串流幾乎無聲（峰值 ${maxVolumeDb === null ? '未知' : `${maxVolumeDb} dB`}，低於 ${SILENCE_THRESHOLD_DB} dB 門檻）。`
      : `偵測到音訊串流（峰值 ${maxVolumeDb === null ? '未知' : `${maxVolumeDb.toFixed(1)} dB`}）。`,
  };
}
