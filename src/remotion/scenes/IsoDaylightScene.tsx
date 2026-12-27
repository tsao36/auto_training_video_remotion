import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { DEFAULT_VIDEO_CAPTION_STYLE, DOMAIN_META, SceneSpec, VideoCaptionStyle } from '../../types/training';
import { getActiveCaption } from '../../utils/captions';
import { getVideoTheme } from '../../utils/videoThemes';

/**
 * Light isometric explainer: pale studio backdrop, colored isometric blocks with leader-line
 * labels, white cards and a centered caption card. Art is original and drawn in code.
 */
const NAVY = '#12224a';
const BLOCK_COLORS = [
  { top: '#5b8bf0', left: '#3b6fe0', right: '#2c57b8' },
  { top: '#f6924f', left: '#e8752e', right: '#c25d1c' },
  { top: '#4fd3a0', left: '#2fbf84', right: '#229468' },
  { top: '#9a85ee', left: '#7b62dc', right: '#5e48b5' },
];
const CARD: React.CSSProperties = {
  background: '#ffffff',
  border: '1px solid #dce5f2',
  borderRadius: 18,
  boxShadow: '0 12px 30px rgba(38, 66, 120, .14)',
  color: NAVY,
};

export function isoDaylightItems(scene: SceneSpec): string[] {
  const candidates = [
    scene.diagramData?.nodes?.map((node) => node.label),
    scene.illustratedBoard?.props.map((prop) => prop.label),
    scene.keyPoints,
  ];
  const items = candidates.find((list) => list?.some((item) => item?.trim())) ?? [scene.title];
  return items.map((item) => item?.trim()).filter((item): item is string => Boolean(item)).slice(0, 4);
}

function highlight(text: string, terms: readonly string[], color: string): React.ReactNode {
  const escaped = terms.filter(Boolean).map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // Fall back to product names, acronyms and measurements when no glossary term matches.
  const pattern = new RegExp(`(${[...escaped, '[A-Za-z][A-Za-z-]*[ -]?\\d+[A-Za-z]*', '\\d+(?:\\.\\d+)? ?[A-Za-z]+', '\\b[A-Z]{2,}\\b'].join('|')})`, 'g');
  return text.split(pattern).map((part, index) => (index % 2 ? <span key={index} style={{ color }}>{part}</span> : part));
}

const Block: React.FC<{ x: number; y: number; colors: (typeof BLOCK_COLORS)[number]; lift: number }> = ({ x, y, colors, lift }) => (
  <g>
    <polygon points={`${x - 118},${y + 92} ${x},${y + 33} ${x + 118},${y + 92} ${x},${y + 151}`} fill="#8aa0c4" opacity={0.18} />
    <g transform={`translate(${x} ${y - lift})`}>
      <polygon points="-92,0 0,46 0,132 -92,86" fill={colors.left} />
      <polygon points="92,0 0,46 0,132 92,86" fill={colors.right} />
      <polygon points="0,-46 92,0 0,46 -92,0" fill={colors.top} />
      <polygon points="0,-28 56,0 0,28 -56,0" fill="none" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={3} />
    </g>
  </g>
);

export const IsoDaylightScene: React.FC<{
  scene: SceneSpec;
  projectTitle: string;
  duration: number;
  captionStyle?: Partial<VideoCaptionStyle>;
  technicalTermsWhitelist?: string[];
}> = ({ scene, projectTitle, duration, captionStyle, technicalTermsWhitelist = [] }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const theme = getVideoTheme('iso-daylight');
  const accent = theme.accentColor;
  const items = isoDaylightItems(scene);
  const progress = Math.min(1, frame / Math.max(1, duration * fps));
  const activeIndex = Math.min(items.length - 1, Math.floor(progress * items.length));
  const currentMs = (frame / fps) * 1000;
  const caption = scene.beats?.length
    ? scene.captions?.filter((cue) => cue.startMs <= currentMs && cue.endMs > currentMs).at(-1)
    : getActiveCaption(scene.captions || [], currentMs);
  const captionText = caption?.text.trim() ?? '';
  const captionSize = Math.min(80, Math.max(40, captionStyle?.fontSize ?? DEFAULT_VIDEO_CAPTION_STYLE.fontSize));
  const enter = (delay: number) => spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 17, stiffness: 140, mass: 0.7 } });
  const spacing = items.length > 1 ? Math.min(430, 1290 / (items.length - 1)) : 0;
  const position = (index: number) => ({
    x: 960 + (index - (items.length - 1) / 2) * spacing,
    y: 560 + (index - (items.length - 1) / 2) * 36,
  });
  const labelWidth = items.length > 3 ? 390 : 420;

  return (
    <AbsoluteFill style={{ background: theme.backgroundImage, backgroundColor: theme.backgroundColor, color: NAVY, fontFamily: theme.titleFontFamily }}>
      <svg width="100%" height="100%" viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }}>
        <polygon points="960,420 1840,640 960,830 80,640" fill="#e7eef9" />
        <polygon points="80,640 960,830 960,858 80,668" fill="#cfdaec" />
        <polygon points="1840,640 960,830 960,858 1840,668" fill="#c2cfe5" />
        {items.length > 1 && (
          <polyline
            points={items.map((_, index) => `${position(index).x},${position(index).y + 92}`).join(' ')}
            fill="none"
            stroke={accent}
            strokeWidth={5}
            strokeDasharray="14 14"
            strokeDashoffset={-frame * 1.4}
            opacity={0.7}
          />
        )}
        {items.map((item, index) => {
          const { x, y } = position(index);
          const shown = enter(8 + index * 9);
          const active = index === activeIndex;
          return (
            <g key={`${item}-${index}`} opacity={shown}>
              {active && [0, 1].map((ring) => {
                const wave = ((frame + ring * 30) % 60) / 60;
                return <ellipse key={ring} cx={x} cy={y + 30} rx={110 + wave * 80} ry={55 + wave * 40} fill="none" stroke="#3b6fe0" strokeWidth={3} opacity={(1 - wave) * 0.45} />;
              })}
              <Block x={x} y={y + (1 - shown) * -70} colors={BLOCK_COLORS[index % BLOCK_COLORS.length]} lift={active ? 18 : 0} />
              <line x1={x} y1={y - (active ? 18 : 0)} x2={x} y2={index % 2 ? 462 : 388} stroke={NAVY} strokeWidth={2} />
              <circle cx={x} cy={y - (active ? 18 : 0)} r={7} fill="#fff" stroke={NAVY} strokeWidth={2} />
            </g>
          );
        })}
      </svg>

      <div style={{ position: 'absolute', left: 64, top: 40, display: 'flex', alignItems: 'center', gap: 14, fontSize: 28, fontWeight: 800 }}>
        <span style={{ width: 26, height: 26, borderRadius: 7, background: accent, boxShadow: '9px 9px 0 #3b6fe0' }} />
        <span style={{ marginLeft: 9 }}>{projectTitle}</span>
      </div>
      <div style={{ ...CARD, position: 'absolute', right: 64, top: 36, borderRadius: 999, padding: '8px 24px', fontSize: 24, fontWeight: 700 }}>
        {scene.chapterTitle || DOMAIN_META[scene.domain].badge}
      </div>

      <div style={{ position: 'absolute', left: 160, right: 160, top: 108, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
        <div style={{ ...CARD, display: 'flex', alignItems: 'center', gap: 18, padding: '12px 32px', fontSize: scene.title.length > 34 ? 38 : 48, fontWeight: 800, opacity: enter(0), transform: `translateY(${interpolate(enter(0), [0, 1], [-22, 0])}px)` }}>
          <span style={{ width: 8, alignSelf: 'stretch', borderRadius: 4, background: accent }} />
          {scene.title}
        </div>
        {scene.subtitle && (
          <div style={{ ...CARD, borderLeft: '6px solid #3b6fe0', padding: '8px 24px', fontSize: 26, fontWeight: 600, maxWidth: 1300, opacity: enter(5) }}>
            {scene.subtitle}
          </div>
        )}
      </div>

      {items.map((item, index) => (
        <div
          key={`${item}-label-${index}`}
          style={{
            position: 'absolute',
            left: position(index).x - labelWidth / 2,
            width: labelWidth,
            bottom: 1080 - (index % 2 ? 462 : 388),
            display: 'flex',
            justifyContent: 'center',
            opacity: enter(12 + index * 9),
          }}
        >
          <div style={{ ...CARD, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px', fontSize: 27, fontWeight: 700, lineHeight: 1.3, borderColor: index === activeIndex ? accent : '#dce5f2', borderWidth: 2 }}>
            <span style={{ flexShrink: 0, width: 14, height: 14, borderRadius: '50%', background: BLOCK_COLORS[index % BLOCK_COLORS.length].left }} />
            <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{item}</span>
          </div>
        </div>
      ))}

      {scene.animation.showSubtitles && captionText && (
        <div style={{ position: 'absolute', left: 80, right: 80, bottom: 44, display: 'flex', justifyContent: 'center' }}>
          <div style={{ ...CARD, padding: '14px 40px', maxWidth: 1600, textAlign: 'center', fontSize: captionSize, fontWeight: 800, lineHeight: 1.3 }}>
            {highlight(captionText, technicalTermsWhitelist, accent)}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
