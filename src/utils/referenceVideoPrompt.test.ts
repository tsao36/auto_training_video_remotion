import { describe, expect, it } from 'vitest';
import {
  buildArtStyleOptions,
  buildReferenceVideoAgentBrief,
  buildReferenceVideoAgentPrompt,
  buildReferenceVideoHandoffPrompt,
  createDefaultReferenceVideoConfig,
  extractYouTubeVideoId,
  parseMarkdownVideoScenes,
} from './referenceVideoPrompt';

describe('referenceVideoPrompt', () => {
  it('extracts YouTube video IDs from standard, short, embed, and raw formats', () => {
    expect(extractYouTubeVideoId('https://youtu.be/uMhdcq2rqUU?si=lQH26J6kecvIJ-8H')).toBe('uMhdcq2rqUU');
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=uMhdcq2rqUU&t=45s')).toBe('uMhdcq2rqUU');
    expect(extractYouTubeVideoId('https://www.youtube.com/embed/uMhdcq2rqUU')).toBe('uMhdcq2rqUU');
    expect(extractYouTubeVideoId('uMhdcq2rqUU')).toBe('uMhdcq2rqUU');
    expect(extractYouTubeVideoId('not a valid youtube url')).toBeNull();
  });

  it('builds a structured prompt for a YouTube reference video with MOSS-TTS voice profile and lofi BGM', () => {
    const config = {
      ...createDefaultReferenceVideoConfig(),
      referenceSourceType: 'youtube' as const,
      referenceEnabled: true,
      referenceUrl: 'https://youtu.be/uMhdcq2rqUU?si=lQH26J6kecvIJ-8H',
      title: 'Wi-Fi 8 NPCA Deep Dive',
      topic: 'Explain how Non-Primary Channel Access reduces latency under primary congestion',
      durationSeconds: 300,
      chapterCount: 10,
      voiceProfileId: '212ad38f862e2ab0',
      ttsProvider: 'moss-tts' as const,
      bgmMode: 'library' as const,
      bgmPath: 'public/music/danyvin-lofi-chill-638526.mp3',
      bgmVolume: 0.12,
      captionFontSize: 60,
    };

    const prompt = buildReferenceVideoAgentPrompt(config, [
      {
        id: '212ad38f862e2ab0',
        name: 'tsao MOSS',
        fileName: '212ad38f862e2ab0.wav',
        createdAt: '2026-12-13T09:24:09.433Z',
        provider: 'moss-tts',
      },
    ]);

    expect(prompt).toContain('https://youtu.be/uMhdcq2rqUU?si=lQH26J6kecvIJ-8H');
    expect(prompt).toContain('`uMhdcq2rqUU`');
    expect(prompt).toContain('youtube_transcript');
    expect(prompt).toContain('tsao MOSS');
    expect(prompt).toContain('212ad38f862e2ab0');
    expect(prompt).toContain('public/music/danyvin-lofi-chill-638526.mp3');
    expect(prompt).toContain('12%');
    expect(prompt).toContain('60px');
    expect(prompt).toContain('NEVER render a running elapsed-time');
    expect(prompt).toContain('WiFi8NPCADeepDive'.replace('Fi8NPCA', 'Fi8Npca').slice(0, 4));
  });

  it('builds a structured prompt for a local reference video with frame extraction instructions', () => {
    const config = {
      ...createDefaultReferenceVideoConfig(),
      referenceSourceType: 'local-file' as const,
      referenceEnabled: true,
      referenceLocalPath: 'out/Wifi8_NPCA_Tsao_Lofi.mp4',
      title: 'Bluetooth LE Advertising',
      topic: 'How BLE scanning and advertising work',
      narrationMode: 'none' as const,
      bgmMode: 'none' as const,
      renderFinalMp4: false,
    };

    const prompt = buildReferenceVideoAgentPrompt(config);
    expect(prompt).toContain('out/Wifi8_NPCA_Tsao_Lofi.mp4');
    expect(prompt).toContain('extract_video_frames');
    expect(prompt).toContain('analyze_image');
    expect(prompt).toContain('**Narration**: None');
    expect(prompt).toContain('**Background Music**: None');
    expect(prompt).toContain('Do not render the final MP4 yet');
  });

  it('parses Markdown headings and visual direction into editable scene drafts', () => {
    const parsed = parseMarkdownVideoScenes(`# Wi-Fi 8 Intro

## 1: Hook
Narration: Wireless congestion slows every client.
Visual: Show a crowded highway with packets.

## How NPCA Works
The access point checks another channel before transmitting.
`);

    expect(parsed.title).toBe('Wi-Fi 8 Intro');
    expect(parsed.scenes).toEqual([
      {
        title: 'Hook',
        script: 'Wireless congestion slows every client.',
        visualIntent: 'Show a crowded highway with packets.',
      },
      {
        title: 'How NPCA Works',
        script: 'The access point checks another channel before transmitting.',
      },
    ]);
  });

  it('builds an authoritative brief and compact agent handoff prompt', () => {
    const config = {
      ...createDefaultReferenceVideoConfig(),
      title: 'Wi-Fi 8 Overview',
      referenceUrl: 'https://youtu.be/uMhdcq2rqUU',
      voiceProfileId: 'voice-1',
    };
    const brief = buildReferenceVideoAgentBrief(config, [{
      id: 'voice-1',
      name: 'Studio Voice',
      fileName: 'voice-1.wav',
      createdAt: '2026-12-24T00:00:00.000Z',
      provider: 'moss-tts',
    }], '2026-12-24T00:00:00.000Z');
    const prompt = buildReferenceVideoHandoffPrompt('output\\agent-handoffs\\wifi-8\\brief.json');

    expect(brief).toMatchObject({
      formatVersion: 1,
      generatedAt: '2026-12-24T00:00:00.000Z',
      resolved: {
        compositionId: 'WiFi8Overview',
        referencePathOrUrl: 'https://youtu.be/uMhdcq2rqUU',
        voiceProfile: { id: 'voice-1', name: 'Studio Voice' },
      },
    });
    expect(brief.config).toEqual(config);
    expect(prompt).toContain('output/agent-handoffs/wifi-8/brief.json');
    expect(prompt).toContain('authoritative video brief');
    expect(prompt).toContain('npm run typecheck');
    expect(prompt).not.toContain('Analyze the configured reference video');
    expect(buildReferenceVideoHandoffPrompt('brief.json', true)).toContain('Analyze the configured reference video');
  });

  it('keeps a custom visual style when no reference video is used', () => {
    const prompt = buildReferenceVideoAgentPrompt({
      ...createDefaultReferenceVideoConfig(),
      visualStyleMode: 'custom',
      customVisualStyle: 'Amber data highlights',
    });
    expect(prompt).toContain('**Custom Visual Style**: Amber data highlights');
  });

  it('removes hidden, conflicting settings from the brief once scenes exist', () => {
    const { config } = buildReferenceVideoAgentBrief({
      ...createDefaultReferenceVideoConfig(),
      sceneDrafts: [{ title: 'Hook', script: 'Hello' }],
      chapterCount: 9,
      narrationScript: 'Old outline',
      visualStyleMode: 'match-reference',
    });
    expect(config).toMatchObject({ chapterCount: 1, narrationScript: '', visualStyleMode: 'theme-preset' });
  });

  it('tells the agent to use the Lemo-Opuscar plugin only when that style is chosen', () => {
    const prompt = buildReferenceVideoHandoffPrompt('brief.json', false, 'Blueprint');
    expect(prompt).toContain('/lemo-opuscar:lemo-opuscar');
    expect(prompt).toContain('"Blueprint" style');
    expect(buildReferenceVideoHandoffPrompt('brief.json')).not.toContain('lemo-opuscar');
  });

  it('passes the isometric art direction to the agent brief', () => {
    const { resolved } = buildReferenceVideoAgentBrief({ ...createDefaultReferenceVideoConfig(), videoTheme: 'iso-daylight' });
    expect(resolved.themeDirection).toContain('isometric');
  });

  it('carries each quick-create art style into the agent prompt', () => {
    const options = buildArtStyleOptions();
    const promptFor = (id: string) => buildReferenceVideoAgentPrompt({
      ...createDefaultReferenceVideoConfig(),
      ...options.find((option) => option.id === id)!.patch,
    });
    expect(promptFor('blender-3d')).toContain('@remotion/three');
    expect(promptFor('remotion-svg')).toContain('SVG motion graphics');
    expect(promptFor('lemo-opuscar')).toContain('/lemo-opuscar:lemo-opuscar');
    expect(promptFor('studio-clay-render')).toContain('premium clay render');
    expect(options.some((option) => option.id === 'studio-library')).toBe(false);
  });
});
