import {projectFrames} from '../utils/teachingTimeline';
import React from 'react';
import { Composition } from 'remotion';
import { TARGET_TOTAL_FRAMES, VIDEO_FPS } from '../types/training';
import { createEmptyProject } from '../utils/planGenerator';
import { TechTrainingVideo, TechTrainingVideoProps } from './TechTrainingVideo';
import { DataStory } from '../compositions/data-story';
import { BrowserFlow } from '../compositions/browser-flow';
import { TitleCard, titleCardDefaultProps } from '../compositions/title-card';
import { WifiConnectionProcess } from '../compositions/wifi-connection';
import { Wifi8NPCA } from './Wifi8NPCA';
import { BluetoothClassicVsLEEn } from './bluetooth/BluetoothClassicVsLEEn';
import { BluetoothClassicVsLEZh } from './bluetooth/BluetoothClassicVsLEZh';
import { btVideoSchema } from './bluetooth/schema';
import { SciDemo, SCI_FPS, SCI_TOTAL } from './sci/SciDemo';
import { WifiVisionFusion, WV_FPS, WV_TOTAL, wifiVisionDefaultProps } from './wifisensing/WifiVisionFusion';

const defaultProject = createEmptyProject('debug-logic');

export const RemotionRoot: React.FC = () => {
  return (
    <>
    <Composition
      id="TechTrainingVideo"
      component={TechTrainingVideo as unknown as React.FC<Record<string, unknown>>}
      durationInFrames={TARGET_TOTAL_FRAMES}
      fps={VIDEO_FPS}
      width={1920}
      height={1080}
      defaultProps={{
        projectTitle: defaultProject.title,
        scenes: defaultProject.scenes,
        audioBaseUrl: '',
        videoTheme: defaultProject.videoTheme,
        scene3dMode: defaultProject.scene3dMode ?? 'procedural',
      }}
      calculateMetadata={({ props }) => {
        const typed = props as unknown as TechTrainingVideoProps;
        return {
          durationInFrames: projectFrames(typed.scenes || [], VIDEO_FPS) || TARGET_TOTAL_FRAMES,
          fps: VIDEO_FPS,
          width: 1920,
          height: 1080,
        };
      }}
    />
    <Composition
      id="DataStory"
      component={DataStory}
      durationInFrames={420}
      fps={VIDEO_FPS}
      width={1920}
      height={1080}
      defaultProps={{
        title: 'Wi-Fi 性能資料故事',
        subtitle: '把量測結果轉成可掃描的工程敘事',
        barData: [
          { label: 'Baseline', value: 100 },
          { label: 'NPCA', value: 125 },
          { label: 'Optimized', value: 138 },
        ],
        metrics: [
          { label: 'Throughput', value: 125, suffix: ' Mbps', delta: '+25%', trend: [88, 96, 101, 112, 125] },
          { label: 'Collision risk', value: 6, suffix: '%', delta: '-8%', trend: [14, 12, 10, 8, 6] },
          { label: 'Sync window', value: 3, suffix: ' ms', delta: '+1 ms', trend: [2, 2, 2.4, 2.8, 3] },
        ],
        steps: [
          { title: 'Detect', description: '確認主頻道受阻' },
          { title: 'Sense', description: '評估非主頻道空閒' },
          { title: 'Grant', description: 'AP 授權指定 STA' },
        ],
      }}
    />
    <Composition
      id="BrowserFlow"
      component={BrowserFlow}
      durationInFrames={168}
      fps={VIDEO_FPS}
      width={1920}
      height={1080}
      defaultProps={{
        url: 'remotionui.com/docs/components',
        title: 'Remotion 元素瀏覽流程',
      }}
    />
    <Composition
      id="Wifi8NPCA"
      component={Wifi8NPCA}
      durationInFrames={9000}
      fps={30}
      width={1920}
      height={1080}
    />
    {/* zh-TW narration: BreezyVoice @ 1.5x */}
    <Composition
      id="BluetoothClassicComparisonWithLowEnergyInAllAspsect"
      component={BluetoothClassicVsLEZh}
      schema={btVideoSchema}
      durationInFrames={36000}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{
        title: '傳統藍牙 vs 低功耗藍牙',
        subtitle: 'Bluetooth Classic (BR/EDR) × Bluetooth Low Energy：全面比較',
        accentColor: '#ffad42',
        classicColor: '#5ab0ff',
        backgroundColor: '#070707',
        inkColor: '#f3eadc',
        captionFontSize: 60,
        bgmVolume: 0.12,
      }}
    />
    {/* English narration: Kokoro-82M @ 1.5x */}
    <Composition
      id="BluetoothClassicComparisonWithLowEnergyInAllAspsectEn"
      component={BluetoothClassicVsLEEn}
      schema={btVideoSchema}
      durationInFrames={36000}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{
        title: 'Bluetooth Classic vs Low Energy',
        subtitle: 'BR/EDR × Bluetooth LE: a complete comparison',
        accentColor: '#ffad42',
        classicColor: '#5ab0ff',
        backgroundColor: '#070707',
        inkColor: '#f3eadc',
        captionFontSize: 60,
        bgmVolume: 0.12,
      }}
    />
    <Composition
      id="BluetoothSCIDemo"
      component={SciDemo}
      durationInFrames={SCI_TOTAL}
      fps={SCI_FPS}
      width={1920}
      height={1080}
      defaultProps={{musicVolume: 0.55}}
    />
    <Composition
      id="WifiVisionFusion"
      component={WifiVisionFusion}
      durationInFrames={WV_TOTAL}
      fps={WV_FPS}
      width={1920}
      height={1080}
      defaultProps={wifiVisionDefaultProps}
    />
    <Composition
      id="WifiVisionFusionNarrated"
      component={WifiVisionFusion}
      durationInFrames={WV_TOTAL}
      fps={WV_FPS}
      width={1920}
      height={1080}
      defaultProps={{...wifiVisionDefaultProps, narration: true}}
    />
    <Composition
      id="AutomaticRunnerTest"
      component={TitleCard}
      durationInFrames={90}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={titleCardDefaultProps}
    />
    <Composition
      id="WifiConnectionProcess"
      component={WifiConnectionProcess}
      durationInFrames={900}
      fps={30}
      width={1920}
      height={1080}
    />
    </>
  );
};
