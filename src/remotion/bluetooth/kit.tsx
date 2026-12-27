import React, {createContext, useContext} from 'react';
import {Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT_FAMILY, MONO_FAMILY, useBtTheme, withAlpha} from './theme';

// Beat context: the frame each narration sentence starts at, relative to the beat.
// Diagrams reveal their parts with cue(n) so visuals land on the spoken words.
type BeatTiming = {sentenceFrames: number[]};
const BeatContext = createContext<BeatTiming>({sentenceFrames: [0]});
export const BeatProvider = BeatContext.Provider;

export const useCue = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {sentenceFrames} = useContext(BeatContext);
  return (sentence: number, delay = 0) => {
    const start = sentenceFrames[Math.min(sentence, sentenceFrames.length - 1)] ?? 0;
    if (sentence >= sentenceFrames.length) return 0;
    return spring({frame: frame - start - delay, fps, config: {damping: 200}, durationInFrames: 18});
  };
};

/** Fade + rise wrapper driven by a 0..1 progress value. */
export const Reveal: React.FC<{p: number; children: React.ReactNode; dy?: number; style?: React.CSSProperties}> = ({
  p,
  children,
  dy = 24,
  style,
}) => (
  <div style={{opacity: p, translate: `0px ${(1 - p) * dy}px`, ...style}}>{children}</div>
);

export const Panel: React.FC<{label: string; children: React.ReactNode; style?: React.CSSProperties}> = ({label, children, style}) => {
  const t = useBtTheme();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 200}, durationInFrames: 20});
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: t.surface,
        border: `1.5px solid ${t.border}`,
        borderRadius: 6,
        padding: '30px 40px',
        boxSizing: 'border-box',
        opacity: enter,
        translate: `${(1 - enter) * 40}px 0px`,
        fontFamily: FONT_FAMILY,
        color: t.ink,
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
        ...style,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
        <div style={{width: 10, height: 34, background: t.leColor, borderRadius: 2}} />
        <div style={{fontSize: 40, fontWeight: 700, letterSpacing: '0.01em'}}>{label}</div>
      </div>
      <div style={{position: 'relative', flex: 1}}>{children}</div>
    </div>
  );
};

export const TechPill: React.FC<{tech: 'classic' | 'le' | 'dual' | 'none'; children: React.ReactNode; size?: number}> = ({
  tech,
  children,
  size = 26,
}) => {
  const t = useBtTheme();
  const color = tech === 'classic' ? t.classicColor : tech === 'le' ? t.leColor : tech === 'dual' ? t.ink : t.muted;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: `${size * 0.2}px ${size * 0.6}px`,
        borderRadius: 999,
        border: `2px solid ${color}`,
        background: withAlpha(tech === 'dual' ? '#f3eadc' : tech === 'classic' ? t.classicColor : t.leColor, 0.12),
        color,
        fontSize: size,
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
};

export const Mono: React.FC<{children: React.ReactNode; color?: string; size?: number}> = ({children, color, size = 28}) => (
  <span style={{fontFamily: MONO_FAMILY, fontSize: size, color, fontWeight: 600}}>{children}</span>
);

export type BarDatum = {label: string; value: number; display: string; tech: 'classic' | 'le'; note?: string; cue: number};

/** Horizontal bar chart. Bars grow when their cue fires. Optional log scale for ranges spanning decades. */
export const BarChart: React.FC<{data: BarDatum[]; max: number; log?: boolean; min?: number; labelWidth?: number; barHeight?: number}> = ({
  data,
  max,
  log = false,
  min = 1,
  labelWidth = 260,
  barHeight = 46,
}) => {
  const t = useBtTheme();
  const cue = useCue();
  const scale = (v: number) => (log ? Math.log10(v / min) / Math.log10(max / min) : v / max);
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
      {data.map((d) => {
        const p = cue(d.cue);
        const color = d.tech === 'classic' ? t.classicColor : t.leColor;
        const frac = Math.max(0.01, scale(d.value));
        // Long bars carry their label inside so it never runs off the panel.
        const inside = frac > 0.62;
        return (
          <div key={d.label} style={{display: 'flex', alignItems: 'center', gap: 18, opacity: interpolate(p, [0, 0.3], [0.15, 1], {extrapolateRight: 'clamp'})}}>
            <div style={{width: labelWidth, fontSize: 28, fontWeight: 600, textAlign: 'right', color: t.ink}}>{d.label}</div>
            <div style={{flex: 1, position: 'relative', height: barHeight}}>
              <div style={{position: 'absolute', inset: 0, background: withAlpha('#f3eadc', 0.05), borderRadius: 3}} />
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${frac * 100 * p}%`,
                  background: `linear-gradient(90deg, ${withAlpha(color, 0.55)}, ${color})`,
                  borderRadius: 3,
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  ...(inside
                    ? {right: `calc(${(1 - frac * p) * 100}% + 14px)`}
                    : {left: `calc(${frac * 100 * p}% + 12px)`}),
                  top: 0,
                  bottom: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  fontSize: 28,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  color: inside ? '#0b0b0b' : color,
                  opacity: p,
                }}
              >
                {d.display}
                {d.note ? <span style={{fontSize: 24, fontWeight: 600, color: inside ? 'rgba(0,0,0,0.65)' : t.muted}}>{d.note}</span> : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** A labelled box used in block / stack diagrams. */
export const Block: React.FC<{
  children: React.ReactNode;
  tech?: 'classic' | 'le' | 'dual' | 'none';
  p?: number;
  style?: React.CSSProperties;
  size?: number;
}> = ({children, tech = 'none', p = 1, style, size = 28}) => {
  const t = useBtTheme();
  const color = tech === 'classic' ? t.classicColor : tech === 'le' ? t.leColor : tech === 'dual' ? t.ink : t.muted;
  return (
    <div
      style={{
        border: `2px solid ${withAlpha(color === t.muted ? '#f3eadc' : color, tech === 'none' ? 0.25 : 0.85)}`,
        background: withAlpha(tech === 'classic' ? t.classicColor : tech === 'le' ? t.leColor : '#f3eadc', tech === 'none' ? 0.04 : 0.12),
        borderRadius: 4,
        padding: '10px 16px',
        fontSize: size,
        fontWeight: 600,
        color: t.ink,
        textAlign: 'center',
        opacity: p,
        scale: `${interpolate(p, [0, 1], [0.94, 1])}`,
        boxSizing: 'border-box',
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const Note: React.FC<{children: React.ReactNode; p?: number; style?: React.CSSProperties}> = ({children, p = 1, style}) => {
  const t = useBtTheme();
  return (
    <div
      style={{
        borderLeft: `4px solid ${t.leColor}`,
        padding: '8px 18px',
        fontSize: 30,
        lineHeight: 1.35,
        color: t.ink,
        background: withAlpha(t.leColor, 0.07),
        opacity: p,
        translate: `0px ${(1 - p) * 16}px`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const ease = (frame: number, range: [number, number]) =>
  interpolate(frame, range, [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});

/** Deterministic pseudo-random for frame-driven hopping animations. */
export const prng = (n: number) => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
