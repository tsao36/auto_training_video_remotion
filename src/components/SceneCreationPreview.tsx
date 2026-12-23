import {useState} from 'react';
import {Play,RefreshCw} from 'lucide-react';
import type {StageEvent} from '../utils/illustratedStages';
import {IllustratedFrame} from '../remotion/components/IllustratedPage';

function TextFixCard({event,onCorrection}:{event:StageEvent;onCorrection:(value:string)=>void}) {
  const initial = typeof event.rejectedValue === 'string'
    ? Array.from(event.rejectedValue).slice(0, 14).join('')
    : '';
  const [correction,setCorrection]=useState(initial);
  const limit=14;
  const count=Array.from(correction).length;
  const characters=Array.from(correction);
  return <div className="mt-3 rounded-lg border border-rose-700/70 bg-[#191211] p-4 text-slate-100">
    <div className="flex items-start justify-between gap-3">
      <div><div className="text-sm font-bold text-rose-200">文字需要縮短</div><div className="mt-1 text-xs text-slate-400">欄位：<code className="text-slate-300">{event.field || 'unknown'}</code></div></div>
      <span className={`rounded-md px-2 py-1 text-xs font-bold tabular-nums ${count>limit?'bg-rose-500 text-white':'bg-emerald-500/15 text-emerald-300'}`}>{count}/{limit} 字</span>
    </div>
    <div className="mt-3"><div className="mb-1.5 text-[11px] font-semibold text-slate-400">原始文字（目前 {Array.from(String(event.rejectedValue ?? '')).length} 字）</div><div className="max-h-20 overflow-auto rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm leading-relaxed break-words text-slate-200">{String(event.rejectedValue ?? '')}</div></div>
    <label className="mt-3 grid gap-1.5 text-[11px] font-semibold text-slate-300" htmlFor={`short-text-${event.field}-${String(event.rejectedValue).length}`}>輸入縮短後的文字
      <input id={`short-text-${event.field}-${String(event.rejectedValue).length}`} value={correction} onChange={inputEvent=>{setCorrection(inputEvent.target.value);onCorrection(inputEvent.target.value);}} maxLength={limit} aria-describedby="character-limit-help" className="w-full rounded-md border border-slate-600 bg-slate-950 px-3 py-2.5 text-base font-semibold text-white focus:border-cyan-400 focus:outline-none" />
    </label>
    <div id="character-limit-help" className="mt-2 flex gap-1" aria-label={`${count} of ${limit} characters used`}>
      {Array.from({length:limit},(_,index)=><span key={index} className={`grid h-7 min-w-0 flex-1 place-items-center rounded border text-[11px] ${index<count?'border-cyan-500/50 bg-cyan-500/15 text-cyan-100':'border-slate-800 bg-slate-900/60 text-slate-600'}`}>{characters[index]??''}</span>)}
    </div>
    {(event.fixPlan?.length ?? 0)>0&&<p className="mt-3 text-xs leading-relaxed text-slate-400">修正要求：保留動作或關鍵結果；不修改分鏡中的其他項目。</p>}
  </div>;
}

export function SceneCreationPreview({events,running,onRedraw,onResume}:{events:StageEvent[];running:boolean;onRedraw:(number:number,correction?:string)=>void;onResume:()=>void}) {
  const [view,setView]=useState<'preview'|'log'>('preview');
  const [number,setNumber]=useState(1);
  const [sceneCorrections,setSceneCorrections]=useState<Record<number,string>>({});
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
      <ol aria-label="本幕建立紀錄" className="space-y-2 break-words">{rows.map((event,index)=><li key={index} className={event.state==='error'?'text-rose-300':'text-slate-300'}>{event.detail} <code>{event.model}</code>{event.field&&typeof event.rejectedValue==='string'?<><TextFixCard key={`${number}-${event.field}-${String(event.rejectedValue)}`} event={event} onCorrection={value=>setSceneCorrections(previous=>({...previous,[number]:value}))}/><div className="mt-3 flex items-center gap-2"><button type="button" disabled={running||!(sceneCorrections[number] ?? Array.from(String(event.rejectedValue)).slice(0,14).join('')).trim()} onClick={()=>{const correction=sceneCorrections[number] ?? Array.from(String(event.rejectedValue)).slice(0,14).join('');onRedraw(number,`將「${event.rejectedValue}」縮短為「${correction}」（最多 14 字）；保留動作或關鍵結果，不改動其他項目。`);}} className="flex items-center gap-2 rounded border border-rose-500/70 bg-rose-950/30 px-3 py-2 text-xs font-bold text-rose-100 disabled:opacity-50"><RefreshCw size={14}/>套用修正並重畫此幕</button></div></>:event.field&&<div className="mt-2 rounded border border-rose-800/70 bg-rose-950/40 p-3 text-rose-100"><p><strong>欄位：</strong><code>{event.field}</code></p>{event.fixPlan?.length&&<div><strong>修正計畫：</strong><ul>{event.fixPlan.map((item,fixIndex)=><li key={fixIndex}>{item}</li>)}</ul></div>}</div>}{event.sample&&<details><summary className="cursor-pointer text-xs text-slate-500">技術資訊：原始模型回應 JSON（展開檢視）</summary><pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded border border-slate-800 bg-slate-950 p-3 text-[10px] text-slate-400">{event.sample}</pre></details>}</li>)}</ol></article>
    </div>}
  </section>;
}