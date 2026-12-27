// Renders one inspection still per beat (shortly after its last sentence starts)
// for the Bluetooth Classic vs LE composition. Reuses one bundle + browser.
// Usage: node scripts/bt-stills.mjs [--lang zh|en] [visualFilter]
import fs from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';

const root = process.cwd();
const args = process.argv.slice(2);
const li = args.indexOf('--lang');
const LANG = li >= 0 ? args.splice(li, 2)[1] : 'zh';
const filter = args[0];
const id = `BluetoothClassicComparisonWithLowEnergyInAllAspsect${LANG === 'en' ? 'En' : ''}`;
const src = fs.readFileSync(path.join(root, `src/remotion/bluetooth/BluetoothClassicVsLE${LANG === 'en' ? 'En' : 'Zh'}.tsx`), 'utf8');
const outDir = path.join(root, `output/bt-stills-${LANG}`);
fs.mkdirSync(outDir, {recursive: true});

const targets = [];
const chapterRe = /<Sequence name="[^"]*" from=\{(\d+)\} durationInFrames=\{(\d+)\}>([\s\S]*?)<\/Sequence>/g;
let m;
while ((m = chapterRe.exec(src))) {
  const chFrom = Number(m[1]);
  const beatRe = /\{visual: "([^"]+)", from: (\d+), sentenceFrames: \[([^\]]*)\]\}/g;
  let b;
  while ((b = beatRe.exec(m[3]))) {
    const sf = b[3].split(',').map((x) => Number(x.trim()));
    const frame = chFrom + Number(b[2]) + sf[sf.length - 1] + 45;
    if (!filter || b[1].includes(filter)) targets.push({visual: b[1], frame});
  }
}

const serveUrl = await bundle({
  entryPoint: path.join(root, 'src/remotion/index.ts'),
  // Mirror remotion.config.ts (the bundler API does not read it).
  webpackOverride: (c) => ({...c, resolve: {...c.resolve, alias: {...c.resolve?.alias, '@': path.join(root, 'src')}}}),
});
const browser = await openBrowser('chrome', {chromiumOptions: {gl: 'angle'}});
const composition = await selectComposition({serveUrl, id, puppeteerInstance: browser});
for (const t of targets) {
  const output = path.join(outDir, `${String(t.frame).padStart(5, '0')}-${t.visual}.png`);
  await renderStill({composition, serveUrl, frame: t.frame, output, puppeteerInstance: browser, chromiumOptions: {gl: 'angle'}});
  console.log(output);
}
await browser.close({silent: true});
