import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createDefaultReferenceVideoConfig } from '../src/utils/referenceVideoPrompt';
import { createReferenceVideoHandoff } from './referenceVideoHandoff';

const tempRoots: string[] = [];

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

describe('referenceVideoHandoff', () => {
  it('persists an authoritative brief and a prompt that points to it', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'reference-handoff-'));
    tempRoots.push(root);
    const result = createReferenceVideoHandoff({
      config: {
        ...createDefaultReferenceVideoConfig(),
        referenceUrl: 'https://youtu.be/uMhdcq2rqUU',
        title: 'Wi-Fi 8 Overview',
        topic: 'Explain NPCA behavior',
      },
    }, root);

    expect(fs.existsSync(path.join(root, result.briefPath))).toBe(true);
    expect(fs.existsSync(path.join(root, result.promptPath))).toBe(true);
    const brief = JSON.parse(fs.readFileSync(path.join(root, result.briefPath), 'utf8')) as {
      formatVersion: number;
      config: { title: string };
    };
    expect(brief.formatVersion).toBe(1);
    expect(brief.config.title).toBe('Wi-Fi 8 Overview');
    expect(result.prompt).toContain(`\`${result.briefPath}\``);
  });

  it('allows a subject without a reference and validates enabled references', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'reference-handoff-'));
    tempRoots.push(root);
    expect(() => createReferenceVideoHandoff({
      config: {
        ...createDefaultReferenceVideoConfig(),
        title: '',
        topic: '',
      },
    }, root)).toThrow('Enter a subject or import Markdown');
    expect(() => createReferenceVideoHandoff({
      config: {
        ...createDefaultReferenceVideoConfig(),
        title: 'Reference enabled',
        referenceEnabled: true,
      },
    }, root)).toThrow('Choose a reference video');
  });

  it('requires Markdown to contain parsed scenes', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'reference-handoff-'));
    tempRoots.push(root);
    expect(() => createReferenceVideoHandoff({
      config: {
        ...createDefaultReferenceVideoConfig(),
        contentSourceMode: 'markdown',
        markdownContent: '# A title without scenes',
      },
    }, root)).toThrow('Parse the Markdown into at least one scene');
  });
});
