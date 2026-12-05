import {useState} from 'react';
import {Play,RefreshCw} from 'lucide-react';
import type {StageEvent} from '../utils/illustratedStages';
import {IllustratedFrame} from '../remotion/components/IllustratedPage';

export function SceneCreationPreview({events,running,onRedraw,onResume}:{events:StageEvent[];running:boolean;onRedraw:(number:number)=>void;onResume:()=>void}) {
  const [view,setView]=useState<'preview'|'log'>('preview');
  const [number,setNumber]=useState(1);
  const draft=events.find(event=>event.scriptPreview)?.scriptPreview;
  const scene=draft?.scenes[number-1];
  const rows=events.filter(event=>event.sceneNumbers?.includes(number));
  const board=rows.find(event=>event.board)?.board;
  const status=(index:number)=>{
    const state=events.filter(event=>event.sceneNumbers?.includes(index)).at(-1)?.state;
    return state==='passed'?'已通過':state==='error'?'驗證失敗':state==='retrying'?(running?'重試中':'已中斷'):state==='drawing'?(running?'繪製中':'已中斷'):'待繪製';
  };
  return <section aria-label="腳本階段預覽" className="w-full min-w-0 space-y-3 text-sm">
    <div className="flex gap-4 border-b border-slate-700">{(['preview','log'] as const).map(item=><button type="button" aria-pressed={view===item} className={view===item?'border-b-2 border-cyan-400 py-2 font-bold text-cyan-200':'py-2 text-slate-300'} key={item} onClick={()=>setView(item)}>{item==='preview'?'逐幕預覽':'執行紀錄'}</button>)}</div>
    {view==='log'?<ol role="log" className="max-h-64 overflow-auto">{events.map((event,index)=><li key={index}>{event.stage==='script'?'腳本':'分鏡'} · {event.detail} <code>{event.model}</code></li>)}</ol>:!draft||!scene?<p>{running?'等待模型傳回完整腳本…':'尚無可預覽的腳本'}</p>:<div className="grid gap-4 sm:grid-cols-[minmax(11rem,16rem)_minmax(0,1fr)]">
      <div><label className="block font-semibold" htmlFor="scene-debug-list">場景 · {events.filter(event=>event.board).length}/{draft.scenes.length} 幕通過</label><select id="scene-debug-list" size={Math.min(7,draft.scenes.length)} value={number} onChange={event=>setNumber(Number(event.target.value))} className="mt-2 w-full rounded border border-slate-600 bg-slate-900 p-1">{draft.scenes.map((entry,index)=><option className="py-1" key={index} value={index+1}>{index+1}. {entry.title} · {status(index+1)}</option>)}</select></div>
      <article className="min-w-0 space-y-2"><h3 className="font-semibold">第 {number} 幕 · {scene.title} <small>{status(number)}</small></h3><p>{scene.script}</p>{scene.visualIntent&&<p className="text-slate-300">構圖意圖：{scene.visualIntent}</p>}
      <div className="flex flex-wrap gap-2">{!board&&rows.some(event=>event.state==='error')&&<button type="button" disabled={running} onClick={()=>onRedraw(number)} className="flex items-center gap-2 rounded border border-slate-500 px-3 py-2 disabled:opacity-50"><RefreshCw size={16}/>重畫第 {number} 幕</button>}<button type="button" disabled={running} onClick={onResume} className="flex items-center gap-2 rounded bg-cyan-400 px-3 py-2 font-semibold text-slate-950 disabled:opacity-50"><Play size={16}/>繼續製作</button></div>
      {board&&<div className="grid gap-2 md:grid-cols-2">{[0,1].map(progress=><figure key={progress}><div className="aspect-[1200/580]"><IllustratedFrame board={board} title={scene.title} progress={progress}/></div><figcaption>{progress?board.after:board.before}</figcaption></figure>)}</div>}
      <ol aria-label="本幕建立紀錄" className="max-h-52 space-y-1 overflow-auto break-words">{rows.map((event,index)=><li key={index} className={event.state==='error'?'text-rose-300':'text-slate-300'}>{event.detail} <code>{event.model}</code>{event.field&&<div className="mt-2 rounded border border-rose-800/70 bg-rose-950/40 p-3 text-rose-100"><p><strong>欄位：</strong><code>{event.field}</code></p>{event.rejectedValue!==undefined&&<p><strong>實際值：</strong><code>{typeof event.rejectedValue==='string'?`「${event.rejectedValue}」` : JSON.stringify(event.rejectedValue)}</code>{typeof event.rejectedValue==='string'&&<> · {event.rejectedValue.length} 字</>}</p>}{event.fixPlan?.length&&<div><strong>修正計畫：</strong><ul>{event.fixPlan.map((item,fixIndex)=><li key={fixIndex}>{item}</li>)}</ul></div>}</div>}{event.sample&&<details><summary>完整模型回應與原始分鏡 JSON</summary><pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all text-xs text-slate-200">{event.sample}</pre></details>}</li>)}</ol></article>
    </div>}
  </section>;
}