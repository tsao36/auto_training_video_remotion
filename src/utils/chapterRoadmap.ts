export interface ChapterRoadmapItem {
  id?: string;
  title: string;
  icon?: string;
  visualNote?: string;
}

export type ChapterRoadmapEntry = string | ChapterRoadmapItem;

export function normalizeChapterRoadmap(
  entries: readonly ChapterRoadmapEntry[] | undefined,
  fallback: readonly string[] = []
): ChapterRoadmapItem[] {
  const source: readonly ChapterRoadmapEntry[] = entries?.length ? entries : fallback;
  return source
    .map((entry) => {
      if (typeof entry === 'string') {
        return entry.trim() ? { title: entry.trim() } : null;
      }
      if (!entry || typeof entry !== 'object') return null;
      const title = typeof entry.title === 'string' ? entry.title.trim() : '';
      if (!title) return null;
      return {
        id: typeof entry.id === 'string' ? entry.id : undefined,
        title,
        icon: typeof entry.icon === 'string' ? entry.icon : undefined,
        visualNote: typeof entry.visualNote === 'string' ? entry.visualNote : undefined,
      };
    })
    .filter((entry): entry is ChapterRoadmapItem => entry !== null);
}
