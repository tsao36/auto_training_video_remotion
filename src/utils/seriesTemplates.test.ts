import { afterEach, describe, expect, it } from 'vitest';
import { createEmptyProject } from './planGenerator';
import {
  captureSeriesTemplate,
  loadSeriesTemplate,
  saveSeriesTemplate,
} from './seriesTemplates';

const STORAGE_KEY = 'remotion-training:series-template:v1';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  };
}

describe('seriesTemplates', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it('captures only the reusable formula from an approved project', () => {
    const project = createEmptyProject('wifi');
    project.title = 'Wireless Sensing Series';
    project.language = 'zh-TW';
    project.odmMode = true;
    project.scene3dMode = 'procedural';
    project.targetDurationSeconds = 600;
    project.videoTheme = 'amber-explainer';
    project.colorScheme = {
      preset: 'custom',
      primary: '#F59E0B',
      secondary: '#0EA5E9',
      surface: '#111827',
    };

    const template = captureSeriesTemplate(project);

    expect(template).toMatchObject({
      version: 1,
      name: 'Wireless Sensing Series',
      domain: 'wifi',
      language: 'zh-TW',
      odmMode: true,
      scene3dMode: 'procedural',
      targetDurationSeconds: 600,
      videoTheme: 'amber-explainer',
      reviewFormula: {
        requireScriptApproval: true,
        requireStoryboardApproval: true,
        requireVoiceApproval: true,
      },
    });
    expect(template).not.toHaveProperty('scenes');
    expect(template).not.toHaveProperty('rawSourceText');
  });

  it('saves and reloads a complete series template', () => {
    const localStorage = createMemoryStorage();
    (globalThis as { window?: unknown }).window = { localStorage };
    const project = createEmptyProject('debug-logic');
    project.title = 'Debugging Formula';

    const saved = saveSeriesTemplate(project);
    const loaded = loadSeriesTemplate();

    expect(loaded).toEqual(saved);
    expect(loaded?.ttsConfig.defaultProvider).toBe(project.ttsConfig.defaultProvider);
  });

  it.each([
    ['malformed JSON', '{not-json'],
    ['unsupported version', JSON.stringify({ version: 2, name: 'Old', ttsConfig: {} })],
    ['missing TTS configuration', JSON.stringify({ version: 1, name: 'Old' })],
  ])('returns null for %s', (_label, raw) => {
    const localStorage = createMemoryStorage({ [STORAGE_KEY]: raw });
    (globalThis as { window?: unknown }).window = { localStorage };

    expect(loadSeriesTemplate()).toBeNull();
  });
});
