import React, { forwardRef } from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import { TechTrainingVideo, type TechTrainingVideoProps } from '../remotion/TechTrainingVideo';

export interface RemotionPreviewPlayerProps {
  inputProps: TechTrainingVideoProps;
  durationInFrames: number;
  fps: number;
}

export const RemotionPreviewPlayer = forwardRef<PlayerRef, RemotionPreviewPlayerProps>(
  ({ inputProps, durationInFrames, fps }, ref) => {
    return (
      <Player
        ref={ref}
        component={TechTrainingVideo as unknown as React.FC<Record<string, unknown>>}
        inputProps={inputProps as unknown as Record<string, unknown>}
        durationInFrames={durationInFrames}
        fps={fps}
        compositionWidth={1920}
        compositionHeight={1080}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        controls={false}
        clickToPlay
        bufferStateDelayInMilliseconds={250}
        defaultPremountInSeconds={2}
        showPosterWhenBuffering
      />
    );
  }
);

RemotionPreviewPlayer.displayName = 'RemotionPreviewPlayer';
