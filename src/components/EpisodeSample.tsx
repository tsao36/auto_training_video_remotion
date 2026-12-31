import { Player } from '@remotion/player';
import { TechTrainingVideo } from '../remotion/TechTrainingVideo';
import type { SceneSpec, VideoThemeId, ContentLanguage } from '../types/training';
import { projectFrames } from '../utils/teachingTimeline';

export default function EpisodeSample({
  scenes,
  videoTheme,
  language,
}: {
  scenes: SceneSpec[];
  videoTheme: VideoThemeId;
  language: ContentLanguage;
}) {
  return (
    <Player
      component={TechTrainingVideo as unknown as React.FC<Record<string, unknown>>}
      inputProps={{ projectTitle: scenes[0].title, scenes, videoTheme, language }}
      compositionWidth={1920}
      compositionHeight={1080}
      durationInFrames={projectFrames(scenes)}
      fps={30}
      controls
      style={{ width: '100%', maxWidth: 840 }}
    />
  );
}
