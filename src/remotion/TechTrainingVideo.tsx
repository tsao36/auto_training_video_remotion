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
import { IllustratedPage } from './components/IllustratedPage';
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
