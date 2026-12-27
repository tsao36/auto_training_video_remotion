// Local TTS for the Bluetooth Classic vs LE video (bilingual, 1.5x narration).
//
//   node scripts/bt-tts.mjs --lang zh   → BreezyVoice (Taiwanese Mandarin), tempo ×1.5 via ffmpeg rubberband
//   node scripts/bt-tts.mjs --lang en   → Kokoro-82M (af_heart), native speed 1.2 × rubberband 1.25
//     (Kokoro swallows the first phoneme at native speed ≥1.5, so the rest is time-stretched)
//
// Reads src/remotion/bluetooth/narration.<lang>.json (beats → cue groups → sentences).
// Raw engine output goes to public/bluetooth-classic-le/<lang>/vo/raw/, final clips
// (48 kHz stereo s16, edge silence trimmed) to .../vo/<id>.wav; manifest.json keeps
// {hash, durationSec} so re-runs only synthesize changed sentences.
// Flags: --only <idPrefix>  --redo <id,id>  --speed <n> (default 1.5)  --repost (re-run ffmpeg post on existing raw clips)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const root = process.cwd();
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const LANG = arg('lang', 'zh');
const SPEED = Number(arg('speed', '1.5'));
const ONLY = arg('only', '');
const REDO = new Set(arg('redo', '').split(',').filter(Boolean));
const REPOST = process.argv.includes('--repost');
const ENGINE =
  LANG === 'en'
    ? {name: 'kokoro', python: '.venv-kokoro/Scripts/python.exe', script: 'scripts/kokoro_batch.py', voice: 'af_heart', maxNative: 1.2}
    : {
        name: 'breezyvoice',
        maxNative: 1, // no speed control
        python: '.venv-breezy/Scripts/python.exe',
        script: 'scripts/breezy_batch.py',
        prompt: 'data/example.wav',
        promptText:
          '在密碼學中，加密是將明文資訊改變為難以讀取的密文內容，使之不可讀的方法。只有擁有解密方法的對象，經由解密過程，才能將密文還原為正常可讀的內容。',
      };

export const clipList = (narration) => {
  const out = [];
  narration.chapters.forEach((ch, ci) =>
    ch.beats.forEach((beat, bi) => {
      let n = 0;
      beat.cues.forEach((group) =>
        group.forEach((s) => {
          n += 1;
          const text = typeof s === 'string' ? s : s.text;
          const spoken = typeof s === 'string' ? s : s.spoken ?? s.text;
          out.push({id: `c${ci + 1}-b${bi + 1}-s${String(n).padStart(2, '0')}`, text, spoken});
        }),
      );
    }),
  );
  return out;
};

const narration = JSON.parse(fs.readFileSync(path.join(root, `src/remotion/bluetooth/narration.${LANG}.json`), 'utf8'));
const voDir = path.join(root, `public/bluetooth-classic-le/${LANG}/vo`);
const rawDir = path.join(voDir, 'raw');
fs.mkdirSync(rawDir, {recursive: true});
const manifestPath = path.join(voDir, 'manifest.json');
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};

const clips = clipList(narration).filter((c) => c.id.startsWith(ONLY));
const NATIVE = Math.min(SPEED, ENGINE.maxNative);
const TEMPO = +(SPEED / NATIVE).toFixed(4);
const hashOf = (c) => crypto.createHash('sha1').update(`${ENGINE.name}|${NATIVE}|${c.spoken}`).digest('hex').slice(0, 16);
const todo = clips.filter((c) => REDO.has(c.id) || manifest[c.id]?.hash !== hashOf(c) || !fs.existsSync(path.join(voDir, `${c.id}.wav`)));
for (const c of todo) fs.rmSync(path.join(rawDir, `${c.id}.wav`), {force: true});
console.log(`${LANG}: ${clips.length} clips, ${todo.length} to synthesize with ${ENGINE.name}`);

if (todo.length) {
  const jobsFile = path.join(voDir, 'jobs.json');
  const jobs = todo.map((c) => ({text: c.spoken, out: path.join(rawDir, `${c.id}.wav`)}));
  const spec =
    ENGINE.name === 'kokoro'
      ? {voice: ENGINE.voice, speed: NATIVE, lang: 'a', jobs}
      : {prompt: ENGINE.prompt, promptText: ENGINE.promptText, jobs};
  fs.writeFileSync(jobsFile, JSON.stringify(spec, null, 1));
  const r = spawnSync(path.join(root, ENGINE.python), [ENGINE.script, jobsFile], {
    stdio: 'inherit',
    env: {...process.env, PYTHONIOENCODING: 'utf-8', PYTHONWARNINGS: 'ignore'},
  });
  if (r.status !== 0) throw new Error(`${ENGINE.name} batch failed (${r.status})`);
}

// Post-process: tempo (the part of SPEED the engine can't do natively), trim edge silence, 48 kHz stereo s16.
const trim = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04';
const filters = [
  ...(TEMPO !== 1 ? [`rubberband=tempo=${TEMPO}:pitchq=quality`] : []),
  trim,
  'areverse',
  trim,
  'areverse',
  // ~80 ms lead-in so onsets are not clipped (and ASR QA does not drop the first word).
  'adelay=80:all=1',
  'aresample=48000',
].join(',');
const post = REPOST ? clips.filter((c) => fs.existsSync(path.join(rawDir, `${c.id}.wav`))) : todo;
for (const c of post) {
  const raw = path.join(rawDir, `${c.id}.wav`);
  if (!fs.existsSync(raw)) throw new Error(`missing raw output for ${c.id}`);
  const out = path.join(voDir, `${c.id}.wav`);
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-af', filters, '-ac', '2', '-c:a', 'pcm_s16le', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', out]);
  if (r.status !== 0) throw new Error(`ffmpeg failed for ${c.id}: ${r.stderr}`);
  const bytes = fs.statSync(out).size - 44;
  manifest[c.id] = {hash: hashOf(c), engine: ENGINE.name, speed: SPEED, spoken: c.spoken, durationSec: +(bytes / (48000 * 4)).toFixed(3)};
}
// Drop entries for sentences that no longer exist.
const live = new Set(clipList(narration).map((c) => c.id));
for (const id of Object.keys(manifest)) if (!live.has(id)) delete manifest[id];
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
const total = Object.values(manifest).reduce((s, m) => s + m.durationSec, 0);
console.log(`done: ${Object.keys(manifest).length} clips, speech total ${total.toFixed(1)}s`);
