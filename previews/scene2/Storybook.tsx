import {Sequence,useCurrentFrame,useVideoConfig} from 'remotion';
import type {SceneSpec} from '../../src/types/training';
import {EverydayTableau,Person} from '../../src/remotion/components/EverydayTableau';
import {CAPTION_BAND_HEIGHT} from '../../src/remotion/lib/scene-layout-policy';
import {LivingRoom} from './preview';

export const shots = {
  '無線小偵探':'intro','本課學習重點':'agenda','看見變化':'arrive','走過客廳':'cross','走前走後':'compare','牆邊的回音':'echo','等等再猜':'wait','坐著沒動':'read','隔著一面牆':'wall','不是每台都有':'devices','不是照片':'clothes','先找變化':'signal','猜得更準':'mystery','先記住平常':'desk','一下不算準':'glimpse','沙坑的腳印':'sand','多試幾個地方':'shelf','原來是貓':'cat','沙發搬家了':'move','有的地方漏掉':'corner','用眼睛確認':'verify','猜不是確定':'uncertain','安心使用':'recipients','看見不必傳':'local','小事也私密':'log','便條別亂傳':'note','提醒給幾人':'recipient','開之前先問':'consent','走廊亮起來':'lamp','不能只等提醒':'help','不用就關掉':'off','先說好再開':'agreement','小偵探結案':'ending',
} as const;
export type Shot=typeof shots[keyof typeof shots];
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
const ease=(value:number)=>{const unit=clamp(value);return unit*unit*(3-2*unit)};

function Walker({x,y=210,pace=0,adult=false,shirt,gray=false}:{x:number;y?:number;pace?:number;adult?:boolean;shirt?:string;gray?:boolean}) {
  const stride=25*Math.sin(pace);
  return <g transform={`translate(${x} ${y}) scale(${adult?1:.79})`}><ellipse cy="248" rx="68" ry="8" fill="#65482e" opacity=".14"/>{[-1,1].map(side=><g key={side} strokeLinecap="round"><path d={`M${side*30} 158l${side*stride} 77`} stroke={side===1?'#344d5c':'#495c68'} strokeWidth="29"/><path d={`M${side*(30+stride)-3} 242h21`} stroke="#513e37" strokeWidth="15"/></g>)}<Person x={0} y={0} long={adult} hair={gray?'#bab5a6':undefined} shirt={shirt??(adult?'#488579':'#bc674c')}/></g>;
}
function Sofa({x}:{x:number}) {return <g transform={`translate(${x} 0)`}><path d="M0 374l-3 21m248-21 4 21" stroke="#6e5442" strokeWidth="12"/><rect x="3" y="267" width="247" height="106" rx="23" fill="#577e7c"/><path d="M-9 317q0-24 20-23t21 23v19h188v-20q0-21 20-21t22 21v60H-9Z" fill="#739a90"/><path d="M126 279v51m-86 11h170" stroke="#436b69" strokeWidth="4"/><path d="M29 285l40-9 10 43-42 5Z" fill="#e6b577"/></g>}
function Phone({status}:{status:string}) {return <g transform="translate(800 153) rotate(3 82 110)"><rect width="180" height="254" rx="22" fill="#354d55"/><rect x="9" y="11" width="162" height="230" rx="14" fill="#faf3df"/><rect x="64" y="15" width="50" height="6" rx="3" fill="#354d55"/><path d="M67 103q6-10 6-25a18 18 0 0 1 36 0q0 15 7 25Zm15 6q9 12 18 0" fill="#b2793f"/><text x="90" y="160" textAnchor="middle" fontSize="25" fill="#294446">{status}</text><path d="M39 184h99m-83 13h68" stroke="#d5c9ad" strokeWidth="4"/></g>}
function Room({shot,p}:{shot:Shot;p:number}) {
  const is=(...values:Shot[])=>values.includes(shot);
  const motion=ease((p-.2)/.54);
  const privateScene=is('recipients','local','log','recipient','consent','off','agreement','verify','devices');
  const library=is('read','shelf','desk');
  const hallway=is('lamp','wait','glimpse','corner','log','help');
  const twilight=shot==='lamp' && p<.48;
  const crossing=is('intro','arrive','cross','compare','signal','wall','clothes','desk','shelf','corner','ending','lamp','local','log','wait','glimpse');
  const fast=is('wait','glimpse');
  const travel=fast?ease((p-.15)/.22):motion;
  const showWave=is('intro','arrive','cross','compare','signal','desk','wall','clothes','mystery','glimpse','move','corner','uncertain','agenda','ending','read');
  const amplitude=shot==='read'?1:shot==='wall'||shot==='corner'?4:fast?(p>.18&&p<.37?23:2):3+24*(shot==='compare'||shot==='desk'?ease((p-.48)/.12):Math.sin(motion*Math.PI));
  const phoneStatus:Partial<Record<Shot,string>>={devices:'功能設定',recipients:'通知對象',local:'僅限家中',log:p<.45?'早上出門':'下午回家',recipient:p<.45?'等待中':'家人已收到',consent:p<.63?'尚未啟用':'同意啟用',agreement:p<.63?'先討論':'通知家人',verify:'有動靜',off:p<.5?'提醒開啟':'提醒關閉'};
  return <svg viewBox="0 0 1200 510" width="100%" height="100%" style={{background:twilight?'#485a60':'#f1e7d6'}}>
    <path d="M0 352h1200v158H0Z" fill={twilight?'#45535a':'#d7c6ad'}/><path d="M0 352h1200" stroke="#a99579" strokeWidth="7"/>
    {hallway?<g><path d="M115 350V93h160v257" fill="#a17a60" stroke="#81634f" strokeWidth="10"/><path d="M137 109h115v220H137Z" fill="#bc9877"/><circle cx="228" cy="231" r="7" fill="#ead29a"/><path d="M575 42v38m-38 39 22-40h36l27 40Z" fill={twilight?'#8f9992':'#f7d99b'} stroke="#82654c" strokeWidth="5"/>{shot==='lamp'&&!twilight&&<path d="M539 121h82l154 227H376Z" fill="#fff1b2" opacity=".56"/>}</g>:<g><rect x="141" y="89" width="220" height="127" fill="#c0d7d1" stroke="#a68b69" strokeWidth="9"/><path d="M251 91v122m-106-66h210" stroke="#faf3da" strokeWidth="7"/><path d={`M134 81h55l${shot==='cat'?16*Math.sin(p*15):0} 114-40 33Z`} fill="#c98d75"/></g>}
    {library?<g><path d="M110 240h235v109H110Z" fill="#916c52"/>{Array.from({length:10},(_,i)=><rect key={i} x={124+i*20} y={259+i%3*7} width="13" height={66-i%3*7} fill={['#d2b279','#779693','#bb8170'][i%3]}/>)}</g>:!hallway&&<Sofa x={155+(shot==='move'?motion*330:0)}/>}
    {shot==='wall'&&<path d="M667 78h57v315h-57Z" fill="#aa8067" stroke="#8a6758" strokeWidth="7"/>}
    {!privateScene&&<g><path d="M876 308h186v16H876Zm14 15h13v55h-13Zm146 0h13v55h-13Z" fill="#946f53"/><rect x="916" y="275" width="99" height="29" rx="9" fill="#395764"/><path d="M927 275v-29m74 29v-29" stroke="#395764" strokeWidth="6"/><circle cx="990" cy="290" r="4" fill="#e7cc7e"/></g>}
    {shot==='read'?<g><path d="M477 303v78h110v-55m-98 56v32m83-32v32" fill="none" stroke="#85674c" strokeWidth="15"/><Person x={535} y={239} size={.74}/><path d="M493 301q28-7 46 8 20-15 44-12l-4 42q-26-2-41 10-19-11-40-10Z" fill="#f2d394" stroke="#a98353" strokeWidth="3"/></g>:null}
    {shot==='cat'&&<g transform={`translate(${420+370*motion} 382)`} fill="#b97747" stroke="#785238" strokeWidth="3"><path d="M-39-10q-49-25-38-48 8-7 11 8 6 16 32 19"/><ellipse cx="0" cy="-15" rx="47" ry="23"/><path d="M26-24l2-32 16 12 16-11 5 31q-15 21-39 0Z"/><circle cx="52" cy="-32" r="2"/><path d="M-28 0l-9 14m52-14 10 14" strokeWidth="9"/></g>}
    {crossing&&<Walker x={fast?300+960*travel:shot==='corner'?298+638*travel:370+350*travel} pace={travel*17} shirt={shot==='clothes'?'#447aab':undefined}/>}
    {is('agenda','mystery','uncertain','move')&&<Walker x={shot==='move'?530+270*motion:579} pace={shot==='move'?motion*14:0}/>}
    {(privateScene||is('ending','help'))&&<Walker x={privateScene?591:shot==='help'?810-160*motion:826} adult y={174} pace={shot==='help'?motion*10:0}/>}
    {is('agreement','consent','recipients','verify','recipient','devices','off')&&<Walker x={394} y={228} shirt="#b96e50"/>}
    {shot==='help'&&<g transform="translate(437 362) rotate(-63)"><Person x={0} y={0} size={.73} hair="#bdb9ac" long shirt="#8d788b"/></g>}
    {privateScene&&<Phone status={phoneStatus[shot]??''}/>}
    {showWave&&<g><path d="M390 466h630" stroke="#b6a58c" strokeWidth="2"/><polyline fill="none" stroke="#256f75" strokeWidth="5" points={Array.from({length:121},(_,i)=>`${390+i*5.25},${466+Math.sin(i*.29+p*18)*amplitude*Math.sin(i*Math.PI/120)}`).join(' ')}/><text x="365" y="474" textAnchor="end" fontSize="23" fill="#3d5656">接收訊號（示意）</text></g>}
  </svg>;
}
export function Page({scene}:{scene:SceneSpec}) {
  const frame=useCurrentFrame(),{fps}=useVideoConfig();
  const shot=scene.wirelessShot??shots[scene.title as keyof typeof shots];
  if(!shot)throw Error(`Missing illustration: ${scene.title}`);
  const p=frame/Math.max(1,scene.durationSeconds*fps-1);
  const hook=shot==='agenda'?scene.captions?.find(c=>c.text.includes('關了燈')):undefined;
  if(hook && frame>=Math.ceil(hook.startMs*fps/1000))return scene.wirelessShot ? <Sequence from={Math.ceil(hook.startMs*fps/1000)}><LivingRoom/></Sequence> : null;
  const title=shot==='agenda'?['看見變化','猜得更準','安心使用'][Math.min(2,Math.floor(p*4))]:scene.title;
  return <div style={{position:'absolute',inset:`0 0 ${CAPTION_BAND_HEIGHT}px`,background:'#f1e7d6',display:'flex',flexDirection:'column',fontFamily:'Microsoft JhengHei,sans-serif'}}><header style={{height:112,padding:'20px 94px 0',display:'flex',gap:36,alignItems:'baseline',color:'#243f42'}}><span style={{fontSize:29,color:'#68604f'}}>無線小偵探 · {String(scene.index+1).padStart(2,'0')}</span><strong style={{fontSize:56}}>{title}</strong></header><div style={{flex:1,minHeight:0}}>{shot==='echo'||shot==='sand'||shot==='note'?<EverydayTableau kind={shot} progress={p}/>:<Room shot={shot} p={p}/>}</div></div>;
}
export function Storybook({scenes}:{scenes:SceneSpec[]}) {
  const {fps}=useVideoConfig(); let start=0;
  return <>{scenes.map(scene=>{const from=start,duration=Math.round(scene.durationSeconds*fps);start+=duration;return <Sequence key={scene.id} name={scene.title} from={from} durationInFrames={duration}><Page scene={scene}/></Sequence>})}</>;
}