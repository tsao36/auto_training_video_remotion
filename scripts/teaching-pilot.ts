import {readFileSync,copyFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {createEmptyProject} from '../src/utils/planGenerator';
import {parseSrtCaptions} from '../src/utils/captions';
import {cueIds,sceneTimeline} from '../src/utils/teachingTimeline';
import type {SceneSpec} from '../src/types/training';

async function main(){
  const [assets,output]=process.argv.slice(2);
  if(!assets||!output)throw Error('Usage: tsx scripts/teaching-pilot.ts <Bluetooth example assets directory> <output directory>');
  const api='http://127.0.0.1:3001';
  async function upload(name:string){const form=new FormData();form.append('media',new Blob([readFileSync(path.join(assets,name))]),name);const response=await fetch(`${api}/api/teaching-media`,{method:'POST',body:form});if(!response.ok)throw Error(`Media upload ${response.status}`);return (await response.json()).url as string;}
  const [photo,footage]=await Promise.all([upload('mouse.jpg'),upload('operation.mp4')]);
  const project=createEmptyProject('debug-logic');
  const audio=path.join(assets,'ch3.mp3');
  const audioName=`${project.id}-pilot.mp3`;
  copyFileSync(audio,path.join('public','audio',audioName));
  const seconds=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',audio],{encoding:'utf8'}));
  const captions=parseSrtCaptions(readFileSync(path.join(assets,'ch3.srt'),'utf8')),ids=cueIds(captions);
  const scene:SceneSpec={id:'scan',index:0,title:'看到名稱，代表已連線嗎？',subtitle:'掃描事件判讀',durationSeconds:64,domain:'debug-logic',template:'element-composed',script:captions.map(cue=>cue.text).join(''),keyPoints:['收到廣播不等於連線'],captions,tts:{provider:'openformosa',status:'ready',voiceId:'zh-TW-HsiaoChenNeural',speed:1,audioUrl:`/audio/${audioName}`,actualDurationSec:seconds},animation:{motionStyle:'smooth-sweep',accentColor:'#18745b',showProgressHud:false,showSubtitles:true},beats:[
    {id:'photo',kind:'photo',deviceId:'滑鼠',label:'辨認桌上的周邊設備',media:{url:photo,credit:'MJGTMKME123',license:'CC BY 4.0',source:'https://commons.wikimedia.org/wiki/File:Logitech_M196_wireless_mouse.jpg'}},
    {id:'scan',kind:'diagram',cueId:ids[1],deviceId:'滑鼠',peerId:'筆電',linkState:'advertising',label:'掃描事件：收到廣播'},
    {id:'lab',kind:'footage',cueId:ids[4],deviceId:'滑鼠',label:'工作台操作示意，非配對實錄',media:{url:footage,credit:'Mixkit 50609',license:'Mixkit Free License',source:'https://mixkit.co/license/#videoFree',outSec:9,muted:true}},
    {id:'listen',kind:'diagram',cueId:ids[5],deviceId:'滑鼠',peerId:'筆電',linkState:'advertising',label:'下一筆證據：新的掃描事件'},
    {id:'q',kind:'question',holdSeconds:5,label:'清單裡有滑鼠名稱。能證明已建立連線嗎？'},
    {id:'a',kind:'answer',holdSeconds:6,label:'不能。新的廣播證明筆電聽得到滑鼠；連線還要查連線完成事件。'}]};
  Object.assign(project,{title:'教學分鏡驗收：看到滑鼠名稱，代表已連線嗎？',targetDurationSeconds:64,scenes:[scene]});
  const response=await fetch(`${api}/api/projects`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({project})});if(!response.ok)throw Error(`Save: ${response.status}`);
  const saved=(await response.json()).record.project;
  if(saved.scenes[0].captions[1].startMs!==captions[1].startMs)throw Error('Native cue did not survive save');
  mkdirSync(output,{recursive:true});writeFileSync(path.join(output,'props.json'),JSON.stringify({projectTitle:project.title,scenes:saved.scenes,audioBaseUrl:api}));
  console.log(JSON.stringify({id:project.id,frames:sceneTimeline(scene).frames,events:sceneTimeline(scene).events.map(({beat,frame})=>[beat.id,frame])}));
}
main().catch(error=>{console.error(error);process.exitCode=1;});