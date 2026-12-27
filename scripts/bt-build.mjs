// Builds the Bluetooth Classic vs LE timeline from narration.<lang>.json + synthesized clips.
//
// 1. Lays out every sentence on a timeline whose total is exactly the brief's
//    durationSeconds (1200 s @ 30 fps = 36000 frames) by solving the pause length.
// 2. Writes one gap-padded narration WAV per chapter (sample-accurate placement).
// 3. Generates src/remotion/bluetooth/BluetoothClassicVsLE.tsx with inline caption
//    arrays and beat timings, so captions stay editable in Studio's Caption editor.
//
// Usage: node scripts/bt-build.mjs --lang zh|en [--estimate]   (--estimate fills missing clips
// with a length-based guess and silent audio, for previewing before TTS finishes)
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const ESTIMATE = process.argv.includes('--estimate');
const LANG = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : 'zh';
if (!['zh', 'en'].includes(LANG)) throw new Error(`--lang must be zh or en, got ${LANG}`);
const SUFFIX = LANG === 'en' ? 'En' : 'Zh';
const FPS = 30;
const TARGET_S = 1200; // brief.config.durationSeconds
const TARGET_FRAMES = TARGET_S * FPS;
const SR = 48000;
const CH = 2;
const BYTES = 2;

const narration = JSON.parse(fs.readFileSync(path.join(root, `src/remotion/bluetooth/narration.${LANG}.json`), 'utf8'));
const voDir = path.join(root, `public/bluetooth-classic-le/${LANG}/vo`);
const manifest = fs.existsSync(path.join(voDir, 'manifest.json'))
  ? JSON.parse(fs.readFileSync(path.join(voDir, 'manifest.json'), 'utf8'))
  : {};

const readPcm = (file) => {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32LE(24) !== SR || buf.readUInt16LE(22) !== CH || buf.readUInt16LE(34) !== 16) {
    throw new Error(`${file}: expected 48 kHz stereo 16-bit PCM`);
  }
  let o = 12;
  while (o < buf.length) {
    const id = buf.toString('ascii', o, o + 4);
    const size = buf.readUInt32LE(o + 4);
    if (id === 'data') return buf.subarray(o + 8, o + 8 + size);
    o += 8 + size + (size % 2);
  }
  throw new Error(`${file}: no data chunk`);
};

// ── Collect sentences ──
const chapters = narration.chapters.map((chapter, ci) => ({
  ...chapter,
  beats: chapter.beats.map((beat, bi) => {
    // Each cue group starts with the sentence the diagram's cue(i) reveal is tied to.
    const cueStartIdx = [];
    const flat = beat.cues.flatMap((group) => {
      cueStartIdx.push(cueStartIdx.length ? cueStartIdx.at(-1) + beat.cues[cueStartIdx.length - 1].length : 0);
      return group;
    });
    return {
      visual: beat.visual,
      cueStartIdx,
      sentences: flat.map((s, si) => {
        const id = `c${ci + 1}-b${bi + 1}-s${String(si + 1).padStart(2, '0')}`;
        const text = typeof s === 'string' ? s : s.text;
        const entry = manifest[id];
        const file = path.join(voDir, `${id}.wav`);
        if (!entry || !fs.existsSync(file)) {
          if (!ESTIMATE) throw new Error(`Missing narration clip ${id}; run node scripts/bt-tts.mjs --lang ${LANG} first`);
          return {id, text, durationSec: LANG === 'en' ? text.split(/\s+/).length / 4.1 : text.length / 7.6, file: null};
        }
        return {id, text, durationSec: entry.durationSec, file};
      }),
    };
  }),
}));

// ── Solve pause lengths so the total lands exactly on the brief duration ──
const INTRO = chapters.map((_, i) => (i === 0 ? 2.2 : 3.4)); // ch1: hero; others: chapter card
const TAIL = chapters.map((_, i) => (i === chapters.length - 1 ? 4.5 : 1.4));
const sentences = chapters.flatMap((c) => c.beats.flatMap((b) => b.sentences));
const speech = sentences.reduce((s, x) => s + x.durationSec, 0);
const nGaps = sentences.length - chapters.length;
const nBeatGaps = chapters.reduce((s, c) => s + c.beats.length - 1, 0);
let beatExtra = 0.7;
const fixed = speech + INTRO.reduce((a, b) => a + b, 0) + TAIL.reduce((a, b) => a + b, 0);
let gap = (TARGET_S - fixed - nBeatGaps * beatExtra) / nGaps;
if (gap > 1.25) {
  gap = 1.25;
  beatExtra = Math.min(2.5, (TARGET_S - fixed - nGaps * gap) / nBeatGaps);
}
const leftover = TARGET_S - fixed - nGaps * gap - nBeatGaps * beatExtra;
if (gap < 0.3) {
  throw new Error(`Narration too long for ${TARGET_S}s: speech=${speech.toFixed(1)}s would need ${gap.toFixed(2)}s pauses`);
}
console.log(
  `speech=${speech.toFixed(1)}s sentences=${sentences.length} gap=${gap.toFixed(3)}s beatExtra=${beatExtra.toFixed(2)}s leftover=${leftover.toFixed(1)}s${ESTIMATE ? ' (ESTIMATE)' : ''}`,
);
if (leftover > 0.5) {
  // Pauses are capped to keep pacing natural; spread what remains over chapter tails.
  const per = leftover / chapters.length;
  TAIL.forEach((_, i) => (TAIL[i] += per));
  console.warn(`Pauses capped; added ${per.toFixed(1)}s to each chapter tail`);
}

// ── Layout ──
const ms = (s) => Math.round(s * 1000);
const layouts = [];
let frameCursor = 0;
chapters.forEach((chapter, ci) => {
  let t = INTRO[ci];
  const caps = [];
  const beats = [];
  chapter.beats.forEach((beat, bi) => {
    if (bi > 0) t += beatExtra;
    const beatStartS = t;
    const sentenceStarts = [];
    beat.sentences.forEach((s, si) => {
      if (si > 0 || bi > 0) t += gap;
      sentenceStarts.push(t);
      caps.push({sentence: s, startS: t, endS: t + s.durationSec});
      t += s.durationSec;
    });
    beats.push({visual: beat.visual, startS: sentenceStarts[0], sentenceStarts: beat.cueStartIdx.map((i) => sentenceStarts[i]), beatStartS});
  });
  t += TAIL[ci];
  const isLast = ci === chapters.length - 1;
  let frames = Math.round(t * FPS);
  if (isLast) frames = TARGET_FRAMES - frameCursor;
  layouts.push({chapter, ci, caps, beats, frames, from: frameCursor});
  frameCursor += frames;
});
if (frameCursor !== TARGET_FRAMES) throw new Error(`Frame total ${frameCursor} != ${TARGET_FRAMES}`);

// ── Chapter narration WAVs ──
const outAudioDir = path.join(root, `public/bluetooth-classic-le/${LANG}`);
const writeWav = (file, pcm) => {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(CH, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * CH * BYTES, 28);
  header.writeUInt16LE(CH * BYTES, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([header, pcm]));
};
for (const L of layouts) {
  const totalSamples = Math.round((L.frames / FPS) * SR);
  const pcm = Buffer.alloc(totalSamples * CH * BYTES);
  for (const cap of L.caps) {
    if (!cap.sentence.file) continue;
    const clip = readPcm(cap.sentence.file);
    const offset = Math.round(cap.startS * SR) * CH * BYTES;
    clip.copy(pcm, offset, 0, Math.min(clip.length, pcm.length - offset));
  }
  writeWav(path.join(outAudioDir, `narration-ch${L.ci + 1}.wav`), pcm);
}

// ── Generate composition source ──
// Max characters per caption page (two lines at 60 px over the 1720 px band).
const PAGE_MAX = LANG === 'en' ? 96 : 56;
const splitPages = (text) => {
  if (text.length <= PAGE_MAX) return [text];
  const n = Math.ceil(text.length / PAGE_MAX);
  const target = text.length / n;
  // Prefer clause punctuation near each ideal cut, else a space (en) / any char (zh).
  const pages = [];
  let rest = text;
  for (let k = n; k > 1; k--) {
    const ideal = rest.length / k;
    let best = -1;
    for (let i = 1; i < rest.length - 1; i++) {
      const ok = LANG === 'en' ? /[,;:]/.test(rest[i - 1]) && rest[i] === ' ' : '，、；：'.includes(rest[i - 1]);
      if (ok && i <= PAGE_MAX && (best < 0 || Math.abs(i - ideal) < Math.abs(best - ideal))) best = i;
    }
    if (best < 0 || Math.abs(best - ideal) > target * 0.45) {
      best = LANG === 'en' ? rest.lastIndexOf(' ', Math.round(ideal)) : Math.round(ideal);
      if (best <= 0) best = Math.round(ideal);
    }
    pages.push(rest.slice(0, best).trim());
    rest = rest.slice(best).trim();
  }
  pages.push(rest);
  return pages;
};
const q = (s) => JSON.stringify(s);
const ind = (n) => ' '.repeat(n);
const chapterJsx = layouts
  .map((L) => {
    const beatsSrc = L.beats
      .map((b, bi) => {
        const lead = bi === 0 ? 0 : 0.35;
        const fromF = Math.max(0, Math.round((b.startS - lead) * FPS));
        const sf = b.sentenceStarts.map((s) => Math.max(0, Math.round(s * FPS) - fromF));
        return `${ind(14)}{visual: ${q(b.visual)}, from: ${fromF}, sentenceFrames: [${sf.join(', ')}]},`;
      })
      .join('\n');
    const capsSrc = L.caps
      .flatMap((c, i) => {
        const next = L.caps[i + 1];
        const endS = next && next.startS - c.endS <= 1.6 ? next.startS : Math.min(c.endS + 0.7, L.frames / FPS);
        // A caption page holds at most two lines; split longer sentences into pages
        // timed in proportion to their length.
        const pages = splitPages(c.sentence.text);
        const total = pages.reduce((n, p) => n + p.length, 0);
        let s = c.startS;
        return pages.map((p, pi) => {
          const e = pi === pages.length - 1 ? endS : s + (c.endS - c.startS) * (p.length / total);
          const line = `${ind(14)}{text: ${q(p)}, startMs: ${ms(s)}, endMs: ${ms(e)}, timestampMs: ${ms(s)}, confidence: null},`;
          s = e;
          return line;
        });
      })
      .join('\n');
    const n = L.ci + 1;
    return `${ind(8)}<Sequence name=${q(`${String(n).padStart(2, '0')} ${L.chapter.heading}`)} from={${L.from}} durationInFrames={${L.frames}}>
${ind(10)}<BtChapter
${ind(12)}name=${q(`Chapter ${n} scene`)}
${ind(12)}kicker=${q(L.chapter.kicker)}
${ind(12)}heading=${q(L.chapter.heading)}
${ind(12)}chapterNumber={${n}}
${ind(12)}chapterFrames={${L.frames}}
${ind(12)}style={{backgroundColor: 'transparent'}}
${ind(12)}beats={[
${beatsSrc}
${ind(12)}]}
${ind(10)}/>
${ind(10)}<Audio name=${q(`Chapter ${n} narration`)} src={staticFile(${q(`bluetooth-classic-le/${LANG}/narration-ch${n}.wav`)})} volume={0.89} />
${ind(10)}<BandCaptions
${ind(12)}name=${q(`Chapter ${n} captions`)}
${ind(12)}captions={[
${capsSrc}
${ind(12)}]}
${ind(10)}/>
${ind(8)}</Sequence>`;
  })
  .join('\n');

const src = `// AUTO-GENERATED by scripts/bt-build.mjs --lang ${LANG} from src/remotion/bluetooth/narration.${LANG}.json
// and the ${LANG === 'en' ? 'Kokoro-82M' : 'BreezyVoice'} clip durations (1.5x narration). Re-running the script overwrites this file.
// Total: ${TARGET_FRAMES} frames = ${TARGET_S} s @ ${FPS} fps (brief durationSeconds).
import {Audio} from '@remotion/media';
import React from 'react';
import {AbsoluteFill, Sequence, staticFile, Track} from 'remotion';
import {BandCaptions} from './BandCaptions';
import {BtChapter} from './BtChapter';
import type {BtVideoProps} from './schema';
import {BtThemeProvider, DEFAULT_BT_THEME} from './theme';

export const BluetoothClassicVsLE${SUFFIX}: React.FC<BtVideoProps> = ({
  title,
  subtitle,
  accentColor,
  classicColor,
  backgroundColor,
  inkColor,
  captionFontSize,
  bgmVolume,
}) => {
  return (
    <BtThemeProvider
      theme={{
        ...DEFAULT_BT_THEME,
        title,
        subtitle,
        leColor: accentColor,
        classicColor,
        background: backgroundColor,
        ink: inkColor,
        captionFontSize,
        lang: ${q(LANG)},
      }}
    >
      <AbsoluteFill style={{backgroundColor}}>
        <Track name="Chapters">
${chapterJsx}
        </Track>
        <Track name="Music">
          <Audio name="Background music" src={staticFile('music/danyvin-lofi-chill-638526.mp3')} loop volume={bgmVolume} />
        </Track>
      </AbsoluteFill>
    </BtThemeProvider>
  );
};
`;
fs.writeFileSync(path.join(root, `src/remotion/bluetooth/BluetoothClassicVsLE${SUFFIX}.tsx`), src);
fs.writeFileSync(
  path.join(outAudioDir, 'timeline.json'),
  JSON.stringify(
    layouts.map((L) => ({chapter: L.ci + 1, from: L.from, frames: L.frames, seconds: L.frames / FPS})),
    null,
    2,
  ),
);
console.log(layouts.map((L) => `ch${L.ci + 1}: ${(L.frames / FPS).toFixed(1)}s`).join('  '), `total=${frameCursor / FPS}s`);
