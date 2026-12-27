import { describe, expect, it } from 'vitest';
import {
  VIDEO_THEMES,
  getVideoTheme,
  inferVideoThemeFromContext,
  isVideoThemeId,
} from './videoThemes';

describe('video themes', () => {
  it('registers selectable themes for lookup and rendering', () => {
    expect(VIDEO_THEMES.map((theme) => theme.id)).toEqual(['amber-explainer', 'blueprint', 'chalkboard', 'swiss-motion', 'neon-tubes', 'iso-daylight']);
    expect(isVideoThemeId('amber-explainer')).toBe(true);
    expect(isVideoThemeId('blueprint')).toBe(true);
    expect(isVideoThemeId('signal-grid')).toBe(false);
    expect(VIDEO_THEMES.find((theme) => theme.id === 'amber-explainer')).toMatchObject({
      motion: 'editorial-beats',
      layout: 'explainer-canvas',
      accentColor: '#ffad42',
    });
    expect(getVideoTheme('amber-explainer').name).toBe('琥珀動態解說');
    expect(getVideoTheme('blueprint').backgroundColor).toBe('#102f4c');
  });

  it('infers amber explainer for long-form AI knowledge topics', () => {
    expect(inferVideoThemeFromContext('從零搞懂 RAG 知識庫').videoTheme).toBe('amber-explainer');
    expect(inferVideoThemeFromContext('Claude Code agentic workflow').videoTheme).toBe('amber-explainer');
  });
});
