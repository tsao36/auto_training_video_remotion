import { createPortal } from 'react-dom';
import { useState } from 'react';
import { chapterTimes, episodeIssues, scorecard, stamp, type Episode, type Metrics } from '../utils/episode';
import type { TrainingProject } from '../types/training';
import { projectFrames } from '../utils/teachingTimeline';
import './episode.css';

const fields = {
  views: '觀看次數',
  subscribers: '新增訂閱',
  ctr: '曝光點閱率 %',
  retention: '30 秒留存 %',
  watched: '平均觀看比例 %',
  before: '前測答對率 %',
  after: '後測答對率 %',
  satisfaction: '值得觀看 %',
  endClicks: '片尾點擊率 %',
  returning: '回訪人數',
};
const keys = Object.keys(fields) as (keyof typeof fields)[];
const blank: Metrics = {
  views: 0,
  subscribers: 0,
  ctr: 0,
  retention: 0,
  watched: 0,
  before: 0,
  after: 0,
  satisfaction: 0,
  endClicks: 0,
  returning: 0,
  version: '',
  dips: '',
};

export function EpisodeReview({
  project: p,
  save,
  close,
}: {
  project: TrainingProject;
  save: (ep: Episode) => void;
  close: () => void;
}) {
  const ep = p.episode!;
  const [data, edit] = useState(blank);
  const rows = scorecard(p);
  const score = rows.reduce((a, b) => a + b.points, 0);
  const issues = episodeIssues(p);
  const seconds = projectFrames(p.scenes, p.fps) / p.fps;
  return createPortal(
    <div className="fixed inset-0 z-[200] overflow-y-auto bg-black/75 p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="品質與發布"
        className="episode mx-auto max-w-5xl rounded-xl border border-slate-600 bg-slate-900 p-5"
      >
        <section>
          <div className="row sticky top-0 z-10 bg-slate-900 py-2">
            <h3>品質與發布</h3>
            <span className="metric">{score} / 100</span>
            <small>{stamp(seconds)} · 建議 90 分以上</small>
            <button className="ml-auto" onClick={close}>
              關閉
            </button>
          </div>
          {(seconds < 600 || seconds > 1200 || Math.abs(seconds / p.targetDurationSeconds - 1) > 0.05) && (
            <p className="warn">
              時長偏離目標 {stamp(p.targetDurationSeconds)}。請確認是否需要調整旁白或練習時間。
            </p>
          )}
          <small>製作完整度估計，不代表學習成效或事實正確率。回到編輯器按「匯出專案」下載發布資料。</small>
          <div className="cols">
            {rows.map((r) => (
              <article key={r.label}>
                {r.label}　{r.points} / {r.max}
              </article>
            ))}
          </div>
          {issues.length > 0 && (
            <article className="warn">
              輸出前需處理
              {issues.map((issue) => (
                <p key={issue}>{issue}</p>
              ))}
            </article>
          )}
          {issues.some((x) => x.includes('旁白文字')) && (
            <details>
              <summary>重新檢查修改過的旁白</summary>
              {p.scenes.map(
                (s, i) =>
                  s.script !== ep.approvedScripts?.[i] && (
                    <p key={s.id}>
                      {s.title} · {s.script}
                    </p>
                  ),
              )}
              <button onClick={() => save({ ...ep, approvedScripts: p.scenes.map((s) => s.script) })}>
                已查核並核准本版
              </button>
            </details>
          )}
          <small>
            配音階段 {ep.audioWallSeconds ?? '–'} 秒 · 分鏡階段 {ep.boardWallSeconds ?? '–'} 秒 ·{' '}
            {p.scenes.length} 幕
          </small>
          <h3>標題與縮圖提案</h3>
          <div className="cols">
            {ep.outline.titles.map((title, i) => (
              <article key={i}>
                <b>{title}</b>
                <p>{ep.outline.thumbnails[i]}</p>
              </article>
            ))}
          </div>
          <div>
            {ep.outline.description}
            <small>{ep.outline.keywords.join(' · ')}</small>
          </div>
          {chapterTimes(p).map((t) => (
            <details key={t.index}>
              <summary>
                {stamp(t.start)}　{t.title}
              </summary>
              {ep.outline.chapters
                .find((c) => c.title === t.title)
                ?.claims.map((x, i) => (
                  <article key={i}>
                    {x.statement}
                    <small>
                      {x.status} · {ep.brief.sources.find((s) => s.id === x.source)?.location}　{x.quote}
                    </small>
                  </article>
                ))}
            </details>
          ))}
          <p>{ep.outline.next}</p>
          <h3>觀眾與學習成效</h3>
          <button
            onClick={() =>
              navigator.clipboard.writeText(
                [
                  ep.outline.next,
                  ...ep.metrics.map((m) => m.version + ' · 30s ' + m.retention + '% · ' + m.dips),
                ].join('\n'),
              )
            }
          >
            複製下一集方向與觀眾回饋至剪貼簿
          </button>
          <small>依版本手動記錄 YouTube Analytics 與相同難度的前後測，僅比較相近流量來源及期間。</small>
          {ep.metrics.map((m, i) => (
            <article key={i}>
              <b>{m.version}</b> · {((m.subscribers * 1000) / m.views).toFixed(2)} 訂閱 / 千次觀看 · 學習變化{' '}
              {m.after - m.before} 個百分點
              <small>{keys.map((k) => fields[k] + ' ' + m[k]).join(' · ')}</small>
              <p>{m.dips}</p>
              {m.after <= m.before && <p className="warn">複查示範與常見誤解，測試新的練習題。</p>}
              {i > 0 && m.retention < ep.metrics[i - 1].retention && (
                <p className="warn">開場留存較前版低，核對縮圖承諾與第一個示範。</p>
              )}
            </article>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save({ ...ep, metrics: [...ep.metrics, data] });
              edit(blank);
            }}
            className="grid gap-3"
          >
            <label>
              版本、期間與流量來源
              <input
                required
                value={data.version}
                onChange={(e) => edit({ ...data, version: e.target.value })}
              />
            </label>
            <div className="cols">
              {keys.map((k) => (
                <label key={k}>
                  {fields[k]}
                  <input
                    type="number"
                    required
                    step="any"
                    min={k === 'views' ? 1 : 0}
                    max={fields[k].includes('%') ? 100 : undefined}
                    value={data[k]}
                    onChange={(e) => edit({ ...data, [k]: Number(e.target.value) })}
                  />
                </label>
              ))}
            </div>
            <label>
              流失時間點、原因與改進方式
              <textarea value={data.dips} onChange={(e) => edit({ ...data, dips: e.target.value })} />
            </label>
            <button className="primary">儲存成效紀錄</button>
          </form>
        </section>
      </div>
    </div>,
    document.body,
  );
}
