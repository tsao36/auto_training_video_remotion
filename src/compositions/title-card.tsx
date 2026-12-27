import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

export type TitleCardProps = {
  title: string;
  primaryCopy: string;
  accentColor: string;
  captionSize: number;
};

export const titleCardDefaultProps: TitleCardProps = {
  title: 'AUTOMATIC RUNNER TEST',
  primaryCopy: 'Technical documentary title card',
  accentColor: '#F2A65A',
  captionSize: 60,
};

const clampCaption = (size: number) => Math.min(80, Math.max(40, size));

export const TitleCard: React.FC<TitleCardProps> = ({ title, primaryCopy, accentColor, captionSize }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width } = useVideoConfig();
  const fade = Math.min(
    interpolate(frame, [0, 0.5 * fps], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
    interpolate(frame, [durationInFrames - 0.4 * fps, durationInFrames], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  );
  const rise = interpolate(frame, [0, 0.6 * fps], [24, 0], { extrapolateRight: 'clamp' });
  const scale = width / 1920;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#2B2622',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Inter, "Segoe UI", sans-serif',
      }}
    >
      <div style={{ opacity: fade, transform: `translateY(${rise}px)`, textAlign: 'center', padding: `0 ${120 * scale}px` }}>
        <div
          style={{
            color: '#F5EDE3',
            fontSize: 140 * scale,
            fontWeight: 800,
            letterSpacing: 4 * scale,
            lineHeight: 1.1,
          }}
        >
          {title}
        </div>
        <div style={{ width: 240 * scale, height: 8 * scale, background: accentColor, margin: `${48 * scale}px auto` }} />
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 120 * scale,
          left: 160 * scale,
          right: 160 * scale,
          textAlign: 'center',
          opacity: fade,
          color: '#F5EDE3',
          fontSize: clampCaption(captionSize) * scale,
          fontWeight: 500,
          lineHeight: 1.3,
        }}
      >
        {primaryCopy}
      </div>
    </AbsoluteFill>
  );
};
