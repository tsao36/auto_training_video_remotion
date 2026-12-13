import type {SceneSpec, TeachingBeat} from '../types/training';

export type TimedScene = Pick<SceneSpec, 'durationSeconds'> & Partial<Pick<SceneSpec, 'tts' | 'captions' | 'beats'>>;
export function cueIds(captions: NonNullable<SceneSpec['captions']>) {
  const counts = new Map<string, number>();
  return captions.map(({text}) => {
    const key = text.trim();
    const occurrence = (counts.get(key) ?? 0) + 1;
    counts.set(key, occurrence);
    return `${key}#${occurrence}`;
  });
}
function anchorIndex(id:string, captions:NonNullable<SceneSpec['captions']>, ids:string[]) {
  const exact=ids.indexOf(id);
  if(exact>=0)return exact;
  const split=id.lastIndexOf('#'), occurrence=Number(id.slice(split+1));
  if(split<1||occurrence<1)return -1;
  const clean=(value:string)=>value.replace(/[\s\p{P}]/gu,'');
  const wanted=clean(id.slice(0,split));
  if(!wanted)return -1;
  let matches=0;
  for(let start=0;start<captions.length;start++){
    let combined='';
    for(let end=start;end<captions.length&&combined.length<wanted.length;end++)combined+=clean(captions[end].text);
    if(combined===wanted&&++matches===occurrence)return start;
  }
  return -1;
}
export function narrationSeconds(scene:TimedScene) {
  if(scene.tts?.actualDurationSec && scene.tts.actualDurationSec>0)return scene.tts.actualDurationSec;
  const holds=(scene.beats??[]).reduce((sum,beat)=>sum+(['question','answer'].includes(beat.kind)?Math.max(.1,beat.holdSeconds??3):0),0);
  return Math.max(.1,(scene.durationSeconds||1)-holds);
}
export function sceneTimeline(scene: TimedScene, fps = 30) {
  const seconds = narrationSeconds(scene);
  const hasPostSpeechBeat = scene.beats?.some(beat => beat.kind === 'question' || beat.kind === 'answer');
  const speechFrames = Math.max(1, hasPostSpeechBeat ? Math.ceil(seconds * fps) : Math.round(seconds * fps));
  const captions = scene.captions ?? [];
  const ids = cueIds(captions);
  let end = speechFrames;
  const missing: string[] = [];
  const events: {beat: TeachingBeat; frame: number}[] = [];
  for (const beat of scene.beats ?? []) {
    if (beat.kind === 'question' || beat.kind === 'answer') {
      events.push({beat, frame: end});
      end += Math.max(1, Math.round((beat.holdSeconds ?? 3) * fps));
    } else {
      const index = beat.cueId ? anchorIndex(beat.cueId,captions,ids) : -1;
      if (beat.cueId && index < 0) { missing.push(beat.id); continue; }
      events.push({beat, frame: index < 0 ? 0 : Math.round(captions[index].startMs * fps / 1000)});
    }
  }
  return {frames: Math.max(fps, end), speechFrames, events: events.sort((left,right)=>left.frame-right.frame), missing};
}
export const projectFrames = (scenes: TimedScene[], fps = 30) => scenes.reduce((sum, scene) => sum + sceneTimeline(scene, fps).frames, 0);

export function replaceTeachingMedia(scenes:SceneSpec[], sceneId:string, beatId:string, media:TeachingBeat['media'], shared:boolean) {
  const source=scenes.find(scene=>scene.id===sceneId)?.beats?.find(beat=>beat.id===beatId);
  if(!source || !media)return scenes;
  return scenes.map(scene=>{
    const matches=(beat:TeachingBeat)=>(scene.id===sceneId&&beat.id===beatId)||Boolean(shared&&source.deviceId&&beat.deviceId===source.deviceId&&beat.kind===source.kind);
    if(!scene.beats?.some(matches))return scene;
    const asset={url:media.url,credit:media.credit,source:media.source,license:media.license,evidence:media.evidence};
    return {...scene,beats:scene.beats.map(beat=>matches(beat)?{...beat,media:scene.id===sceneId&&beat.id===beatId?media:{...beat.media,...asset}}:beat),review:scene.review?{...scene.review,storyboard:{status:'pending' as const}}:undefined};
  });
}