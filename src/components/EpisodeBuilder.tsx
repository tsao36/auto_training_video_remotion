import { readIllustratedPlan } from '../utils/illustratedStages';
import { loadStoredLlmConfig } from '../utils/llmConfigStorage';
import { lazy, Suspense, useEffect, useState } from 'react';
import {
  CONTENT_LANGUAGES,
  DEFAULT_CONTENT_LANGUAGE,
  type SceneSpec,
  type VideoThemeId,
} from '../types/training';
import { VIDEO_THEMES } from '../utils/videoThemes';
import { CHAT_MODEL_IDS } from '../utils/llmModelCatalog';
import type { ScriptPreview, StageEvent, StageModels } from '../utils/illustratedStages';
import { durationOf, stamp, type Brief, type Episode, type Outline, type Production } from '../utils/episode';
import { readSources, plan, speech, produce } from '../utils/episodeProduction';
import { loadTtsSettings } from '../utils/ttsSettingsStorage';
import './episode.css';

const EpisodeSample = lazy(() => import('./EpisodeSample'));
type Props = {
  onProduce: (
    production: Production,
    theme: VideoThemeId,
    models: StageModels,
    report: (event: StageEvent) => void,
  ) => Promise<void>;
};
type Scenes = ScriptPreview['scenes'];
type Draft = {
  brief: Brief;
  theme: VideoThemeId;
  models: StageModels;
  ep?: Episode;
  chapters: Scenes[];
  notes: string;
  urls: string;
};
const key = 'episode-draft-v1';
function restore(): Draft {
  try {
    const d = localStorage.getItem(key);
    if (d) return JSON.parse(d);
  } catch {
    /* Storage unavailable */
  }
  return {
    brief: {
      topic: '',
      seconds: 0,
      audience: '',
      objective: '',
      style: 'YouTube Explainer',
      language: DEFAULT_CONTENT_LANGUAGE,
      sources: [],
    },
    theme: 'amber-explainer',
    models: {},
    chapters: [],
    notes: '',
    urls: '',
  };
}

export function EpisodeBuilder({ onProduce }: Props) {
  const [draft, set] = useState(restore);
  const { brief, theme, models, ep, chapters, notes, urls } = draft;
  const [busy, status] = useState(''),
    [error, fail] = useState(''),
    [storage, storageWarning] = useState(false);
  const [timings, measure] = useState<number[]>([]);
  const [search, filter] = useState('');
  const [files, pick] = useState<File[]>([]);
  const [sample, showSample] = useState<SceneSpec[]>([]);
  const [preview, listen] = useState<string[]>([]);
  const [voice, narrate] = useState(true);
  const [ready, approve] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(draft));
      storageWarning(false);
    } catch {
      storageWarning(true);
    }
  }, [draft]);
  const patch = (data: Partial<Draft>) => {
    set((prev) => ({ ...prev, ...data }));
    measure([]);
    approve(false);
    listen([]);
    showSample([]);
  };
  const edit = (data: Partial<Brief>) => patch({ brief: { ...brief, ...data } });
  const change = (fn: (copy: Episode) => void) => {
    if (!ep) return;
    const copy = structuredClone(ep);
    fn(copy);
    patch({ ep: copy, chapters: [] });
  };
  async function run(label: string, fn: () => Promise<void>) {
    status(label);
    fail('');
    try {
      await fn();
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e));
    } finally {
      status('');
    }
  }
  const outline = ep?.outline;
  const approved = outline?.chapters.every((c) =>
    c.claims.every((x) => x.reviewed && x.status !== 'disputed'),
  );
  const complete = outline?.chapters.every((_, i) => chapters[i]?.length);
  const duplicates =
    complete && new Set(chapters.flat().map((s) => s.script.trim())).size !== chapters.flat().length;
  async function scripts(only?: number, adjust?: number) {
    if (!ep) return;
    const indexes = ep.outline.chapters
      .map((_, i) => i)
      .filter((i) => (only === undefined ? !chapters[i]?.length : i === only));
    let done = 0;
    async function worker() {
      while (indexes.length) {
        const index = indexes.shift()!;
        const result = await plan<Scenes>(
          brief,
          models.script,
          ep,
          index,
          only === undefined ? undefined : crypto.randomUUID(),
          adjust,
        );
        set((prev) => {
          const next = prev.chapters.slice();
          next[index] = result;
          return { ...prev, chapters: next };
        });
        status('章節腳本 · 已完成 ' + ++done);
      }
    }
    measure([]);
    approve(false);
    listen([]);
    showSample([]);
    const outcomes = await Promise.allSettled([worker(), worker()]);
    for (const result of outcomes) if (result.status === 'rejected') throw result.reason;
  }
  function attach(selected: File[]) {
    pick(selected);
    edit({ sources: [] });
  }
  return (
    <div className="episode rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-lg">
      <div className="row mb-5">
        <h3>製作長篇教學影片</h3>
        <small>01 素材　→　02 大綱與證據　→　03 旁白　→　04 分鏡</small>
        {(brief.topic || notes || brief.sources.length > 0) && (
          <button
            disabled={!!busy}
            className="ml-auto"
            onClick={() => {
              if (confirm('清除此瀏覽器的長篇草稿？已儲存專案會保留。')) {
                localStorage.removeItem(key);
                pick([]);
                filter('');
                patch(restore());
                fail('');
              }
            }}
          >
            清除草稿
          </button>
        )}
      </div>
      <fieldset disabled={!!busy}>
        {!ep ? (
          <section>
            {!brief.topic && !notes && !brief.sources.length && (
              <div className="row">
                <button
                  onClick={() =>
                    patch({
                      brief: {
                        ...brief,
                        topic: 'Wi-Fi 能知道有人走過黑暗的房間嗎？',
                        seconds: 720,
                        audience: '想了解無線感測的初學者',
                        objective: '分辨無線訊號變化與造成變化的原因，設計一個對照實驗。',
                      },
                      notes:
                        '以黑暗房間的訊號變化作為開場。用有人走動、門移動與靜止的房間做對照，展示反射路徑，邀請觀眾預測，再用陌生案例檢驗理解。示意曲線需標示模擬，不得假造量測數據。下一集探討誤報。',
                    })
                  }
                >
                  試用 12 分鐘範例 · Wi-Fi 感測
                </button>
              </div>
            )}
            <label>
              教學主題
              <input
                maxLength={240}
                placeholder="例如：Wi-Fi 如何感知房間內的移動？"
                value={brief.topic}
                onChange={(e) => edit({ topic: e.target.value })}
              />
            </label>
            <div className="cols">
              <label>
                目標觀眾
                <input
                  maxLength={120}
                  placeholder="自動推定"
                  value={brief.audience}
                  onChange={(e) => edit({ audience: e.target.value })}
                />
              </label>
              <label>
                學完能做什麼？
                <input
                  placeholder="例如：判斷訊號變化的可能成因"
                  value={brief.objective}
                  onChange={(e) => edit({ objective: e.target.value })}
                />
              </label>
              <label>
                片長
                <select value={brief.seconds} onChange={(e) => edit({ seconds: Number(e.target.value) })}>
                  {[0, 600, 720, 900, 1200].map((n) => (
                    <option key={n} value={n}>
                      {n ? n / 60 + ' 分鐘' : '自動 · 10–20 分鐘'}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="cols">
              <label
                className="rounded-lg border border-dashed border-cyan-700 p-3"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  attach(Array.from(e.dataTransfer.files));
                }}
              >
                拖放或選取素材 · 選填
                <input
                  type="file"
                  multiple
                  accept=".pptx,.pdf,.txt,.md"
                  onChange={(e) => attach(Array.from(e.target.files || []))}
                />
                <small>{files.map((f) => f.name).join(' · ') || 'PowerPoint、PDF、TXT、Markdown'}</small>
              </label>
              <label>
                補充筆記
                <textarea
                  placeholder="貼上技術資料、規格或案例…"
                  value={notes}
                  onChange={(e) => patch({ notes: e.target.value, brief: { ...brief, sources: [] } })}
                />
              </label>
              <label>
                參考網址
                <textarea
                  placeholder="每行一個，最多六個。按讀取即同意擷取網頁。"
                  value={urls}
                  onChange={(e) => patch({ urls: e.target.value, brief: { ...brief, sources: [] } })}
                />
              </label>
            </div>
            <div className="cols">
              <label>
                影片語言
                <select
                  value={brief.language}
                  onChange={(e) => edit({ language: e.target.value as Brief['language'] })}
                >
                  {CONTENT_LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                節目形式
                <select value={brief.style} onChange={(e) => edit({ style: e.target.value })}>
                  {['YouTube Explainer', 'Technical Deep Dive', 'Hands-on Demonstration'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                視覺風格
                <select value={theme} onChange={(e) => patch({ theme: e.target.value as VideoThemeId })}>
                  {VIDEO_THEMES.map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <details>
              <summary>進階設定 · 模型與配音</summary>
              <div className="cols">
                {(['script', 'boards'] as const).map((stage) => (
                  <label key={stage}>
                    {stage === 'script' ? '腳本' : '分鏡'}
                    <select
                      value={models[stage] || ''}
                      onChange={(e) => patch({ models: { ...models, [stage]: e.target.value } })}
                    >
                      <option value="">自動選擇模型</option>
                      {CHAT_MODEL_IDS.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <small>配音使用設定中的預設聲音 · {loadTtsSettings().defaultProvider}</small>
            </details>
            {!!brief.sources.length && (
              <details>
                <summary>檢視送交模型的素材 · {brief.sources.length} 段</summary>
                <input placeholder="搜尋段落" value={search} onChange={(e) => filter(e.target.value)} />
                {brief.sources.map((p, i) => (
                  <article
                    key={p.id}
                    hidden={!(p.location + p.text).toLowerCase().includes(search.toLowerCase())}
                  >
                    <label className="row">
                      <input
                        type="checkbox"
                        checked={!!p.primary}
                        onChange={(e) =>
                          edit({
                            sources: brief.sources.map((s, k) =>
                              i === k ? { ...s, primary: e.target.checked } : s,
                            ),
                          })
                        }
                      />
                      {p.id} · {p.location} · 優先採用
                    </label>
                    <p>{p.text}</p>
                    <button onClick={() => edit({ sources: brief.sources.filter((s) => s !== p) })}>
                      移除段落
                    </button>
                  </article>
                ))}
              </details>
            )}
            <small>
              僅擷取文字，請在筆記補充圖表數值。草稿保存在此瀏覽器。產生大綱時會送出選取的素材給設定的模型。
            </small>
            <div className="row">
              {(files.length > 0 || notes.trim() || urls.trim()) && (
                <button
                  onClick={() =>
                    run('讀取素材', async () => edit({ sources: await readSources(files, notes, urls) }))
                  }
                >
                  讀取素材與網址
                </button>
              )}
              <button
                className="primary"
                disabled={
                  brief.topic.trim().length < 2 ||
                  (!brief.sources.length && !!(files.length || notes.trim() || urls.trim()))
                }
                onClick={() =>
                  run('規劃章節與來源', async () => {
                    const outline = await plan<Outline>(brief, models.script);
                    patch({ ep: { brief, outline, opening: 0, counts: [], metrics: [] }, chapters: [] });
                  })
                }
              >
                產生影片大綱
              </button>
            </div>
          </section>
        ) : (
          outline && (
            <section>
              <div className="row">
                <span className="metric">{stamp(durationOf(outline))}</span>
                <h3>{outline.titles[0]}</h3>
                <button onClick={() => patch({ ep: undefined, chapters: [] })}>返回素材</button>
              </div>
              <p>
                {outline.audience} · {outline.objective}
              </p>
              <small>{outline.rationale}</small>
              <label>
                標題與縮圖方向
                <select
                  disabled={!!chapters.length}
                  value={0}
                  onChange={(e) =>
                    change((o) => {
                      const index = Number(e.target.value);
                      for (const items of [o.outline.titles, o.outline.thumbnails])
                        [items[0], items[index]] = [items[index], items[0]];
                    })
                  }
                >
                  {outline.titles.map((title, index) => (
                    <option key={title + index} value={index}>
                      {title} · {outline.thumbnails[index]}
                    </option>
                  ))}
                </select>
              </label>
              <div className="cols">
                {outline.openings.map((x, i) => (
                  <article key={i}>
                    <label className="row">
                      <input
                        type="radio"
                        checked={ep.opening === i}
                        disabled={chapters.length > 0}
                        onChange={() => change((c) => (c.opening = i))}
                      />
                      開場 {i ? 'B' : 'A'}
                    </label>
                    <textarea
                      aria-label={'開場 ' + (i ? 'B' : 'A')}
                      value={x}
                      disabled={!!chapters.length}
                      onChange={(e) => change((o) => (o.outline.openings[i] = e.target.value))}
                    />
                  </article>
                ))}
              </div>
              <small>
                引文命中只代表原文存在。請核對條件、單位與結論，修正衝突後再勾選。沒有來源時需自行查核。
              </small>
              {outline.chapters.map((c, i) => (
                <details key={i}>
                  <summary>
                    {i + 1}. {c.title} · {stamp(c.seconds)}　{c.claims.filter((x) => x.reviewed).length}/
                    {c.claims.length} 已核對 {chapters[i] ? ' · 已撰稿' : ''}
                  </summary>
                  <section>
                    <p>
                      {c.question}　→　{c.outcome}
                    </p>
                    <label>
                      示範與案例
                      <input
                        disabled={!!chapters.length}
                        value={c.example}
                        onChange={(e) => change((o) => (o.outline.chapters[i].example = e.target.value))}
                      />
                    </label>
                    <small>{c.visual}</small>
                    <p>
                      {c.challenge}　→　{c.answer}
                    </p>
                    {c.claims.map((claim, j) => {
                      const source = brief.sources.find((s) => s.id === claim.source);
                      return (
                        <article key={j}>
                          <small className="warn">
                            {
                              {
                                matched: '引文命中',
                                unverified: '缺少原文',
                                example: '假設案例',
                                disputed: '資料衝突',
                              }[claim.status]
                            }{' '}
                            · {source?.location}
                          </small>
                          {claim.quote && <blockquote>{claim.quote}</blockquote>}
                          {source && (
                            <details>
                              <summary>原始段落</summary>
                              {source.text}
                            </details>
                          )}
                          <input
                            aria-label="技術主張"
                            disabled={!!chapters.length}
                            value={claim.statement}
                            onChange={(e) =>
                              change((o) =>
                                Object.assign(o.outline.chapters[i].claims[j], {
                                  statement: e.target.value,
                                  status: 'unverified',
                                  reviewed: false,
                                }),
                              )
                            }
                          />
                          <label className="row">
                            <input
                              type="checkbox"
                              disabled={
                                !!chapters.length || claim.status === 'disputed' || !claim.statement.trim()
                              }
                              checked={!!claim.reviewed}
                              onChange={(e) =>
                                change((o) => (o.outline.chapters[i].claims[j].reviewed = e.target.checked))
                              }
                            />
                            我已查核此主張
                          </label>
                        </article>
                      );
                    })}
                    {chapters[i]?.map((s, j) => (
                      <label key={j}>
                        {s.title} · {s.visualIntent}
                        <textarea
                          value={s.script}
                          onChange={(e) => {
                            const next = structuredClone(chapters);
                            next[i][j].script = e.target.value;
                            patch({ chapters: next });
                          }}
                        />
                      </label>
                    ))}
                    {chapters[i] && (
                      <button onClick={() => run('重寫章節', () => scripts(i))}>只重寫本章</button>
                    )}
                  </section>
                </details>
              ))}
              <label>
                片尾與下一集邀請
                <input
                  value={outline.next}
                  disabled={!!chapters.length}
                  onChange={(e) => change((o) => (o.outline.next = e.target.value))}
                />
              </label>
              <div className="row">
                {!!chapters.length && <button onClick={() => patch({ chapters: [] })}>返回編輯大綱</button>}
                {!complete && (
                  <button
                    className="primary"
                    disabled={!approved || !outline.openings[ep.opening].trim() || !outline.next.trim()}
                    onClick={() => run('逐章撰寫腳本', () => scripts())}
                  >
                    核准大綱並撰寫剩餘章節
                  </button>
                )}
              </div>
              {complete && (
                <>
                  {duplicates && <p className="warn">不同場景含完全重複的旁白，請檢查是否需要改寫。</p>}
                  {!!timings.length && (
                    <article>
                      <h3>旁白實測 · {stamp(timings.reduce((a, b) => a + b))}</h3>
                      {outline.chapters.map((c, i) => {
                        const at = chapters.slice(0, i).flat().length;
                        const length = timings.slice(at, at + chapters[i].length).reduce((a, b) => a + b, 0);
                        return (
                          <p key={i}>
                            {c.title} · {stamp(length)} / {stamp(c.seconds)}　
                            {length > c.seconds * 1.05
                              ? '精簡重複說明'
                              : length < c.seconds * 0.95
                                ? '可補充反例'
                                : '符合規劃'}
                            　
                            {Math.abs(length / c.seconds - 1) > 0.05 && (
                              <button
                                onClick={() =>
                                  run('依實際語速重寫章節', () =>
                                    scripts(
                                      i,
                                      Math.round(
                                        (chapters[i].reduce((n, s) => n + s.script.length, 0) * c.seconds) /
                                          length,
                                      ),
                                    ),
                                  )
                                }
                              >
                                依實測語速重寫本章
                              </button>
                            )}
                          </p>
                        );
                      })}
                    </article>
                  )}
                  <div className="row">
                    <button
                      onClick={() =>
                        run('製作開場試聽', async () => {
                          const tracks: string[] = [];
                          let seconds = 0;
                          for (const [i, s] of chapters.flat().entries()) {
                            const track = await speech(s, brief.language, i);
                            tracks.push(track.tts.audioUrl);
                            seconds += track.tts.actualDurationSec;
                            if (seconds >= 45) break;
                          }
                          listen(tracks);
                        })
                      }
                    >
                      試聽開場約 45 秒
                    </button>
                    {preview.map((url, i) => (
                      <audio
                        controls
                        key={i}
                        src={url}
                        onEnded={(e) => {
                          const next = e.currentTarget.nextElementSibling;
                          if (next instanceof HTMLAudioElement) void next.play();
                        }}
                      />
                    ))}
                  </div>
                  <button
                    onClick={() =>
                      run('製作首三幕動態樣片', async () => {
                        const first = chapters[0].slice(0, 3);
                        const production = await produce(ep, [first], true, status);
                        const response = await fetch('/api/llm/illustrated-plan', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
                          body: JSON.stringify({
                            topic: brief.topic,
                            audience: outline.audience,
                            language: brief.language,
                            durationSeconds: durationOf(outline),
                            videoTheme: theme,
                            stageModels: models,
                            episode: production.episode,
                            resume: { script: production.script, boards: {} },
                            llmConfig: loadStoredLlmConfig(),
                          }),
                        });
                        const result = await readIllustratedPlan(response, (e) => status(e.detail));
                        showSample(
                          result.scenes.map((s, i) => ({
                            ...s,
                            ...production.audio?.[i],
                            durationSeconds: production.episode.timings![i],
                          })),
                        );
                      })
                    }
                  >
                    預覽首三幕動畫與配音
                  </button>
                  {!!sample.length && (
                    <Suspense fallback="載入樣片…">
                      <EpisodeSample scenes={sample} videoTheme={theme} language={brief.language} />
                    </Suspense>
                  )}
                  <label className="row">
                    <input type="checkbox" checked={voice} onChange={(e) => narrate(e.target.checked)} />
                    先合成旁白並依實際長度製作分鏡 · {loadTtsSettings().defaultProvider}
                  </label>
                  <label className="row">
                    <input type="checkbox" checked={ready} onChange={(e) => approve(e.target.checked)} />
                    已核准全部旁白與教學內容
                  </label>
                  <button
                    className="primary"
                    disabled={!ready || chapters.flat().some((s) => !s.script.trim())}
                    onClick={() =>
                      run('準備分鏡', async () => {
                        const started = performance.now();
                        const production = await produce(ep, chapters, voice, status);
                        production.episode.audioWallSeconds = Math.round(
                          (performance.now() - started) / 1000,
                        );
                        if (voice) measure(production.episode.timings!);
                        const total = production.episode.timings!.reduce((a, b) => a + b);
                        if (
                          voice &&
                          (Math.abs(total / durationOf(outline) - 1) > 0.05 || total < 600 || total > 1200) &&
                          !confirm('實際長度 ' + stamp(total) + ' 超出預算，繼續製作分鏡？取消可先修改旁白。')
                        )
                          return;
                        status('繪製分鏡');
                        await onProduce(production, theme, models, (e) => status(e.detail));
                        localStorage.removeItem(key);
                      })
                    }
                  >
                    製作影片分鏡
                  </button>
                </>
              )}
            </section>
          )
        )}
      </fieldset>
      {storage && <p className="warn">瀏覽器無法保存草稿，請勿重新整理。</p>}
      {busy && (
        <p role="status" className="sticky bottom-2 rounded-lg bg-cyan-950 p-3 text-cyan-100">
          {busy}…
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
