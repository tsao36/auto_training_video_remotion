// Synthesizes the Bluetooth Classic vs LE narration sentence-by-sentence with
// MOSS-TTS and the brief's custom voice profile (212ad38f862e2ab0 "tsao MOSS").
// Resumable: a clip is skipped when its WAV exists and its spoken text is unchanged.
// Fails hard if the API server falls back to any other voice/provider.
//
// Usage: node scripts/bt-synthesize.mjs [--only c1-b2] [--limit N]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const narration = JSON.parse(fs.readFileSync(path.join(root, 'src/remotion/bluetooth/narration.json'), 'utf8'));
const outDir = path.join(root, 'public/bluetooth-classic-le/vo');
const manifestPath = path.join(outDir, 'manifest.json');
fs.mkdirSync(outDir, {recursive: true});

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const limit = args.includes('--limit') ? Number(args[args.indexOf('--limit') + 1]) : Infinity;

const VOICE_PROFILE_ID = '212ad38f862e2ab0';
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};

export const wavDurationSec = (buf) => {
  const channels = buf.readUInt16LE(22);
  const sampleRate = buf.readUInt32LE(24);
  const bits = buf.readUInt16LE(34);
  let o = 12;
  while (o < buf.length) {
    const id = buf.toString('ascii', o, o + 4);
    const size = buf.readUInt32LE(o + 4);
    if (id === 'data') return size / (sampleRate * channels * (bits / 8));
    o += 8 + size + (size % 2);
  }
  throw new Error('No data chunk');
};

const jobs = [];
narration.chapters.forEach((chapter, ci) =>
  chapter.beats.forEach((beat, bi) =>
    beat.sentences.forEach((s, si) => {
      const spoken = typeof s === 'string' ? s : s.spoken ?? s.text;
      const id = `c${ci + 1}-b${bi + 1}-s${String(si + 1).padStart(2, '0')}`;
      jobs.push({id, spoken});
    }),
  ),
);

let done = 0;
for (const job of jobs) {
  if (only && !job.id.startsWith(only)) continue;
  if (done >= limit) break;
  const hash = crypto.createHash('sha1').update(job.spoken).digest('hex').slice(0, 12);
  const target = path.join(outDir, `${job.id}.wav`);
  if (manifest[job.id]?.hash === hash && fs.existsSync(target)) continue;

  const t0 = Date.now();
  const response = await fetch('http://127.0.0.1:3001/api/tts/synthesize', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      sceneId: `bt-classic-le-${job.id}`,
      text: job.spoken,
      provider: 'moss-tts',
      language: 'zh-TW',
      durationSeconds: 30,
      speed: 1,
      skipCache: true,
      mossTts: {
        baseUrl: 'http://127.0.0.1:8003/v1/audio/speech',
        apiKey: '',
        model: 'OpenMOSS-Team/MOSS-TTS-v1.5',
        voice: 'default',
      },
      customVoice: {profileId: VOICE_PROFILE_ID, provider: 'moss-tts'},
    }),
  });
  if (!response.ok) throw new Error(`${job.id}: HTTP ${response.status}: ${await response.text()}`);
  const result = await response.json();
  if (!result.ok || result.mode !== 'moss-tts') {
    throw new Error(`${job.id}: expected MOSS-TTS output, got mode=${result.mode} note=${result.note}`);
  }
  const source = path.join(root, 'public', result.audioUrl.replace(/^\//, ''));
  const buf = fs.readFileSync(source);
  fs.writeFileSync(target, buf);
  fs.rmSync(source, {force: true});
  const durationSec = wavDurationSec(buf);
  manifest[job.id] = {hash, spoken: job.spoken, durationSec};
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  done++;
  console.log(
    `${job.id} ${durationSec.toFixed(2)}s audio, ${((Date.now() - t0) / 1000).toFixed(1)}s synth, ${job.spoken.length} chars`,
  );
}
const total = jobs.reduce((sum, j) => sum + (manifest[j.id]?.durationSec ?? 0), 0);
const missing = jobs.filter((j) => !manifest[j.id]).length;
console.log(`DONE. clips=${jobs.length} missing=${missing} speech=${total.toFixed(1)}s`);
