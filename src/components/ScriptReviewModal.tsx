import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, ClipboardCopy, Eye, FileText, MessageSquare, Mic, Pencil, Play, X } from 'lucide-react';
import { ReviewDecision, SceneReviewState, SceneSpec } from '../types/training';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { ensureSceneReview } from '../utils/productionReview';

interface ScriptReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectTitle: string;
  scenes: SceneSpec[];
  onEditScene: (sceneIndex: number) => void;
  onUpdateReview: (sceneIndex: number, stage: keyof SceneReviewState, decision: ReviewDecision) => void;
  onPreviewScene: (sceneIndex: number) => void;
}

const TTS_STATUS_LABELS: Record<SceneSpec['tts']['status'], string> = {
  idle: '尚未配音',
  generating: '配音中',
  ready: '配音就緒',
  error: '配音失敗',
};

export const ScriptReviewModal: React.FC<ScriptReviewModalProps> = ({
  isOpen,
  onClose,
  projectTitle,
  scenes,
  onEditScene,
  onUpdateReview,
  onPreviewScene,
}) => {
  const dialogRef = useDialogFocus(isOpen, onClose);
  const [plainView, setPlainView] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reviewStage, setReviewStage] = useState<keyof SceneReviewState>('script');
  const [requestingScene, setRequestingScene] = useState<number | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const stageLabels: Record<keyof SceneReviewState, string> = {
    script: '腳本',
    storyboard: '分鏡',
    voice: '配音',
  };

  const plainText = useMemo(() => {
    const body = scenes
      .map((scene, idx) => {
        const lines = [`## Scene ${idx + 1}: ${scene.title} (${scene.durationSeconds}s)`];
        if (scene.subtitle) lines.push(`Subtitle: ${scene.subtitle}`);
        if (scene.keyPoints.length > 0) {
          lines.push('Key points:', ...scene.keyPoints.map((p) => `- ${p}`));
        }
        lines.push('Narration:', scene.script);
        if (scene.visualDescription) lines.push('Visual description:', scene.visualDescription);
        return lines.join('\n');
      })
      .join('\n\n');
    return `# ${projectTitle}\n\n${body}`;
  }, [scenes, projectTitle]);

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setPlainView(true);
    }
  };

  if (!isOpen) return null;

  const totalChars = scenes.reduce((sum, s) => sum + s.script.length, 0);
  const approvedCount = scenes.filter(
    (scene) => ensureSceneReview(scene.review)[reviewStage].status === 'approved'
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="script-review-title"
    >
      <div ref={dialogRef} tabIndex={-1} className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-[#161411] border border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#1B1814]">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h2 id="script-review-title" className="text-sm font-bold text-white truncate">
                逐幕審核：{projectTitle}
              </h2>
              <p className="text-[11px] text-slate-400">
                共 {scenes.length} 個場景 • 旁白 {totalChars} 字 • 確認內容後再按「全部配音」生成 TTS
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setPlainView((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 transition"
            >
              {plainView ? '卡片檢視' : '純文字檢視'}
            </button>
            <button
              type="button"
              onClick={handleCopyAll}
              className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-[11px] font-semibold text-white flex items-center gap-1.5 transition"
            >
              {copied ? <Check className="w-3 h-3" /> : <ClipboardCopy className="w-3 h-3" />}
              {copied ? '已複製' : '複製全部'}
            </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
          </div>
        </div>

        <div className="px-5 py-3 border-b border-slate-800 bg-[#131110] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-950/70 p-1 border border-slate-800">
            {(['script', 'storyboard', 'voice'] as const).map((stage) => (
              <button
                key={stage}
                type="button"
                onClick={() => {
                  setReviewStage(stage);
                  setRequestingScene(null);
                }}
                className={`px-3 py-1.5 rounded-md text-[11px] font-bold flex items-center gap-1.5 transition ${
                  reviewStage === stage
                    ? 'bg-cyan-500/20 text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {stage === 'script' ? <FileText className="w-3.5 h-3.5" /> : stage === 'storyboard' ? <Eye className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {stageLabels[stage]}
              </button>
            ))}
          </div>
          <div className="text-[11px] text-slate-400">
            {stageLabels[reviewStage]}審核：<span className="font-bold text-white">{approvedCount}/{scenes.length}</span>
          </div>
        </div>

        {plainView ? (
          <div className="flex-1 overflow-y-auto p-5">
            <textarea
              readOnly
              value={plainText}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="全部腳本純文字"
              className="w-full h-[60vh] resize-none rounded-xl bg-slate-900/60 border border-slate-800 p-4 text-xs leading-relaxed font-mono text-slate-100 select-text"
            />
          </div>
        ) : (
        <div className="flex-1 overflow-y-auto p-5 space-y-3 select-text">
          {scenes.map((scene, idx) => (
            <section key={scene.id} className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className="font-bold text-cyan-400">SCENE {String(idx + 1).padStart(2, '0')}</span>
                    <span className="text-slate-400">{scene.durationSeconds}s</span>
                    <span
                      className={
                        scene.tts.status === 'ready'
                          ? 'text-emerald-400'
                          : scene.tts.status === 'error'
                          ? 'text-rose-400'
                          : scene.tts.status === 'generating'
                          ? 'text-amber-300'
                          : 'text-slate-500'
                      }
                    >
                      {TTS_STATUS_LABELS[scene.tts.status]}
                    </span>
                    <span
                      className={
                        ensureSceneReview(scene.review)[reviewStage].status === 'approved'
                          ? 'text-emerald-400'
                          : ensureSceneReview(scene.review)[reviewStage].status === 'changes-requested'
                          ? 'text-amber-300'
                          : 'text-slate-500'
                      }
                    >
                      {stageLabels[reviewStage]}：{ensureSceneReview(scene.review)[reviewStage].status === 'approved'
                        ? '已核准'
                        : ensureSceneReview(scene.review)[reviewStage].status === 'changes-requested'
                        ? '需修改'
                        : '待審核'}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mt-1">{scene.title}</h3>
                  {scene.subtitle && <p className="text-xs text-slate-400 mt-0.5">{scene.subtitle}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => onEditScene(idx)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center gap-1.5 transition shrink-0 select-none"
                >
                  <Pencil className="w-3 h-3 text-cyan-400" />
                  編輯此場景
                </button>
              </div>

              {scene.keyPoints.length > 0 && (
                <div className="mb-2.5">
                  <div className="text-[11px] font-semibold text-slate-400 mb-1">畫面要點</div>
                  <ul className="list-disc list-inside space-y-0.5 text-xs text-slate-200">
                    {scene.keyPoints.map((point, pointIdx) => (
                      <li key={pointIdx}>{point}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <div className="text-[11px] font-semibold text-slate-400 mb-1">
                  旁白腳本（{scene.script.length} 字）
                </div>
                <p className="text-sm leading-relaxed text-slate-100 whitespace-pre-wrap">{scene.script}</p>
              </div>

              {scene.visualDescription && (
                <div className="mt-2.5">
                  <div className="text-[11px] font-semibold text-slate-400 mb-1">畫面描述</div>
                  <p className="text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
                    {scene.visualDescription}
                  </p>
                </div>
              )}

              {reviewStage === 'storyboard' && (
                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                  {(scene.remotionPrimitives || []).map((primitive) => (
                    <span key={primitive} className="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/25 text-cyan-200 font-mono">
                      {primitive}
                    </span>
                  ))}
                </div>
              )}

              {reviewStage === 'voice' && (
                <div className="mt-2.5 p-3 rounded-lg bg-slate-950/60 border border-slate-800 text-xs text-slate-300">
                  {scene.tts.status === 'ready'
                    ? `配音已就緒${scene.tts.actualDurationSec ? `，實際 ${scene.tts.actualDurationSec.toFixed(1)} 秒` : ''}。請試聽節奏、發音與字幕同步。`
                    : '尚未完成配音。核准腳本後先產生 TTS，再回到此處核准配音。'}
                </div>
              )}

              {ensureSceneReview(scene.review)[reviewStage].comment && (
                <div className="mt-2.5 flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/8 border border-amber-500/20 text-xs text-amber-100">
                  <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>{ensureSceneReview(scene.review)[reviewStage].comment}</span>
                </div>
              )}

              {requestingScene === idx && (
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={reviewComment}
                    onChange={(event) => setReviewComment(event.target.value)}
                    placeholder="寫下要 AI / 你自己修改的方向"
                    className="min-w-0 flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    disabled={!reviewComment.trim()}
                    onClick={() => {
                      onUpdateReview(idx, reviewStage, {
                        status: 'changes-requested',
                        comment: reviewComment.trim(),
                        reviewedAt: new Date().toISOString(),
                      });
                      setRequestingScene(null);
                      setReviewComment('');
                    }}
                    className="px-3 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold disabled:opacity-40"
                  >
                    送出修改
                  </button>
                </div>
              )}

              <div className="mt-3 pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 select-none">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPreviewScene(idx)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 text-emerald-400" />
                    試片
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRequestingScene(idx);
                      setReviewComment(ensureSceneReview(scene.review)[reviewStage].comment || '');
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 text-xs font-semibold text-amber-200 flex items-center gap-1.5"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    要修改
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateReview(idx, reviewStage, {
                    status: 'approved',
                    reviewedAt: new Date().toISOString(),
                  })}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  核准此幕{stageLabels[reviewStage]}
                </button>
              </div>
            </section>
          ))}
        </div>
        )}
      </div>
    </div>
  );
};
