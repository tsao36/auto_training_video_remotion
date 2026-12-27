import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Player} from '@remotion/player';
import {Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {TechTrainingVideo, type TechTrainingVideoProps} from '../../src/remotion/TechTrainingVideo';
import {CAPTION_BAND_HEIGHT} from '../../src/remotion/lib/scene-layout-policy';

export function LivingRoom() {
  const {fps} = useVideoConfig();
  const time = useCurrentFrame() / fps;
  const stride = Math.max(0, time - 0.63);
  const step = Math.sin(stride * 11);
  const wave = Array.from({length: 321}, (_, index) => {
    const sample = time - (320 - index) / 170;
    const movement = Math.min(1, Math.max(0, (sample - 0.64) * 4));
    return `${400 + index * 3.75},${775 + Math.sin(sample * 23) * (3 + 37 * movement) + movement * 15 * Math.sin(sample * 41)}`;
  }).join(' ');
  return <svg aria-label="客廳與接收訊號示意" viewBox="0 0 1920 928" style={{position:'absolute',top:0,width:'100%',height:1080-CAPTION_BAND_HEIGHT,background:'#172931',color:'#f9edce',fontFamily:'Microsoft JhengHei, sans-serif'}}>
    <text x="235" y="137" fontSize="53" fill="currentColor" fontWeight="700">關燈後的客廳</text>
    <g fill="none" stroke="#769599" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round">
      <path d="M265 600V223H1645V600M220 600H1700"/><path d="M420 280h225v135H420z M532 280v135 M420 347h225"/>
      <path d="M460 535v-64q0-24 24-24h255q24 0 24 24v64M445 512h40v42h251v-42h45v70H445zM470 582v15m283-15v15" fill="#344c53"/>
      <path d="M1430 517h150m-125 2v75m100-75v75"/><rect x="1451" y="474" width="106" height="32" rx="8" fill="#d5b275"/><path d="M1469 474v-40m68 40v-40" stroke="#e8cb91"/>
    </g>
    <g transform={`translate(${885 + stride * 260} 0)`} opacity={Math.min(1,stride*8)} fill="none" stroke="#f2bd6d" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="0" cy="385" r="24" fill="#f2bd6d" stroke="none"/><path d={`M0 428l-8 71m5-53l${-32*step} 49m32-48l${28*step} 37`.split('m32-48')[0]}/>
      <path d={`M1 442l${33*step} 43 M-8 500l${-39*step} 92 M-8 500l${42*step} 92`}/>
    </g>
    <text x="235" y="698" fontSize="36" fill="#eef0e4">接收訊號（示意）</text>
    <path d="M400 775h1200" stroke="#657d82" strokeWidth="2" strokeDasharray="8 12"/><polyline points={wave} fill="none" stroke="#69d6cb" strokeLinejoin="round" strokeWidth="8"/>
  </svg>;
}

export function Preview({data, revised, offsetSeconds = 10}:{data:TechTrainingVideoProps;revised:boolean;offsetSeconds?:number}) {
  const {fps} = useVideoConfig();
  const agenda = data.scenes[1];
  const hook = agenda.captions!.find(cue => cue.text.includes('關了燈'))!;
  const start = Math.ceil((data.scenes[0].durationSeconds + hook.startMs / 1000 - offsetSeconds) * fps);
  const end = (data.scenes[0].durationSeconds + agenda.durationSeconds - offsetSeconds) * fps;
  return <><Sequence from={-offsetSeconds*fps}><TechTrainingVideo {...data}/></Sequence>{revised && <Sequence name="關燈後的客廳" from={start} durationInFrames={end-start}><LivingRoom/></Sequence>}</>;
}

function Compare({data}:{data:TechTrainingVideoProps}) {
  const [revised, setRevised] = useState(true);
  return <><header><h1>無線小偵探 · 第 2 幕提問</h1><nav aria-label="比較版本">{[false,true].map(version=><button key={String(version)} className="variant" aria-pressed={version === revised} onClick={()=>setRevised(version)}>{version?'新版：客廳':'原版：清單'}</button>)}</nav></header><Player component={Preview} inputProps={{data,revised}} fps={30} durationInFrames={240} compositionWidth={1920} compositionHeight={1080} controls loop initialFrame={98} style={{width:'100%',aspectRatio:'16/9'}}/><p>原片 00:10–00:18 · 無配音預覽</p></>;
}

const mount = typeof document!=='undefined' && location.pathname.startsWith('/previews/scene2') ? document.querySelector<HTMLElement>('main#root') : null;
if (mount) {
  const root = createRoot(mount);
  fetch('/output/pilot-audience/preview-data.json').then(response=>response.json()).then(data=>root.render(<Compare data={data}/>)).catch(()=>root.render(<p>無法載入試跑場景。</p>));
}