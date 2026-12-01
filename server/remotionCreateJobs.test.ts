import { describe, expect, it } from 'vitest';
import { normalizeRemotionCreateBrief } from './remotionCreateJobs';

describe('normalizeRemotionCreateBrief', () => {
  it('forces the permanent caption rules', () => {
    const brief = normalizeRemotionCreateBrief({
      title: 'Network demo',
      prompt: 'Create a three-scene network explainer.',
      durationSeconds: 30,
      width: 1920,
      height: 1080,
      fps: 30,
      narration: 'tts',
      style: 'technical documentary',
      caption: { enabled: true, fontSize: 24, progressLine: true },
    });

    expect(brief.caption.fontSize).toBe(60);
    expect(brief.caption.progressLine).toBe(false);
  });

  it('rejects invalid durations and empty prompts', () => {
    expect(() => normalizeRemotionCreateBrief({
      title: 'Invalid',
      prompt: ' ',
      durationSeconds: 0,
      width: 100,
      height: 100,
      fps: 1,
    })).toThrow(/brief|prompt|duration|dimensions|frame rate/i);
  });
});
