import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Loader2, Play, Square, X } from 'lucide-react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import type { RemotionCreateBrief, RemotionCreateJob } from '../types/remotionCreate';

interface RemotionCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ASPECTS = [
  { label: '16:9', width: 1920, height: 1080 },
  { label: '9:16', width: 1080, height: 1920 },
  { label: '1:1', width: 1080, height: 1080 },
] as const;

const EDITABLE_INPUTS = ['Title', 'Primary copy', 'Accent color', 'Caption size', 'Scene order', 'Logo'];

export const RemotionCreateModal: React.FC<RemotionCreateModalProps> = ({ isOpen, onClose }) => {
  const dialogRef = useDialogFocus(isOpen, onClose);
  const [title, setTitle] = useState('New Remotion video');
  const [prompt, setPrompt] = useState('');
  const [durationSeconds, setDurationSeconds] = useState(60);
  const [aspect, setAspect] = useState(0);
  const [fps, setFps] = useState(30);
  const [narration, setNarration] = useState<RemotionCreateBrief['narration']>('none');
  const [narrationScript, setNarrationScript] = useState('');
  const [style, setStyle] = useState('Technical documentary');
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [captionFontSize, setCaptionFontSize] = useState(60);
  const [editableInputs, setEditableInputs] = useState<string[]>(EDITABLE_INPUTS.slice(0, 4));
  const [job, setJob] = useState<RemotionCreateJob | null>(null);
  const [promptText, setPromptText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const size = ASPECTS[aspect];

  useEffect(() => {
    if (!isOpen || !job || !job.runnerConfigured || !['queued', 'running'].includes(job.status)) return;
    const timer = window.setInterval(async () => {
      const response = await fetch(`/api/remotion-create/jobs/${encodeURIComponent(job.id)}`);
      if (!response.ok) return;
      const data = await response.json() as { job: RemotionCreateJob };
      setJob(data.job);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, job]);

  const brief = useMemo<RemotionCreateBrief>(() => ({
    title: title.trim(),
    prompt: prompt.trim(),
    durationSeconds,
    width: size.width,
    height: size.height,
    fps,
    narration,
    narrationScript: narration === 'tts' ? narrationScript.trim() : undefined,
    style: style.trim(),
    caption: {
      enabled: captionsEnabled,
      fontSize: captionFontSize,
      progressLine: false,
    },
    editableInputs,
  }), [title, prompt, durationSeconds, size, fps, narration, narrationScript, style, captionsEnabled, captionFontSize, editableInputs]);

  const createJob = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch('/api/remotion-create/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(brief),
      });
      const data = await response.json() as { job?: RemotionCreateJob; prompt?: string; error?: string };
      if (!response.ok || !data.job) throw new Error(data.error || 'Unable to create the Remotion job.');
      setJob(data.job);
      setPromptText(data.prompt || '');
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Unable to create the Remotion job.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyPrompt = async () => {
    await navigator.clipboard.writeText(promptText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const downloadPrompt = () => {
    const url = URL.createObjectURL(new Blob([promptText], { type: 'text/markdown;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${brief.title.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase() || 'remotion'}-prompt.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const cancelJob = async () => {
    if (!job) return;
    const response = await fetch(`/api/remotion-create/jobs/${encodeURIComponent(job.id)}/cancel`, { method: 'POST' });
    const data = await response.json() as { job?: RemotionCreateJob };
    if (data.job) setJob(data.job);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm grid place-items-center p-4" role="presentation">
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="remotion-create-title" className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-lg border border-slate-700 bg-[#11100e] shadow-2xl">
        <header className="h-14 px-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 id="remotion-create-title" className="text-sm font-bold text-white">Remotion Create Agent</h2>
            <p className="text-[11px] text-slate-400">Fast structured inputs, editable composition output</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 rounded text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="grid md:grid-cols-[1fr_0.82fr] max-h-[calc(90vh-3.5rem)] overflow-y-auto">
          <form className="p-5 space-y-4" onSubmit={(event) => { event.preventDefault(); void createJob(); }}>
            <label className="block">
              <span className="form-label">Project title</span>
              <input value={title} onChange={(event) => setTitle(event.target.value)} className="form-input" />
            </label>
            <label className="block">
              <span className="form-label">Creative brief</span>
              <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={6} className="form-input resize-y" placeholder="What should happen on screen, scene by scene?" required />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="form-label">Duration (seconds)</span>
                <input type="number" min={1} max={1200} value={durationSeconds} onChange={(event) => setDurationSeconds(Number(event.target.value))} className="form-input" />
              </label>
              <label>
                <span className="form-label">Frame rate</span>
                <select value={fps} onChange={(event) => setFps(Number(event.target.value))} className="form-input">
                  {[24, 25, 30, 60].map((value) => <option key={value} value={value}>{value} fps</option>)}
                </select>
              </label>
            </div>

            <fieldset>
              <legend className="form-label">Aspect ratio</legend>
              <div className="grid grid-cols-3 gap-2">
                {ASPECTS.map((item, index) => (
                  <button key={item.label} type="button" onClick={() => setAspect(index)} className={`px-3 py-2 rounded border text-xs font-semibold ${aspect === index ? 'border-cyan-400 bg-cyan-400/10 text-cyan-200' : 'border-slate-700 bg-slate-900 text-slate-300'}`}>
                    {item.label}<span className="block text-[10px] font-normal text-slate-500">{item.width}×{item.height}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="form-label">Visual style</span>
                <input value={style} onChange={(event) => setStyle(event.target.value)} className="form-input" />
              </label>
              <label>
                <span className="form-label">Narration</span>
                <select value={narration} onChange={(event) => setNarration(event.target.value as RemotionCreateBrief['narration'])} className="form-input">
                  <option value="none">None</option>
                  <option value="tts">AI TTS</option>
                  <option value="provided-audio">Provided audio</option>
                </select>
              </label>
            </div>

            {narration === 'tts' && (
              <label className="block">
                <span className="form-label">Narration script</span>
                <textarea value={narrationScript} onChange={(event) => setNarrationScript(event.target.value)} rows={4} className="form-input resize-y" required />
              </label>
            )}

            <div className="rounded border border-slate-800 bg-slate-950/50 p-3 space-y-3">
              <label className="flex items-center justify-between gap-3 text-xs font-semibold text-slate-300">
                Captions
                <input type="checkbox" checked={captionsEnabled} onChange={(event) => setCaptionsEnabled(event.target.checked)} className="accent-cyan-400" />
              </label>
              {captionsEnabled && (
                <label className="block">
                  <span className="form-label flex justify-between">Caption size <output>{captionFontSize}px</output></span>
                  <input type="range" min={40} max={80} value={captionFontSize} onChange={(event) => setCaptionFontSize(Number(event.target.value))} className="w-full accent-cyan-400" />
                </label>
              )}
              <p className="text-[10px] text-slate-500">Caption progress lines are disabled by the permanent video rules.</p>
            </div>

            <fieldset>
              <legend className="form-label">Expose in Studio</legend>
              <div className="flex flex-wrap gap-2">
                {EDITABLE_INPUTS.map((input) => {
                  const selected = editableInputs.includes(input);
                  return <button key={input} type="button" onClick={() => setEditableInputs((current) => selected ? current.filter((item) => item !== input) : [...current, input])} className={`px-2.5 py-1.5 rounded border text-[11px] font-semibold ${selected ? 'border-cyan-500/60 bg-cyan-400/10 text-cyan-200' : 'border-slate-700 text-slate-400'}`}>{input}</button>;
                })}
              </div>
            </fieldset>

            {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
            <button type="submit" disabled={submitting || !prompt.trim()} className="w-full h-10 rounded bg-cyan-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-40">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Run Remotion Create
            </button>
          </form>

          <aside className="border-l border-slate-800 bg-[#0d0c0b] p-5 space-y-4">
            <div>
              <div className="form-label">Job status</div>
              {!job ? (
                <div className="min-h-40 grid place-items-center rounded border border-dashed border-slate-700 text-center px-6 text-xs text-slate-500">Submit the form to start an automatic, sandboxed Remotion Create agent.</div>
              ) : (
                <div className="rounded border border-slate-800 bg-slate-950 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-bold text-white">{job.status}</span>
                    <span className="font-mono text-[10px] text-slate-500">{job.id}</span>
                  </div>
                  {['queued', 'running'].includes(job.status) && (
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                      Copilot is generating the Remotion project.
                    </div>
                  )}
                  {job.status === 'ready' && <p className="text-xs leading-relaxed text-rose-300">The project-local Copilot CLI is unavailable. Restart the server after running `npm install`.</p>}
                  {job.status === 'done' && <p className="text-xs text-emerald-300">Remotion Create completed. The generated project is ready for review.</p>}
                  {job.error && <p className="text-xs text-rose-300">{job.error}</p>}
                  {(job.output?.projectDir || job.status !== 'ready') && <p className="text-[11px] break-all text-slate-400">{job.output?.projectDir || job.projectDir}</p>}
                  {job.output?.studioUrl && <a href={job.output.studioUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300"><ExternalLink className="w-3.5 h-3.5" />Open Remotion Studio</a>}
                  {!job.output?.studioUrl && job.output?.studioCommand && <p className="text-[11px] text-slate-400">Preview command: <code className="text-cyan-300">{job.output.studioCommand}</code></p>}
                </div>
              )}
            </div>

            {promptText && (
              <div className="space-y-2">
                <div className="form-label">Agent prompt</div>
                <pre className="max-h-64 overflow-auto rounded border border-slate-800 bg-black/40 p-3 text-[10px] leading-relaxed whitespace-pre-wrap text-slate-400">{promptText}</pre>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => void copyPrompt()} className="h-9 rounded border border-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 hover:bg-slate-800">{copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copied ? 'Copied' : 'Copy'}</button>
                  <button type="button" onClick={downloadPrompt} className="h-9 rounded border border-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 hover:bg-slate-800"><Download className="w-3.5 h-3.5" />Download</button>
                </div>
              </div>
            )}

            {job && ['queued', 'running'].includes(job.status) && (
              <button type="button" onClick={() => void cancelJob()} className="h-9 px-3 rounded border border-rose-700/60 text-xs font-semibold text-rose-200 flex items-center justify-center gap-2"><Square className="w-3.5 h-3.5" />Cancel job</button>
            )}
          </aside>
        </div>
      </section>
    </div>
  );
};
