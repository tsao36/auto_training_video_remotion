import { afterEach, describe, it, expect, vi } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import JSZip from 'jszip';
import { cachedStage, parseOutline } from './episodePlanner';
import { planEpisode, generateIllustratedPlan } from './llmGenerator';
import {
  chapterAt,
  chapterTimes,
  durationOf,
  episodeIssues,
  scorecard,
  type Brief,
  type Episode,
} from '../src/utils/episode';
import { produce, readSources } from '../src/utils/episodeProduction';
import { createEmptyProject } from '../src/utils/planGenerator';
import { buildProjectExportZip } from '../src/utils/projectExport';
import type { ScriptPreview } from '../src/utils/illustratedStages';

const brief: Brief = {
  topic: 'Wireless',
  objective: 'Observe',
  language: 'en-US',
  audience: 'engineers',
  style: 'demo',
  seconds: 0,
  sources: [{ id: 'S1', location: 'Deck #4', text: 'A door moves.' }],
};
const claim = { statement: 'motion', source: 'S1', quote: 'door moves', status: 'matched' };
const data = {
  titles: ['A', 'B', 'C'],
  thumbnails: ['a', 'b', 'c'],
  openings: ['Why?', 'Who?'],
  next: 'Next demo',
  description: 'description',
  keywords: ['wifi'],
  audience: 'new',
  objective: 'observe',
  rationale: 'test',
  chapters: ['look', 'test', 'explain'].map((title) => ({
    title,
    question: 'what',
    outcome: 'observe',
    example: 'room',
    visual: 'motion',
    seconds: 180,
    challenge: 'Why?',
    answer: 'Motion',
    claims: [claim],
  })),
};
function episode(): Episode {
  const outline = parseOutline(data, brief);
  outline.chapters.forEach((c) => (c.claims[0].reviewed = true));
  return { brief, outline, opening: 1, counts: [], metrics: [] };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
describe('Long-form studio', () => {
  it.each([0, 600, 900, 1200])('allocates an exact %s budget without losing rounding seconds', (seconds) => {
    expect(durationOf(parseOutline(data, { ...brief, seconds }))).toBe(seconds || 600);
    expect(chapterAt([2, 3, 4], 5)).toBe(2);
  });
  it.each([600, 900, 1200])(
    'keeps a %i second narration budget plus practice in both languages',
    async (seconds) => {
      for (const language of ['en-US', 'zh-TW'] as const) {
        const ep = episode();
        ep.brief = { ...brief, seconds, language };
        ep.outline = parseOutline(data, ep.brief);
        const trackLength = (seconds - 9) / 3;
        vi.stubGlobal('fetch', async () =>
          Response.json({ audioUrl: '/audio/test.wav', durationSec: trackLength }),
        );
        const scenes = ep.outline.chapters.map((c, i) => [
          {
            title: c.title,
            script: i + ' ' + language,
            beats:
              i === 1
                ? [
                    { kind: 'question' as const, label: '?', holdSeconds: 5, id: 'q' },
                    { kind: 'answer' as const, label: 'answer', holdSeconds: 4, id: 'a' },
                  ]
                : [],
          },
        ]);
        const result = await produce(ep, scenes, true, () => {});
        expect(result.episode.timings?.reduce((n, v) => n + v)).toBe(seconds);
      }
    },
  );
  it('extracts every PDF section and keeps source IDs unique across additional files', async () => {
    const text = 'start ' + 'x'.repeat(4400) + ' end';
    vi.stubGlobal('fetch', async () => Response.json({ rawText: text, isPptx: false }));
    const records = await readSources([new File(['test'], 'a.pdf'), new File(['last'], 'b.txt')], '', '');
    expect(
      records
        .slice(0, -1)
        .map((p) => p.text)
        .join(''),
    ).toBe(text);
    expect(records.at(-1)?.text).toBe('last');
    expect(new Set(records.map((p) => p.id)).size).toBe(records.length);
  });
  it('preserves speaker notes and pasted text, flags missing citations and conflicts', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({
        isPptx: true,
        slides: [{ slideNumber: 4, title: 'Wi-Fi', bodyText: 'room', notes: 'A door moves.' }],
      }),
    );
    const sources = await readSources([new File(['deck'], 'input.pptx')], 'Additional notes', '');
    expect(sources.map((x) => x.id)).toEqual(['S1', 'S2', 'S3']);
    expect(sources[2].text).toBe('A door moves.');
    const changed = structuredClone(data);
    changed.chapters[1].claims = [{ ...claim, source: 'S3' }];
    changed.chapters[2].claims = [{ ...claim, source: 'S3', status: 'disputed' }];
    expect(parseOutline(changed, { ...brief, sources }).chapters.map((c) => c.claims[0].status)).toEqual([
      'unverified',
      'matched',
      'disputed',
    ]);
  });
  it('does not cache invalid attempts and reuses successful disk checkpoints', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'episode-test-'));
    try {
      await cachedStage('first', async () => 0, dir, Boolean);
      expect(await cachedStage('first', async () => 2, dir)).toBe(2);
      expect(await cachedStage('first', async () => 3, dir)).toBe(2);
      expect(await cachedStage('changed', async () => 4, dir)).toBe(4);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
  it('plans chapters, times practice holds, reuses boards and packages verified sources', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'episode-plan-'));
    const original = path.resolve;
    vi.spyOn(path, 'resolve').mockImplementation((...parts) =>
      parts[1] === '.episode-cache' ? dir : original(...parts),
    );
    try {
      const config = {
        provider: 'openai-compatible' as const,
        baseUrl: 'http://localhost:1234/v1',
        model: 'test',
      };
      const ep = episode();
      const board = {
        setting: 'Room',
        before: 'Closed',
        after: 'Open',
        background: '#eeddbb',
        scenery: [{ d: 'M0 0L50 0L50 50Z', fill: '#887766' }],
        props: [{ kind: 'adult', label: 'A', color: '#557744', from: [30, 30], to: [60, 65] }],
      };
      let requests = 0;
      vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
        const body = JSON.parse(String(init.body));
        if (url.includes('synthesize'))
          return Response.json({ audioUrl: 'https://example.com/voice.wav', durationSec: 15 });
        requests++;
        const input = JSON.parse(body.messages[1].content);
        const value = input.scenes
          ? { boards: input.scenes.map(() => board) }
          : {
              title: 'Demo',
              scenes: Array.from({ length: 13 }, (_, i) => ({
                title: 'Scene ' + i,
                script: 'Explain ' + input.index + ' step ' + i + '.',
              })),
            };
        return Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] });
      });
      const chapters: ScriptPreview['scenes'][] = [];
      for (let index = 0; index < 3; index++) {
        const result = await planEpisode({ brief, episode: ep, index, model: 'test', llmConfig: config });
        if (!Array.isArray(result)) throw Error('expected script');
        chapters.push(result);
      }
      const prod = await produce(ep, chapters, true, () => {});
      expect(prod.script.scenes[0].script).toBe('Who?');
      expect(prod.script.scenes.at(-1)?.script).toContain('Next demo');
      expect(prod.episode.timings?.[24]).toBe(24);
      const draw = () =>
        generateIllustratedPlan(
          brief.topic,
          600,
          config,
          'new',
          { boards: 'test' },
          () => {},
          { script: prod.script, boards: {} },
          undefined,
          'en-US',
          undefined,
          prod.episode,
        );
      const plan = await draw();
      expect(plan.scenes).toHaveLength(39);
      expect(requests).toBe(16);
      expect((await draw()).scenes).toEqual(plan.scenes);
      expect(requests).toBe(16);
      const project = createEmptyProject('debug-logic');
      project.episode = prod.episode;
      project.targetDurationSeconds = 600;
      project.scenes = plan.scenes.map((s, i) => ({
        ...s,
        ...prod.audio![i],
        chapterTitle: ep.outline.chapters[Math.floor(i / 13)].title,
      }));
      expect(chapterTimes(project).map((x) => x.start)).toEqual([0, 195, 399]);
      expect(episodeIssues(project)).toEqual([]);
      expect(scorecard(project).reduce((n, r) => n + r.points, 0)).toBe(100);
      const zip = await JSZip.loadAsync(await (await buildProjectExportZip({ project })).arrayBuffer());
      expect(await zip.file('upload/description.txt')!.async('text')).toContain('06:39 explain');
      expect(await zip.file('metadata/evidence.json')!.async('text')).toContain('Deck #4');
      project.scenes[0].script = 'changed';
      expect(episodeIssues(project)).toHaveLength(1);
    } finally {
      vi.restoreAllMocks();
      await rm(dir, { recursive: true, force: true });
    }
  });
});
