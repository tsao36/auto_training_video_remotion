import { describe, expect, it } from 'vitest';
import {
  CHAT_MODEL_IDS,
  getGnaiModelApiUrl,
  getGnaiModelBaseUrl,
  getLlmModelEntry,
  LLM_MODEL_CATALOG,
} from './llmModelCatalog';

describe('LLM model catalog', () => {
  it('contains unique supplied model IDs and all capabilities', () => {
    const ids = LLM_MODEL_CATALOG.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(LLM_MODEL_CATALOG.map((entry) => entry.capability))).toEqual(
      new Set(['chat', 'decision', 'image', 'embedding'])
    );
    expect(LLM_MODEL_CATALOG).toHaveLength(39);
  });

  it('maps provider-specific API links and inference base URLs', () => {
    expect(getGnaiModelApiUrl('microsoft-decision-1.1')).toContain('/providers/typesafe/v1/systemone');
    expect(getGnaiModelApiUrl('claude-opus-5-5')).toContain('/chat/providers/anthropic');
    expect(getGnaiModelApiUrl('gpt-6-astra')).toContain('/chat/providers/openai');
    const configuredBase = 'https://gnai.intel.com/api/providers/openai/v1';
    expect(getGnaiModelBaseUrl('microsoft-decision-1.1', configuredBase)).toBe(configuredBase);
    expect(getGnaiModelBaseUrl('claude-opus-5-5', configuredBase)).toBe(configuredBase);
    expect(getGnaiModelBaseUrl('gpt-6-astra', configuredBase)).toBe(configuredBase);
  });

  it('exposes non-chat models as metadata but not chat-router candidates', () => {
    expect(CHAT_MODEL_IDS).not.toContain('microsoft-decision-1.1');
    expect(CHAT_MODEL_IDS).not.toContain('gpt-image-2');
    expect(CHAT_MODEL_IDS).not.toContain('text-embedding-3-large');
    expect(getLlmModelEntry('gpt-image-2')?.capability).toBe('image');
  });
});
