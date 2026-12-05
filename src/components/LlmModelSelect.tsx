import React from 'react';
import { ExternalLink } from 'lucide-react';
import {
  getGnaiModelApiUrl,
  getLlmModelEntry,
  LLM_MODEL_CATALOG,
  type LlmModelCapability,
} from '../utils/llmModelCatalog';

interface LlmModelSelectProps {
  id: string;
  value: string;
  onChange: (model: string, baseUrl?: string) => void;
}

const CAPABILITY_LABELS: Record<LlmModelCapability, string> = {
  chat: '文字／推理模型',
  decision: '決策模型',
  image: '圖片模型',
  embedding: 'Embedding 模型',
};

const CAPABILITY_ORDER: LlmModelCapability[] = ['chat', 'decision', 'image', 'embedding'];

export const LlmModelSelect: React.FC<LlmModelSelectProps> = ({ id, value, onChange }) => {
  const selected = getLlmModelEntry(value);
  const listId = `${id}-catalog`;
  return (
    <div className="space-y-1.5">
      <input
        id={id}
        type="text"
        list={listId}
        value={value}
        onChange={(event) => {
          const entry = getLlmModelEntry(event.target.value);
          onChange(event.target.value, entry?.baseUrl);
        }}
        placeholder="選擇目錄模型或輸入自訂模型"
        autoComplete="off"
        className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white"
      />
      <datalist id={listId}>
        {CAPABILITY_ORDER.flatMap((capability) =>
          LLM_MODEL_CATALOG.filter((entry) => entry.capability === capability).map((entry) => (
            <option key={`${entry.capability}-${entry.id}`} value={entry.id}>
              {CAPABILITY_LABELS[entry.capability]} / {entry.family}
            </option>
          ))
        )}
      </datalist>
      <a
        href={getGnaiModelApiUrl(value)}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-[10px] text-cyan-300 hover:text-cyan-200"
      >
        <ExternalLink className="h-3 w-3" />
        {selected?.apiPath || '/chat/providers/openai'}
      </a>
    </div>
  );
};
