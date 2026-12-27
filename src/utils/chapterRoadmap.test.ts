import { describe, expect, it } from 'vitest';
import { normalizeChapterRoadmap } from './chapterRoadmap';

describe('normalizeChapterRoadmap', () => {
  it('supports legacy strings and rich generated chapter objects', () => {
    expect(normalizeChapterRoadmap([
      'Legacy chapter',
      { id: 'chap-1', title: 'Discover networks', icon: 'search', visualNote: 'Magnifying glass' },
    ])).toEqual([
      { title: 'Legacy chapter' },
      { id: 'chap-1', title: 'Discover networks', icon: 'search', visualNote: 'Magnifying glass' },
    ]);
  });

  it('falls back and drops malformed entries', () => {
    expect(normalizeChapterRoadmap(undefined, ['Fallback'])).toEqual([{ title: 'Fallback' }]);
    expect(normalizeChapterRoadmap([{ title: '' } as never])).toEqual([]);
  });
});
