import {sceneTimeline} from '../utils/teachingTimeline';
import {TeachingLayer} from './components/TeachingLayer';
import React, { useMemo } from 'react';
import { AbsoluteFill, Audio, Series, useCurrentFrame, useVideoConfig } from 'remotion';
import { BackgroundMusicConfig, ContentLanguage, Scene3dMode, SceneSpec, VideoCaptionStyle, VideoThemeId } from '../types/training';
import { normalizeSceneCaptions } from '../utils/captions';
import { getVideoTheme, getVideoThemeStyle } from '../utils/videoThemes';
import { HudOverlay } from './components/HudOverlay';
import {Page as WirelessPage} from '../../previews/scene2/Storybook';
import { ScenePrimitiveLayer } from './components/ScenePrimitiveLayer';
import {
  CAPTION_BAND_HEIGHT,
  getSceneStageStyle,
} from './lib/scene-layout-policy';
import { SceneRenderer } from './scenes/SceneRenderer';
import { IllustratedFrame, IllustratedPage } from './components/IllustratedPage';
import { IsoDaylightScene } from './scenes/IsoDaylightScene';

export interface TechTrainingVideoProps {
  projectTitle: string;
  scenes: SceneSpec[];
  audioBaseUrl?: string;
  captionStyle?: Partial<VideoCaptionStyle>;
  videoTheme?: VideoThemeId;
  backgroundMusic?: BackgroundMusicConfig;
  technicalTermsWhitelist?: string[];
  scene3dMode?: Scene3dMode;
  /** Project content language, used so language-aware renderers (e.g. metaphor preset labels) never fall back to the wrong language. */
  language?: ContentLanguage;
}

function EpisodeEnd({
  text,
  frames,
  scene,
  assetBaseUrl,
}: {
  text: string;
  frames: number;
  scene: SceneSpec;
  assetBaseUrl?: string;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = Math.max(0, frames - fps * 10);
  if (frame < start) return null;
  const progress = Math.min(1, (frame - start) / (fps * 0.45));
  return (
    <div
      style={{
        position: 'absolute',
        inset: '0 0 190px',
        display: 'flex',
        alignItems: 'center',
        background: 'linear-gradient(110deg,#081c35 25%,#123348 75%,#0a2035)',
        opacity: progress,
        padding: 110,
        color: 'white',
      }}
    >
      <div
        style={{
          width: '47%',
          fontSize: Math.min(62, 640 / Math.sqrt(text.length)),
          lineHeight: 1.4,
          fontWeight: 700,
          transform: 'translateY(' + (1 - progress) * 30 + 'px)',
        }}
      >
        <div style={{ height: 8, width: 120, background: '#6ce2df', marginBottom: 38 }} />
        {text}
      </div>
      <div
        style={{
          marginLeft: 'auto',
          width: '43%',
          aspectRatio: '16/9',
          border: '3px solid #53a2b0',
          borderRadius: 24,
          background: '#071729',
          overflow: 'hidden',
        }}
      >
        {scene.illustratedBoard && (
          <IllustratedFrame
            board={scene.illustratedBoard}
            title={scene.title}
            progress={Math.min(1, (frame - start) / (fps * 5))}
            assetBaseUrl={assetBaseUrl}
          />
        )}
      </div>
    </div>
  );
}

export const TechTrainingVideo: React.FC<TechTrainingVideoProps> = ({
  projectTitle,
  scenes,
  audioBaseUrl = '',
  captionStyle,
  videoTheme,
  backgroundMusic,
  technicalTermsWhitelist,
  scene3dMode = 'procedural',
  language,
}) => {
  const { fps, durationInFrames } = useVideoConfig();
  const globalFrame = useCurrentFrame();
  const approvedTechnicalTerms = technicalTermsWhitelist ?? [];
  const resolvedMusicUrl = backgroundMusic?.url
    ? backgroundMusic.url.startsWith('http')
      ? backgroundMusic.url
      : `${audioBaseUrl}${backgroundMusic.url}`
    : undefined;
  const normalizedScenes = useMemo(() => scenes.map((scene) => {
    const effectiveDuration = scene.tts.actualDurationSec && scene.tts.actualDurationSec > 0
      ? scene.tts.actualDurationSec
      : scene.durationSeconds;
    return {
      ...scene,
      captions: scene.beats?.length && scene.captions?.length ? scene.captions : normalizeSceneCaptions(scene, effectiveDuration),
    };
  }), [fps, scenes]);

  return (
    <AbsoluteFill style={getVideoThemeStyle(videoTheme, globalFrame)}>
      <Series>
        {normalizedScenes.map((scene) => {
          const effectiveDuration = scene.tts.actualDurationSec && scene.tts.actualDurationSec > 0
            ? scene.tts.actualDurationSec
            : scene.durationSeconds;
          const timeline = sceneTimeline(scene, fps);
          const sceneFrames = timeline.frames;
          const resolvedAudio =
            scene.tts.audioUrl && scene.tts.status === 'ready'
              ? scene.tts.audioUrl.startsWith('http')
                ? scene.tts.audioUrl
                : `${audioBaseUrl}${scene.tts.audioUrl}`
              : undefined;

          // The light style has its own stage and captions; imported slides and wireless shots keep their renderer.
          const isoDaylight = videoTheme === 'iso-daylight' && scene.template !== 'pptx-slide' && !scene.wirelessShot;

          return (
            <Series.Sequence key={scene.id} durationInFrames={sceneFrames}>
              <AbsoluteFill>
                {isoDaylight ? (
                  <IsoDaylightScene
                    scene={scene}
                    projectTitle={projectTitle}
                    duration={effectiveDuration}
                    captionStyle={captionStyle}
                    technicalTermsWhitelist={approvedTechnicalTerms}
                  />
                ) : <>
                <div
                  style={{
                    position: 'absolute',
                    inset: `0 0 ${CAPTION_BAND_HEIGHT}px 0`,
                    overflow: 'hidden',
                  }}
                >
                  {scene.illustratedBoard ? <IllustratedPage board={scene.illustratedBoard} title={scene.title} duration={effectiveDuration} assetBaseUrl={audioBaseUrl} modelUpgrade={scene3dMode==='blender-models'}/> : <div
                    style={getSceneStageStyle()}
                  >
                    <SceneRenderer
                      scene={scene}
                      assetBaseUrl={audioBaseUrl}
                      videoTheme={videoTheme}
                      technicalTermsWhitelist={approvedTechnicalTerms}
                      scene3dMode={scene3dMode}
                      language={language}
                    />
                    <ScenePrimitiveLayer
                      scene={scene}
                      accentColor={scene.animation.accentColor || getVideoTheme(videoTheme).accentColor}
                      audioUrl={resolvedAudio}
                    />
                  </div>}
                </div>
                <HudOverlay
                  projectTitle={projectTitle}
                  scene={scene}
                  totalScenes={scenes.length}
                  globalFrame={globalFrame}
                  totalFrames={durationInFrames}
                  captionStyle={captionStyle}
                  videoTheme={videoTheme}
                  technicalTermsWhitelist={approvedTechnicalTerms}
                />
                </>}
                {scene.wirelessShot && <WirelessPage scene={scene}/>}
                <TeachingLayer timeline={timeline} assetBase={audioBaseUrl}/>
                {scene.endScreen&&<EpisodeEnd scene={scene} assetBaseUrl={audioBaseUrl} text={scene.endScreen} frames={timeline.speechFrames}/>}
                {resolvedAudio && <Audio src={resolvedAudio} />}
              </AbsoluteFill>
            </Series.Sequence>
          );
        })}
      </Series>
      {resolvedMusicUrl && (
        <Audio
          src={resolvedMusicUrl}
          loop={backgroundMusic?.loop ?? true}
          volume={Math.max(0, Math.min(1, backgroundMusic?.volume ?? 0.12))}
        />
      )}
    </AbsoluteFill>
  );
};
