import {useEffect,useRef,useState} from 'react';
import {Loader2,RefreshCw} from 'lucide-react';
import {IllustratedFrame} from '../remotion/components/IllustratedPage';
import type {TrainingProject} from '../types/training';

export function IllustratedReviewDialog({project,onClose,onApprove,onRecreateScene}:{project:TrainingProject;onClose:()=>void;onApprove:()=>Promise<void>;onRecreateScene:(index:number)=>Promise<void>}) {
  const ref=useRef<HTMLDialogElement>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [recreatingIndex,setRecreatingIndex]=useState<number|null>(null);
  const [recreatedIndexes,setRecreatedIndexes]=useState<Set<number>>(new Set());
  useEffect(()=>{const dialog=ref.current;dialog?.showModal();return ()=>dialog?.close();},[]);
  return <dialog ref={ref} aria-labelledby="board-review-title" onCancel={event=>{event.preventDefault();if(!busy)onClose();}} className="m-auto w-[min(94vw,1100px)] max-h-[90vh] overflow-hidden rounded-lg border border-slate-700 bg-slate-950 text-slate-100 backdrop:bg-black/70">
    <div className="flex max-h-[90vh] flex-col"><header className="border-b border-slate-700 px-5 py-4"><h2 id="board-review-title" className="text-xl font-bold">分鏡圖審查</h2><p className="mt-1 text-sm text-slate-300">{project.title} · {project.illustratedReview?.audience || '入門學習者'} · {project.scenes.length} 幕</p></header>
    <details className="px-5 py-2 text-sm"><summary>製作階段與模型紀錄</summary><div className="max-h-36 overflow-auto">{(['script','boards'] as const).map(stage=><p key={stage}>{stage==='script'?'1. 腳本':'2. 分鏡'} · 設定：{project.illustratedReview?.stageModels?.[stage]||(project.illustratedReview?.events?'自動':'無紀錄')} · 請求模型：{[...new Set(project.illustratedReview?.events?.filter(event=>event.stage===stage&&event.model).map(event=>event.model))].join('、')||'無紀錄'}</p>)}<p>3. 全幕審閱 · 人工核准</p><p>4. 輸出影片 · Remotion</p>{project.illustratedReview?.events?.map((event,index)=><p key={index}>{event.detail} {event.model}</p>)}</div></details>
    <ol className="min-h-0 overflow-y-auto divide-y divide-slate-700 px-5">{project.scenes.map((scene,index)=><li className="py-5" key={scene.id}><h3 className="font-bold">{index+1}. {scene.title} <small className="font-normal text-slate-300">{scene.durationSeconds} 秒</small></h3>
      {scene.illustratedBoard?<div className="my-2 grid gap-2 sm:grid-cols-2">{[0,1].map(moment=><figure key={moment}><div className="aspect-[1200/580]"><IllustratedFrame board={scene.illustratedBoard!} title={scene.title} progress={moment}/></div><figcaption className="text-xs text-slate-300">{moment?'結束':'起始'}：{moment?scene.illustratedBoard!.after:scene.illustratedBoard!.before}</figcaption></figure>)}</div>:<p>此幕沒有插畫分鏡，請返回編輯。</p>}
      <p className="mt-2 text-sm leading-relaxed">{scene.script}</p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-xs text-slate-400">{recreatedIndexes.has(index)?'此幕已重新建立，請重新確認畫面':'此幕尚未核准'}</span>
        <button
          type="button"
          disabled={busy||recreatingIndex!==null}
          onClick={async()=>{
            setRecreatingIndex(index);setError('');
            try{
              await onRecreateScene(index);
              setRecreatedIndexes(previous=>new Set(previous).add(index));
            }catch(cause){setError(cause instanceof Error?cause.message:'重新建立此幕失敗');}
            finally{setRecreatingIndex(null);}
          }}
          className="flex items-center gap-2 rounded-md border border-cyan-500/50 bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
        >
          {recreatingIndex===index?<Loader2 className="h-3.5 w-3.5 animate-spin"/>:<RefreshCw className="h-3.5 w-3.5"/>}
          {recreatingIndex===index?'重新建立中…':'重新建立此幕'}
        </button>
      </div>
      </li>)}</ol>
    <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-700 px-5 py-3">{error&&<p role="alert" className="text-rose-300">{error}</p>}<button disabled={busy} onClick={onClose} className="px-3 py-2">返回編輯</button><button disabled={busy||!project.scenes.length||project.scenes.some(scene=>!scene.illustratedBoard)} className="rounded bg-cyan-400 px-4 py-2 font-bold text-slate-950 disabled:opacity-50" onClick={async()=>{setBusy(true);setError('');try{await onApprove();}catch(cause){setError(cause instanceof Error?cause.message:'核准失敗');setBusy(false);}}}>{busy?'正在儲存…':'核准全部分鏡'}</button></footer></div>
  </dialog>;
}