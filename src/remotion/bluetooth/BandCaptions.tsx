import type {Caption} from '@remotion/captions';
import React from 'react';
import {Interactive, useCurrentFrame, useVideoConfig, type InteractivitySchema} from 'remotion';
import {FONT_FAMILY, useBtTheme} from './theme';

// Bottom-band captions (brief: captionPosition "bottom-band", captionFontSize 60).
// Adapted from Remotion's Basic Captions element: one sentence per caption page,
// font size comes from the composition's captionFontSize prop (40–80 px allowed).
// Deliberately renders no elapsed-time / progress / karaoke strip.
type BandCaptionsProps = {
  readonly captions: Caption[];
  readonly style?: React.CSSProperties;
};

const bandCaptionsSchema = {
  ...Interactive.captionsSchema,
} as const satisfies InteractivitySchema;

// CJK text has no spaces, so the browser may wrap mid-word. For captions that need
// two lines, break at the clause punctuation closest to the middle instead.
const breakAtClause = (text: string, perLine: number) => {
  const visualLen = (s: string) => [...s].reduce((n, ch) => n + (/[\u2e80-\uffff]/.test(ch) ? 1 : 0.55), 0);
  if (visualLen(text) <= perLine) return text;
  const mid = text.length / 2;
  let best = -1;
  for (let i = 0; i < text.length - 1; i++) {
    if ('，、；：'.includes(text[i]) && visualLen(text.slice(0, i + 1)) <= perLine && visualLen(text.slice(i + 1)) <= perLine) {
      if (best < 0 || Math.abs(i - mid) < Math.abs(best - mid)) best = i;
    }
  }
  return best < 0 ? text : `${text.slice(0, best + 1)}\n${text.slice(best + 1)}`;
};

const BandCaptionsContent: React.FC<BandCaptionsProps> = ({captions, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = useBtTheme();
  const nowMs = (frame / fps) * 1000;
  const current = captions.find((c) => nowMs >= c.startMs && nowMs < c.endMs);
  const fontSize = Math.min(80, Math.max(40, t.captionFontSize));
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 214,
        background: 'rgba(7,7,7,0.88)',
        borderTop: `2px solid ${t.border}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      {current ? (
        <div
          style={{
            width: 1720,
            color: t.ink,
            fontFamily: FONT_FAMILY,
            fontSize,
            fontWeight: 600,
            lineHeight: 1.22,
            textAlign: 'center',
            textWrap: 'balance',
            whiteSpace: 'pre-wrap',
          }}
        >
          {breakAtClause(current.text.trim(), Math.floor(1720 / fontSize))}
        </div>
      ) : null}
    </div>
  );
};

export const BandCaptions = Interactive.create({
  Component: BandCaptionsContent,
  componentName: '<BandCaptions>',
  schema: bandCaptionsSchema,
});
