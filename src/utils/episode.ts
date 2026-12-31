import type { ContentLanguage, SceneSpec, TrainingProject } from '../types/training';
import type { ScriptPreview } from './illustratedStages';
import { projectFrames, sceneTimeline } from './teachingTimeline';

export interface Passage {
  id: string;
  location: string;
  text: string;
  primary?: boolean;
}
export interface Brief {
  topic: string;
  audience: string;
  objective: string;
  language: ContentLanguage;
  style: string;
  seconds: number;
  sources: Passage[];
}
export interface Claim {
  statement: string;
  source: string;
  quote: string;
  status: 'matched' | 'unverified' | 'disputed' | 'example';
  reviewed?: boolean;
}
export interface Chapter {
  title: string;
  question: string;
  outcome: string;
  example: string;
  visual: string;
  claims: Claim[];
  seconds: number;
  challenge: string;
  answer: string;
}
export interface Outline {
  titles: string[];
  thumbnails: string[];
  openings: string[];
  description: string;
  keywords: string[];
  next: string;
  audience: string;
  objective: string;
  rationale: string;
  chapters: Chapter[];
}
export interface Metrics {
  version: string;
  views: number;
  subscribers: number;
  ctr: number;
  retention: number;
  watched: number;
  before: number;
  after: number;
  satisfaction: number;
  endClicks: number;
  returning: number;
  dips: string;
}
export interface Episode {
  brief: Brief;
  outline: Outline;
  opening: number;
  counts: number[];
  metrics: Metrics[];
  audioWallSeconds?: number;
  boardWallSeconds?: number;
  approvedScripts?: string[];
  timings?: number[];
}
export interface Production {
  episode: Episode;
  script: ScriptPreview;
  audio?: Partial<SceneSpec>[];
}

export function passages(location: string, text: string, start = 0): Passage[] {
  const parts = text.trim().match(/[\s\S]{1,2200}/gu) ?? [];
  return parts.map((part, i) => ({
    id: 'S' + (start + i + 1),
    location: location + (parts.length > 1 ? ' · ' + (i + 1) : ''),
    text: part,
  }));
}
export function allocate(total: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let pos = 0;
  return weights.map((w) => {
    const start = Math.round((pos * total) / sum);
    pos += w;
    return Math.round((pos * total) / sum) - start;
  });
}
export function durationOf(plan: Outline) {
  return plan.chapters.reduce((s, c) => s + c.seconds, 0);
}
export function chapterAt(counts: number[], index: number) {
  let end = 0;
  return counts.findIndex((n) => index < (end += n));
}
export function evidenceStatus(claim: Claim, sources: Passage[]): Claim['status'] {
  if (claim.status === 'disputed' || claim.status === 'example') return claim.status;
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  return clean(claim.quote).length >= 4 &&
    sources.some((p) => p.id === claim.source && clean(p.text).includes(clean(claim.quote)))
    ? 'matched'
    : 'unverified';
}
export function chapterTimes(project: TrainingProject) {
  let frames = 0;
  return project.scenes.flatMap((s, i) => {
    const start = Math.floor(frames / project.fps);
    frames += sceneTimeline(s, project.fps).frames;
    return i === 0 || s.chapterTitle !== project.scenes[i - 1].chapterTitle
      ? [{ start, title: s.chapterTitle || s.title, index: i }]
      : [];
  });
}
export function stamp(sec: number) {
  return [Math.floor(sec / 60), Math.floor(sec % 60)].map((v) => String(v).padStart(2, '0')).join(':');
}
export function episodeIssues(p: TrainingProject) {
  const ep = p.episode;
  if (!ep) return [];
  const problems: string[] = [];
  if (ep.outline.chapters.some((c) => c.claims.some((f) => !f.reviewed || f.status === 'disputed')))
    problems.push('請先逐項確認技術主張並解決矛盾');
  if (!p.scenes.length) problems.push('影片沒有場景');
  if (
    ep.approvedScripts?.length !== p.scenes.length ||
    p.scenes.some((s, i) => s.script !== ep.approvedScripts?.[i])
  )
    problems.push('旁白文字尚未核准或已變更');
  if (p.scenes.some((s) => !s.tts.audioUrl || !s.tts.actualDurationSec || s.tts.status !== 'ready'))
    problems.push('部分場景缺少已完成的配音');
  for (const [i, s] of p.scenes.entries()) {
    const line = sceneTimeline(s, p.fps);
    if (line.missing.length) problems.push('第 ' + (i + 1) + ' 幕缺少動畫定位');
    if (s.beats?.some((b) => b.kind === 'question') && !s.beats.some((b) => b.kind === 'answer'))
      problems.push('第 ' + (i + 1) + ' 幕缺少解答');
    if (s.beats?.some((b) => (b.kind === 'photo' || b.kind === 'footage') && !b.media?.url))
      problems.push('第 ' + (i + 1) + ' 幕缺少教學媒體');
    const captions = s.captions ?? [];
    if (
      !captions.length ||
      captions.some(
        (c, j) =>
          c.endMs <= c.startMs ||
          c.endMs > (line.speechFrames * 1000) / p.fps + 100 ||
          (j > 0 && c.startMs < captions[j - 1].endMs),
      )
    )
      problems.push('第 ' + (i + 1) + ' 幕字幕時間異常');
  }
  return problems;
}
export function scorecard(p: TrainingProject) {
  const ep = p.episode!;
  const scenes = p.scenes;
  const duration = projectFrames(scenes, p.fps) / p.fps;
  const issues = episodeIssues(p);
  const pairs = scenes.filter(
    (s) => s.beats?.some((b) => b.kind === 'question') && s.beats.some((b) => b.kind === 'answer'),
  );
  const complete = (test: (s: SceneSpec) => boolean) =>
    scenes.filter(test).length / Math.max(1, scenes.length);
  const rows: [string, number, number][] = [
    ['技術審查', 20, issues.some((x) => /技術|旁白/.test(x)) ? 0 : 1],
    ['學習練習', 20, Math.min(1, pairs.length / 2)],
    [
      '開場與結尾',
      15,
      Number(!!scenes[0]?.script.includes(ep.outline.openings[ep.opening])) * 0.5 +
        Number(!!scenes.at(-1)?.script.includes(ep.outline.next)) * 0.5,
    ],
    ['視覺', 15, complete((s) => !!s.illustratedBoard && !sceneTimeline(s, p.fps).missing.length)],
    ['語音', 10, complete((s) => s.tts.status === 'ready' && !!s.tts.audioUrl)],
    [
      '時長',
      10,
      Number(duration >= 600 && duration <= 1200 && Math.abs(duration / p.targetDurationSeconds - 1) <= 0.05),
    ],
    ['字幕', 5, Number(!issues.some((x) => x.includes('字幕')))],
    [
      '發布資料',
      5,
      Number(ep.outline.titles.length === 3 && ep.outline.thumbnails.length === 3 && !!ep.outline.next),
    ],
  ];
  return rows.map(([label, max, value]) => ({ label, max, points: Math.round(max * value) }));
}
