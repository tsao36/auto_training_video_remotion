import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { SceneReferenceImage, SceneSpec } from '../src/types/training';
import { validatePublicHttpUrl } from './sourceResearch';

const WIKIMEDIA_API_BASE = 'https://commons.wikimedia.org/w/api.php';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const REQUEST_TIMEOUT_MS = 10_000;
const MIN_RELEVANCE_SCORE = 5;

export interface OnlineImageCandidate {
  title: string;
  imageUrl: string;
  sourceUrl: string;
  mime: string;
  width: number;
  height: number;
  license?: string;
  attribution?: string;
  score: number;
  query: string;
}

const CJK_TECH_TERM_HINTS: Array<[RegExp, string]> = [
  [/四次握手|4[\s-]?way\s*handshake|eapol/i, 'EAPOL 4-way handshake diagram'],
  [/radius|認證伺服器|驗證伺服器/i, 'RADIUS EAPOL authentication diagram'],
  [/wpa3|sae/i, 'WPA3 SAE Wi-Fi handshake diagram'],
  [/wpa2|wpa/i, 'WPA2 802.11i handshake diagram'],
  [/封包|訊框|frame\s*format|header/i, '802.11 MAC frame format diagram'],
  [/狀態機|state\s*machine/i, 'protocol state machine diagram'],
  [/波束成形|beamforming/i, 'beamforming phased array antenna diagram'],
  [/ofdm|ofdma|副載波|頻譜/i, 'OFDM spectrum subcarrier diagram'],
  [/qam|星座圖|constellation/i, 'QAM constellation diagram'],
  [/mlo|多鏈路|wi-?fi\s*7/i, 'Wi-Fi 7 multi-link operation diagram'],
  [/rf|天線|鏈路預算|link\s*budget/i, 'RF link budget antenna diagram'],
  [/pcie|pci\s*express/i, 'PCI Express architecture diagram'],
  [/藍牙|bluetooth|ble/i, 'Bluetooth Low Energy protocol stack diagram'],
  [/wireshark|抓包|封包分析/i, 'Wireshark packet capture diagram'],
  [/tcp|tls|ssl/i, 'TCP TLS handshake sequence diagram'],
];

const DIAGRAM_KEYWORDS = [
  'diagram',
  'handshake',
  'sequence',
  'exchange',
  'protocol',
  'architecture',
  'flow',
  'chart',
  'frame',
  'packet',
  'spectrum',
  'constellation',
  'waveform',
  'state',
  'stack',
  'topology',
  'schematic',
  'block',
  'wifi',
  'wi-fi',
  '802.11',
  'eapol',
  'radius',
  'wpa',
  'ofdm',
  'qam',
  'mimo',
  'beamforming',
  'pcie',
  'bluetooth',
];

const EXCLUDED_TITLE_PATTERNS = [
  /logo/i,
  /icon/i,
  /flag/i,
  /portrait/i,
  /headshot/i,
  /building/i,
  /street/i,
  /person/i,
  /people/i,
  /selfie/i,
  /map of/i,
  /coat of arms/i,
  /seal of/i,
  /signature/i,
];

function stripHtml(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractAsciiTechnicalTokens(text: string): string[] {
  const matches = text.match(/\b[A-Za-z][A-Za-z0-9./-]{1,22}\b/g) || [];
  const stop = new Set([
    'the', 'and', 'for', 'with', 'from', 'into', 'this', 'that', 'are', 'was',
    'scene', 'step', 'mode', 'data', 'key', 'type', 'info', 'use', 'using',
    'how', 'why', 'what', 'when', 'where', 'debug', 'logic', 'auto', 'summary',
  ]);
  const tokens: string[] = [];
  const seen = new Set<string>();
  for (const m of matches) {
    const lower = m.toLowerCase();
    if (stop.has(lower) || seen.has(lower) || lower.length < 2) continue;
    seen.add(lower);
    tokens.push(m);
  }
  return tokens;
}

export function buildImageSearchQueries(topic: string, scene: Pick<SceneSpec, 'title' | 'subtitle' | 'script' | 'keyPoints'>): string[] {
  const combined = [scene.title, scene.subtitle, ...(scene.keyPoints || []), scene.script].filter(Boolean).join(' ');
  const queries: string[] = [];

  for (const [pattern, query] of CJK_TECH_TERM_HINTS) {
    if (pattern.test(combined)) {
      queries.push(query);
    }
  }

  const sceneTokens = extractAsciiTechnicalTokens(`${scene.title} ${scene.subtitle} ${(scene.keyPoints || []).join(' ')}`);
  const topicTokens = extractAsciiTechnicalTokens(topic);
  const merged = [...new Set([...sceneTokens, ...topicTokens])].slice(0, 4);
  if (merged.length > 0) {
    queries.push(`${merged.join(' ')} diagram`);
  }

  return [...new Set(queries)].slice(0, 2);
}

export function scoreWikimediaCandidate(
  candidate: { title: string; mime: string; width: number; height: number; description?: string },
  query: string,
  sceneContext: string
): number {
  const titleLower = candidate.title.toLowerCase();
  const descLower = (candidate.description || '').toLowerCase();
  const haystack = `${titleLower} ${descLower}`;

  if (EXCLUDED_TITLE_PATTERNS.some((re) => re.test(titleLower))) return -100;
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/i.test(candidate.mime)) return -100;
  if (candidate.width < 360 || candidate.height < 200) return -100;

  const aspect = candidate.width / Math.max(1, candidate.height);
  if (aspect < 0.65 || aspect > 2.8) return -50;

  let score = 0;

  // Prefer vector/PNG technical graphics
  if (candidate.mime === 'image/svg+xml') score += 3;
  if (candidate.mime === 'image/png') score += 2;

  // Match query tokens & technical context tokens
  const queryTokens = extractAsciiTechnicalTokens(`${query} ${sceneContext}`).map((t) => t.toLowerCase());
  const matchedTokens = new Set<string>();
  for (const token of queryTokens) {
    if (token.length < 3) continue;
    if (titleLower.includes(token)) {
      score += 3.5;
      matchedTokens.add(token);
    } else if (descLower.includes(token)) {
      score += 1.5;
      matchedTokens.add(token);
    }
  }

  // Must match at least one meaningful technical keyword
  if (matchedTokens.size === 0) return -20;

  // Bonus for diagram/figure keywords
  for (const kw of DIAGRAM_KEYWORDS) {
    if (haystack.includes(kw)) score += 1.2;
  }

  // Prefer crisp widescreen-friendly aspect ratio
  if (aspect >= 1.1 && aspect <= 2.1) score += 1.5;

  return Math.round(score * 10) / 10;
}

export async function searchWikimediaDiagramCandidates(
  query: string,
  sceneContext: string
): Promise<OnlineImageCandidate[]> {
  const url = new URL(WIKIMEDIA_API_BASE);
  url.searchParams.set('action', 'query');
  url.searchParams.set('generator', 'search');
  url.searchParams.set('gsrnamespace', '6'); // File namespace
  url.searchParams.set('gsrsearch', query);
  url.searchParams.set('gsrlimit', '8');
  url.searchParams.set('prop', 'imageinfo');
  url.searchParams.set('iiprop', 'url|size|mime|extmetadata');
  url.searchParams.set('iiurlwidth', '1280');
  url.searchParams.set('format', 'json');
  url.searchParams.set('origin', '*');

  const resp = await fetch(url.toString(), {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      'user-agent': 'RemotionTrainingStudio/1.0 (https://github.com/tsao36/auto_training_video_remotion)',
      accept: 'application/json',
    },
  });
  if (!resp.ok) {
    throw new Error(`Wikimedia API HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          imageinfo?: Array<{
            url?: string;
            thumburl?: string;
            descriptionurl?: string;
            mime?: string;
            width?: number;
            height?: number;
            thumbwidth?: number;
            thumbheight?: number;
            extmetadata?: Record<string, { value?: string }>;
          }>;
        }
      >;
    };
  };

  const pages = Object.values(data.query?.pages || {});
  const candidates: OnlineImageCandidate[] = [];

  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info) continue;
    const rawTitle = (page.title || '').replace(/^File:/i, '').trim();
    const mime = info.mime || '';
    // For SVG files, prefer Wikimedia's pre-rasterized 1280px PNG thumbnail so Remotion renders fonts identically.
    const downloadUrl = mime === 'image/svg+xml' ? (info.thumburl || info.url) : (info.thumburl || info.url);
    if (!downloadUrl) continue;

    const width = info.thumbwidth || info.width || 0;
    const height = info.thumbheight || info.height || 0;
    const desc = stripHtml(info.extmetadata?.ImageDescription?.value);
    const license = stripHtml(info.extmetadata?.LicenseShortName?.value) || 'Wikimedia Commons';
    const attribution = stripHtml(info.extmetadata?.Artist?.value || info.extmetadata?.Credit?.value).slice(0, 80);

    const score = scoreWikimediaCandidate({ title: rawTitle, mime, width, height, description: desc }, query, sceneContext);
    if (score < MIN_RELEVANCE_SCORE) continue;

    candidates.push({
      title: rawTitle.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' '),
      imageUrl: downloadUrl,
      sourceUrl: info.descriptionurl || downloadUrl,
      mime: mime === 'image/svg+xml' && info.thumburl ? 'image/png' : mime,
      width,
      height,
      license,
      attribution: attribution || 'Wikimedia Commons',
      score,
      query,
    });
  }

  return candidates.sort((a, b) => b.score - a.score);
}

function extensionFromMime(mime: string, url: string): string {
  if (/png/i.test(mime)) return '.png';
  if (/jpe?g/i.test(mime)) return '.jpg';
  if (/webp/i.test(mime)) return '.webp';
  if (/svg/i.test(mime)) return '.svg';
  const ext = path.extname(new URL(url).pathname).toLowerCase();
  if (['.png', '.jpg', '.jpeg', '.webp', '.svg'].includes(ext)) return ext;
  return '.png';
}

export async function downloadAndCacheReferenceImage(
  candidate: OnlineImageCandidate,
  referenceImagesDir: string
): Promise<SceneReferenceImage> {
  const safeUrl = validatePublicHttpUrl(candidate.imageUrl);
  fs.mkdirSync(referenceImagesDir, { recursive: true });

  const hash = crypto.createHash('sha256').update(safeUrl.href).digest('hex').slice(0, 16);
  const ext = extensionFromMime(candidate.mime, safeUrl.href);
  const fileName = `online-${hash}${ext}`;
  const fullPath = path.join(referenceImagesDir, fileName);

  if (!fs.existsSync(fullPath)) {
    const resp = await fetch(safeUrl.href, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        'user-agent': 'RemotionTrainingStudio/1.0 (https://github.com/tsao36/auto_training_video_remotion)',
      },
    });
    if (!resp.ok) throw new Error(`Image download HTTP ${resp.status}`);
    const contentType = resp.headers.get('content-type') || '';
    if (!/^image\//i.test(contentType)) {
      throw new Error(`Unsupported image content-type: ${contentType}`);
    }
    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > MAX_IMAGE_BYTES) {
      throw new Error(`Image size out of range (${buf.byteLength} bytes)`);
    }
    fs.writeFileSync(fullPath, buf);
  }

  return {
    localUrl: `/reference-images/${fileName}`,
    title: candidate.title.slice(0, 72),
    caption: candidate.title.slice(0, 72),
    sourceUrl: candidate.sourceUrl,
    license: candidate.license,
    attribution: candidate.attribution,
    query: candidate.query,
    sourceType: 'online-auto',
    width: candidate.width,
    height: candidate.height,
    backgroundTone: 'light',
  };
}

export interface EnrichScenesImagesResult {
  scenes: SceneSpec[];
  matchedScenes: Array<{
    sceneIndex: number;
    sceneId: string;
    title: string;
    imageTitle: string;
    localUrl: string;
    sourceUrl?: string;
    license?: string;
  }>;
  skippedCount: number;
  note: string;
}

export async function enrichScenesWithOnlineImages(params: {
  topic: string;
  scenes: SceneSpec[];
  referenceImagesDir: string;
  overwriteExisting?: boolean;
  maxMatchedScenes?: number;
}): Promise<EnrichScenesImagesResult> {
  const { topic, scenes, referenceImagesDir, overwriteExisting = false } = params;
  const maxMatchedScenes = params.maxMatchedScenes ?? scenes.length;
  const usedUrls = new Set<string>();
  for (const s of scenes) {
    if (s.diagramData?.referenceImage?.sourceUrl) usedUrls.add(s.diagramData.referenceImage.sourceUrl);
    if (s.diagramData?.referenceImage?.localUrl) usedUrls.add(s.diagramData.referenceImage.localUrl);
  }

  const matchedScenes: EnrichScenesImagesResult['matchedScenes'] = [];
  let skippedCount = 0;
  let networkFailed = false;
  let consecutiveNetworkErrors = 0;
  const nextScenes: SceneSpec[] = scenes.map((s) => ({ ...s }));

  for (let i = 0; i < nextScenes.length; i++) {
    if (matchedScenes.length >= maxMatchedScenes) break;
    if (consecutiveNetworkErrors >= 2) break;
    const scene = nextScenes[i];

    // Preserve PPTX slides, intro/outro heroes, physical metaphor scenes, and existing user images
    if (
      scene.template === 'pptx-slide' ||
      scene.template === 'title-hero' ||
      scene.template === 'summary-takeaways' ||
      Boolean(scene.diagramData?.metaphorScene) ||
      (!overwriteExisting && Boolean(scene.diagramData?.referenceImage?.localUrl))
    ) {
      skippedCount += 1;
      continue;
    }

    const queries = buildImageSearchQueries(topic, scene);
    if (queries.length === 0) {
      skippedCount += 1;
      continue;
    }

    const sceneContext = `${topic} ${scene.title} ${scene.subtitle} ${(scene.keyPoints || []).join(' ')} ${scene.script}`;
    let chosen: OnlineImageCandidate | undefined;

    for (const query of queries) {
      try {
        const candidates = await searchWikimediaDiagramCandidates(query, sceneContext);
        consecutiveNetworkErrors = 0;
        const unique = candidates.find(
          (c) => !usedUrls.has(c.sourceUrl) && !usedUrls.has(c.imageUrl)
        );
        if (unique) {
          chosen = unique;
          break;
        }
      } catch (err) {
        console.warn(`[online-images] Search failed for scene ${i + 1} (${query}):`, err instanceof Error ? err.message : err);
        networkFailed = true;
        consecutiveNetworkErrors += 1;
        break;
      }
    }

    if (!chosen) continue;

    try {
      const refImage = await downloadAndCacheReferenceImage(chosen, referenceImagesDir);
      usedUrls.add(chosen.sourceUrl);
      usedUrls.add(chosen.imageUrl);
      usedUrls.add(refImage.localUrl);
      nextScenes[i] = {
        ...scene,
        diagramData: {
          ...(scene.diagramData || {}),
          referenceImage: refImage,
        },
      };
      matchedScenes.push({
        sceneIndex: i,
        sceneId: scene.id,
        title: scene.title,
        imageTitle: refImage.title || chosen.title,
        localUrl: refImage.localUrl,
        sourceUrl: refImage.sourceUrl,
        license: refImage.license,
      });
    } catch (err) {
      console.warn(`[online-images] Download failed for scene ${i + 1}:`, err instanceof Error ? err.message : err);
    }
  }

  const note =
    matchedScenes.length > 0
      ? `線上圖表搜尋完成：已為 ${matchedScenes.length} 個場景自動下載並套用技術參考圖（Wikimedia Commons 開放授權）。`
      : networkFailed
      ? '無法連線至線上圖庫（可能處於離線或防火牆環境），已保留原有 Remotion 向量圖表。'
      : '線上圖表檢查完成：未找到比現有 Remotion 圖表更貼切的公開技術圖，已保留原圖表。';

  return {
    scenes: nextScenes,
    matchedScenes,
    skippedCount,
    note,
  };
}
