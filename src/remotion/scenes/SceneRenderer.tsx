import React from 'react';
import { normalizeChapterRoadmap } from '../../utils/chapterRoadmap';
import { fitText } from '@remotion/layout-utils';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ContentLanguage, DOMAIN_META, EFFECT_LABELS, Scene3dMode, SceneSpec, VideoThemeId } from '../../types/training';
import { shouldUsePoppingTechnicalTerms } from '../../utils/captions';
import { getVideoTheme } from '../../utils/videoThemes';

const HEADLINE_FONT_FAMILY = 'Inter, "Noto Sans TC", system-ui, sans-serif';

function computeFittedFontSize(
  text: string,
  withinWidth: number,
  fontWeight: number,
  minPx: number,
  maxPx: number,
  fontFamily = HEADLINE_FONT_FAMILY
): number {
  const cleaned = (text || '').trim();
  if (!cleaned) return maxPx;
  try {
    const fitted = fitText({
      text: cleaned,
      withinWidth,
      fontFamily,
      fontWeight,
    });
    if (Number.isFinite(fitted.fontSize) && fitted.fontSize > 0) {
      return Math.max(minPx, Math.min(maxPx, Math.floor(fitted.fontSize)));
    }
  } catch {
    // Fallback to heuristic if canvas text measurement is unavailable
  }
  return maxPx;
}
import { getActiveSentenceCue, getElementRevealFrame } from '../../utils/sentenceEffects';
import {
  AnimatedComparisonBar,
  AnimatedMetricText,
  CameraRig,
  LiveTelemetryWidget,
  SceneTransitionWrapper,
  SvgFlowConnector,
} from '../components/DynamicPrimitives';
import { isFullViewportPrimitive } from '../lib/scene-layout-policy';
import { MetaphorStage } from '../components/MetaphorStage';
import { ReferenceImageStage } from '../components/ReferenceImageStage';
import { PptxSlideRenderer } from './PptxSlideRenderer';
import { BlenderWifiStage } from './BlenderWifiStage';
import { WIRELESS_TEMPLATES, WirelessTemplateRenderer } from './WirelessTemplates';

interface SceneRendererProps {
  scene: SceneSpec;
  assetBaseUrl?: string;
  videoTheme?: VideoThemeId;
  technicalTermsWhitelist?: string[];
  scene3dMode?: Scene3dMode;
  language?: ContentLanguage;
}

export const SceneRenderer: React.FC<SceneRendererProps> = ({
  scene,
  assetBaseUrl = '',
  videoTheme,
  technicalTermsWhitelist,
  scene3dMode = 'procedural',
  language,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const meta = DOMAIN_META[scene.domain];
  const presentationTheme = getVideoTheme(videoTheme);
  const accent = scene.animation.accentColor || meta.accentColor;
  const effectiveDurationSec =
    scene.tts?.actualDurationSec && scene.tts.actualDurationSec > 0
      ? scene.tts.actualDurationSec
      : scene.durationSeconds;
  const sceneTotalFrames = Math.max(30, Math.round(effectiveDurationSec * fps));
  const sceneProgress = Math.min(1, frame / sceneTotalFrames);

  const { cue: activeCue, cues: allCues, cueProgress } = getActiveSentenceCue(
    scene.sentenceCues,
    sceneProgress,
    scene.script,
    scene.template,
    scene.animation.effect || 'signal-pulse'
  );
  const effect = activeCue.effect;
  const targetIndex = activeCue.targetIndex ?? activeCue.beatIndex;
  const effectShortName = EFFECT_LABELS[effect].split(' (')[0];
  const isProgressiveScene = scene.index % 2 === 1;
  const getItemRevealFrame = (itemIndex: number, itemCount: number, defaultFrame: number) =>
    isProgressiveScene
      ? getElementRevealFrame(allCues, itemIndex, itemCount, sceneTotalFrames)
      : defaultFrame;

  const visualMode = scene.diagramData?.modelScene?.visualMode;
  const useThreeModelStage = scene3dMode === 'blender-models' && visualMode !== 'abstract-remotion';

  if (useThreeModelStage) {
    return <BlenderWifiStage scene={scene} accent={accent} />;
  }

  if (scene.template === 'pptx-slide' && scene.pptxSlide) {
    return (
      <PptxSlideRenderer
        slide={scene.pptxSlide}
        assetBaseUrl={assetBaseUrl}
        progressiveReveal={isProgressiveScene}
        captions={scene.captions}
        allowedTerms={technicalTermsWhitelist}
        captionTermHighlight={shouldUsePoppingTechnicalTerms(scene)}
        accentColor={accent}
        getItemRevealFrame={getItemRevealFrame}
      />
    );
  }

  const springConfig =
    scene.animation.motionStyle === 'spring-snappy'
      ? { damping: 16, stiffness: 260, mass: 0.6 }
      : { damping: 18, stiffness: 200, mass: 0.7 };

  // Re-triggerable beat spring (fires on every beat change!)
  const cueStartFrame = Math.round(activeCue.startRatio * sceneTotalFrames);
  const cueLocalFrame = Math.max(0, frame - cueStartFrame);
  const beatSpring = spring({
    frame: cueLocalFrame,
    fps,
    config: { damping: 15, stiffness: 220, mass: 0.65 },
  });

  // Subtle continuous camera breathing so no frame is ever completely static
  const cameraBreath = 1 + Math.sin((frame / fps) * 0.9) * 0.006;

  const headerProgress = spring({ frame, fps, config: springConfig });
  const headerY = interpolate(headerProgress, [0, 1], [18, 0]);
  const headerOpacity = interpolate(frame, [0, 7], [0.76, 1], { extrapolateRight: 'clamp' });

  const headerTitleFontSize = computeFittedFontSize(scene.title, 1480, presentationTheme.titleWeight, 44, 66, presentationTheme.titleFontFamily);
  const heroTitleFontSize = computeFittedFontSize(scene.title, 1520, presentationTheme.titleWeight, 56, 84, presentationTheme.titleFontFamily);

  const headerLayout = presentationTheme.layout;
  const isAmberExplainer = headerLayout === 'explainer-canvas';
  const headerCentered = headerLayout === 'flow-canvas';
  const headerReversed = headerLayout === 'split-console';
  const headerStacked = headerLayout === 'drafting-sheet' || headerCentered;
  const isImageFocusedScene = Boolean(scene.diagramData?.metaphorScene || scene.diagramData?.referenceImage?.localUrl);
  const renderHeader = () => (
    <div
      style={{
        transform: `translateY(${headerY}px)`,
        opacity: headerOpacity,
        marginBottom: isImageFocusedScene ? 12 : headerLayout === 'flow-canvas' ? 20 : 24,
        display: 'flex',
        flexDirection: headerStacked ? 'column' : headerReversed ? 'row-reverse' : 'row',
        justifyContent: headerCentered ? 'center' : 'space-between',
        alignItems: headerCentered ? 'center' : headerReversed ? 'flex-start' : 'flex-end',
        gap: headerCentered ? 10 : 20,
        padding: headerLayout === 'drafting-sheet'
          ? '8px 0 12px 24px'
          : headerLayout === 'lab-notebook'
            ? '0 0 14px'
            : headerLayout === 'flow-canvas'
              ? '0 8% 4px'
              : undefined,
        borderLeft: headerLayout === 'drafting-sheet' ? `3px solid ${presentationTheme.accentColor}` : undefined,
        borderBottom: headerLayout === 'lab-notebook' || isAmberExplainer
          ? `1px solid ${presentationTheme.panelBorder}`
          : headerLayout === 'instrument-dock'
            ? `1px solid ${presentationTheme.panelBorder}`
            : undefined,
        paddingBottom: isAmberExplainer ? 14 : undefined,
        textAlign: headerCentered || headerReversed ? 'center' : 'left',
      }}
    >
      <div style={{ minWidth: 0, flex: headerCentered ? undefined : 1, maxWidth: headerCentered ? 1360 : undefined }}>
        <div
          style={{
            color: accent,
            fontFamily: presentationTheme.labelFontFamily,
            fontSize: headerLayout === 'split-console' ? 19 : 21,
            fontWeight: 700,
            letterSpacing: headerLayout === 'lab-notebook' ? '0.18em' : '0.1em',
            textTransform: 'uppercase',
            marginBottom: 8,
          }}
        >
          {headerLayout === 'drafting-sheet' ? `${presentationTheme.patternLabel} / ` : ''}{scene.subtitle}
        </div>
        <div
          style={{
            color: '#F8FAFC',
            fontFamily: presentationTheme.titleFontFamily,
            fontSize: headerTitleFontSize,
            fontWeight: presentationTheme.titleWeight,
            lineHeight: headerLayout === 'split-console' ? 1.06 : 1.14,
            letterSpacing: presentationTheme.titleLetterSpacing,
            maxWidth: headerCentered ? 1360 : headerLayout === 'split-console' ? 1060 : undefined,
          }}
        >
          {scene.title}
        </div>
      </div>
      {!isImageFocusedScene && scene.diagramData?.visualCaption && (
        <div
          style={{
            display: 'flex',
            flexDirection: headerLayout === 'drafting-sheet' || headerLayout === 'split-console' ? 'column' : 'row',
            alignItems: headerCentered ? 'center' : headerReversed ? 'flex-start' : 'center',
            gap: headerLayout === 'flow-canvas' ? 14 : 10,
          }}
        >
          <div
            style={{
              padding: headerLayout === 'drafting-sheet' ? '8px 0' : '10px 18px',
              borderRadius: headerLayout === 'drafting-sheet' ? 0 : presentationTheme.panelRadius,
              backgroundColor: headerLayout === 'drafting-sheet' ? 'transparent' : effect === 'glitch-alert' ? 'rgba(245, 158, 11, 0.16)' : `${accent}18`,
              border: headerLayout === 'drafting-sheet' ? `2px solid ${accent}` : `1px solid ${effect === 'glitch-alert' ? '#F59E0B88' : presentationTheme.panelBorder}`,
              borderWidth: headerLayout === 'drafting-sheet' ? '0 0 0 2px' : 1,
              paddingLeft: headerLayout === 'drafting-sheet' ? 14 : undefined,
              color: effect === 'glitch-alert' ? '#FCD34D' : accent,
              fontFamily: presentationTheme.labelFontFamily,
              fontSize: headerLayout === 'flow-canvas' ? 18 : 20,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            {scene.diagramData.visualCaption}
          </div>
        </div>
      )}
    </div>
  );

  // WIRELESS-HEAVY TEMPLATES (Packet Simulator, OFDM Spectrum, Beamforming, QAM, MLO, RF Link Budget)
  if (WIRELESS_TEMPLATES.has(scene.template)) {
    return (
      <WirelessTemplateRenderer
        scene={scene}
        renderHeader={renderHeader}
        accent={accent}
        activeCue={activeCue}
        allCues={allCues}
        cueProgress={cueProgress}
        effect={effect}
        targetIndex={targetIndex}
        beatSpring={beatSpring}
        cameraBreath={cameraBreath}
        sceneTotalFrames={sceneTotalFrames}
        scenePadding={presentationTheme.scenePadding}
        getItemRevealFrame={getItemRevealFrame}
      />
    );
  }

  // 0a. REFERENCE DIAGRAM / ONLINE IMAGE SCENE (when user or auto online search attached a technical figure)
  if (scene.diagramData?.referenceImage?.localUrl) {
    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            transform: `scale(${cameraBreath})`,
          }}
        >
          {renderHeader()}
          <ReferenceImageStage
            image={scene.diagramData.referenceImage}
            keyPoints={scene.keyPoints}
            accentColor={accent}
            secondaryAccent={presentationTheme.secondaryAccent}
            panelSurface={presentationTheme.panelSurface}
            panelBorder={presentationTheme.panelBorder}
            labelFontFamily={presentationTheme.labelFontFamily}
            titleFontFamily={presentationTheme.titleFontFamily}
            sceneTotalFrames={sceneTotalFrames}
            targetIndex={targetIndex}
            assetBaseUrl={assetBaseUrl}
            getItemRevealFrame={getItemRevealFrame}
          />
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 0. AI ELEMENT-COMPOSED / VISUAL METAPHOR SCENE
  if (scene.template === 'element-composed' || scene.diagramData?.metaphorScene) {
    const metaphorSpec = scene.diagramData?.metaphorScene;
    const hasFullViewportElement = (scene.remotionPrimitives || []).some((id) => isFullViewportPrimitive(id));
    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            transform: `scale(${cameraBreath})`,
          }}
        >
          {renderHeader()}
          {metaphorSpec ? (
            <MetaphorStage
              spec={metaphorSpec}
              script={scene.script}
              title={scene.title}
              keyPoints={scene.keyPoints}
              accentColor={accent}
              secondaryAccent={presentationTheme.secondaryAccent}
              panelSurface={presentationTheme.panelSurface}
              panelBorder={presentationTheme.panelBorder}
              labelFontFamily={presentationTheme.labelFontFamily}
              titleFontFamily={presentationTheme.titleFontFamily}
              sceneTotalFrames={sceneTotalFrames}
              language={language}
            />
          ) : !hasFullViewportElement && (
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                paddingTop: 28,
                paddingBottom: 40,
              }}
            >
              <div
                style={{
                  width: '56%',
                  backgroundColor: presentationTheme.panelSurface,
                  border: `1px solid ${presentationTheme.panelBorder}`,
                  borderLeft: `4px solid ${accent}`,
                  borderRadius: presentationTheme.panelRadius,
                  padding: '28px 34px',
                  boxShadow: `0 18px 42px rgba(2, 6, 23, 0.38)`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 18,
                }}
              >
                {scene.keyPoints.slice(0, 3).map((point, idx) => {
                  const revealStart = getItemRevealFrame(idx, Math.max(1, scene.keyPoints.length), idx * 10);
                  const p = spring({
                    frame: Math.max(0, frame - revealStart),
                    fps,
                    config: springConfig,
                  });
                  const isFocused = idx === targetIndex % Math.max(1, scene.keyPoints.length);
                  return (
                    <div
                      key={`${point}-${idx}`}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 18,
                        opacity: p,
                        transform: `translateX(${interpolate(p, [0, 1], [-18, 0])}px)`,
                        padding: '16px 20px',
                        borderRadius: Math.max(4, presentationTheme.panelRadius - 2),
                        backgroundColor: isFocused ? `${accent}1A` : 'rgba(15, 23, 42, 0.42)',
                        border: `1px solid ${isFocused ? `${accent}77` : 'rgba(148, 163, 184, 0.16)'}`,
                      }}
                    >
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          backgroundColor: isFocused ? accent : `${accent}26`,
                          color: isFocused ? '#030712' : accent,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontFamily: presentationTheme.labelFontFamily,
                          fontSize: 17,
                          fontWeight: 800,
                          flexShrink: 0,
                        }}
                      >
                        0{idx + 1}
                      </div>
                      <div
                        style={{
                          fontFamily: presentationTheme.titleFontFamily,
                          fontSize: 30,
                          fontWeight: isFocused ? 800 : 650,
                          color: isFocused ? '#F8FAFC' : '#CBD5E1',
                          lineHeight: 1.35,
                        }}
                      >
                        {point}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 1. COVER PAGE (TITLE HERO)
  if (scene.template === 'title-hero') {
    const heroScale = spring({ frame, fps, config: { damping: 16, stiffness: 110, mass: 0.8 } });
    const barWidth = interpolate(heroScale, [0, 1], [0, 220]);
    const roadmapItems = normalizeChapterRoadmap(scene.diagramData?.chapterList, scene.keyPoints).slice(0, 4);
    const metaPills = [
      scene.diagramData?.courseDurationLabel,
      scene.diagramData?.totalChapters ? `${scene.diagramData.totalChapters} 大章節` : undefined,
      scene.diagramData?.courseAudienceLabel,
    ].filter((v): v is string => Boolean(v && v.trim()));

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            fontFamily: presentationTheme.titleFontFamily,
            zIndex: 10,
            transform: `scale(${cameraBreath})`,
          }}
        >
          {/* Decorative geometric ring on right for strong cover presence */}
          <svg
            viewBox="0 0 500 500"
            style={{
              position: 'absolute',
              right: 54,
              top: '50%',
              width: 440,
              height: 440,
              transform: `translateY(-50%) rotate(${frame * 0.35}deg)`,
              opacity: 0.22,
              pointerEvents: 'none',
            }}
          >
            <circle cx={250} cy={250} r={210} fill="none" stroke={accent} strokeWidth={2} strokeDasharray="14 14" />
            <circle cx={250} cy={250} r={154} fill="none" stroke={presentationTheme.secondaryAccent} strokeWidth={2.5} strokeDasharray="40 20" />
            <circle cx={250} cy={250} r={96} fill="none" stroke={accent} strokeWidth={1.5} />
          </svg>

          <div
            style={{
              transform: `translateY(${interpolate(heroScale, [0, 1], [24, 0])}px)`,
              opacity: headerOpacity,
              position: 'relative',
              zIndex: 2,
            }}
          >
            {/* Top metadata pills */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, marginBottom: 28 }}>
              <div
                style={{
                  padding: '9px 22px',
                  borderRadius: 999,
                  backgroundColor: `${accent}24`,
                  border: `1.5px solid ${accent}99`,
                  color: accent,
                  fontFamily: presentationTheme.labelFontFamily,
                  fontSize: 19,
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                }}
              >
                {meta.label}
              </div>
              {metaPills.map((pill) => (
                <div
                  key={pill}
                  style={{
                    padding: '9px 18px',
                    borderRadius: 999,
                    backgroundColor: presentationTheme.panelSurface,
                    border: `1px solid ${presentationTheme.panelBorder}`,
                    color: '#E2E8F0',
                    fontFamily: presentationTheme.labelFontFamily,
                    fontSize: 18,
                    fontWeight: 700,
                  }}
                >
                  {pill}
                </div>
              ))}
            </div>

            {/* Huge Course Title */}
            <h1
              style={{
                fontSize: heroTitleFontSize,
                fontFamily: presentationTheme.titleFontFamily,
                fontWeight: presentationTheme.titleWeight,
                color: '#FFFFFF',
                letterSpacing: presentationTheme.titleLetterSpacing,
                lineHeight: 1.1,
                margin: 0,
                marginBottom: 20,
                maxWidth: 1380,
              }}
            >
              {scene.title}
            </h1>

            {/* Subtitle + animated accent bar */}
            {scene.subtitle && (
              <div
                style={{
                  fontSize: 30,
                  fontWeight: 600,
                  color: '#CBD5E1',
                  lineHeight: 1.4,
                  maxWidth: 1200,
                  marginBottom: 22,
                }}
              >
                {scene.subtitle}
              </div>
            )}
            <div
              style={{
                width: barWidth,
                height: 6,
                borderRadius: 999,
                background: `linear-gradient(90deg, ${accent}, ${presentationTheme.secondaryAccent})`,
                marginBottom: 42,
              }}
            />

            {/* Course Chapter Roadmap */}
            {roadmapItems.length > 0 && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${Math.min(4, roadmapItems.length)}, minmax(0, 1fr))`,
                  gap: 20,
                }}
              >
                {roadmapItems.map((pt, i) => {
                  const cardSpring = spring({
                    frame: Math.max(0, frame - (6 + i * 5)),
                    fps,
                    config: springConfig,
                  });
                  return (
                    <div
                      key={`${pt.id || pt.title}-${i}`}
                      title={pt.visualNote}
                      style={{
                        transform: `translateY(${interpolate(cardSpring, [0, 1], [28, 0])}px)`,
                        opacity: cardSpring,
                        backgroundColor: presentationTheme.panelSurface,
                        border: `1px solid ${presentationTheme.panelBorder}`,
                        borderTop: `4px solid ${i === 0 ? accent : presentationTheme.secondaryAccent}`,
                        borderRadius: Math.max(10, presentationTheme.panelRadius),
                        padding: '22px 24px',
                        boxShadow: '0 16px 38px rgba(2, 6, 23, 0.36)',
                      }}
                    >
                      <div
                        style={{
                          color: accent,
                          fontFamily: presentationTheme.labelFontFamily,
                          fontSize: 16,
                          fontWeight: 800,
                          letterSpacing: '0.1em',
                          marginBottom: 10,
                        }}
                      >
                        CHAPTER 0{i + 1}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#F8FAFC', fontSize: 25, fontWeight: 800, lineHeight: 1.35 }}>
                        {pt.icon && <span aria-hidden="true" style={{ color: accent, fontSize: 20 }}>{pt.icon}</span>}
                        <span>{pt.title}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 1B. CHAPTER TRANSITION PAGE (CHAPTER DIVIDER)
  if (scene.template === 'chapter-divider') {
    const enterSpring = spring({ frame, fps, config: { damping: 16, stiffness: 130, mass: 0.75 } });
    const chapterNum = Math.max(1, scene.diagramData?.chapterNumber || 1);
    const totalChapters = Math.max(chapterNum, scene.diagramData?.totalChapters || 4);
    const chapterNumText = String(chapterNum).padStart(2, '0');
    const chapterTitle = scene.diagramData?.chapterTitle || scene.title;
    const dividerTitleSize = computeFittedFontSize(
      chapterTitle,
      1380,
      presentationTheme.titleWeight,
      54,
      80,
      presentationTheme.titleFontFamily
    );
    const chapterProgressPct = Math.min(100, Math.round((chapterNum / totalChapters) * 100));
    const animatedBarPct = interpolate(enterSpring, [0, 1], [Math.max(0, chapterProgressPct - 20), chapterProgressPct]);

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            textAlign: 'center',
            fontFamily: presentationTheme.titleFontFamily,
            zIndex: 10,
            transform: `scale(${cameraBreath})`,
          }}
        >
          {/* Giant translucent chapter watermark */}
          <div
            style={{
              position: 'absolute',
              fontFamily: presentationTheme.labelFontFamily,
              fontSize: 380,
              fontWeight: 900,
              color: accent,
              opacity: 0.085 * enterSpring,
              lineHeight: 1,
              letterSpacing: '-0.04em',
              userSelect: 'none',
              pointerEvents: 'none',
              transform: `scale(${interpolate(enterSpring, [0, 1], [0.9, 1.04])})`,
            }}
          >
            {chapterNumText}
          </div>

          <div
            style={{
              position: 'relative',
              zIndex: 2,
              maxWidth: 1380,
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              opacity: enterSpring,
              transform: `translateY(${interpolate(enterSpring, [0, 1], [28, 0])}px)`,
            }}
          >
            {/* Chapter index pill */}
            <div
              style={{
                padding: '10px 26px',
                borderRadius: 999,
                backgroundColor: `${accent}22`,
                border: `1.5px solid ${accent}99`,
                color: accent,
                fontFamily: presentationTheme.labelFontFamily,
                fontSize: 22,
                fontWeight: 900,
                letterSpacing: '0.16em',
                marginBottom: 28,
              }}
            >
              CHAPTER {chapterNumText} / {String(totalChapters).padStart(2, '0')}
            </div>

            {/* Huge Chapter Title */}
            <h1
              style={{
                fontSize: dividerTitleSize,
                fontWeight: presentationTheme.titleWeight,
                color: '#FFFFFF',
                margin: 0,
                marginBottom: 22,
                lineHeight: 1.12,
                letterSpacing: presentationTheme.titleLetterSpacing,
              }}
            >
              {chapterTitle}
            </h1>

            {/* One-line chapter focus */}
            {(scene.subtitle || scene.keyPoints[0]) && (
              <div
                style={{
                  fontSize: 30,
                  fontWeight: 600,
                  color: '#CBD5E1',
                  maxWidth: 1080,
                  lineHeight: 1.45,
                  marginBottom: 38,
                }}
              >
                {scene.subtitle || scene.keyPoints[0]}
              </div>
            )}

            {/* Chapter Progress Track */}
            <div style={{ width: 640, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                style={{
                  width: '100%',
                  height: 10,
                  borderRadius: 999,
                  backgroundColor: 'rgba(148, 163, 184, 0.2)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${animatedBarPct}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: `linear-gradient(90deg, ${accent}, ${presentationTheme.secondaryAccent})`,
                  }}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontFamily: presentationTheme.labelFontFamily,
                  fontSize: 15,
                  fontWeight: 700,
                  color: '#94A3B8',
                }}
              >
                <span>COURSE PROGRESS</span>
                <span style={{ color: accent }}>{chapterProgressPct}%</span>
              </div>
            </div>
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 1C. TRADEOFF SPECTRUM (Extremes vs Sweet Spot — inspired by 100Ω vs 10kΩ vs 1MΩ)
  if (scene.template === 'tradeoff-spectrum') {
    const spec = scene.diagramData?.tradeoffSpectrum || {
      lowLabel: '太小 / 過激進',
      lowValue: scene.keyPoints[0] || '極端低值',
      lowIssue: '功耗或資源過載、邊界惡化',
      optimalLabel: '剛剛好（甜蜜點）',
      optimalValue: scene.keyPoints[1] || '最佳平衡點',
      optimalBenefit: '穩定、省電、餘裕最均衡',
      highLabel: '太大 / 過保守',
      highValue: scene.keyPoints[2] || '極端高值',
      highIssue: '反應太慢、易受雜訊或逾時影響',
    };
    const b0 = spring({ frame, fps, config: { damping: 16, stiffness: 150, mass: 0.7 } });
    const b1 = spring({ frame: Math.max(0, frame - Math.round(sceneTotalFrames * 0.28)), fps, config: { damping: 16, stiffness: 150, mass: 0.7 } });
    const b2 = spring({ frame: Math.max(0, frame - Math.round(sceneTotalFrames * 0.56)), fps, config: { damping: 14, stiffness: 170, mass: 0.65 } });
    const pointerX = interpolate(b2, [0, 1], [18, 50]);

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            fontFamily: presentationTheme.titleFontFamily,
            zIndex: 10,
            transform: `scale(${cameraBreath})`,
          }}
        >
          {renderHeader()}

          {/* Three-Column Extremes vs Sweet Spot Stage */}
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: '1fr 1.22fr 1fr',
              gap: 28,
              alignItems: 'center',
              marginTop: 12,
              marginBottom: 16,
            }}
          >
            {/* Left Extreme: Too Low / Too Small */}
            <div
              style={{
                opacity: b0,
                transform: `translateY(${interpolate(b0, [0, 1], [24, 0])}px)`,
                backgroundColor: 'rgba(244, 63, 94, 0.1)',
                border: '1.5px solid rgba(244, 63, 94, 0.5)',
                borderTop: '5px solid #F43F5E',
                borderRadius: 18,
                padding: '30px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div style={{ color: '#FDA4AF', fontFamily: presentationTheme.labelFontFamily, fontSize: 18, fontWeight: 800, letterSpacing: '0.08em' }}>
                ✕ {spec.lowLabel}
              </div>
              <div style={{ color: '#FFF1F2', fontSize: 54, fontWeight: 900, lineHeight: 1.08, fontVariantNumeric: 'tabular-nums' }}>
                {spec.lowValue}
              </div>
              <div style={{ color: '#FECDD3', fontSize: 24, fontWeight: 600, lineHeight: 1.4 }}>
                {spec.lowIssue}
              </div>
            </div>

            {/* Center Hero: Optimal Sweet Spot */}
            <div
              style={{
                opacity: 0.35 + b2 * 0.65,
                transform: `scale(${interpolate(b2, [0, 1], [0.94, 1.04])})`,
                backgroundColor: 'rgba(16, 185, 129, 0.16)',
                border: '2.5px solid #10B981',
                borderTop: '7px solid #10B981',
                borderRadius: 22,
                padding: '38px 34px',
                boxShadow: '0 26px 64px rgba(16, 185, 129, 0.24)',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                textAlign: 'center',
              }}
            >
              <div style={{ color: '#6EE7B7', fontFamily: presentationTheme.labelFontFamily, fontSize: 20, fontWeight: 900, letterSpacing: '0.12em' }}>
                ✓ {spec.optimalLabel}
              </div>
              <div style={{ color: '#FFFFFF', fontSize: 76, fontWeight: 900, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>
                {spec.optimalValue}
              </div>
              <div style={{ color: '#D1FAE5', fontSize: 27, fontWeight: 700, lineHeight: 1.4 }}>
                {spec.optimalBenefit}
              </div>
            </div>

            {/* Right Extreme: Too High / Too Large */}
            <div
              style={{
                opacity: b1,
                transform: `translateY(${interpolate(b1, [0, 1], [24, 0])}px)`,
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                border: '1.5px solid rgba(245, 158, 11, 0.5)',
                borderTop: '5px solid #F59E0B',
                borderRadius: 18,
                padding: '30px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div style={{ color: '#FDE68A', fontFamily: presentationTheme.labelFontFamily, fontSize: 18, fontWeight: 800, letterSpacing: '0.08em' }}>
                ✕ {spec.highLabel}
              </div>
              <div style={{ color: '#FFFBEB', fontSize: 54, fontWeight: 900, lineHeight: 1.08, fontVariantNumeric: 'tabular-nums' }}>
                {spec.highValue}
              </div>
              <div style={{ color: '#FEF3C7', fontSize: 24, fontWeight: 600, lineHeight: 1.4 }}>
                {spec.highIssue}
              </div>
            </div>
          </div>

          {/* Continuous Trade-Off Spectrum Gauge Bar */}
          <div style={{ padding: '8px 24px 4px', opacity: b0 }}>
            <div
              style={{
                position: 'relative',
                height: 16,
                borderRadius: 999,
                background: 'linear-gradient(90deg, #F43F5E 0%, #10B981 50%, #F59E0B 100%)',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: `${pointerX}%`,
                  top: '50%',
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  backgroundColor: '#FFFFFF',
                  border: '5px solid #10B981',
                  transform: 'translate(-50%, -50%)',
                  boxShadow: '0 0 24px rgba(16, 185, 129, 0.8)',
                }}
              />
            </div>
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 1D. GOLDEN QUOTE (Minimalist Giant-Typography Anchor Screen)
  if (scene.template === 'golden-quote') {
    const qSpring = spring({ frame, fps, config: { damping: 16, stiffness: 120, mass: 0.75 } });
    const quoteText = scene.diagramData?.goldenQuote?.quote || scene.keyPoints[0] || scene.title;
    const eyebrow = scene.diagramData?.goldenQuote?.eyebrow || 'KEY TAKEAWAY • 一句話記住';
    const subtext = scene.diagramData?.goldenQuote?.subtext || scene.subtitle;
    const quoteFontSize = computeFittedFontSize(
      quoteText,
      1460,
      900,
      50,
      78,
      presentationTheme.titleFontFamily
    );

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            textAlign: 'center',
            fontFamily: presentationTheme.titleFontFamily,
            zIndex: 10,
            transform: `scale(${cameraBreath})`,
          }}
        >
          <div
            style={{
              maxWidth: 1460,
              opacity: qSpring,
              transform: `translateY(${interpolate(qSpring, [0, 1], [24, 0])}px)`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 28,
            }}
          >
            <div
              style={{
                padding: '10px 26px',
                borderRadius: 999,
                backgroundColor: `${accent}22`,
                border: `1.5px solid ${accent}88`,
                color: accent,
                fontFamily: presentationTheme.labelFontFamily,
                fontSize: 20,
                fontWeight: 900,
                letterSpacing: '0.16em',
              }}
            >
              {eyebrow}
            </div>

            <div
              style={{
                fontSize: quoteFontSize,
                fontWeight: 900,
                color: '#FFFFFF',
                lineHeight: 1.24,
                letterSpacing: '-0.015em',
                textShadow: `0 12px 42px ${accent}33`,
              }}
            >
              「{quoteText}」
            </div>

            <div
              style={{
                width: interpolate(qSpring, [0, 1], [0, 260]),
                height: 6,
                borderRadius: 999,
                background: `linear-gradient(90deg, ${accent}, ${presentationTheme.secondaryAccent})`,
              }}
            />

            {subtext && (
              <div style={{ fontSize: 28, fontWeight: 600, color: '#CBD5E1', maxWidth: 1120, lineHeight: 1.45 }}>
                {subtext}
              </div>
            )}
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 2. SIGNAL WAVEFORM (Oscilloscope / Logic Analyzer / RF Carrier)
  if (scene.template === 'signal-waveform') {
    const channels = scene.diagramData?.waveformChannels || [
      { label: 'CH1: CLK / Carrier', color: '#00C2FF', type: 'clock' as const },
      { label: 'CH2: DATA / OFDMA', color: '#10B981', type: 'ofdma' as const },
      { label: 'CH3: RF Envelope', color: '#A78BFA', type: 'rf-sine' as const },
    ];
    const faultIdx =
      effect === 'glitch-alert'
        ? (scene.diagramData?.faultChannelIndex ?? targetIndex % channels.length)
        : -1;
    const scanX =
      effect === 'sweep-scan'
        ? Math.round(cueProgress * 920)
        : (frame * 12) % 920;

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif',
            zIndex: 10,
          }}
        >
          {renderHeader()}
          <div style={{ display: 'grid', gridTemplateColumns: '1.55fr 1fr', gap: 36, flex: 1 }}>
          {/* Animated Oscilloscope Panel */}
          <div
            style={{
              position: 'relative',
              backgroundColor: 'rgba(11, 17, 32, 0.92)',
              border: `1px solid ${effect === 'glitch-alert' ? '#F59E0B88' : `${accent}44`}`,
              borderRadius: 20,
              padding: 28,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94A3B8', fontSize: 16 }}>
              <span>LIVE LOGIC &amp; RF ANALYZER</span>
              <span style={{ color: effect === 'glitch-alert' ? '#FBBF24' : accent }}>
                {effect === 'glitch-alert'
                  ? '⚠ ANOMALY TRIGGER: JITTER / DROOP'
                  : effect === 'sweep-scan'
                  ? 'SCANNING SIGNAL INTEGRITY • 30 FPS'
                  : 'TRIGGER: RISING EDGE • 30 FPS'}
              </span>
            </div>

            {channels.map((ch, chIdx) => {
              const isFaultChannel = chIdx === faultIdx;
              const points: string[] = [];
              const width = 920;
              const midY = 64;
              for (let x = 0; x <= width; x += 6) {
                const t = (x + frame * 7) * 0.035;
                let y = midY;
                if (ch.type === 'clock') {
                  y = Math.sin(t * 2.2) >= 0 ? midY - 34 : midY + 34;
                } else if (ch.type === 'rf-sine') {
                  y = midY + Math.sin(t * 4.5) * Math.cos(t * 0.45) * 38;
                } else if (ch.type === 'ofdma') {
                  y =
                    midY +
                    (Math.sin(t * 1.8) * 18 + Math.sin(t * 3.7) * 14 + Math.cos(t * 5.2) * 10);
                } else {
                  const bit = Math.floor((x + frame * 5) / 48) % 5;
                  y = bit === 0 || bit === 2 ? midY - 30 : midY + 30;
                }

                // Inject glitch/droop spike when glitch-alert is active on this channel
                if (isFaultChannel && effect === 'glitch-alert') {
                  const spikePos = (frame * 14) % width;
                  if (Math.abs(x - spikePos) < 55) {
                    y += Math.sin(x * 0.9 + frame) * 26;
                  }
                }
                points.push(`${x},${y.toFixed(1)}`);
              }

              const strokeColor = isFaultChannel && effect === 'glitch-alert' ? '#F59E0B' : ch.color;

              return (
                <div
                  key={chIdx}
                  style={{
                    backgroundColor:
                      isFaultChannel && effect === 'glitch-alert'
                        ? 'rgba(120, 53, 15, 0.25)'
                        : 'rgba(15, 23, 42, 0.75)',
                    borderRadius: 12,
                    padding: '12px 18px',
                    border:
                      isFaultChannel && effect === 'glitch-alert'
                        ? '1px solid rgba(245, 158, 11, 0.55)'
                        : '1px solid rgba(148,163,184,0.14)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      color: strokeColor,
                      fontSize: 16,
                      fontWeight: 700,
                      marginBottom: 6,
                    }}
                  >
                    <span>{ch.label}</span>
                    {isFaultChannel && effect === 'glitch-alert' && (
                      <span style={{ color: '#FCD34D', fontSize: 13 }}>GLITCH / NOISE ZONE</span>
                    )}
                  </div>
                  <svg width="100%" height="128" viewBox="0 0 920 128">
                    <line x1="0" y1="64" x2="920" y2="64" stroke="rgba(148,163,184,0.18)" strokeDasharray="6 6" />
                    {effect === 'sweep-scan' && (
                      <line
                        x1={scanX}
                        y1="0"
                        x2={scanX}
                        y2="128"
                        stroke={accent}
                        strokeWidth="3"
                        strokeOpacity="0.65"
                      />
                    )}
                    <polyline
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="3.5"
                      strokeLinejoin="round"
                      points={points.join(' ')}
                    />
                  </svg>
                </div>
              );
            })}
          </div>

          {/* Animated Key Points */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, justifyContent: 'center' }}>
            {scene.keyPoints.map((pt, i) => {
              const p = spring({
                frame: Math.max(0, frame - getItemRevealFrame(i, scene.keyPoints.length, i * 4)),
                fps,
                config: springConfig,
              });
              const isFocusedPt = i === targetIndex % Math.max(1, scene.keyPoints.length);
              const ptAccent = isFocusedPt && effect === 'glitch-alert' ? '#F59E0B' : accent;
              const focusScale = isFocusedPt
                ? interpolate(beatSpring, [0, 1], [0.98, 1.035])
                : 0.97;
              return (
                <div
                  key={i}
                  style={{
                    transform: `translateX(${interpolate(p, [0, 1], [50, 0])}px) scale(${focusScale})`,
                    opacity: isFocusedPt ? p : p * 0.5,
                    backgroundColor: isFocusedPt ? 'rgba(15, 30, 58, 0.94)' : 'rgba(15, 23, 42, 0.85)',
                    borderLeft: `5px solid ${ptAccent}`,
                    boxShadow: isFocusedPt ? `0 0 24px ${ptAccent}44` : 'none',
                    borderRadius: 12,
                    padding: '22px 24px',
                    color: '#F1F5F9',
                    fontSize: 23,
                    lineHeight: 1.45,
                  }}
                >
                  <AnimatedMetricText
                    text={pt}
                    triggerFrame={isFocusedPt ? cueStartFrame : i * 4}
                    highlightColor={isFocusedPt ? ptAccent : undefined}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 3. ARCHITECTURE FLOW (Animated Block Diagram + Moving Signal Pulses)
  if (scene.template === 'architecture-flow') {
    const nodes = scene.diagramData?.nodes || [
      { id: 'n1', label: 'SoC / PCH', sublabel: 'Host Interface', color: '#0071C5' },
      { id: 'n2', label: 'Controller', sublabel: 'MAC / Logic', color: '#00C2FF' },
      { id: 'n3', label: 'Front-End', sublabel: 'Driver / FEM', color: '#38BDF8' },
      { id: 'n4', label: 'I/O / Antenna', sublabel: 'Physical Link', color: '#10B981' },
    ];

    const pulsePos = (frame % 90) / 90;
    const isSplitMicroLayout = allCues.length >= 3 && activeCue.beatIndex % 2 === 1;
    const activeNode = nodes[targetIndex % nodes.length];
    const focusedPtIdx = targetIndex % Math.max(1, scene.keyPoints.length);
    const focusedPt = scene.keyPoints[focusedPtIdx] || scene.title;

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif',
            zIndex: 10,
          }}
        >
          {renderHeader()}

          {/* Horizontal Animated Hardware Block Diagram with Virtual Camera Rig */}
          <CameraRig
            focusIndex={targetIndex}
            totalTargets={nodes.length}
            triggerFrame={cueStartFrame}
            zoomScale={isSplitMicroLayout ? 1.07 : 1.0}
            layoutMode="horizontal"
          >
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: 'rgba(11, 17, 32, 0.88)',
                border: `1px solid ${effect === 'glitch-alert' ? '#F59E0B88' : `${accent}44`}`,
                borderRadius: 20,
                padding: '46px 56px',
                marginBottom: 34,
                overflow: 'hidden',
              }}
            >
              {effect === 'sweep-scan' && (
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${cueProgress * 100}%`,
                    width: 4,
                    backgroundColor: accent,
                    boxShadow: `0 0 24px ${accent}`,
                    zIndex: 3,
                  }}
                />
              )}
              {/* Animated SVG Signal Bus Connector */}
              <SvgFlowConnector
                nodeCount={nodes.length}
                accentColor={accent}
                isAlert={effect === 'glitch-alert'}
                cueProgress={cueProgress}
                targetIndex={targetIndex}
              />

              {nodes.map((node, i) => {
                const p = spring({
                  frame: Math.max(0, frame - getItemRevealFrame(i, nodes.length, i * 3)),
                  fps,
                  config: springConfig,
                });
                const highlightIdx =
                  allCues.length > 1
                    ? targetIndex % nodes.length
                    : scene.diagramData?.highlightNodeIndex;
                const pulseActiveIdx = Math.floor(pulsePos * nodes.length);
                const isHighlighted =
                  highlightIdx !== undefined ? i === highlightIdx : i === pulseActiveIdx;
                const isAlertNode = effect === 'glitch-alert' && isHighlighted;
                const nodeColor = isAlertNode ? '#F59E0B' : node.color || accent;
                const focusScale = isHighlighted
                  ? interpolate(beatSpring, [0, 1], [0.98, 1.07])
                  : 0.96;
                return (
                  <div
                    key={node.id}
                    style={{
                      position: 'relative',
                      zIndex: 2,
                      width: 310,
                      transform: `scale(${interpolate(p, [0, 1], [0.85, focusScale])})`,
                      opacity: isHighlighted ? p : p * 0.55,
                      backgroundColor: isAlertNode ? '#1E1B18' : '#0F172A',
                      border: `${isHighlighted ? 3 : 2}px solid ${nodeColor}`,
                      borderRadius: 18,
                      padding: '28px 24px',
                      textAlign: 'center',
                      boxShadow: isHighlighted
                        ? `0 0 36px ${nodeColor}66`
                        : `0 12px 32px rgba(0,0,0,0.45)`,
                    }}
                  >
                    <div style={{ color: nodeColor, fontSize: 15, fontWeight: 700, marginBottom: 8 }}>
                      {isAlertNode ? '⚠ BOTTLENECK' : isHighlighted ? `ACTIVE • 0${i + 1}` : `BLOCK 0${i + 1}`}
                    </div>
                    <div style={{ color: '#FFFFFF', fontSize: 28, fontWeight: 800, marginBottom: 8 }}>
                      {node.label}
                    </div>
                    {node.sublabel && (
                      <div style={{ color: '#94A3B8', fontSize: 18 }}>{node.sublabel}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </CameraRig>

          {/* Dynamic Micro-Layout: alternates between 2x2 Grid Overview and Spotlight + Live Telemetry Split */}
          {isSplitMicroLayout ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 24, flex: 1 }}>
              <div
                style={{
                  transform: `translateY(${interpolate(beatSpring, [0, 1], [18, 0])}px) scale(${interpolate(beatSpring, [0, 1], [0.97, 1])})`,
                  opacity: interpolate(beatSpring, [0, 1], [0.4, 1]),
                  backgroundColor: 'rgba(15, 30, 58, 0.94)',
                  border: `2px solid ${effect === 'glitch-alert' ? '#F59E0B' : accent}`,
                  boxShadow: `0 0 28px ${effect === 'glitch-alert' ? '#F59E0B33' : `${accent}33`}`,
                  borderRadius: 16,
                  padding: '26px 30px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  gap: 10,
                }}
              >
                <div style={{ color: effect === 'glitch-alert' ? '#FBBF24' : accent, fontSize: 15, fontWeight: 800, letterSpacing: '0.08em' }}>
                  SPOTLIGHT FOCUS • {activeNode.label} ({effectShortName})
                </div>
                <div style={{ color: '#F8FAFC', fontSize: 28, fontWeight: 700, lineHeight: 1.4 }}>
                  <AnimatedMetricText
                    text={focusedPt}
                    triggerFrame={cueStartFrame}
                    highlightColor={effect === 'glitch-alert' ? '#FBBF24' : accent}
                  />
                </div>
              </div>
              <LiveTelemetryWidget
                title="BUS / SIGNAL TELEMETRY"
                accentColor={accent}
                effect={effect}
                beatIndex={activeCue.beatIndex}
                activeLabel={activeNode.label}
              />
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 22 }}>
              {scene.keyPoints.slice(0, 4).map((pt, i) => {
                const p = spring({
                  frame: Math.max(
                    0,
                    frame - getItemRevealFrame(i, scene.keyPoints.slice(0, 4).length, 6 + i * 4)
                  ),
                  fps,
                  config: springConfig,
                });
                const isFocusedPt = i === targetIndex % Math.max(1, Math.min(4, scene.keyPoints.length));
                const ptScale = isFocusedPt ? interpolate(beatSpring, [0, 1], [0.98, 1.025]) : 0.98;
                return (
                  <div
                    key={i}
                    style={{
                      transform: `translateY(${interpolate(p, [0, 1], [24, 0])}px) scale(${ptScale})`,
                      opacity: isFocusedPt ? p : p * 0.52,
                      backgroundColor: isFocusedPt ? 'rgba(15, 30, 58, 0.92)' : 'rgba(15, 23, 42, 0.8)',
                      border: `1px solid ${isFocusedPt ? `${accent}88` : 'rgba(148,163,184,0.2)'}`,
                      boxShadow: isFocusedPt ? `0 0 20px ${accent}28` : 'none',
                      borderRadius: 14,
                      padding: '22px 26px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 16,
                    }}
                  >
                    <div
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        backgroundColor: accent,
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ color: '#E2E8F0', fontSize: 23, lineHeight: 1.4 }}>
                      <AnimatedMetricText
                        text={pt}
                        triggerFrame={isFocusedPt ? cueStartFrame : 6 + i * 4}
                        highlightColor={isFocusedPt ? accent : undefined}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 4. PROTOCOL TIMELINE
  if (scene.template === 'protocol-timeline') {
    const steps = scene.diagramData?.protocolSteps || [
      { actor: 'HOST', target: 'DEVICE', message: 'Initialize & Handshake', timing: 'T0 + 10ms' },
      { actor: 'DEVICE', target: 'HOST', message: 'Capabilities Ack', timing: 'T0 + 25ms' },
      { actor: 'HOST', target: 'DEVICE', message: 'Config & Link Up', timing: 'T0 + 60ms' },
      { actor: 'DEVICE', target: 'HOST', message: 'Data Transfer Ready', timing: 'T0 + 100ms' },
    ];

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif',
            zIndex: 10,
          }}
        >
          {renderHeader()}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, justifyContent: 'center' }}>
            {steps.map((st, i) => {
              const delay = effect === 'cascade-reveal' ? Math.round((i / Math.max(1, steps.length)) * sceneTotalFrames * 0.25) : i * 4;
              const scheduledDelay = getItemRevealFrame(i, steps.length, delay);
              const p = spring({ frame: Math.max(0, frame - scheduledDelay), fps, config: springConfig });
              const currentActiveIdx =
                allCues.length > 1
                  ? targetIndex % steps.length
                  : scene.diagramData?.activeStepIndex ??
                    Math.min(steps.length - 1, Math.floor(sceneProgress * steps.length));
              const isAlertStep = effect === 'glitch-alert' && i === currentActiveIdx;
              const isActiveStep = i === currentActiveIdx;
              const isPassed = i < currentActiveIdx;
              const rowScale = isActiveStep
                ? interpolate(beatSpring, [0, 1], [0.985, 1.025])
                : 0.98;

              return (
                <div
                  key={i}
                  style={{
                    transform: `translateX(${interpolate(p, [0, 1], [-60, 0])}px) scale(${rowScale})`,
                    opacity: isActiveStep ? p : p * 0.52,
                    display: 'grid',
                    gridTemplateColumns: '170px 190px 1fr 190px',
                    alignItems: 'center',
                    gap: 24,
                    backgroundColor: isAlertStep
                      ? 'rgba(120, 53, 15, 0.35)'
                      : isActiveStep
                      ? 'rgba(15, 30, 58, 0.96)'
                      : 'rgba(15, 23, 42, 0.86)',
                    border: `${isActiveStep ? 2 : 1}px solid ${isAlertStep ? '#F59E0B' : isActiveStep ? accent : `${accent}44`}`,
                    borderRadius: 16,
                    padding: '24px 32px',
                    boxShadow: isActiveStep ? `0 0 28px ${isAlertStep ? '#F59E0B44' : `${accent}44`}` : 'none',
                  }}
                >
                  <div style={{ color: isAlertStep ? '#FBBF24' : accent, fontSize: 20, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {st.timing || `STEP ${i + 1}`}
                  </div>
                  <div
                    style={{
                      backgroundColor: `${accent}20`,
                      border: `1px solid ${accent}66`,
                      borderRadius: 8,
                      padding: '8px 14px',
                      color: '#FFFFFF',
                      fontSize: 20,
                      fontWeight: 700,
                      textAlign: 'center',
                    }}
                  >
                    {st.actor} → {st.target}
                  </div>
                  <div style={{ color: '#F1F5F9', fontSize: 25, fontWeight: 600 }}>
                    <AnimatedMetricText
                      text={st.message}
                      triggerFrame={isActiveStep ? cueStartFrame : delay}
                      highlightColor={isActiveStep ? accent : undefined}
                    />
                  </div>
                  <div
                    style={{
                      color: isAlertStep ? '#FBBF24' : isPassed || !isActiveStep ? '#10B981' : accent,
                      fontSize: 18,
                      fontWeight: 700,
                      textAlign: 'right',
                    }}
                  >
                    {isAlertStep ? 'TIMEOUT RISK ⚠' : isActiveStep ? 'ACTIVE ▶' : 'VERIFIED ✓'}
                  </div>
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 5. COMPARISON MATRIX
  if (scene.template === 'comparison-matrix') {
    const headers = scene.diagramData?.comparisonHeaders || ['Baseline Spec', 'Target / Next-Gen'];
    const rows = scene.diagramData?.comparisonRows || [
      { metric: 'Bandwidth / Throughput', optionA: 'Standard', optionB: '2.4x Enhanced', highlight: 'B' as const },
      { metric: 'Signal Integrity', optionA: 'Nominal', optionB: 'Low Jitter / High SNR', highlight: 'B' as const },
      { metric: 'Power Efficiency', optionA: 'Baseline', optionB: '-35% Active Power', highlight: 'B' as const },
    ];

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif',
            zIndex: 10,
          }}
        >
          {renderHeader()}
          <div
            style={{
              backgroundColor: 'rgba(11, 17, 32, 0.9)',
              border: `1px solid ${accent}44`,
              borderRadius: 20,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1.1fr 1fr 1fr',
                backgroundColor: 'rgba(15, 23, 42, 0.98)',
                padding: '22px 34px',
                borderBottom: `2px solid ${accent}55`,
                fontSize: 22,
                fontWeight: 800,
              }}
            >
              <div style={{ color: '#94A3B8' }}>ENGINEERING METRIC</div>
              <div style={{ color: '#E2E8F0' }}>{headers[0]}</div>
              <div style={{ color: accent }}>{headers[1]}</div>
            </div>

            {rows.map((r, i) => {
              const p = spring({
                frame: Math.max(0, frame - getItemRevealFrame(i, rows.length, 4 + i * 4)),
                fps,
                config: springConfig,
              });
              const isRowFocused = i === targetIndex % Math.max(1, rows.length);
              const rowAccent = effect === 'glitch-alert' && isRowFocused ? '#F59E0B' : accent;
              const rowScale = isRowFocused
                ? interpolate(beatSpring, [0, 1], [0.99, 1.015])
                : 0.99;
              return (
                <div
                  key={i}
                  style={{
                    opacity: isRowFocused ? p : p * 0.55,
                    transform: `translateY(${interpolate(p, [0, 1], [18, 0])}px) scale(${rowScale})`,
                    display: 'grid',
                    gridTemplateColumns: '1.1fr 1fr 1fr',
                    padding: '24px 34px',
                    backgroundColor: isRowFocused ? `${rowAccent}18` : 'transparent',
                    borderLeft: isRowFocused ? `6px solid ${rowAccent}` : '6px solid transparent',
                    borderBottom: '1px solid rgba(148,163,184,0.14)',
                    fontSize: 24,
                    alignItems: 'center',
                    gap: 18,
                  }}
                >
                  <div>
                    <div style={{ color: '#F8FAFC', fontWeight: 700 }}>{r.metric}</div>
                    <AnimatedComparisonBar
                      labelA={r.optionA}
                      labelB={r.optionB}
                      accentColor={rowAccent}
                      triggerFrame={isRowFocused ? cueStartFrame : 4 + i * 4}
                      highlight={r.highlight}
                    />
                  </div>
                  <div style={{ color: r.highlight === 'A' ? '#10B981' : '#CBD5E1', fontWeight: r.highlight === 'A' ? 700 : 400 }}>
                    <AnimatedMetricText
                      text={r.optionA}
                      triggerFrame={isRowFocused ? cueStartFrame : 4 + i * 4}
                    />
                  </div>
                  <div style={{ color: r.highlight === 'B' ? rowAccent : '#CBD5E1', fontWeight: r.highlight === 'B' ? 800 : 400 }}>
                    <AnimatedMetricText
                      text={r.optionB}
                      triggerFrame={isRowFocused ? cueStartFrame : 4 + i * 4}
                      highlightColor={r.highlight === 'B' ? rowAccent : undefined}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 5b. PACKET / FRAME BIT-FIELD DISSECTION
  if (scene.template === 'packet-frame') {
    const fields = scene.diagramData?.packetFields || [
      { name: 'Frame Ctrl', bits: '2B', value: '0x0080', description: '協定類型與控制旗標', color: '#38BDF8', highlight: true },
      { name: 'Addr / ID', bits: '6B', value: 'RA / TA', description: '來源與目的端位址', color: '#6366F1' },
      { name: 'Payload', bits: '0–2312B', value: 'Data / IE', description: '主要協商資訊與負載', color: '#10B981', highlight: true },
      { name: 'FCS / CRC', bits: '4B', value: 'CRC-32', description: '整幀完整性校驗碼', color: '#F59E0B' },
    ];
    const activeFieldIdx =
      allCues.length > 1
        ? targetIndex % Math.max(1, fields.length)
        : Math.min(fields.length - 1, Math.floor(sceneProgress * fields.length));
    const activeField = fields[activeFieldIdx] || fields[0];
    const formatBits = (bits: string | number | undefined) => {
      if (bits === undefined || bits === null || bits === '') return '—';
      const s = String(bits).trim();
      return /^\d+$/.test(s) ? `${s} bits` : s;
    };
    const scanProgress = (frame % 75) / 75;

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif',
            zIndex: 10,
          }}
        >
          {renderHeader()}
          <div
            style={{
              backgroundColor: 'rgba(11, 17, 32, 0.92)',
              border: `1px solid ${accent}44`,
              borderRadius: 20,
              padding: '30px 34px',
              display: 'flex',
              flexDirection: 'column',
              gap: 28,
              flex: 1,
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Bitstream bar */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, fontSize: 15, color: '#94A3B8', fontWeight: 700, letterSpacing: '0.08em' }}>
                <span>FRAME BITSTREAM LAYOUT • {fields.length} FIELDS</span>
                <span style={{ color: accent }}>ACTIVE FIELD: {activeField.name}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  position: 'relative',
                  padding: 10,
                  borderRadius: 16,
                  backgroundColor: 'rgba(15, 23, 42, 0.95)',
                  border: '1px solid rgba(148,163,184,0.2)',
                }}
              >
                {fields.map((f, i) => {
                  const p = spring({
                    frame: Math.max(0, frame - getItemRevealFrame(i, fields.length, i * 4)),
                    fps,
                    config: springConfig,
                  });
                  const isFocused = i === activeFieldIdx;
                  const fieldColor = f.color || accent;
                  const flexWeight = /payload|body|addr/i.test(f.name) ? 1.8 : 1;
                  return (
                    <div
                      key={i}
                      style={{
                        flex: flexWeight,
                        opacity: isFocused ? p : p * 0.62,
                        transform: `translateY(${interpolate(p, [0, 1], [16, 0])}px) scale(${
                          isFocused ? interpolate(beatSpring, [0, 1], [0.99, 1.03]) : 0.98
                        })`,
                        backgroundColor: isFocused ? `${fieldColor}26` : 'rgba(15, 23, 42, 0.9)',
                        border: `2px solid ${isFocused ? fieldColor : `${fieldColor}55`}`,
                        boxShadow: isFocused ? `0 0 28px ${fieldColor}44` : 'none',
                        borderRadius: 12,
                        padding: '18px 16px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        minHeight: 132,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 800,
                            color: fieldColor,
                            backgroundColor: `${fieldColor}1F`,
                            padding: '3px 8px',
                            borderRadius: 6,
                          }}
                        >
                          {formatBits(f.bits)}
                        </span>
                        {isFocused && (
                          <span style={{ fontSize: 12, fontWeight: 800, color: '#F8FAFC' }}>FOCUS</span>
                        )}
                      </div>
                      <div style={{ fontSize: 22, fontWeight: 800, color: '#F8FAFC', marginTop: 10 }}>
                        {f.name}
                      </div>
                      <div style={{ fontSize: 15, color: '#CBD5E1', fontFamily: 'ui-monospace, Consolas, monospace', marginTop: 6 }}>
                        {f.value || '—'}
                      </div>
                    </div>
                  );
                })}
                {/* Moving packet scan pulse */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${scanProgress * 100}%`,
                    width: 4,
                    background: `linear-gradient(180deg, transparent, ${accent}, transparent)`,
                    boxShadow: `0 0 18px ${accent}`,
                    pointerEvents: 'none',
                  }}
                />
              </div>
            </div>

            {/* Active field spotlight detail */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 22, flex: 1 }}>
              <div
                style={{
                  backgroundColor: 'rgba(15, 30, 58, 0.94)',
                  border: `2px solid ${activeField.color || accent}`,
                  boxShadow: `0 0 30px ${(activeField.color || accent)}33`,
                  borderRadius: 16,
                  padding: '26px 30px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                }}
              >
                <div style={{ fontSize: 15, fontWeight: 800, color: activeField.color || accent, letterSpacing: '0.08em', marginBottom: 10 }}>
                  FIELD INSPECTOR • {formatBits(activeField.bits)} • {activeField.value || 'BIT FIELD'}
                </div>
                <div style={{ fontSize: 34, fontWeight: 800, color: '#F8FAFC', marginBottom: 12 }}>
                  {activeField.name}
                </div>
                <div style={{ fontSize: 23, color: '#CBD5E1', lineHeight: 1.48 }}>
                  {activeField.description || scene.keyPoints[activeFieldIdx] || scene.visualDescription}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, justifyContent: 'center' }}>
                {scene.keyPoints.slice(0, 3).map((pt, idx) => (
                  <div
                    key={idx}
                    style={{
                      backgroundColor: 'rgba(15, 23, 42, 0.85)',
                      border: `1px solid ${idx === activeFieldIdx % Math.max(1, scene.keyPoints.length) ? accent : 'rgba(148,163,184,0.2)'}`,
                      borderLeft: `4px solid ${accent}`,
                      borderRadius: 12,
                      padding: '14px 18px',
                      fontSize: 19,
                      color: '#E2E8F0',
                      fontWeight: 600,
                    }}
                  >
                    {pt}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 5c. STATE MACHINE TRANSITION DIAGRAM
  if (scene.template === 'state-machine') {
    const states = scene.diagramData?.stateNodes || [
      { id: 's1', label: 'INIT', sublabel: '掃描 / 偵測', status: 'normal' as const },
      { id: 's2', label: 'AUTH', sublabel: '身分驗證', status: 'normal' as const },
      { id: 's3', label: 'NEGOTIATE', sublabel: '參數協商', status: 'active' as const },
      { id: 's4', label: 'ACTIVE', sublabel: '高速傳輸', status: 'success' as const },
    ];
    const transitions = scene.diagramData?.stateTransitions || [
      { from: states[0]?.id || 's1', to: states[1]?.id || 's2', trigger: 'Detect OK' },
      { from: states[1]?.id || 's2', to: states[2]?.id || 's3', trigger: 'Auth OK' },
      { from: states[2]?.id || 's3', to: states[3]?.id || 's4', trigger: 'Link Up' },
    ];
    const activeStateIdx =
      allCues.length > 1
        ? targetIndex % Math.max(1, states.length)
        : Math.min(states.length - 1, Math.floor(sceneProgress * states.length));
    const errorTransitions = transitions.filter((t) => t.isErrorPath);

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif',
            zIndex: 10,
          }}
        >
          {renderHeader()}
          <div
            style={{
              backgroundColor: 'rgba(11, 17, 32, 0.92)',
              border: `1px solid ${accent}44`,
              borderRadius: 20,
              padding: '34px 36px',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 24,
            }}
          >
            {/* Horizontal State Chain */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 12 }}>
              {states.map((st, i) => {
                const p = spring({
                  frame: Math.max(0, frame - getItemRevealFrame(i, states.length, i * 5)),
                  fps,
                  config: springConfig,
                });
                const isFocused = i === activeStateIdx;
                const statusColor =
                  st.status === 'error'
                    ? '#F59E0B'
                    : st.status === 'success'
                    ? '#10B981'
                    : isFocused
                    ? accent
                    : '#64748B';
                const nextTransition = transitions.find(
                  (t) => !t.isErrorPath && t.from === st.id && t.to === states[i + 1]?.id
                );
                return (
                  <React.Fragment key={st.id || i}>
                    <div
                      style={{
                        flex: 1,
                        opacity: isFocused ? p : p * 0.65,
                        transform: `translateY(${interpolate(p, [0, 1], [22, 0])}px) scale(${
                          isFocused ? interpolate(beatSpring, [0, 1], [0.98, 1.05]) : 0.97
                        })`,
                        backgroundColor: isFocused ? `${statusColor}24` : 'rgba(15, 23, 42, 0.94)',
                        border: `2px solid ${isFocused ? statusColor : `${statusColor}66`}`,
                        boxShadow: isFocused ? `0 0 34px ${statusColor}44` : 'none',
                        borderRadius: 18,
                        padding: '24px 18px',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 800, color: statusColor, letterSpacing: '0.1em', marginBottom: 8 }}>
                        STATE 0{i + 1} {isFocused ? '• ACTIVE' : ''}
                      </div>
                      <div style={{ fontSize: states.length >= 5 ? 21 : 26, fontWeight: 800, color: '#F8FAFC', wordBreak: 'keep-all' }}>{st.label}</div>
                      {st.sublabel && (
                        <div style={{ fontSize: states.length >= 5 ? 14 : 16, color: '#CBD5E1', marginTop: 8 }}>{st.sublabel}</div>
                      )}
                    </div>
                    {i < states.length - 1 && (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: states.length >= 5 ? 64 : 92 }}>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: i === activeStateIdx ? accent : '#94A3B8',
                            marginBottom: 6,
                            textAlign: 'center',
                          }}
                        >
                          {nextTransition?.trigger || 'NEXT'}
                        </div>
                        <div
                          style={{
                            width: states.length >= 5 ? 50 : 76,
                            height: 3,
                            backgroundColor: i <= activeStateIdx ? accent : 'rgba(148,163,184,0.35)',
                            position: 'relative',
                          }}
                        >
                          <div
                            style={{
                              position: 'absolute',
                              right: -2,
                              top: -5,
                              width: 0,
                              height: 0,
                              borderTop: '6px solid transparent',
                              borderBottom: '6px solid transparent',
                              borderLeft: `10px solid ${i <= activeStateIdx ? accent : 'rgba(148,163,184,0.5)'}`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Error / Recovery Return Path Banner */}
            {errorTransitions.length > 0 && (
              <div
                style={{
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  border: '1px dashed rgba(245, 158, 11, 0.65)',
                  borderRadius: 14,
                  padding: '16px 24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ color: '#FBBF24', fontSize: 16, fontWeight: 800, letterSpacing: '0.06em' }}>
                  ⚠ EXCEPTION / RECOVERY PATH
                </span>
                <span style={{ color: '#FDE68A', fontSize: 19, fontWeight: 700 }}>
                  {errorTransitions.map((e) => `${e.from.toUpperCase()} ──(${e.trigger})──▶ ${e.to.toUpperCase()}`).join('   |   ')}
                </span>
              </div>
            )}

            {/* Bottom Key Points */}
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(3, Math.max(1, scene.keyPoints.length))}, 1fr)`, gap: 16 }}>
              {scene.keyPoints.slice(0, 3).map((pt, idx) => (
                <div
                  key={idx}
                  style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.86)',
                    border: `1px solid ${idx === activeStateIdx % Math.max(1, scene.keyPoints.length) ? accent : 'rgba(148,163,184,0.2)'}`,
                    borderRadius: 12,
                    padding: '16px 20px',
                    fontSize: 19,
                    color: '#E2E8F0',
                    fontWeight: 600,
                  }}
                >
                  {pt}
                </div>
              ))}
            </div>
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 5d. CODE / CLI / LOG INSPECTOR
  if (scene.template === 'code-log') {
    const lines = scene.diagramData?.codeLines || [
      { lineNo: 1, text: '[00.012] INIT: system interface online', level: 'normal' as const },
      { lineNo: 2, text: '[00.048] HANDSHAKE: capability negotiated OK', level: 'success' as const, annotation: '基礎協商完成' },
      { lineNo: 3, text: '[00.194] ERROR: link training timeout (err=-110)', level: 'error' as const, annotation: '關鍵異常點：需檢查時脈與實體鏈路' },
    ];
    const activeLineIdx =
      allCues.length > 1
        ? targetIndex % Math.max(1, lines.length)
        : Math.min(lines.length - 1, Math.floor(sceneProgress * lines.length));
    const activeLine = lines[activeLineIdx] || lines[0];
    const levelColorMap: Record<string, string> = {
      normal: '#94A3B8',
      highlight: accent,
      warn: '#F59E0B',
      error: '#EF4444',
      success: '#10B981',
    };

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif',
            zIndex: 10,
          }}
        >
          {renderHeader()}
          <div style={{ display: 'grid', gridTemplateColumns: '1.65fr 1fr', gap: 24, flex: 1 }}>
            {/* Terminal Window */}
            <div
              style={{
                backgroundColor: '#070C18',
                border: `1px solid ${accent}44`,
                borderRadius: 18,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  backgroundColor: 'rgba(15, 23, 42, 0.96)',
                  borderBottom: '1px solid rgba(148,163,184,0.18)',
                  padding: '14px 22px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: '#EF4444' }} />
                  <span style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: '#F59E0B' }} />
                  <span style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: '#10B981' }} />
                  <span style={{ marginLeft: 12, color: '#E2E8F0', fontSize: 16, fontWeight: 700, fontFamily: 'ui-monospace, Consolas, monospace' }}>
                    {scene.diagramData?.codeTitle || 'diagnostic-trace.log'}
                  </span>
                </div>
                <span style={{ color: accent, fontSize: 13, fontWeight: 800, letterSpacing: '0.08em' }}>
                  {(scene.diagramData?.codeLanguage || 'LOG').toUpperCase()}
                </span>
              </div>

              <div style={{ padding: '20px 18px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1, justifyContent: 'center' }}>
                {lines.map((line, i) => {
                  const p = spring({
                    frame: Math.max(0, frame - getItemRevealFrame(i, lines.length, i * 4)),
                    fps,
                    config: springConfig,
                  });
                  const isFocused = i === activeLineIdx;
                  const lineColor = levelColorMap[line.level || 'normal'] || '#94A3B8';
                  return (
                    <div
                      key={i}
                      style={{
                        opacity: isFocused ? p : p * 0.62,
                        transform: `translateX(${interpolate(p, [0, 1], [-14, 0])}px)`,
                        backgroundColor: isFocused ? `${lineColor}20` : 'rgba(15, 23, 42, 0.45)',
                        borderLeft: `5px solid ${isFocused ? lineColor : 'transparent'}`,
                        borderRadius: 10,
                        padding: '14px 16px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 14,
                        fontFamily: 'ui-monospace, Consolas, monospace',
                      }}
                    >
                      <span style={{ color: '#64748B', fontSize: 15, minWidth: 28, textAlign: 'right' }}>
                        {String(line.lineNo ?? i + 1).padStart(2, '0')}
                      </span>
                      <span
                        style={{
                          color: line.level === 'error' ? '#FCA5A5' : line.level === 'warn' ? '#FDE68A' : line.level === 'success' ? '#6EE7B7' : '#F1F5F9',
                          fontSize: 18,
                          fontWeight: isFocused ? 700 : 500,
                          lineHeight: 1.4,
                          wordBreak: 'break-word',
                        }}
                      >
                        {line.text}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Annotation Callout */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div
                style={{
                  flex: 1,
                  backgroundColor: 'rgba(15, 30, 58, 0.94)',
                  border: `2px solid ${levelColorMap[activeLine.level || 'highlight'] || accent}`,
                  borderRadius: 18,
                  padding: '28px 26px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    color: levelColorMap[activeLine.level || 'highlight'] || accent,
                    fontSize: 15,
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    marginBottom: 12,
                  }}
                >
                  LINE {String(activeLine.lineNo ?? activeLineIdx + 1).padStart(2, '0')} • {(activeLine.level || 'INFO').toUpperCase()}
                </div>
                <div style={{ color: '#F8FAFC', fontSize: 26, fontWeight: 700, lineHeight: 1.45 }}>
                  {activeLine.annotation || scene.keyPoints[activeLineIdx % Math.max(1, scene.keyPoints.length)] || activeLine.text}
                </div>
              </div>
              <LiveTelemetryWidget
                title="TRACE ANALYZER"
                accentColor={accent}
                effect={effect}
                beatIndex={activeCue.beatIndex}
                activeLabel={`LINE ${String(activeLine.lineNo ?? activeLineIdx + 1).padStart(2, '0')}`}
              />
            </div>
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 5e. KPI METRICS SCORECARD
  if (scene.template === 'kpi-metrics') {
    const metrics = scene.diagramData?.kpiMetrics || [
      { label: 'Throughput', value: '4.8 Gbps', delta: '+85%', target: '> 4.0 Gbps', status: 'good' as const },
      { label: 'P99 Latency', value: '3.2 ms', delta: '-60%', target: '< 5.0 ms', status: 'good' as const },
      { label: 'Error Rate', value: '0.42%', delta: '需關注', target: '< 0.1%', status: 'warn' as const },
      { label: 'Active Power', value: '1.85 W', delta: '-22%', target: '< 2.2 W', status: 'good' as const },
    ];
    const activeMetricIdx =
      allCues.length > 1
        ? targetIndex % Math.max(1, metrics.length)
        : Math.min(metrics.length - 1, Math.floor(sceneProgress * metrics.length));
    const statusColorMap: Record<string, string> = {
      good: '#10B981',
      warn: '#F59E0B',
      bad: '#EF4444',
      neutral: accent,
    };

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif',
            zIndex: 10,
          }}
        >
          {renderHeader()}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22, flex: 1 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, metrics.length))}, minmax(0, 1fr))`,
                gap: 22,
                flex: 1,
              }}
            >
              {metrics.slice(0, 4).map((m, i) => {
                const p = spring({
                  frame: Math.max(0, frame - getItemRevealFrame(i, metrics.length, i * 4)),
                  fps,
                  config: springConfig,
                });
                const isFocused = i === activeMetricIdx;
                const badgeColor = statusColorMap[m.status || 'neutral'] || accent;
                return (
                  <div
                    key={i}
                    style={{
                      opacity: isFocused ? p : p * 0.68,
                      transform: `translateY(${interpolate(p, [0, 1], [24, 0])}px) scale(${
                        isFocused ? interpolate(beatSpring, [0, 1], [0.98, 1.04]) : 0.97
                      })`,
                      backgroundColor: isFocused ? 'rgba(15, 30, 58, 0.96)' : 'rgba(11, 17, 32, 0.9)',
                      border: `2px solid ${isFocused ? badgeColor : 'rgba(148,163,184,0.22)'}`,
                      boxShadow: isFocused ? `0 0 34px ${badgeColor}40` : 'none',
                      borderRadius: 20,
                      padding: '28px 24px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 17, fontWeight: 700, color: '#94A3B8' }}>{m.label}</span>
                      {m.delta && (
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 800,
                            color: badgeColor,
                            backgroundColor: `${badgeColor}20`,
                            padding: '4px 10px',
                            borderRadius: 999,
                          }}
                        >
                          {m.delta}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 48, fontWeight: 900, color: '#F8FAFC', letterSpacing: '-0.02em', margin: '18px 0' }}>
                      <AnimatedMetricText
                        text={m.value}
                        triggerFrame={isFocused ? cueStartFrame : 4 + i * 4}
                        highlightColor={badgeColor}
                      />
                    </div>
                    <div style={{ borderTop: '1px solid rgba(148,163,184,0.18)', paddingTop: 14, fontSize: 15, color: '#CBD5E1' }}>
                      TARGET: <span style={{ color: badgeColor, fontWeight: 700 }}>{m.target || 'SPEC'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <LiveTelemetryWidget
              title="BENCHMARK TELEMETRY"
              accentColor={accent}
              effect={effect}
              beatIndex={activeCue.beatIndex}
              activeLabel={metrics[activeMetricIdx]?.label || 'KPI'}
            />
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 5f. FAULT TREE ROOT-CAUSE DECISION DIAGRAM
  if (scene.template === 'fault-tree') {
    const faultRoot = scene.diagramData?.faultRoot || scene.title;
    const branches = scene.diagramData?.faultBranches || [
      { symptom: '供電軌壓降', check: '量測 VR 輸出與 PWRGD', passAction: '進入時脈驗證', failRootCause: 'PMIC 保護或負載短路', severity: 'high' as const },
      { symptom: '時脈偏移 / 重置卡死', check: '量測 RefClk 與 PLT_RST#', passAction: '轉查協定層', failRootCause: '晶振異常或 EC 時序中斷', severity: 'high' as const },
      { symptom: '協定逾時 / 降速', check: '檢視 AER / 驅動日誌', passAction: '檢查上層系統', failRootCause: 'SI 走線失配或韌體相容性', severity: 'medium' as const },
    ];
    const activeBranchIdx =
      allCues.length > 1
        ? targetIndex % Math.max(1, branches.length)
        : Math.min(branches.length - 1, Math.floor(sceneProgress * branches.length));

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif',
            zIndex: 10,
          }}
        >
          {renderHeader()}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1 }}>
            {/* Top Root Symptom Node */}
            <div
              style={{
                alignSelf: 'center',
                minWidth: 680,
                backgroundColor: 'rgba(239, 68, 68, 0.14)',
                border: '2px solid #EF4444',
                boxShadow: '0 0 28px rgba(239, 68, 68, 0.25)',
                borderRadius: 16,
                padding: '18px 34px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, color: '#FCA5A5', letterSpacing: '0.12em', marginBottom: 4 }}>
                ROOT SYMPTOM • 異常現象起點
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: '#F8FAFC' }}>{faultRoot}</div>
            </div>

            {/* Branch Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.min(3, Math.max(1, branches.length))}, minmax(0, 1fr))`,
                gap: 22,
                flex: 1,
              }}
            >
              {branches.slice(0, 3).map((b, i) => {
                const p = spring({
                  frame: Math.max(0, frame - getItemRevealFrame(i, branches.length, 5 + i * 5)),
                  fps,
                  config: springConfig,
                });
                const isFocused = i === activeBranchIdx;
                const sevColor = b.severity === 'high' ? '#F59E0B' : b.severity === 'low' ? '#38BDF8' : accent;
                return (
                  <div
                    key={i}
                    style={{
                      opacity: isFocused ? p : p * 0.62,
                      transform: `translateY(${interpolate(p, [0, 1], [22, 0])}px) scale(${
                        isFocused ? interpolate(beatSpring, [0, 1], [0.98, 1.03]) : 0.97
                      })`,
                      backgroundColor: isFocused ? 'rgba(15, 30, 58, 0.96)' : 'rgba(11, 17, 32, 0.9)',
                      border: `2px solid ${isFocused ? sevColor : 'rgba(148,163,184,0.22)'}`,
                      boxShadow: isFocused ? `0 0 30px ${sevColor}38` : 'none',
                      borderRadius: 18,
                      padding: '22px 24px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 14,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: sevColor, letterSpacing: '0.08em', marginBottom: 6 }}>
                        BRANCH 0{i + 1} • {(b.severity || 'medium').toUpperCase()} PRIORITY
                      </div>
                      <div style={{ fontSize: 23, fontWeight: 800, color: '#F8FAFC', marginBottom: 10 }}>
                        {b.symptom}
                      </div>
                      <div
                        style={{
                          backgroundColor: 'rgba(15, 23, 42, 0.9)',
                          border: '1px solid rgba(148,163,184,0.2)',
                          borderRadius: 10,
                          padding: '12px 14px',
                          fontSize: 17,
                          color: '#CBD5E1',
                        }}
                      >
                        <strong style={{ color: accent }}>量測檢查：</strong>
                        {b.check}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div
                        style={{
                          backgroundColor: 'rgba(16, 185, 129, 0.12)',
                          borderLeft: '4px solid #10B981',
                          borderRadius: 8,
                          padding: '10px 14px',
                          fontSize: 16,
                          color: '#A7F3D0',
                        }}
                      >
                        <strong>PASS → </strong>
                        {b.passAction}
                      </div>
                      <div
                        style={{
                          backgroundColor: 'rgba(239, 68, 68, 0.14)',
                          borderLeft: '4px solid #EF4444',
                          borderRadius: 8,
                          padding: '10px 14px',
                          fontSize: 16,
                          color: '#FECACA',
                        }}
                      >
                        <strong>FAIL 根因 → </strong>
                        {b.failRootCause}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 6B. DEDICATED CONCLUSION PAGE (SUMMARY TAKEAWAYS)
  if (scene.template === 'summary-takeaways') {
    const takeaways = (scene.keyPoints.length > 0 ? scene.keyPoints : ['掌握核心技術名詞與原理', '善用日常比喻快速定位異常', '立即在實機或抓包環境驗證']).slice(0, 3);
    const rawNextStep = scene.diagramData?.nextStepText;
    const nextStepText =
      (typeof rawNextStep === 'string' && rawNextStep.trim())
        ? rawNextStep.trim()
        : (typeof scene.diagramData?.visualCaption === 'string' && scene.diagramData.visualCaption.trim())
        ? scene.diagramData.visualCaption.trim()
        : '下一步：在實際測試環境抓包驗證並套用本日除錯邏輯';
    const nextStepSpring = spring({
      frame: Math.max(0, frame - 18),
      fps,
      config: { damping: 16, stiffness: 140, mass: 0.75 },
    });

    return (
      <SceneTransitionWrapper
        sceneIndex={scene.index}
        sceneTotalFrames={sceneTotalFrames}
        accentColor={accent}
      >
        <AbsoluteFill
          style={{
            padding: presentationTheme.scenePadding,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            fontFamily: presentationTheme.titleFontFamily,
            zIndex: 10,
            transform: `scale(${cameraBreath})`,
          }}
        >
          {/* Conclusion Header */}
          <div style={{ opacity: headerOpacity, transform: `translateY(${headerY}px)` }}>
            <div
              style={{
                display: 'inline-block',
                padding: '8px 20px',
                borderRadius: 999,
                backgroundColor: 'rgba(16, 185, 129, 0.18)',
                border: '1.5px solid rgba(16, 185, 129, 0.75)',
                color: '#6EE7B7',
                fontFamily: presentationTheme.labelFontFamily,
                fontSize: 18,
                fontWeight: 800,
                letterSpacing: '0.14em',
                marginBottom: 14,
              }}
            >
              COURSE CONCLUSION • KEY TAKEAWAYS
            </div>
            <h1
              style={{
                fontSize: headerTitleFontSize,
                fontWeight: presentationTheme.titleWeight,
                color: '#FFFFFF',
                margin: 0,
                lineHeight: 1.14,
                letterSpacing: presentationTheme.titleLetterSpacing,
              }}
            >
              {scene.title}
            </h1>
          </div>

          {/* 3 Big High-Contrast Takeaway Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${takeaways.length}, minmax(0, 1fr))`,
              gap: 26,
              flex: 1,
              alignItems: 'center',
              marginTop: 22,
              marginBottom: 22,
            }}
          >
            {takeaways.map((pt, i) => {
              const p = spring({
                frame: Math.max(0, frame - getItemRevealFrame(i, takeaways.length, 4 + i * 6)),
                fps,
                config: springConfig,
              });
              const isFocused = i === targetIndex % takeaways.length;
              return (
                <div
                  key={`${pt}-${i}`}
                  style={{
                    height: '100%',
                    maxHeight: 350,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    backgroundColor: isFocused ? 'rgba(15, 30, 58, 0.92)' : presentationTheme.panelSurface,
                    border: `${isFocused ? 2 : 1.5}px solid ${isFocused ? '#10B981' : presentationTheme.panelBorder}`,
                    borderTop: `5px solid ${i === 0 ? accent : i === 1 ? presentationTheme.secondaryAccent : '#10B981'}`,
                    borderRadius: Math.max(14, presentationTheme.panelRadius),
                    padding: '30px 30px',
                    opacity: p,
                    transform: `translateY(${interpolate(p, [0, 1], [28, 0])}px) scale(${isFocused ? 1.02 : 1})`,
                    boxShadow: isFocused ? '0 22px 48px rgba(16, 185, 129, 0.22)' : '0 16px 36px rgba(2, 6, 23, 0.38)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: '50%',
                        backgroundColor: isFocused ? '#10B981' : `${accent}24`,
                        color: isFocused ? '#022C22' : accent,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: presentationTheme.labelFontFamily,
                        fontSize: 22,
                        fontWeight: 900,
                      }}
                    >
                      0{i + 1}
                    </div>
                    <span
                      style={{
                        fontFamily: presentationTheme.labelFontFamily,
                        fontSize: 15,
                        fontWeight: 800,
                        color: isFocused ? '#6EE7B7' : '#94A3B8',
                        letterSpacing: '0.08em',
                      }}
                    >
                      TAKEAWAY
                    </span>
                  </div>
                  <div
                    style={{
                      color: '#F8FAFC',
                      fontSize: 30,
                      fontWeight: 800,
                      lineHeight: 1.38,
                      marginTop: 18,
                    }}
                  >
                    {pt}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Next-Step Action Banner */}
          <div
            style={{
              opacity: nextStepSpring,
              transform: `translateY(${interpolate(nextStepSpring, [0, 1], [16, 0])}px)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 20,
              padding: '20px 30px',
              borderRadius: 14,
              background: `linear-gradient(90deg, rgba(16, 185, 129, 0.2), ${accent}18)`,
              border: '1.5px solid rgba(16, 185, 129, 0.55)',
            }}
          >
            <div
              style={{
                fontFamily: presentationTheme.labelFontFamily,
                fontSize: 18,
                fontWeight: 900,
                color: '#6EE7B7',
                letterSpacing: '0.12em',
                flexShrink: 0,
              }}
            >
              NEXT STEP ▶
            </div>
            <div
              style={{
                flex: 1,
                fontSize: 26,
                fontWeight: 800,
                color: '#F8FAFC',
              }}
            >
              {nextStepText}
            </div>
          </div>
        </AbsoluteFill>
      </SceneTransitionWrapper>
    );
  }

  // 6. DEBUG CHECKLIST
  const activeCardIdx =
    allCues.length > 1
      ? targetIndex % Math.max(1, scene.keyPoints.length)
      : Math.min(
          Math.max(0, scene.keyPoints.length - 1),
          Math.floor(sceneProgress * Math.max(1, scene.keyPoints.length))
        );
  const isChecklistSplit =
    allCues.length >= 3 && activeCue.beatIndex % 2 === 1 && scene.keyPoints.length >= 2;
  const activePointText = scene.keyPoints[activeCardIdx] || scene.title;
  const activeCardAccent = effect === 'glitch-alert' ? '#F59E0B' : accent;

  return (
    <SceneTransitionWrapper
      sceneIndex={scene.index}
      sceneTotalFrames={sceneTotalFrames}
      accentColor={accent}
    >
      <AbsoluteFill
        style={{
          padding: presentationTheme.scenePadding,
          display: 'flex',
          flexDirection: 'column',
          fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif',
          zIndex: 10,
        }}
      >
        {renderHeader()}
        {isChecklistSplit ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 28, flex: 1 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div
                style={{
                  flex: 1,
                  transform: `translateY(${interpolate(beatSpring, [0, 1], [16, 0])}px) scale(${interpolate(beatSpring, [0, 1], [0.97, 1])})`,
                  opacity: interpolate(beatSpring, [0, 1], [0.45, 1]),
                  backgroundColor: 'rgba(15, 30, 58, 0.96)',
                  border: `2px solid ${activeCardAccent}`,
                  boxShadow: `0 0 34px ${activeCardAccent}44`,
                  borderRadius: 20,
                  padding: '34px 38px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                }}
              >
                <div style={{ color: activeCardAccent, fontSize: 18, fontWeight: 800, marginBottom: 14, letterSpacing: '0.06em' }}>
                  {scene.template === 'debug-checklist'
                    ? `ACTIVE TRIAGE STEP 0${activeCardIdx + 1} ▶`
                    : `SPOTLIGHT TAKEAWAY 0${activeCardIdx + 1} ▶`}
                </div>
                <div style={{ color: '#F8FAFC', fontSize: 34, fontWeight: 700, lineHeight: 1.42 }}>
                  <AnimatedMetricText
                    text={activePointText}
                    triggerFrame={cueStartFrame}
                    highlightColor={activeCardAccent}
                  />
                </div>
              </div>
              <LiveTelemetryWidget
                title={scene.template === 'debug-checklist' ? 'DIAGNOSTIC TRACE' : 'KEY METRIC MONITOR'}
                accentColor={accent}
                effect={effect}
                beatIndex={activeCue.beatIndex}
                activeLabel={`STEP 0${activeCardIdx + 1}`}
              />
            </div>

            {/* Compact Step Index List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, justifyContent: 'center' }}>
              {scene.keyPoints.map((pt, i) => {
                const isFocused = i === activeCardIdx;
                return (
                  <div
                    key={i}
                    style={{
                      backgroundColor: isFocused ? 'rgba(15, 30, 58, 0.94)' : 'rgba(15, 23, 42, 0.72)',
                      border: `1px solid ${isFocused ? activeCardAccent : 'rgba(148,163,184,0.18)'}`,
                      borderLeft: `5px solid ${isFocused ? activeCardAccent : 'rgba(148,163,184,0.28)'}`,
                      borderRadius: 12,
                      padding: '16px 20px',
                      opacity: isFocused ? 1 : 0.55,
                      transform: `scale(${isFocused ? 1.02 : 0.98})`,
                    }}
                  >
                    <div style={{ color: isFocused ? activeCardAccent : '#94A3B8', fontSize: 13, fontWeight: 800, marginBottom: 4 }}>
                      0{i + 1} {isFocused ? '• ACTIVE' : ''}
                    </div>
                    <div style={{ color: '#E2E8F0', fontSize: 19, fontWeight: isFocused ? 700 : 500, lineHeight: 1.35 }}>
                      {pt}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <CameraRig
            focusIndex={activeCardIdx}
            totalTargets={scene.keyPoints.length}
            triggerFrame={cueStartFrame}
            zoomScale={allCues.length > 1 ? 1.03 : 1.0}
            layoutMode="grid2x2"
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 26, flex: 1 }}>
              {scene.keyPoints.map((pt, i) => {
                const p = spring({
                  frame: Math.max(0, frame - getItemRevealFrame(i, scene.keyPoints.length, i * 4)),
                  fps,
                  config: springConfig,
                });
                const isFocused = i === activeCardIdx;
                const cardAccent = isFocused && effect === 'glitch-alert' ? '#F59E0B' : accent;
                const cardScale = isFocused
                  ? interpolate(beatSpring, [0, 1], [0.98, 1.035])
                  : 0.96;
                return (
                  <div
                    key={i}
                    style={{
                      transform: `scale(${interpolate(p, [0, 1], [0.92, cardScale])})`,
                      opacity: isFocused ? p : p * 0.5,
                      backgroundColor: isFocused ? 'rgba(15, 30, 58, 0.94)' : 'rgba(15, 23, 42, 0.86)',
                      border: `${isFocused ? 2 : 1}px solid ${isFocused ? cardAccent : `${accent}55`}`,
                      boxShadow: isFocused ? `0 0 30px ${cardAccent}44` : 'none',
                      borderRadius: 18,
                      padding: '30px 32px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                    }}
                  >
                    <div style={{ color: cardAccent, fontSize: 18, fontWeight: 800, marginBottom: 12 }}>
                      {scene.template === 'debug-checklist'
                        ? `STEP 0${i + 1} • ${isFocused ? 'ACTIVE ▶' : 'TRIAGE CHECK'}`
                        : `KEY TAKEAWAY 0${i + 1}${isFocused ? ' • FOCUS' : ''}`}
                    </div>
                    <div style={{ color: '#F8FAFC', fontSize: 27, fontWeight: 600, lineHeight: 1.4 }}>
                      <AnimatedMetricText
                        text={pt}
                        triggerFrame={isFocused ? cueStartFrame : i * 4}
                        highlightColor={isFocused ? cardAccent : undefined}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CameraRig>
        )}
      </AbsoluteFill>
    </SceneTransitionWrapper>
  );
};
