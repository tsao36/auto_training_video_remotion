import { describe, expect, it, vi } from 'vitest';
import { generateImage } from './imageGeneration';

const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);

describe('generateImage', () => {
  it('sends an OpenAI-compatible transparent PNG request and decodes the response', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      data: [{ b64_json: png.toString('base64'), revised_prompt: 'A clean router illustration' }],
    }), { status: 200 }));

    const result = await generateImage({
      baseUrl: 'https://gnai.intel.com/api/providers/openai/v1/',
      apiKey: 'test-token',
      model: 'gpt-image-2',
      prompt: 'A clean router illustration',
      fetchImpl,
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      'https://gnai.intel.com/api/providers/openai/v1/images/generations',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
      })
    );
    const request = JSON.parse(String(fetchImpl.mock.calls[0][1]?.body));
    expect(request).toMatchObject({ model: 'gpt-image-2', size: '1024x1024', background: 'transparent', output_format: 'png' });
    expect(result.png).toEqual(png);
    expect(result.revisedPrompt).toBe('A clean router illustration');
  });

  it('rejects models outside the approved GNAI image model list', async () => {
    await expect(generateImage({
      baseUrl: 'https://gnai.intel.com/api/providers/openai/v1',
      apiKey: 'test-token',
      model: 'gpt-4.1' as never,
      prompt: 'router',
      fetchImpl: vi.fn<typeof fetch>(),
    })).rejects.toThrow('不支援的圖片生成模型');
  });

  it('supports an endpoint override and rejects non-PNG provider data', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      data: [{ b64_json: Buffer.from('not png').toString('base64') }],
    }), { status: 200 }));

    await expect(generateImage({
      baseUrl: 'https://gnai.intel.com/api/providers/openai/v1',
      endpointOverride: 'https://gnai.intel.com/custom/image-endpoint',
      apiKey: 'test-token',
      model: 'gpt-image-1.5',
      prompt: 'router',
      fetchImpl,
    })).rejects.toThrow('不是有效 PNG');
    expect(fetchImpl).toHaveBeenCalledWith('https://gnai.intel.com/custom/image-endpoint', expect.anything());
  });
});