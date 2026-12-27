import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const tools = [
  {
    name: 'youtube_transcript',
    description: 'Retrieve the public transcript from a YouTube URL or video ID.',
    inputSchema: {
      type: 'object',
      properties: { urlOrId: { type: 'string', description: 'YouTube URL or 11-character video ID' }, language: { type: 'string', description: 'Preferred language code', default: 'en' } },
      required: ['urlOrId'],
      additionalProperties: false,
    },
  },
  {
    name: 'extract_video_frames',
    description: 'Extract one or more frames from a local video using ffmpeg.',
    inputSchema: {
      type: 'object',
      properties: {
        videoPath: { type: 'string' }, outputDir: { type: 'string' }, timestamps: { type: 'array', items: { type: 'number' } }, fps: { type: 'number' },
      },
      required: ['videoPath'],
      additionalProperties: false,
    },
  },
  {
    name: 'analyze_image',
    description: 'Use the configured vision-capable LLM to interpret an image frame.',
    inputSchema: {
      type: 'object',
      properties: { imagePath: { type: 'string' }, prompt: { type: 'string' } },
      required: ['imagePath', 'prompt'],
      additionalProperties: false,
    },
  },
];

function videoId(input) {
  const value = String(input).trim();
  const match = value.match(/(?:v=|\/embed\/|\/shorts\/|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match?.[1] || (/^[A-Za-z0-9_-]{11}$/.test(value) ? value : null);
}

async function youtubeTranscript(input, preferredLanguage = 'en') {
  const id = videoId(input);
  if (!id) throw new Error('Provide a valid YouTube URL or 11-character video ID.');
  const page = await fetch(`https://www.youtube.com/watch?v=${id}`, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20_000) });
  if (!page.ok) throw new Error(`YouTube returned HTTP ${page.status}.`);
  const html = await page.text();
  const match = html.match(/"captionTracks":\[(.*?)\]/s);
  if (!match) throw new Error('No public transcript tracks are available for this video.');
  const tracks = JSON.parse(`[${match[1].replace(/\\x22/g, '\"')}]`).map((track) => track);
  const exact = tracks.find((track) => track.languageCode === preferredLanguage);
  const track = exact || tracks.find((track) => track.languageCode?.startsWith(preferredLanguage)) || tracks[0];
  if (!track?.baseUrl) throw new Error('No usable transcript track was found.');
  const url = new URL(track.baseUrl);
  url.searchParams.set('fmt', 'json3');
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Transcript returned HTTP ${response.status}.`);
  const payload = await response.json();
  const segments = (payload.events || []).flatMap((event) => {
    const text = (event.segs || []).map((segment) => segment.utf8 || '').join('').trim();
    return text ? [{ startMs: event.tStartMs || 0, text }] : [];
  });
  return { videoId: id, language: track.languageCode, text: segments.map((segment) => segment.text).join(' ').replace(/\s+/g, ' ').trim(), segments };
}

function extractFrames(videoPath, outputDir, timestamps, fps) {
  const resolvedVideo = path.resolve(root, videoPath);
  if (!fs.existsSync(resolvedVideo)) throw new Error(`Video not found: ${resolvedVideo}`);
  const resolvedOutput = path.resolve(root, outputDir || path.join('output', 'mcp-frames', path.parse(resolvedVideo).name));
  fs.mkdirSync(resolvedOutput, { recursive: true });
  const files = [];
  if (timestamps?.length) {
    for (const [index, timestamp] of timestamps.entries()) {
      const file = path.join(resolvedOutput, `frame-${String(index + 1).padStart(4, '0')}-${timestamp}s.jpg`);
      const result = spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(timestamp), '-i', resolvedVideo, '-frames:v', '1', '-q:v', '2', file], { encoding: 'utf8' });
      if (result.status !== 0) throw new Error(result.stderr || `ffmpeg failed at ${timestamp}s`);
      files.push(file);
    }
  } else {
    const result = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', resolvedVideo, '-vf', `fps=${Number.isFinite(fps) && fps > 0 ? fps : 1}`, '-q:v', '2', path.join(resolvedOutput, 'frame-%04d.jpg')], { encoding: 'utf8' });
    if (result.status !== 0) throw new Error(result.stderr || 'ffmpeg frame extraction failed');
    files.push(...fs.readdirSync(resolvedOutput).filter((name) => /^frame-\d+\.jpg$/i.test(name)).map((name) => path.join(resolvedOutput, name)));
  }
  return { videoPath: resolvedVideo, outputDir: resolvedOutput, files };
}

async function analyzeImage(imagePath, prompt) {
  const resolved = path.resolve(root, imagePath);
  if (!fs.existsSync(resolved)) throw new Error(`Image not found: ${resolved}`);
  const baseUrl = process.env.GNAI_URL || 'https://gnai.intel.com/api/providers/openai/v1';
  const apiKey = process.env.GNAI_API_KEY || process.env.OPENAI_API_KEY;
  const model = process.env.GNAI_MODEL || process.env.GNAI_VISION_MODEL;
  if (!apiKey) throw new Error('GNAI_API_KEY or OPENAI_API_KEY is required for vision analysis.');
  if (!model) throw new Error('GNAI_MODEL or GNAI_VISION_MODEL is required for vision analysis.');
  const bytes = fs.readFileSync(resolved);
  const mime = resolved.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: [
      { type: 'text', text: prompt },
      { type: 'image_url', image_url: { url: `data:${mime};base64,${bytes.toString('base64')}` } },
    ] }], max_tokens: 1200 }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Vision API returned HTTP ${response.status}: ${await response.text()}`);
  const payload = await response.json();
  return { text: payload.choices?.[0]?.message?.content || '', model };
}

async function callTool(name, args) {
  if (name === 'youtube_transcript') return youtubeTranscript(args.urlOrId, args.language || 'en');
  if (name === 'extract_video_frames') return extractFrames(args.videoPath, args.outputDir, args.timestamps, args.fps);
  if (name === 'analyze_image') return analyzeImage(args.imagePath, args.prompt);
  throw new Error(`Unknown tool: ${name}`);
}

function result(id, payload) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result: payload }) + '\n');
}

function error(id, code, message) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n');
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  let request;
  try { request = JSON.parse(line); } catch { return error(null, -32700, 'Parse error'); }
  const { id, method, params } = request;
  try {
    if (method === 'initialize') return result(id, { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'remotion-video-tools', version: '1.0.0' } });
    if (method === 'notifications/initialized') return;
    if (method === 'tools/list') return result(id, { tools });
    if (method === 'tools/call') return result(id, { content: [{ type: 'text', text: JSON.stringify(await callTool(params?.name, params?.arguments || {}), null, 2) }] });
    return error(id, -32601, `Method not found: ${method}`);
  } catch (caught) { return error(id, -32000, caught instanceof Error ? caught.message : String(caught)); }
});
