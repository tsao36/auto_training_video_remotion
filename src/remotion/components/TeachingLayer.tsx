import {AbsoluteFill, Img, OffthreadVideo, Sequence, useVideoConfig, useCurrentFrame} from 'remotion';
import type {TeachingBeat} from '../../types/training';
import type {sceneTimeline} from '../../utils/teachingTimeline';
import {CAPTION_BAND_HEIGHT} from '../lib/scene-layout-policy';

function LinkDiagram({beat}:{beat:TeachingBeat}) {
  const frame=useCurrentFrame();
  return <svg viewBox="0 0 1600 650" width="100%" height="100%" style={{background:'#edf4ed',color:'#173f34'}}>
    {[330,1270].map((x,index)=><g key={x}><rect x={x-185} y="196" width="370" height="188" rx="8" fill="#fff" stroke="currentColor" strokeWidth="6"/><text x={x} y="305" textAnchor="middle" fontSize="50" fill="currentColor">{index?beat.peerId||'對端':beat.deviceId||'設備'}</text></g>)}
    {beat.linkState==='advertising'&&[0,1,2].map(step=><path key={step} d={`M${560+step*73} ${252-step*22}q${42+step*15} ${38+step*22} 0 ${76+step*44}`} fill="none" stroke="#14745b" strokeWidth="9" opacity={.35+.65*((frame/50+step/3)%1)}/>)}
    {beat.linkState==='connected'&&<><path d="M515 290H1085" stroke="#14745b" strokeWidth="7"/><circle cx={525+(frame%65)/65*550} cy="290" r="14" fill="#14745b"/></>}
    <text x="800" y="475" textAnchor="middle" fontSize="50" fill="currentColor">{beat.linkState==='connected'?'已建立連線':beat.linkState==='advertising'?'廣播不等於連線':'尚無連線'}</text></svg>;
}

export function TeachingLayer({timeline,assetBase}:{timeline:ReturnType<typeof sceneTimeline>;assetBase:string}) {
  const {fps}=useVideoConfig();
  return <>{timeline.events.map(({beat,frame},index)=>{
    const length=(timeline.events[index+1]?.frame??timeline.frames)-frame;
    if(length<=0)return null;
    const hold=beat.kind==='question'||beat.kind==='answer';
    const media=beat.media;
    const url=media?.url.startsWith('/')?assetBase+media.url:media?.url;
    const hasMedia=!!url&&(beat.kind==='photo'||beat.kind==='footage');
    const style={width:'100%',height:'100%',objectFit:media?.fit??'contain'} as const;
    const start=Math.max(0,Math.round((media?.inSec??0)*fps));
    const end=media?.outSec===undefined?undefined:Math.max(start+1,Math.round(media.outSec*fps));
    return <Sequence key={beat.id} from={frame} durationInFrames={length} name={beat.label}>
      {hold?<AbsoluteFill style={{background:'#132f29',color:'#fff',padding:120,justifyContent:'center',gap:36,fontFamily:'sans-serif'}}><span style={{fontSize:42,color:'#f3ce75'}}>{beat.kind==='question'?'先判斷':'參考答案'}</span><strong style={{fontSize:72}}>{beat.label}</strong></AbsoluteFill>:
      <div style={{position:'absolute',inset:`0 0 ${CAPTION_BAND_HEIGHT}px`,background:hasMedia?'#132f29':undefined}}>
        {beat.kind==='diagram'&&beat.linkState&&<LinkDiagram beat={beat}/>}
        {hasMedia&&(beat.kind==='footage'?<OffthreadVideo src={url!} muted={media?.muted!==false} trimBefore={start} trimAfter={end} style={style}/>:<Img src={url!} style={style}/>)}
        <div style={{position:'absolute',bottom:24,left:48,right:48,color:'white',fontSize:38}}><span style={{background:'#132f29',padding:'4px 12px'}}>{beat.label}</span>{hasMedia&&<div style={{fontSize:26,background:'#132f29',width:'fit-content',padding:'4px 12px'}}>{media?.evidence?'實驗紀錄':'示意素材'} · {[media?.credit,media?.license].filter(Boolean).join(' · ')}</div>}</div>
      </div>}
    </Sequence>;
  })}</>;
}