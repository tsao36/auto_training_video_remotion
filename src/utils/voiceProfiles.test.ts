import { afterEach, describe, expect, it, vi } from 'vitest';
import { trainVoiceProfile } from './voiceProfiles';

describe('voiceProfiles.trainVoiceProfile', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends createNew and newName when retraining a profile with another TTS option', async () => {
    const newProfile = {
      id: 'new1234567890abc',
      name: 'tsao MOSS (OpenFormosa)',
      fileName: 'new1234567890abc.wav',
      durationSec: 6.49,
      createdAt: '2026-12-21T10:00:00.000Z',
      provider: 'openformosa' as const,
      model: 'OpenFormosa/BlueMagpie-TTS',
      trainingStatus: 'trained' as const,
      remoteVoiceId: 'bm-new1234567890abc',
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, profile: newProfile, createdNew: true }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await trainVoiceProfile('212ad38f862e2ab0', {
      provider: 'openformosa',
      createNew: true,
      newName: 'tsao MOSS (OpenFormosa)',
      language: 'zh-TW',
      openformosa: {
        baseUrl: 'http://127.0.0.1:8001/v1/tts',
        apiKey: '',
        model: 'OpenFormosa/BlueMagpie-TTS',
        voice: 'default',
      },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/voice-profiles/212ad38f862e2ab0/train');
    expect(init.method).toBe('POST');
    const body = JSON.parse(String(init.body));
    expect(body.provider).toBe('openformosa');
    expect(body.createNew).toBe(true);
    expect(body.newName).toBe('tsao MOSS (OpenFormosa)');
    expect(result).toEqual(newProfile);
  });
});
