import type {SceneSpec} from '../types/training';
import type {IllustratedBoard} from './illustratedBoard';

export type StageModels = Partial<Record<'script'|'boards',string>>;
type ScriptScene = {title:string;script:string;visualIntent?:string; beats?:SceneSpec['beats']};
export type ScriptPreview = {title:string;audience:string;scenes:ScriptScene[]};
export type SceneCheckpoint = {script:ScriptPreview;boards:Record<number,IllustratedBoard>};
export type StageEvent = {stage:'script'|'boards';detail:string;model?:string;scriptPreview?:ScriptPreview;sceneNumbers?:number[];state?:'drawing'|'retrying'|'passed'|'error';board?:IllustratedBoard;sample?:string;rawBoard?:unknown;field?:string;rejectedValue?:unknown;fixPlan?:string[]};
type Plan = {title:string;audience:string;scenes:SceneSpec[]};

export function sceneCheckpoint(events:StageEvent[]):SceneCheckpoint|undefined {
  const script=events.find(event=>event.scriptPreview)?.scriptPreview;
  if(!script)return;
  const boards:SceneCheckpoint['boards']={};
  for(const event of events)if(event.board&&event.sceneNumbers?.length===1)boards[event.sceneNumbers[0]]=event.board;
  return {script,boards};
}

export async function readIllustratedPlan(response:Response, report:(event:StageEvent)=>void):Promise<Plan> {
  if(!response.ok)throw Error((await response.json()).error || `HTTP ${response.status}`);
  if(!response.body)throw Error('未收到分鏡串流');
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer='';
  try {
    for(;;){
      const {value,done}=await reader.read();
      buffer+=value??'';
      const lines=buffer.split('\n');
      buffer=lines.pop()??'';
      for(const line of lines){
        if(!line.trim())continue;
        const packet=JSON.parse(line);
        if(packet.type==='error')throw Error(packet.error);
        if(packet.type==='stage')report(packet.event);
        if(packet.type==='result')return packet.plan;
      }
      if(done)throw Error('與伺服器的連線已結束，未收到完整分鏡。');
    }
  }finally{reader.releaseLock();}
}