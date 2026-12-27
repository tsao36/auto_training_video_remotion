import React, {useMemo} from 'react';
import {AbsoluteFill, Easing, Interactive, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig, type InteractivitySchema} from 'remotion';
import {BeatProvider} from './kit';
import {Stage3D, type StageSegment} from './Stage3D';
import {FONT_FAMILY, MONO_FAMILY, useBtTheme, withAlpha} from './theme';
import {VISUALS} from './visuals';

export type BeatSpec = {
  /** Key into VISUALS. */
  readonly visual: string;
  /** Beat start, in frames relative to the chapter. */
  readonly from: number;
  /** Sentence starts, in frames relative to the beat. */
  readonly sentenceFrames: number[];
};

type BtChapterProps = {
  readonly kicker: string;
  readonly heading: string;
  readonly chapterNumber: number;
  readonly beats: BeatSpec[];
  /** Total chapter length in frames (beats run until the next beat / chapter end). */
  readonly chapterFrames: number;
};

const HEADER_H = 128;
const STAGE_TOP = HEADER_H;
const STAGE_H = 1080 - HEADER_H - 214;

const BeatFrame: React.FC<{durationInFrames: number; children: React.ReactNode}> = ({durationInFrames, children}) => {
  const frame = useCurrentFrame();
  const out = interpolate(frame, [durationInFrames - 10, durationInFrames], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return <AbsoluteFill style={{opacity: out}}>{children}</AbsoluteFill>;
};

const ChapterCard: React.FC<{num: number; kicker: string; heading: string; until: number}> = ({num, kicker, heading, until}) => {
  const t = useBtTheme();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 200}, durationInFrames: 24});
  const exit = interpolate(frame, [until - 12, until], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        background: withAlpha(t.background, 0.78 * exit),
        opacity: exit,
        fontFamily: FONT_FAMILY,
        color: t.ink,
      }}
    >
      <div style={{fontFamily: MONO_FAMILY, fontSize: 150, fontWeight: 800, color: t.leColor, opacity: enter, translate: `0px ${(1 - enter) * 40}px`}}>
        {String(num).padStart(2, '0')}
      </div>
      <div style={{fontSize: 92, fontWeight: 800, marginTop: 6, opacity: enter, translate: `0px ${(1 - enter) * 60}px`}}>{heading}</div>
      <div style={{fontSize: 40, color: t.muted, marginTop: 18, opacity: enter}}>{kicker}</div>
    </AbsoluteFill>
  );
};

const BtChapterInner: React.FC<BtChapterProps> = ({kicker, heading, chapterNumber, beats, chapterFrames}) => {
  const t = useBtTheme();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const segments = useMemo<StageSegment[]>(() => {
    const out: StageSegment[] = [];
    beats.forEach((beat, i) => {
      const stage = VISUALS[beat.visual]?.stage ?? 'hero';
      const from = i === 0 ? 0 : beat.from;
      const end = i < beats.length - 1 ? beats[i + 1].from : chapterFrames;
      const last = out[out.length - 1];
      if (last && last.preset === stage) last.durationInFrames = end - last.from;
      else out.push({preset: stage, from, durationInFrames: end - from});
    });
    return out;
  }, [beats, chapterFrames]);

  // Where the 3D stage sits: centred for hero/wide, shifted left for split layouts.
  const layoutAt = (f: number) => {
    let idx = 0;
    beats.forEach((b, i) => {
      if (f >= b.from) idx = i;
    });
    return VISUALS[beats[idx]?.visual]?.layout ?? 'hero';
  };
  const beatStartAt = (f: number) => beats.reduce((acc, b) => (f >= b.from ? b.from : acc), 0);
  const prevLayout = layoutAt(beatStartAt(frame) - 1);
  const curLayout = layoutAt(frame);
  const mix = interpolate(frame - beatStartAt(frame), [0, 0.8 * fps], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const shiftOf = (l: string) => (l === 'split' ? -520 : 0);
  const dimOf = (l: string) => (l === 'wide' ? 0.14 : 1);
  const shift = interpolate(mix, [0, 1], [shiftOf(prevLayout), shiftOf(curLayout)]);
  const dim = interpolate(mix, [0, 1], [dimOf(prevLayout), dimOf(curLayout)]);
  const introUntil = beats[0]?.from ?? 0;

  return (
    <>
      {/* Stage background + 3D */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: STAGE_TOP,
          width: 1920,
          height: STAGE_H,
          overflow: 'hidden',
          backgroundImage: `radial-gradient(circle at ${50 + shift / 19.2}% 55%, ${withAlpha(t.leColor, 0.08)}, transparent 42%), linear-gradient(${withAlpha(t.ink, 0.02)} 1px, transparent 1px), linear-gradient(90deg, ${withAlpha(t.ink, 0.02)} 1px, transparent 1px)`,
          backgroundSize: 'auto, 96px 96px, 96px 96px',
        }}
      >
        <div style={{position: 'absolute', left: 0, top: 0, width: 1920, height: STAGE_H, translate: `${shift}px 0px`, opacity: dim}}>
          <Stage3D width={1920} height={STAGE_H} segments={segments} />
        </div>
        {beats.map((beat, i) => {
          const v = VISUALS[beat.visual];
          if (!v) return null;
          const end = i < beats.length - 1 ? beats[i + 1].from : chapterFrames;
          const Diagram = v.Component;
          return (
            <Sequence key={`${beat.visual}-${i}`} name={beat.visual} from={beat.from} durationInFrames={end - beat.from} layout="none">
              <BeatFrame durationInFrames={end - beat.from}>
                <BeatProvider value={{sentenceFrames: beat.sentenceFrames}}>
                  {v.layout === 'split' ? (
                    <div style={{position: 'absolute', left: 860, top: 20, width: 1020, height: STAGE_H - 40}}>
                      <Diagram />
                    </div>
                  ) : (
                    <Diagram />
                  )}
                </BeatProvider>
              </BeatFrame>
            </Sequence>
          );
        })}
      </div>

      {/* Header */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 1920,
          height: HEADER_H,
          display: 'flex',
          alignItems: 'center',
          gap: 28,
          padding: '0 88px',
          boxSizing: 'border-box',
          borderBottom: `1.5px solid ${t.border}`,
          fontFamily: FONT_FAMILY,
          color: t.ink,
          background: withAlpha(t.background, 0.92),
        }}
      >
        <div
          style={{
            fontFamily: MONO_FAMILY,
            fontSize: 30,
            fontWeight: 800,
            color: t.background,
            background: t.leColor,
            padding: '8px 16px',
            borderRadius: 4,
            whiteSpace: 'nowrap',
          }}
        >
          {kicker}
        </div>
        <div style={{fontSize: 54, fontWeight: 700, whiteSpace: 'nowrap'}}>{heading}</div>
        <div style={{marginLeft: 'auto', display: 'flex', gap: 14, alignItems: 'center', fontSize: 26, fontWeight: 700}}>
          <span style={{color: t.classicColor}}>Classic</span>
          <span style={{color: t.muted}}>vs</span>
          <span style={{color: t.leColor}}>BLE</span>
        </div>
      </div>

      {chapterNumber > 1 && introUntil > 0 ? (
        <Sequence name="Chapter card" durationInFrames={introUntil} layout="none">
          <ChapterCard num={chapterNumber} kicker={kicker} heading={heading} until={introUntil} />
        </Sequence>
      ) : null}
    </>
  );
};

export const BtChapter = Interactive.create({
  Component: BtChapterInner,
  layout: 'absolute-fill',
  componentName: '<BtChapter>',
  schema: {
    ...Interactive.backgroundSchema,
    kicker: {type: 'string', default: '', description: 'Chapter kicker'},
    heading: {type: 'string', default: '', description: 'Chapter heading'},
  } as const satisfies InteractivitySchema,
});
