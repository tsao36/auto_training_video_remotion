import React from 'react';
import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { SceneReferenceImage } from '../../types/training';

interface ReferenceImageStageProps {
  image: SceneReferenceImage;
  keyPoints: string[];
  accentColor: string;
  secondaryAccent?: string;
  panelSurface?: string;
  panelBorder?: string;
  labelFontFamily?: string;
  titleFontFamily?: string;
  sceneTotalFrames: number;
  targetIndex: number;
  assetBaseUrl?: string;
  getItemRevealFrame?: (itemIndex: number, itemCount: number, defaultFrame: number) => number;
}

function resolveImageSrc(url: string, assetBaseUrl = ''): string {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  return `${assetBaseUrl}${url}`;
}

export const ReferenceImageStage: React.FC<ReferenceImageStageProps> = ({
  image,
  accentColor,
  secondaryAccent = '#0EA5E9',
  panelSurface = 'rgba(7, 16, 30, 0.86)',
  panelBorder = 'rgba(56, 189, 248, 0.34)',
  labelFontFamily = 'JetBrains Mono, Consolas, monospace',
  titleFontFamily = 'Inter, "Noto Sans TC", system-ui, sans-serif',
  sceneTotalFrames,
  assetBaseUrl = '',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterSpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 150, mass: 0.75 },
  });

  // Gentle Ken Burns drift so the reference technical figure feels alive without cropping labels
  const progress = Math.min(1, frame / Math.max(1, sceneTotalFrames));
  const subtleZoom = interpolate(progress, [0, 0.5, 1], [1.0, 1.024, 1.01]);
  const isLightPaper = image.backgroundTone !== 'dark';
  const src = resolveImageSrc(image.localUrl, assetBaseUrl);

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        marginTop: 8,
        marginBottom: 8,
        opacity: enterSpring,
        transform: `translateY(${interpolate(enterSpring, [0, 1], [16, 0])}px)`,
      }}
    >
      {/* Full-Width Hero Technical Reference Diagram (no cramped text rail) */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 16,
          overflow: 'hidden',
          border: `1.5px solid ${panelBorder}`,
          backgroundColor: panelSurface,
          boxShadow: '0 24px 56px rgba(2, 6, 23, 0.52)',
        }}
      >
        <div
          style={{
            flex: 1,
            position: 'relative',
            backgroundColor: isLightPaper ? '#FFFFFF' : '#0B1220',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
            overflow: 'hidden',
          }}
        >
          <Img
            src={src}
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              transform: `scale(${subtleZoom})`,
              transformOrigin: 'center center',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 16,
              top: 14,
              padding: '6px 14px',
              borderRadius: 999,
              backgroundColor: 'rgba(15, 23, 42, 0.88)',
              border: `1px solid ${accentColor}88`,
              color: accentColor,
              fontFamily: labelFontFamily,
              fontSize: 14,
              fontWeight: 800,
              letterSpacing: '0.06em',
            }}
          >
            {image.sourceType === 'online-auto' ? 'ONLINE DIAGRAM' : 'REFERENCE FIGURE'}
          </div>
        </div>

        {/* Clean single-line caption bar with larger typography */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 18,
            padding: '14px 24px',
            borderTop: `1px solid ${panelBorder}`,
            backgroundColor: 'rgba(2, 6, 23, 0.86)',
          }}
        >
          <div
            style={{
              fontFamily: titleFontFamily,
              fontSize: 22,
              fontWeight: 800,
              color: '#F8FAFC',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {image.caption || image.title || 'Technical Reference Diagram'}
          </div>
          {(image.license || image.attribution) && (
            <div
              style={{
                fontFamily: labelFontFamily,
                fontSize: 14,
                color: secondaryAccent,
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {[image.attribution, image.license].filter(Boolean).join(' • ').slice(0, 56)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
