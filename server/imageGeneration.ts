import * as tls from 'node:tls';
import { isImageGenerationModel, ImageGenerationModel } from '../src/utils/imageGeneration';

const systemCaTls = tls as typeof tls & {
  getCACertificates?: (type: 'default' | 'system') => string[];
  setDefaultCACertificates?: (certificates: string[]) => void;
};

if (systemCaTls.getCACertificates && systemCaTls.setDefaultCACertificates) {
  systemCaTls.setDefaultCACertificates([
    ...systemCaTls.getCACertificates('default'),
    ...systemCaTls.getCACertificates('system'),
  ]);
}

interface GenerateImageOptions {
  baseUrl: string;
  apiKey: string;
  model: ImageGenerationModel;
  prompt: string;
  endpointOverride?: string;
  fetchImpl?: typeof fetch;
}

interface ImageGenerationResponse {
  data?: Array<{ b64_json?: string; revised_prompt?: string }>;
  error?: { message?: string };
}

export async function generateImage(options: GenerateImageOptions): Promise<{ png: Buffer; revisedPrompt?: string }> {
  if (!isImageGenerationModel(options.model)) throw new Error('不支援的圖片生成模型。');
  if (!options.apiKey.trim()) throw new Error('尚未設定 GNAI_TOKEN 或圖片生成 API key。');
  if (!options.prompt.trim() || options.prompt.length > 5000) throw new Error('圖片 prompt 必須為 1–5000 字。');

  const endpoint = options.endpointOverride?.trim()
    || `${options.baseUrl.replace(/\/+$/, '')}/images/generations`;
  const fetchImpl = options.fetchImpl || fetch;
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${options.apiKey.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: options.model,
      prompt: options.prompt.trim(),
      n: 1,
      size: '1024x1024',
      background: 'transparent',
      output_format: 'png',
    }),
  });

  const payload = await response.json() as ImageGenerationResponse;
  if (!response.ok) throw new Error(payload.error?.message || `圖片生成服務回應 HTTP ${response.status}`);
  const encoded = payload.data?.[0]?.b64_json;
  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('圖片生成服務未回傳有效的 base64 圖片。');
  const png = Buffer.from(encoded, 'base64');
  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (png.length < pngSignature.length || !png.subarray(0, pngSignature.length).equals(pngSignature)) {
    throw new Error('圖片生成服務回傳的內容不是有效 PNG。');
  }
  if (png.length > 25 * 1024 * 1024) throw new Error('生成圖片超過 25 MB 限制。');
  return { png, revisedPrompt: payload.data?.[0]?.revised_prompt };
}