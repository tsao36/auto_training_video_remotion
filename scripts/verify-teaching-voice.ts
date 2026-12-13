import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import type {TrainingProject} from '../src/types/training';
import {sceneTimeline,replaceTeachingMedia} from '../src/utils/teachingTimeline';
import {buildSceneSnapshotTasks} from '../server/mediaQa';

async function main(){
  const [pilotId,dir]=process.argv.slice(2);
  assert(pilotId&&dir,'Provide the teaching pilot project ID and a new output directory');
  const base='http://127.0.0.1:3001';
  const request=async(route:string,body?:object|FormData)=>{
    const form=body instanceof FormData;
    const response=await fetch(base+route,{method:body?'POST':'GET',headers:body&&!form?{'Content-Type':'application/json'}:undefined,body:form?body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(600000)});
    const value=await response.json();assert(response.ok,value.error??`HTTP ${response.status}`);return value;
  };
  const original:TrainingProject=(await request(`/api/projects/${encodeURIComponent(pilotId)}`)).record.project;
  const scene=original.scenes[0];assert.equal(original.scenes.length,1);assert.equal(scene.tts.voiceId,'zh-TW-HsiaoChenNeural','Only use the synthetic pilot recording for enrollment');
  const duplicate=structuredClone(original);duplicate.id=`proj-teaching-voice-${Date.now()}`;duplicate.title='分鏡驗收：自訂合成聲線 0.75 倍速';
  mkdirSync(dir,{recursive:true});const sample=path.resolve(dir,'synthetic-reference.wav');
  execFileSync('ffmpeg',['-v','error','-y','-i',base+scene.tts.audioUrl,'-t',String(scene.captions![1].endMs/1000),'-ar','24000','-ac','1',sample]);
  const form=new FormData();form.append('file',new Blob([readFileSync(sample)]),'synthetic-reference.wav');form.append('name','QA · 合成測試音色');form.append('provider','openformosa');form.append('referenceText',scene.captions!.slice(0,2).map(c=>c.text).join(''));
  const hash=(buffer:Buffer)=>createHash('sha256').update(buffer).digest('hex');
  const existing=(await request('/api/voice-profiles')).profiles.find((entry:{name:string;fileName:string})=>entry.name==='QA · 合成測試音色'&&/^[a-f0-9]+\.wav$/.test(entry.fileName)&&hash(readFileSync(path.join('voice-samples',entry.fileName)))===hash(readFileSync(sample)));
  const enrolled=existing??(await request('/api/voice-profiles',form)).profile;
  const provider='openformosa',openformosa={baseUrl:'http://127.0.0.1:8001/v1/tts',model:'OpenFormosa/BlueMagpie-TTS'};
  const trained=(await request(`/api/voice-profiles/${enrolled.id}/train`,{provider,openformosa})).profile;
  assert.equal(trained.trainingStatus,'trained');assert(trained.remoteVoiceId);
  const customVoice={profileId:trained.id,fileName:trained.fileName,name:trained.name,durationSec:trained.durationSec,provider,remoteVoiceId:trained.remoteVoiceId} as const;
  duplicate.ttsConfig.customVoice=customVoice;
  const result=await request('/api/tts/synthesize',{sceneId:duplicate.id,text:scene.script,language:'zh-TW',provider,openformosa,voiceId:trained.remoteVoiceId,customVoice,speed:.75,durationSeconds:scene.durationSeconds,skipCache:true});
  assert.equal(result.mode,'openformosa','A fallback voice cannot pass this test');assert(result.captions.length);
  const slow=duplicate.scenes[0];slow.tts={...slow.tts,provider,voiceId:trained.remoteVoiceId,speed:.75,audioUrl:result.audioUrl,actualDurationSec:result.durationSec,status:'ready'};slow.captions=result.captions;
  const timeline=sceneTimeline(slow);assert.deepEqual(timeline.missing,[]);assert(timeline.frames/30>slow.durationSeconds);
  const question=timeline.events.find(e=>e.beat.kind==='question')!,answer=timeline.events.find(e=>e.beat.kind==='answer')!;
  assert.equal(question.frame,timeline.speechFrames);assert.equal(answer.frame-question.frame,150);assert.equal(timeline.frames-answer.frame,180);
  const qa=buildSceneSnapshotTasks([slow]).map(task=>task.frame);for(const frame of [question.frame-1,question.frame,answer.frame-1,answer.frame])assert(qa.includes(frame));
  const photo=slow.beats!.find(b=>b.kind==='photo')!;const other={...slow,id:'control'};
  const replaced=replaceTeachingMedia([slow,other],slow.id,photo.id,{...photo.media!,url:'/test-only-replacement.jpg'},false);
  assert.equal(replaced[1],other);assert.deepEqual(replaced[0].tts,slow.tts);assert.deepEqual(replaced[0].captions,slow.captions);assert.equal(replaced[0].script,slow.script);assert.notDeepEqual(replaced[0].beats,slow.beats);
  const saved=(await request('/api/projects',{project:duplicate})).record.project as TrainingProject;assert.deepEqual(saved.scenes[0].beats,scene.beats);assert.deepEqual(saved.scenes[0].captions,result.captions);
  writeFileSync(path.join(dir,'props.json'),JSON.stringify({projectTitle:saved.title,scenes:saved.scenes,audioBaseUrl:base}));
  const report={projectId:saved.id,profileId:trained.id,mode:result.mode,speed:.75,speechSeconds:result.durationSec,targetSeconds:slow.durationSeconds,frames:timeline.frames,events:timeline.events.map(e=>({label:e.beat.id,frame:e.frame})),overrunSeconds:timeline.frames/30-slow.durationSeconds,missing:timeline.missing,qa};
  writeFileSync(path.join(dir,'timing.json'),JSON.stringify(report,null,2));console.log(report);
}
main().catch(error=>{console.error(error);process.exitCode=1;});