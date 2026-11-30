import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SceneSpec } from '../src/types/training';
import {
  buildImageSearchQueries,
  enrichScenesWithOnlineImages,
  scoreWikimediaCandidate,
} from './onlineImageSearch';

function makeScene(overrides: Partial<SceneSpec> = {}): SceneSpec {
  return {
    id: 'scene-1',
    index: 0,
    title: '四次握手概觀',
    subtitle: '4-Way Handshake',
    domain: 'wifi',
    template: 'protocol-timeline',
    durationSeconds: 15,
    keyPoints: ['同步 Nonce', '驗證 MIC', '安裝 PTK'],
    script: '四次握手用來同時交換隨機數、驗證雙方並安裝 PTK，避免中間人利用重放攻擊。',
    tts: {
      provider: 'openformosa',
      voiceId: 'hung_yi_lee',
      speed: 1.08,
      status: 'idle',
    },
    animation: {
      motionStyle: 'spring-snappy',
      effect: 'cascade-reveal',
      accentColor: '#38BDF8',
      showSubtitles: true,
      showProgressHud: true,
    },
    ...overrides,
  };
}

describe('onlineImageSearch', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds technical diagram queries from CJK and English scene text', () => {
    const queries = buildImageSearchQueries('Wi-Fi EAPOL', makeScene());
    expect(queries.length).toBeGreaterThan(0);
    expect(queries.some((q) => /EAPOL|4-way handshake/i.test(q))).toBe(true);
  });

  it('scores relevant technical diagrams high and rejects logos/portraits/small images', () => {
    const good = scoreWikimediaCandidate(
      {
        title: 'WPA2_4-Way_Handshake_EAPOL_Diagram.svg',
        mime: 'image/svg+xml',
        width: 1200,
        height: 750,
        description: 'IEEE 802.11i EAPOL 4-way handshake sequence diagram between Supplicant and Authenticator.',
      },
      'EAPOL 4-way handshake diagram',
      'Wi-Fi EAPOL 4-Way Handshake PTK Nonce'
    );
    const badLogo = scoreWikimediaCandidate(
      {
        title: 'Company_Logo_Icon.png',
        mime: 'image/png',
        width: 800,
        height: 800,
        description: 'Brand logo',
      },
      'EAPOL 4-way handshake diagram',
      'Wi-Fi EAPOL'
    );
    const tooSmall = scoreWikimediaCandidate(
      {
        title: 'EAPOL_diagram.png',
        mime: 'image/png',
        width: 120,
        height: 80,
      },
      'EAPOL diagram',
      'EAPOL'
    );

    expect(good).toBeGreaterThan(10);
    expect(badLogo).toBeLessThan(0);
    expect(tooSmall).toBeLessThan(0);
  });

  it('enriches eligible scenes with cached online images while preserving metaphor scenes and deduplicating URLs', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'remotion-ref-img-'));
    try {
      const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: string | URL) => {
          const url = String(input);
          if (url.includes('commons.wikimedia.org/w/api.php')) {
            return new Response(
              JSON.stringify({
                query: {
                  pages: {
                    '1': {
                      title: 'File:EAPOL_4-Way_Handshake_Diagram.svg',
                      imageinfo: [
                        {
                          url: 'https://upload.wikimedia.org/wikipedia/commons/e/e1/EAPOL_4-Way_Handshake_Diagram.svg',
                          thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/EAPOL_4-Way_Handshake_Diagram.svg/1280px-EAPOL_4-Way_Handshake_Diagram.svg.png',
                          descriptionurl: 'https://commons.wikimedia.org/wiki/File:EAPOL_4-Way_Handshake_Diagram.svg',
                          mime: 'image/svg+xml',
                          width: 1280,
                          height: 760,
                          thumbwidth: 1280,
                          thumbheight: 760,
                          extmetadata: {
                            LicenseShortName: { value: 'CC BY-SA 4.0' },
                            Artist: { value: '<span>Network Engineer</span>' },
                            ImageDescription: { value: 'EAPOL 4-Way Handshake sequence diagram' },
                          },
                        },
                      ],
                    },
                  },
                },
              }),
              { status: 200, headers: { 'content-type': 'application/json' } }
            );
          }
          return new Response(fakePng, { status: 200, headers: { 'content-type': 'image/png' } });
        })
      );

      const scenes: SceneSpec[] = [
        makeScene({
          id: 's-metaphor',
          index: 0,
          template: 'element-composed',
          diagramData: { metaphorScene: { mode: 'preset', preset: 'lock-and-key' } },
        }),
        makeScene({ id: 's-handshake', index: 1 }),
        makeScene({ id: 's-dup', index: 2 }),
      ];

      const result = await enrichScenesWithOnlineImages({
        topic: 'Wi-Fi EAPOL',
        scenes,
        referenceImagesDir: tmpDir,
      });

      expect(result.scenes[0].diagramData?.referenceImage).toBeUndefined();
      expect(result.scenes[1].diagramData?.referenceImage?.localUrl).toMatch(/^\/reference-images\/online-[a-f0-9]{16}\.png$/);
      expect(result.scenes[1].diagramData?.referenceImage?.license).toBe('CC BY-SA 4.0');
      expect(result.scenes[1].diagramData?.referenceImage?.attribution).toBe('Network Engineer');
      // Scene 2 should not duplicate the exact same Wikimedia image URL
      expect(result.scenes[2].diagramData?.referenceImage).toBeUndefined();
      expect(result.matchedScenes).toHaveLength(1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
