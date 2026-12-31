import { getContentLanguage, type SceneSpec } from '../types/training';
import type { Brief, Production, Episode, Passage } from './episode';
import { allocate, passages } from './episode';
import { loadStoredLlmConfig } from './llmConfigStorage';
import { loadTtsSettings } from './ttsSettingsStorage';
import { generateCaptionsFromScript } from './captions';
import { sceneTimeline, narrationSeconds } from './teachingTimeline';
import type { ScriptPreview } from './illustratedStages';

export async function request<T>(url: string, input: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    ...(input instanceof FormData
      ? { body: input }
      : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || response.statusText);
  return data;
}
export async function readSources(files: File[], notes: string, urls: string) {
  const sources: Passage[] = passages('筆記', notes);
  function add(label: string, text: string) {
    sources.push(...passages(label, text, sources.length));
  }
  for (const file of files) {
    const before = sources.length;
    if (/\.(txt|md)$/i.test(file.name)) add(file.name, await file.text());
    else {
      const form = new FormData();
      form.append('file', file);
      const result = await request<{
        rawText: string;
        isPptx?: boolean;
        slides: { slideNumber: number; title: string; bodyText: string; notes?: string }[];
      }>('/api/parse-document', form);
      if (result.isPptx)
        for (const slide of result.slides) {
          const label = file.name + ' · #' + slide.slideNumber;
          add(label, [slide.title, slide.bodyText].filter(Boolean).join('\n'));
          if (slide.notes) add(label + ' · 講者備註', slide.notes);
        }
      else add(file.name, result.rawText);
    }
    if (before === sources.length) throw Error(file.name + ' 無文字，請補充圖表或掃描頁內容');
  }
  if (urls.trim()) {
    const links = urls.trim().split(/\s+/);
    if (links.length > 6) throw Error('一次最多六個網址');
    const result = await request<{
      sources: { url: string; text: string }[];
      errors: { url: string; error: string }[];
    }>('/api/research-sources', { urls: links, consent: true });
    if (result.errors.length) throw Error(result.errors.map((x) => x.url + ' ' + x.error).join('\n'));
    for (const page of result.sources) add(page.url, page.text);
  }
  return sources;
}
export function plan<T>(
  brief: Brief,
  model?: string,
  episode?: Episode,
  index?: number,
  revision?: string,
  characters?: number,
) {
  return request<T>('/api/episode/plan', {
    brief,
    model,
    episode,
    index,
    revision,
    characters,
    llmConfig: loadStoredLlmConfig(),
  });
}
type Entry = ScriptPreview['scenes'][number];
export async function speech(scene: Entry, language: Brief['language'], index: number) {
  const { defaultProvider: provider, defaultVoice, ...options } = loadTtsSettings();
  const voiceId =
    provider === 'ming-3.0'
      ? options.mingTts.speaker
      : provider === 'omnivoice'
        ? options.omniVoice.voice
        : provider === 'moss-tts'
          ? options.mossTts.voice
          : options.openformosa.voice;
  const result = await request<{
    audioUrl: string;
    durationSec: number;
    captions: SceneSpec['captions'];
    note?: string;
  }>('/api/tts/synthesize', {
    ...options,
    customVoice: defaultVoice,
    provider,
    voiceId,
    speed: 1,
    sceneId: 'episode-' + index,
    text: scene.script,
    language,
    durationSeconds: scene.script.length / getContentLanguage(language).charsPerSecond,
  });
  if (!result.audioUrl || !(result.durationSec > 0)) throw Error(result.note || '無法測量旁白時長');
  return {
    tts: {
      audioUrl: result.audioUrl,
      actualDurationSec: result.durationSec,
      status: 'ready' as const,
      provider,
      voiceId: voiceId || '',
      speed: 1,
    },
    captions: result.captions?.length
      ? result.captions
      : generateCaptionsFromScript(scene.script, result.durationSec),
  };
}
export async function produce(
  ep: Episode,
  chapters: Entry[][],
  voice: boolean,
  status: (s: string) => void,
): Promise<Production> {
  const scenes = chapters.flat(),
    audio: Partial<SceneSpec>[] = [],
    timings: number[] = [];
  if (voice) {
    for (const [i, s] of scenes.entries()) {
      status('配音與定位 ' + (i + 1) + ' / ' + scenes.length);
      const track = await speech(s, ep.brief.language, i);
      audio.push(track);
      timings.push(sceneTimeline({ ...s, ...track, durationSeconds: 0 }).frames / 30);
    }
  } else {
    chapters.forEach((chapter, i) => {
      const budgets = allocate(
        ep.outline.chapters[i].seconds,
        chapter.map((s) => Math.max(35, s.script.length)),
      );
      chapter.forEach((s, j) => {
        const durationSeconds = Math.max(budgets[j], s.beats?.some((b) => b.kind === 'question') ? 13 : 3);
        timings.push(durationSeconds);
        audio.push({
          captions: generateCaptionsFromScript(s.script, narrationSeconds({ ...s, durationSeconds })),
        });
      });
    });
  }
  const script = { scenes, title: ep.outline.titles[0], audience: ep.outline.audience };
  return {
    script,
    audio,
    episode: {
      ...ep,
      counts: chapters.map((c) => c.length),
      timings,
      approvedScripts: scenes.map((s) => s.script),
    },
  };
}
