import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd());
const cues = JSON.parse(fs.readFileSync(path.join(root, 'src/remotion/npca-cues.json'), 'utf8'));
const tutorialDir = path.join(root, 'public/wifi8-demo/tutorial');

for (let chapter = 0; chapter < cues.length; chapter++) {
  const text = cues[chapter].map((cue) => cue.text).join(' ');
  const response = await fetch('http://127.0.0.1:3001/api/tts/synthesize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sceneId: `npca-chapter-${chapter}-tsao-moss`,
      text,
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
      customVoice: { profileId: '212ad38f862e2ab0', provider: 'moss-tts' },
    }),
  });

  if (!response.ok) throw new Error(`Chapter ${chapter}: HTTP ${response.status}: ${await response.text()}`);
  const result = await response.json();
  if (!result.ok || !result.audioUrl) throw new Error(`Chapter ${chapter}: ${result.note || 'synthesis failed'}`);
  const source = path.join(root, 'public', result.audioUrl.replace(/^\//, ''));
  const target = path.join(tutorialDir, `${chapter}.wav`);
  fs.copyFileSync(source, target);
  console.log(`Chapter ${chapter}: ${result.mode || 'ok'} ${result.durationSec}s ${target}`);
}
