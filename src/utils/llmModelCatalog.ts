export type LlmModelCapability = 'chat' | 'decision' | 'image' | 'embedding';

export interface LlmModelCatalogEntry {
  id: string;
  family: string;
  capability: LlmModelCapability;
  apiPath: string;
  baseUrl?: string;
}

const OPENAI_CHAT_BASE = 'https://gnai.intel.com/api/providers/openai/v1';

const defineModels = (
  family: string,
  capability: LlmModelCapability,
  apiPath: string,
  ids: string[],
  baseUrl?: string
): LlmModelCatalogEntry[] => ids.map((id) => ({ id, family, capability, apiPath, baseUrl }));

export const LLM_MODEL_CATALOG: LlmModelCatalogEntry[] = [
  ...defineModels('openai', 'image', '/providers/openai', ['gpt-image-2', 'gpt-image-2.5-sunburst', 'gpt-image-1.5']),
  ...defineModels('systemone', 'decision', '/providers/typesafe/v1/systemone', ['microsoft-decision-1', 'microsoft-decision-1.1']),
  ...defineModels('openai', 'chat', '/chat/providers/openai', [
    'gpt-5-nano', 'gpt-6-luna', 'gpt-5.6-luna', 'gpt-5.4-nano', 'gpt-5-mini', 'gpt-5.4-mini',
    'gpt-6.1-terra', 'gpt-5.1', 'gpt-5.1-codex', 'gpt-5.1-codex-max', 'gpt-6-sol', 'gpt-6.1-sol',
    'gpt-6.2-sol', 'gpt-5.6-terra', 'gpt-5.2', 'gpt-5.2-codex', 'gpt-5.3-codex', 'gpt-5.4',
    'gpt-5.6-sol', 'gpt-5.5', 'gpt-6.2-astra', 'gpt-6-astra',
  ], OPENAI_CHAT_BASE),
  ...defineModels('deepseek', 'chat', '/chat/providers/openai', [
    'deepseek-v4-flash', 'deepseek-v4-flash-0731', 'deepseek-v4.1-flash-1017', 'deepseek-v4-pro',
  ], OPENAI_CHAT_BASE),
  ...defineModels('xai', 'chat', '/chat/providers/openai', ['grok-4.6'], OPENAI_CHAT_BASE),
  ...defineModels('anthropic', 'chat', '/chat/providers/anthropic', [
    'claude-haiku-5-5', 'claude-4-5-haiku', 'claude-5-sonnet', 'claude-sonnet-5-5',
    'claude-4-6-sonnet', 'claude-opus-5-5',
  ]),
  ...defineModels('openai', 'embedding', '/providers/openai', ['text-embedding-3-large']),
];

export const CHAT_MODEL_IDS = LLM_MODEL_CATALOG
  .filter((entry) => entry.capability === 'chat')
  .map((entry) => entry.id);

export function getLlmModelEntry(model?: string): LlmModelCatalogEntry | undefined {
  return LLM_MODEL_CATALOG.find((entry) => entry.id === model?.trim());
}

export function getGnaiModelBaseUrl(_model?: string, fallback?: string): string {
  return fallback || OPENAI_CHAT_BASE;
}

export function getGnaiModelApiUrl(model?: string): string {
  const path = getLlmModelEntry(model)?.apiPath;
  return `https://gnai.intel.com${path || '/chat/providers/openai'}`;
}
