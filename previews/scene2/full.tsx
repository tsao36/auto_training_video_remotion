import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Preview} from './preview';
import {Storybook} from './Storybook';
import pilot from '../../output/pilot-audience/preview-data.json';
import type {TechTrainingVideoProps} from '../../src/remotion/TechTrainingVideo';

const Full = ({data}:{data:TechTrainingVideoProps}) => <><Preview data={data} revised offsetSeconds={0}/><Storybook scenes={data.scenes}/></>;
registerRoot(() => <Composition id="WirelessDetective" component={Full} width={1920} height={1080} fps={30} durationInFrames={9000} defaultProps={{data:pilot as TechTrainingVideoProps}}/>);