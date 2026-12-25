import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { VoiceProfile } from '../src/types/training';
import {
  buildReferenceVideoAgentBrief,
  buildReferenceVideoHandoffPrompt,
  createDefaultReferenceVideoConfig,
  type ReferenceVideoPromptConfig,
} from '../src/utils/referenceVideoPrompt';

export interface ReferenceVideoHandoffResult {
  id: string;
  directory: string;
  briefPath: string;
  promptPath: string;
  prompt: string;
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'reference-video';
}

function workspacePath(rootDir: string, filePath: string): string {
  return path.relative(rootDir, filePath).replace(/\\/g, '/');
}

export function createReferenceVideoHandoff(input: unknown, rootDir: string): ReferenceVideoHandoffResult {
  const body = (input && typeof input === 'object' ? input : {}) as {
    config?: Partial<ReferenceVideoPromptConfig>;
    voiceProfiles?: VoiceProfile[];
  };
  if (!body.config || typeof body.config !== 'object') {
    throw new Error('A valid reference video configuration is required.');
  }

  const config: ReferenceVideoPromptConfig = {
    ...createDefaultReferenceVideoConfig(),
    ...body.config,
  };
  const hasReference = config.referenceSourceType === 'youtube'
    ? Boolean(config.referenceUrl.trim())
    : Boolean(config.referenceLocalPath.trim());
  const hasTopic = Boolean(config.title.trim() || config.topic.trim());
  const hasMarkdownScenes = config.contentSourceMode === 'markdown' && config.sceneDrafts.length > 0;
  const hasMarkdownContent = config.contentSourceMode === 'markdown' && Boolean(config.markdownContent.trim());
  if (!hasTopic && !hasMarkdownScenes && !hasMarkdownContent) {
    throw new Error('Enter a subject or import Markdown content before creating the agent handoff.');
  }
  if (config.contentSourceMode === 'markdown' && !hasMarkdownScenes) {
    throw new Error('Parse the Markdown into at least one scene before creating the agent handoff.');
  }
  if (config.referenceEnabled && !hasReference) {
    throw new Error('Choose a reference video or disable reference analysis.');
  }

  const voiceProfiles = Array.isArray(body.voiceProfiles) ? body.voiceProfiles : [];
  const brief = buildReferenceVideoAgentBrief(config, voiceProfiles);
  const slug = slugify(config.compositionId || config.title || config.topic);
  const id = `${slug}-${brief.generatedAt.replace(/[:.]/g, '-')}-${crypto.randomBytes(3).toString('hex')}`;
  const handoffDir = path.join(rootDir, 'output', 'agent-handoffs', id);
  fs.mkdirSync(handoffDir, { recursive: true });

  const briefFile = path.join(handoffDir, 'brief.json');
  const promptFile = path.join(handoffDir, 'agent-prompt.md');
  const relativeBriefPath = workspacePath(rootDir, briefFile);
  const prompt = buildReferenceVideoHandoffPrompt(
    relativeBriefPath,
    config.referenceEnabled,
    config.visualStyleMode === 'lemo-opuscar' ? config.lemoOpuscarStyle : undefined,
  );

  fs.writeFileSync(briefFile, JSON.stringify(brief, null, 2), 'utf8');
  fs.writeFileSync(promptFile, prompt, 'utf8');

  return {
    id,
    directory: workspacePath(rootDir, handoffDir),
    briefPath: relativeBriefPath,
    promptPath: workspacePath(rootDir, promptFile),
    prompt,
  };
}
