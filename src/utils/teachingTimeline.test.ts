import {describe, expect, it} from 'vitest';
import type {SceneSpec} from '../types/training';
import {sceneTimeline, projectFrames,replaceTeachingMedia,cueIds} from './teachingTimeline';
import {buildSceneSnapshotTasks} from '../../server/mediaQa';
import {edgeSentenceCaptions} from '../../server/captionAlignment';
const scene = {durationSeconds:8, tts:{actualDurationSec:6}, beats:[{id:'q',kind:'question',label:'Connected?',holdSeconds:3},{id:'a',kind:'answer',label:'Unknown',holdSeconds:2}]} as SceneSpec;
describe('teaching timeline',()=>{
  it('scopes a replacement without mutating scripts, voices, timings or other devices',()=>{
    const make=(id:string,deviceId:string):SceneSpec=>({...scene,id,script:'narration',captions:[],beats:[{id:'p',kind:'photo',label:'photo',deviceId,media:{url:'/original',credit:'author'}}]});
    const input=[make('one','mouse'),make('two','mouse'),make('three','keyboard')];
    const replacement={url:'/lab',credit:'lab'};
    const local=replaceTeachingMedia(input,'one','p',replacement,false);
    expect(local[0].tts).toBe(input[0].tts);expect(local[0].captions).toBe(input[0].captions);expect(local[0].script).toBe(input[0].script);
    expect(local[1]).toBe(input[1]);expect(local[0].beats?.[0].media).toEqual(replacement);
    const shared=replaceTeachingMedia(input,'one','p',replacement,true);
    expect(shared[1].beats?.[0].media).toEqual(replacement);expect(shared[2]).toBe(input[2]);
  });
  it('targets both sides of each visible change and flags a deleted anchor',()=>{
    const captions=edgeSentenceCaptions([JSON.stringify({Metadata:[{Type:'SentenceBoundary',Data:{Offset:2e7,Duration:2e7,text:{Text:'收到廣播。'}}}]})]);
    const [cueId]=cueIds(captions);
    const example={...scene,captions,beats:[{id:'link',kind:'diagram' as const,label:'廣播',cueId},...scene.beats!]};
    expect(sceneTimeline(example).events.map(event=>event.frame)).toEqual([60,180,270]);
    expect(buildSceneSnapshotTasks([example]).map(task=>task.frame)).toEqual([59,60,165,179,180,269,270]);
    expect(sceneTimeline({...example,captions:[]}).missing).toEqual(['link']);
  });
  it('keeps unsounded question and answer after the real speech',()=>{
    expect(sceneTimeline(scene).events.map(event=>event.frame)).toEqual([180,270]);
    expect(projectFrames([scene])).toBe(330);
    expect(projectFrames([{...scene,beats:undefined}])).toBe(180);
  });
  it('moves both cues for a slower voice, without trimming or dropping the hold',()=>{
    const slower={...scene,tts:{...scene.tts,actualDurationSec:9}};
    expect(sceneTimeline(slower).events.map(event=>event.frame)).toEqual([270,360]);
    expect(projectFrames([slower])).toBe(420);
  });
  it('starts recall on the first frame after the final partial frame of speech',()=>{
    const pilot={...scene,tts:{...scene.tts,actualDurationSec:61.47},beats:scene.beats!.map(beat=>({...beat,holdSeconds:beat.kind==='question'?5:6}))};
    const timeline=sceneTimeline(pilot);
    expect(timeline.events.map(event=>event.frame)).toEqual([1845,1995]);
    expect(timeline.frames).toBe(2175);
    expect(sceneTimeline({...pilot,beats:undefined}).frames).toBe(1844);
  });
  it('resolves a whole native sentence split by another voice without a keyword match',()=>{
    const captions=[{text:'收到廣播，',startMs:1560,endMs:2300,timestampMs:null,confidence:null},{text:'不代表連線。',startMs:2300,endMs:3400,timestampMs:null,confidence:null}];
    const beat={id:'link',kind:'diagram' as const,cueId:'收到廣播，不代表連線。#1',label:'廣播'};
    expect(sceneTimeline({...scene,captions,beats:[beat]}).events[0].frame).toBe(47);
    expect(sceneTimeline({...scene,tts:{...scene.tts,actualDurationSec:undefined}}).frames).toBe(240);
  });
});