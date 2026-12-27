// Renders a fixed set of 3D frames so lighting/export changes can be compared.
// Usage: node scripts/3d-quality-stills.mjs <label>   ->  output/3d-quality/<label>/*.png
import fs from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';

const root = process.cwd();
const outDir = path.join(root, 'output/3d-quality', process.argv[2] ?? 'current');
fs.mkdirSync(outDir, {recursive: true});

const btSource = fs.readFileSync(path.join(root, 'src/remotion/bluetooth/BluetoothClassicVsLEZh.tsx'), 'utf8');
const btTargets = ['title-hero', 'dual-mode-arch', 'topology', 'classic-power-modes'].map((visual) => {
  const chapters = btSource.matchAll(/<Sequence name="[^"]*" from=\{(\d+)\} durationInFrames=\{\d+\}>([\s\S]*?)<\/Sequence>/g);
  for (const [, chapterFrom, body] of chapters) {
    const beat = body.match(new RegExp(`\\{visual: "${visual}", from: (\\d+), sentenceFrames: \\[([^\\]]*)\\]\\}`));
    if (beat) {
      const last = Number(beat[2].split(',').at(-1));
      return {name: visual, frame: Number(chapterFrom) + Number(beat[1]) + last + 45};
    }
  }
  throw new Error(`Beat not found: ${visual}`);
});

const wifiProps = {
  projectTitle: '3D quality check',
  audioBaseUrl: '',
  scene3dMode: 'blender-models',
  scenes: [{
    id: 'wifi-3d', title: 'Wi-Fi link', subtitle: 'AP and PC', script: 'The access point talks to the laptop.',
    keyPoints: ['Router', 'Laptop'], durationSeconds: 6, domain: 'wifi', visualType: 'diagram', tts: {status: 'idle'}, animation: {},
    diagramData: {modelScene: {preset: 'wifi-ap-pc'}},
  }],
};

const serveUrl = await bundle({
  entryPoint: path.join(root, 'src/remotion/index.ts'),
  webpackOverride: (c) => ({...c, resolve: {...c.resolve, alias: {...c.resolve?.alias, '@': path.join(root, 'src')}}}),
});
const chromiumOptions = {gl: 'angle'};
const browser = await openBrowser('chrome', {chromiumOptions});

const render = async (id, frame, name, inputProps = {}) => {
  const composition = await selectComposition({serveUrl, id, inputProps, puppeteerInstance: browser, chromiumOptions});
  const output = path.join(outDir, `${name}.png`);
  await renderStill({composition, serveUrl, frame, output, inputProps, puppeteerInstance: browser, chromiumOptions});
  console.log(output);
};

for (const t of btTargets) await render('BluetoothClassicComparisonWithLowEnergyInAllAspsect', t.frame, t.name);
await render('TechTrainingVideo', 90, 'wifi-stage', wifiProps);
await browser.close({silent: true});
