import JSZip from 'jszip';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyProject } from './planGenerator';
import { buildProjectExportZip } from './projectExport';

describe('buildProjectExportZip', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('packages editable project data, captions, media assets, and an honest manifest', async () => {
    const project = createEmptyProject('debug-logic');
    project.title = 'Export Test';
    project.subtitle = 'A compact production-ready lesson';
    project.brief = { audience: 'Engineers', objective: 'Understand the workflow', sourceUrls: ['https://example.com/source'] };
    project.productionReview = {
      brief: { status: 'approved', reviewedAt: '2026-12-04T00:00:00.000Z' },
      final: { status: 'approved', reviewedAt: '2026-12-04T01:00:00.000Z' },
    };
    project.llmConfig = { provider: 'openai-compatible', baseUrl: 'https://api.example.com/v1', apiKey: 'secret-key', model: 'test-model' };
    project.ttsConfig.openformosa.apiKey = 'secret-tts-key';
    project.ttsConfig.mossTts = {
      baseUrl: 'http://127.0.0.1:8003/v1/audio/speech',
      apiKey: 'secret-moss-key',
      model: 'OpenMOSS-Team/MOSS-TTS-v1.5',
      voice: 'default',
    };
    project.scenes = [{
      ...(createEmptyProject('debug-logic').scenes[0] || {}),
      chapterTitle: 'Chapter One',
      keyPoints: ['First takeaway', 'Second takeaway'],
      script: 'First lesson sentence.',
      durationSeconds: 6,
      review: {
        script: { status: 'approved' },
        storyboard: { status: 'approved' },
        voice: { status: 'approved' },
      },
      tts: {
        provider: 'openformosa', voiceId: 'voice', speed: 1, status: 'ready',
        audioUrl: '/audio/voice.wav', actualDurationSec: 7,
      },
    } as any];
    project.backgroundMusic = { url: '/music/bed.mp3', fileName: 'bed.mp3', volume: 0.12, loop: true };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(url.endsWith('voice.wav') ? 'voice' : 'music', { status: 200 })));

    const blob = await buildProjectExportZip({ project });
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'));
    const projectJson = JSON.parse(await zip.file('project.json')!.async('string'));
    const upload = JSON.parse(await zip.file('upload/metadata.json')!.async('string'));
    const seriesTemplate = JSON.parse(await zip.file('templates/series-template.json')!.async('string'));

    expect(projectJson.title).toBe('Export Test');
    expect(projectJson.llmConfig.apiKey).toBe('');
    expect(projectJson.ttsConfig.openformosa.apiKey).toBe('');
    expect(projectJson.ttsConfig.mossTts.apiKey).toBe('');
    expect(JSON.stringify(projectJson)).not.toContain('secret-key');
    expect(JSON.stringify(projectJson)).not.toContain('secret-moss-key');
    expect(zip.file('captions/project.srt')).not.toBeNull();
    expect(zip.file('captions/project.vtt')).not.toBeNull();
    expect(zip.file('video/project.mp4')).toBeNull();
    expect(upload.titleOptions).toHaveLength(3);
    expect(upload.description).toContain('0:00 Chapter One');
    expect(upload.tags).toEqual(['First takeaway', 'Second takeaway']);
    expect(upload.approval).toMatchObject({ approvedScenes: 1, totalScenes: 1 });
    expect(seriesTemplate).toMatchObject({ name: 'Export Test', domain: 'debug-logic', version: 1 });
    expect(await zip.file('upload/description.txt')!.async('string')).toBe(upload.description);
    expect(manifest.assets).toHaveLength(2);
    expect(manifest.assets.every((asset: { archivePath: string }) => zip.file(asset.archivePath))).toBe(true);
    expect(manifest.included).toEqual({
      editableProject: true,
      captions: true,
      uploadMetadata: true,
      seriesTemplate: true,
      renderedVideo: false,
      assets: true,
    });
    expect(manifest.project.durationSeconds).toBe(7);
    expect(manifest.files).toEqual(expect.arrayContaining([
      'project.json',
      'captions/project.srt',
      'captions/project.vtt',
      'upload/metadata.json',
      'upload/description.txt',
      'templates/series-template.json',
      'manifest.json',
    ]));
  });
});
