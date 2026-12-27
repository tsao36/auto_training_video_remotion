import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const TTS_URL = process.env.BLUEMAGPIE_URL || 'http://127.0.0.1:8001/v1/tts';
const chapters = JSON.parse(readFileSync('src/remotion/npca-cues.json', 'utf8'));
const profiles = JSON.parse(readFileSync('voice-samples/profiles.json', 'utf8'));
const profile = profiles.find(
  (item) =>
    item.provider === 'openformosa' &&
    (item.id === '8c8b18d3ceefbb06' || item.name.toLowerCase().includes('kj formosa')),
);
if (!profile) {
  throw new Error('Missing KJ formosa (OpenFormosa) voice profile in voice-samples/profiles.json');
}

const voiceId = profile.remoteVoiceId || `bm-${profile.id}`;
console.log(`Using OpenFormosa voice profile: "${profile.name}" (${voiceId})`);

mkdirSync('out/kj-formosa-cues', {recursive: true});
mkdirSync('public/wifi8-demo/tutorial', {recursive: true});

const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);
const ffprobeDuration = (file) =>
  Number(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'csv=p=0',
      file,
    ])
      .toString()
      .trim(),
  );

function normalizeForAmericanEnglish(text) {
  return text
    .replace(/\bNPCA\b/g, 'N P C A')
    .replace(/\bWi-Fi 8\b/gi, 'Wi-Fi eight')
    .replace(/\bMHz\b/g, 'megahertz')
    .replace(/\bms\b/g, 'milliseconds');
}

const stem = 'out/Wifi8_NPCA_KJ_Formosa';
const tracks = [];
let completedCues = 0;
const totalCues = chapters.reduce((sum, cues) => sum + cues.length, 0);

for (const [chapterIndex, cues] of chapters.entries()) {
  const sources = [];
  const filters = [];

  for (const [partIndex, cue] of cues.entries()) {
    const input = normalizeForAmericanEnglish(cue.text);
    const key = createHash('sha256')
      .update(voiceId)
      .update('|en-US|')
      .update(input)
      .digest('hex')
      .slice(0, 16);
    const file = `out/kj-formosa-cues/cue-c${chapterIndex}-p${partIndex}-${key}.wav`;

    // Available speech slot inside the cue window (leave ~120ms breathing room before next cue)
    const nextStartMs =
      partIndex + 1 < cues.length ? cues[partIndex + 1].startMs : 29900;
    const maxSlotSec = Math.max(1.8, (nextStartMs - cue.startMs - 140) / 1000);
    const targetSec = Math.max(1.6, Math.min(maxSlotSec, (cue.endMs - cue.startMs - 120) / 1000));

    let length = existsSync(file) ? ffprobeDuration(file) : 0;
    const isValid = (len) => Number.isFinite(len) && len >= 1.2 && len <= 7.5;
    const cfgCandidates = [2.0, 2.35, 1.65, 2.7, 1.4];

    for (let attempt = 0; attempt < cfgCandidates.length && !isValid(length); attempt++) {
      const attemptInput =
        attempt === 0
          ? input
          : attempt === 1
            ? input.replace(/,\s*/g, ' ')
            : attempt === 2
              ? input.replace(/\.$/, '')
              : attempt === 3
                ? input.replace(/,\s*/g, '; ')
                : ` ${input} `;
      const response = await fetch(TTS_URL, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          input: attemptInput,
          voice: voiceId,
          speed: 1.0,
          cfg_value: cfgCandidates[attempt],
          inference_timesteps: attempt >= 3 ? 12 : 10,
        }),
      });
      if (!response.ok) {
        throw new Error(`BlueMagpie TTS failed (${response.status}): ${await response.text()}`);
      }
      const wav = Buffer.from(await response.arrayBuffer());
      if (wav.toString('ascii', 0, 4) !== 'RIFF') {
        throw new Error(`Invalid WAV response for "${cue.text}"`);
      }
      writeFileSync(file, wav);
      length = ffprobeDuration(file);
      if (!isValid(length)) {
        console.log(`  retry ${attempt + 1} for Ch${chapterIndex + 1}.${partIndex + 1} (got ${length.toFixed(2)}s)`);
      }
    }

    if (!isValid(length)) {
      throw new Error(`Unexpected synthesized duration (${length}s) for "${cue.text}"`);
    }

    // Only speed up if it would overrun the available slot; keep natural pace otherwise
    let tempo = 1.0;
    if (length > maxSlotSec) {
      tempo = Math.min(1.38, length / maxSlotSec);
    } else if (length > targetSec) {
      tempo = Math.min(1.18, length / targetSec);
    }

    sources.push('-i', file);
    const atempoFilter = Math.abs(tempo - 1.0) > 0.01 ? `atempo=${tempo.toFixed(4)},` : '';
    filters.push(
      `[${partIndex}:a]${atempoFilter}aresample=48000,afade=in:d=0.01,afade=out:st=${Math.max(0, length / tempo - 0.02).toFixed(3)}:d=0.015,adelay=${cue.startMs}:all=1[v${partIndex}]`,
    );

    completedCues++;
    console.log(
      `[${completedCues}/${totalCues}] Ch${chapterIndex + 1}.${partIndex + 1} (${length.toFixed(2)}s -> tempo ${tempo.toFixed(2)}): ${cue.text}`,
    );
  }

  const track = `${stem}-chapter-${chapterIndex}.wav`;
  filters.push(
    cues.map((_, partIndex) => `[v${partIndex}]`).join('') +
      `amix=inputs=${cues.length}:normalize=0,loudnorm=I=-16:TP=-2:LRA=8,aresample=48000,apad=whole_len=1440000,atrim=end_sample=1440000,asetpts=N/SR/TB`,
  );
  ffmpeg(...sources, '-filter_complex', filters.join(';'), '-ar', '48000', '-ac', '2', track);
  tracks.push('-i', track);
  console.log(`==> Chapter ${chapterIndex + 1}/10 mixed: ${track}`);
}

const voiceM4a = `${stem}_voice.m4a`;
ffmpeg(
  ...tracks,
  '-filter_complex',
  `concat=n=${chapters.length}:v=0:a=1`,
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  voiceM4a,
);
console.log(`==> Full voiceover ready: ${voiceM4a}`);

// Mix with Lo-fi background music from bgmusic/danyvin-lofi-chill-638526.mp3 using smooth sidechain ducking
const bgMusicPath = 'bgmusic/danyvin-lofi-chill-638526.mp3';
if (!existsSync(bgMusicPath)) {
  throw new Error(`Missing background music file: ${bgMusicPath}`);
}

const mixFilter = [
  '[1:a]aresample=48000,asplit=3[first][second][third]',
  '[first][second]acrossfade=d=3:c1=qsin:c2=qsin[loop]',
  '[loop][third]acrossfade=d=3:c1=qsin:c2=qsin,atrim=duration=300,loudnorm=I=-28:TP=-5:LRA=7,aresample=48000,afade=in:d=2,afade=out:st=295:d=5[bed]',
  '[0:a]asplit[voice][trigger]',
  '[bed][trigger]sidechaincompress=threshold=0.035:ratio=3:attack=20:release=550[bg]',
  '[voice][bg]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.85:level=false:latency=true[mix]',
].join(';');

const finalMixPath = 'public/wifi8-demo/tutorial/kj-formosa-mix.m4a';
ffmpeg(
  '-i',
  voiceM4a,
  '-i',
  bgMusicPath,
  '-filter_complex',
  mixFilter,
  '-map',
  '[mix]',
  '-c:a',
  'aac',
  '-b:a',
  '256k',
  '-t',
  '300',
  finalMixPath,
);
console.log(`==> Final voice + lofi mix ready: ${finalMixPath}`);
