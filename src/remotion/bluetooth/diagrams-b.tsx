import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {BarChart, Block, Mono, Note, Panel, Reveal, TechPill, useCue} from './kit';
import {useBtTheme, useTr, withAlpha} from './theme';

// ───────────────────────── Chapter 3 ─────────────────────────

/** Two-lane message sequence chart; arrows draw in when their cue fires. */
const Lanes: React.FC<{
  left: string;
  right: string;
  rows: {label: string; dir: 'r' | 'l'; tech: 'classic' | 'le'; cue: number; repeat?: number}[];
  rowHeight?: number;
}> = ({left, right, rows, rowHeight = 74}) => {
  const t = useBtTheme();
  const cue = useCue();
  const L = 150;
  const R = 810;
  return (
    <div style={{position: 'absolute', inset: 0}}>
      {[{x: L, name: left}, {x: R, name: right}].map((lane) => (
        <React.Fragment key={lane.name}>
          <div style={{position: 'absolute', left: lane.x - 130, width: 260, top: 0, textAlign: 'center'}}>
            <Block tech="dual" size={28}>{lane.name}</Block>
          </div>
          <div style={{position: 'absolute', left: lane.x - 1, top: 64, bottom: 10, width: 2, background: withAlpha('#f3eadc', 0.2)}} />
        </React.Fragment>
      ))}
      {rows.map((row, i) => {
        const p = cue(row.cue, (row.repeat ?? 0) * 0);
        const color = row.tech === 'classic' ? t.classicColor : t.leColor;
        const y = 100 + i * rowHeight;
        const from = row.dir === 'r' ? L : R;
        const to = row.dir === 'r' ? R : L;
        const x2 = from + (to - from) * p;
        return (
          <div key={i} style={{position: 'absolute', inset: 0, opacity: p > 0 ? 1 : 0}}>
            <svg width={960} height={y + 40} style={{position: 'absolute', left: 0, top: 0}}>
              <line x1={from} y1={y} x2={x2} y2={y} stroke={color} strokeWidth={4} />
              {Array.from({length: row.repeat ?? 0}).map((_, k) => (
                <line key={k} x1={from} y1={y + 10 + k * 7} x2={from + (to - from) * p * 0.92} y2={y + 10 + k * 7} stroke={color} strokeWidth={2} opacity={0.35} />
              ))}
              <path
                d={row.dir === 'r' ? `M${x2 - 16} ${y - 10} L${x2} ${y} L${x2 - 16} ${y + 10}` : `M${x2 + 16} ${y - 10} L${x2} ${y} L${x2 + 16} ${y + 10}`}
                stroke={color}
                strokeWidth={4}
                fill="none"
                opacity={p}
              />
            </svg>
            <div style={{position: 'absolute', left: L, width: R - L, top: y - 44, textAlign: 'center', fontSize: 27, fontWeight: 600, color: t.ink, opacity: p}}>
              {row.label}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const DiscoveryClassic: React.FC = () => {
  const cue = useCue();
  const tr = useTr();
  return (
    <Panel label={tr('傳統藍牙：詢問 → 傳呼 → 連線', 'Classic: Inquiry → Page → Connect')}>
      <Lanes
        left={tr('手機', 'Phone')}
        right={tr('耳機', 'Headset')}
        rowHeight={86}
        rows={[
          {label: tr('Inquiry 詢問（多個頻道反覆送出）', 'Inquiry (repeated)'), dir: 'r', tech: 'classic', cue: 2, repeat: 3},
          {label: tr('Inquiry Response 回應', 'Inquiry Response'), dir: 'l', tech: 'classic', cue: 2},
          {label: tr('Page 傳呼（指定裝置）', 'Page (target device)'), dir: 'r', tech: 'classic', cue: 3},
          {label: tr('Page Response → 建立連線', 'Page Response → connected'), dir: 'l', tech: 'classic', cue: 3},
        ]}
      />
      <Reveal p={cue(3, 20)} style={{position: 'absolute', left: 0, right: 0, bottom: 0}}>
        <Note>{tr('整個過程往往需要 1 到數秒', 'The whole process often takes one to several seconds')}</Note>
      </Reveal>
    </Panel>
  );
};

export const AdvertisingLE: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const frame = useCurrentFrame();
  const period = 45;
  const tr = useTr();
  return (
    <Panel label={tr('BLE：廣播 → 連線請求', 'BLE: Advertise → Connect request')}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 250}}>
        {['37', '38', '39'].map((ch, i) => (
          <div key={ch} style={{position: 'absolute', left: 0, right: 0, top: i * 76, height: 60, display: 'flex', alignItems: 'center', gap: 18}}>
            <Mono color={t.leColor} size={30}>CH {ch}</Mono>
            <div style={{flex: 1, height: 3, background: withAlpha('#f3eadc', 0.15), position: 'relative'}}>
              {[0, 1, 2, 3, 4, 5].map((k) => {
                const x = ((k * period + i * 4 - (frame % period)) / (period * 5)) * 100;
                return x > -5 && x < 100 ? (
                  <div
                    key={k}
                    style={{
                      position: 'absolute',
                      left: `${100 - x}%`,
                      top: -16,
                      width: 34,
                      height: 32,
                      background: t.leColor,
                      borderRadius: 3,
                      opacity: cue(1),
                    }}
                  />
                ) : null;
              })}
            </div>
          </div>
        ))}
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 250, display: 'flex', gap: 18, alignItems: 'center'}}>
        <Reveal p={cue(2)} style={{flex: 1}}>
          <Block tech="le">{tr('掃描端收到廣播', 'Scanner hears advert')}</Block>
        </Reveal>
        <Reveal p={cue(2, 8)}>
          <span style={{fontSize: 40, color: t.leColor}}>→</span>
        </Reveal>
        <Reveal p={cue(2, 12)} style={{flex: 1}}>
          <Block tech="le">{tr('CONNECT_IND 連線請求', 'CONNECT_IND request')}</Block>
        </Reveal>
        <Reveal p={cue(3)}>
          <span style={{fontSize: 40, color: t.leColor}}>→</span>
        </Reveal>
        <Reveal p={cue(3, 6)} style={{flex: 1}}>
          <Block tech="le" style={{background: withAlpha(t.leColor, 0.3)}}>
            {tr('已連線 · 數毫秒', 'Connected · milliseconds')}
          </Block>
        </Reveal>
      </div>
      <Reveal p={cue(4)} style={{position: 'absolute', left: 0, right: 0, bottom: 0}}>
        <Note>{tr('很多應用不必連線：光靠廣播就能傳遞資料（信標、感測值）', 'Many apps never connect: adverts alone carry data (beacons, sensor values)')}</Note>
      </Reveal>
    </Panel>
  );
};

export const ExtendedAdv: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const frame = useCurrentFrame();
  const pulse = (frame % 30) / 30;
  const tr = useTr();
  return (
    <Panel label={tr('延伸廣播與週期性廣播（5.0）', 'Extended & Periodic Advertising (5.0)')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 22}}>
        <Reveal p={cue(0)}>
          <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
            <div style={{width: 230, fontSize: 28}}>{tr('傳統廣播', 'Legacy adv')}</div>
            <Block tech="le" style={{width: 160}}>31 B</Block>
            <span style={{fontSize: 26, color: t.muted}}>{tr('只在 37/38/39 上', 'Only on ch 37/38/39')}</span>
          </div>
        </Reveal>
        <Reveal p={cue(1)}>
          <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
            <div style={{width: 230, fontSize: 28}}>{tr('延伸廣播', 'Extended adv')}</div>
            <Block tech="le" style={{width: 220}}>
              <Mono size={24}>ADV_EXT_IND</Mono>
              <div style={{fontSize: 22, color: t.muted}}>{tr('主要頻道 · 指標', 'Primary ch · pointer')}</div>
            </Block>
            <span style={{fontSize: 40, color: t.leColor}}>⟶</span>
            <Block tech="le" style={{flex: 1, background: withAlpha(t.leColor, 0.25)}}>
              <Mono size={24}>AUX_ADV_IND</Mono>
              <div style={{fontSize: 22, color: t.muted}}>{tr('資料頻道 · 最多 255 B', 'Data channel · up to 255 B')}</div>
            </Block>
          </div>
        </Reveal>
        <Reveal p={cue(2)}>
          <Note>{tr('內容更多，也減輕三個廣播頻道的擁擠', 'More payload, and less crowding on the three advertising channels')}</Note>
        </Reveal>
        <Reveal p={cue(3)}>
          <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
            <div style={{width: 230, fontSize: 28}}>{tr('週期性廣播', 'Periodic adv')}</div>
            <div style={{flex: 1, height: 100, position: 'relative'}}>
              {Array.from({length: 8}).map((_, i) => (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: `${i * 12.5}%`,
                    top: 14,
                    width: 46,
                    height: 42,
                    borderRadius: 3,
                    background: t.leColor,
                    opacity: 0.35 + 0.65 * (Math.abs(i / 8 - pulse) < 0.07 ? 1 : 0),
                  }}
                />
              ))}
              <div style={{position: 'absolute', left: 0, right: 0, top: 62, fontSize: 22, color: t.muted}}>{tr('多個接收端依固定時間表同步收聽', 'Many receivers sync to a fixed schedule')}</div>
            </div>
          </div>
        </Reveal>
        <Reveal p={cue(4)}>
          <Block tech="classic" style={{textAlign: 'left'}}>{tr('傳統藍牙：沒有無連線廣播，設計前提是一對一連線', 'Classic: no connectionless broadcast; built around one-to-one links')}</Block>
        </Reveal>
      </div>
    </Panel>
  );
};

export const ConnectionEvents: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const frame = useCurrentFrame();
  const scroll = (frame * 3) % 120;
  const classicP = cue(1);
  const sniffP = cue(2);
  const leP = cue(3);
  const latP = cue(5);
  const tr = useTr();
  return (
    <Panel label={tr('連線後的節奏', 'Rhythm After Connecting')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 34}}>
        <Reveal p={classicP}>
          <div style={{fontSize: 28, marginBottom: 10, color: t.classicColor, fontWeight: 700}}>{tr('傳統藍牙 · 625 µs 時槽持續運作', 'Classic · 625 µs slots run continuously')}</div>
          <div style={{height: 56, position: 'relative', overflow: 'hidden', background: withAlpha('#f3eadc', 0.04)}}>
            {Array.from({length: 60}).map((_, i) => (
              <div key={i} style={{position: 'absolute', left: i * 18 - (scroll % 18), width: 14, top: 6, bottom: 6, background: t.classicColor, opacity: i % 2 ? 0.95 : 0.6}} />
            ))}
          </div>
        </Reveal>
        <Reveal p={sniffP}>
          <div style={{fontSize: 28, marginBottom: 10, color: t.classicColor, fontWeight: 700}}>{tr('嗅探模式 · 約定時槽醒來', 'Sniff mode · wake at agreed slots')}</div>
          <div style={{height: 56, position: 'relative', overflow: 'hidden', background: withAlpha('#f3eadc', 0.04)}}>
            {Array.from({length: 14}).map((_, i) => (
              <div key={i} style={{position: 'absolute', left: i * 80 - (scroll % 80), width: 34, top: 6, bottom: 6, background: t.classicColor, opacity: 0.85}} />
            ))}
          </div>
        </Reveal>
        <Reveal p={leP}>
          <div style={{fontSize: 28, marginBottom: 10, color: t.leColor, fontWeight: 700}}>
            {tr('BLE · 連線間隔 7.5 ms – 4 s，事件之間無線電關閉', 'BLE · interval 7.5 ms – 4 s, radio off between events')}
          </div>
          <div style={{height: 56, position: 'relative', overflow: 'hidden', background: withAlpha('#f3eadc', 0.04)}}>
            {Array.from({length: 8}).map((_, i) => {
              const skipped = latP > 0.5 && i % 3 !== 0;
              return (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: i * 160 - (scroll % 160) + 20,
                    width: 20,
                    top: 6,
                    bottom: 6,
                    background: skipped ? 'transparent' : t.leColor,
                    border: skipped ? `2px dashed ${withAlpha(t.leColor, 0.6)}` : undefined,
                    boxSizing: 'border-box',
                  }}
                />
              );
            })}
          </div>
        </Reveal>
        <Reveal p={latP}>
          <Note>{tr('周邊延遲：可跳過數個連線事件（虛線），不必每次醒來', 'Peripheral latency: skip events (dashed) instead of waking every time')}</Note>
        </Reveal>
      </div>
    </Panel>
  );
};

const StateFlow: React.FC<{states: string[]; tech: 'classic' | 'le'; p: number}> = ({states, tech, p}) => {
  const t = useBtTheme();
  const color = tech === 'classic' ? t.classicColor : t.leColor;
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', opacity: p}}>
      {states.map((s, i) => (
        <React.Fragment key={s}>
          <Block tech={tech} p={interpolate(p, [i / states.length, Math.min(1, (i + 1) / states.length)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} size={28}>
            {s}
          </Block>
          {i < states.length - 1 ? <span style={{color, fontSize: 30}}>→</span> : null}
        </React.Fragment>
      ))}
    </div>
  );
};

export const RolesStates: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  return (
    <Panel label={tr('狀態機與角色', 'States & Roles')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 30}}>
        <div>
          <div style={{fontSize: 28, color: t.classicColor, fontWeight: 700, marginBottom: 12}}>{tr('傳統藍牙', 'Bluetooth Classic')}</div>
          <StateFlow tech="classic" p={cue(1)} states={[tr('待機', 'Standby'), tr('詢問', 'Inquiry'), tr('傳呼', 'Page'), tr('連線', 'Connected')]} />
        </div>
        <div>
          <div style={{fontSize: 28, color: t.leColor, fontWeight: 700, marginBottom: 12}}>{tr('BLE 鏈路層 · 五個狀態', 'BLE Link Layer · five states')}</div>
          <StateFlow tech="le" p={cue(2)} states={[tr('待機', 'Standby'), tr('廣播', 'Advertising'), tr('掃描', 'Scanning'), tr('發起連線', 'Initiating'), tr('已連線', 'Connected')]} />
        </div>
        <Reveal p={cue(3)}>
          <div style={{display: 'flex', gap: 24}}>
            <Block tech="le" style={{flex: 1}}>
              {tr('周邊 Peripheral', 'Peripheral')}
              <div style={{fontSize: 24, color: t.muted}}>{tr('送出廣播', 'Sends adverts')}</div>
            </Block>
            <Block tech="le" style={{flex: 1}}>
              {tr('中央 Central', 'Central')}
              <div style={{fontSize: 24, color: t.muted}}>{tr('掃描並發起連線', 'Scans and initiates')}</div>
            </Block>
          </div>
        </Reveal>
        <Reveal p={cue(4)}>
          <Note>{tr('新版規格改用「中央 / 周邊」，取代過去的主從稱呼', 'Newer specs: Central / Peripheral, not master / slave')}</Note>
        </Reveal>
      </div>
    </Panel>
  );
};

const Star: React.FC<{cx: number; cy: number; n: number; r: number; color: string; p: number; dashed?: boolean}> = ({cx, cy, n, r, color, p, dashed}) => (
  <g opacity={p}>
    {Array.from({length: n}).map((_, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r * p;
      const y = cy + Math.sin(a) * r * p;
      return (
        <g key={i}>
          <line x1={cx} y1={cy} x2={x} y2={y} stroke={color} strokeWidth={3} strokeDasharray={dashed ? '6 6' : undefined} opacity={0.7} />
          <circle cx={x} cy={y} r={13} fill={color} />
        </g>
      );
    })}
    <circle cx={cx} cy={cy} r={22} fill="#0b0b0b" stroke={color} strokeWidth={5} />
  </g>
);

export const Topology: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const frame = useCurrentFrame();
  const meshNodes = [
    [690, 330], [780, 270], [870, 330], [740, 420], [840, 430], [920, 260], [660, 230],
  ];
  const meshEdges = [[0, 1], [1, 2], [0, 3], [3, 4], [2, 4], [2, 5], [1, 6], [1, 5]];
  const wave = (frame % 60) / 60;
  const tr = useTr();
  const nowrap: React.CSSProperties = t.lang === 'en' ? {whiteSpace: 'nowrap'} : {};
  return (
    <Panel label={tr('網路拓撲', 'Network Topology')}>
      <svg width={960} height={520} style={{position: 'absolute', left: 0, top: 0}}>
        <Star cx={170} cy={170} n={7} r={110} color={t.classicColor} p={cue(1)} />
        <g opacity={cue(2)}>
          <Star cx={170} cy={440} n={3} r={52} color={t.classicColor} p={cue(2)} dashed />
          <line x1={170} y1={280} x2={170} y2={375} stroke={t.classicColor} strokeWidth={3} strokeDasharray="6 6" />
        </g>
        <Star cx={480} cy={200} n={10} r={120} color={t.leColor} p={cue(3)} />
        <g opacity={cue(4)}>
          <circle cx={480} cy={430} r={16} fill={t.leColor} />
          {[0, 1, 2].map((i) => {
            const c = (wave + i / 3) % 1;
            return <circle key={i} cx={480} cy={430} r={20 + c * 70} fill="none" stroke={t.leColor} strokeWidth={3} opacity={1 - c} />;
          })}
        </g>
        <g opacity={cue(5)}>
          {meshEdges.map(([a, b], i) => (
            <line key={i} x1={meshNodes[a][0]} y1={meshNodes[a][1]} x2={meshNodes[b][0]} y2={meshNodes[b][1]} stroke={t.leColor} strokeWidth={3} opacity={0.5} />
          ))}
          {meshNodes.map(([x, y], i) => {
            const lit = Math.floor((frame / 8) % meshNodes.length) === i;
            return <circle key={i} cx={x} cy={y} r={lit ? 18 : 13} fill={lit ? '#fff3df' : t.leColor} />;
          })}
        </g>
      </svg>
      <div style={{position: 'absolute', left: 190, top: 300, width: 160, textAlign: 'left', opacity: cue(1)}}>
        <div style={{fontSize: 28, fontWeight: 700, color: t.classicColor, ...nowrap}}>{tr('微微網 1 + 7', 'Piconet 1 + 7')}</div>
      </div>
      <div style={{position: 'absolute', left: 0, top: 505, width: 340, textAlign: 'center', opacity: cue(2)}}>
        <div style={{fontSize: 24, color: t.muted, ...nowrap}}>{tr('分散網：實務少見', 'Scatternet: rare in practice')}</div>
      </div>
      <div style={{position: 'absolute', left: 330, top: 340, width: 300, textAlign: 'center', opacity: cue(3)}}>
        <div style={{fontSize: 28, fontWeight: 700, color: t.leColor}}>{tr('BLE 星狀', 'BLE star')}</div>
      </div>
      <div style={{position: 'absolute', left: 330, top: 500, width: 300, textAlign: 'center', opacity: cue(4)}}>
        <div style={{fontSize: 24, color: t.muted}}>{tr('純廣播 · iBeacon', 'Broadcast only · iBeacon')}</div>
      </div>
      <div style={{position: 'absolute', left: 640, top: 470, width: 320, textAlign: 'center', opacity: cue(5)}}>
        <div style={{fontSize: 28, fontWeight: 700, color: t.leColor}}>{tr('藍牙 Mesh（2017）', 'Bluetooth Mesh (2017)')}</div>
        <div style={{fontSize: 24, color: t.muted}}>{tr('中繼轉送 · 上千節點', 'Relayed · thousands of nodes')}</div>
      </div>
    </Panel>
  );
};

// ───────────────────────── Chapter 4 ─────────────────────────

const Waveform: React.FC<{tech: 'classic' | 'le'; label: string; p: number}> = ({tech, label, p}) => {
  const t = useBtTheme();
  const frame = useCurrentFrame();
  const color = tech === 'classic' ? t.classicColor : t.leColor;
  const W = 960;
  const H = 150;
  const pts: string[] = [];
  for (let x = 0; x <= W; x += 4) {
    const tt = (x + frame * 4) % 320;
    let y: number;
    if (tech === 'classic') {
      y = H - 95 - Math.sin((x + frame * 6) * 0.08) * 14 - ((x + frame * 4) % 24 < 12 ? 10 : 0);
    } else {
      y = tt < 10 ? 20 : H - 12;
    }
    pts.push(`${x},${y}`);
  }
  const cut = W * p;
  return (
    <div>
      <div style={{fontSize: 28, fontWeight: 700, color, marginBottom: 8}}>{label}</div>
      <svg width={W} height={H} style={{background: withAlpha('#f3eadc', 0.03)}}>
        <defs>
          <clipPath id={`clip-${tech}`}>
            <rect x={0} y={0} width={cut} height={H} />
          </clipPath>
        </defs>
        <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={3} clipPath={`url(#clip-${tech})`} />
        <line x1={0} y1={H - 12} x2={W} y2={H - 12} stroke={withAlpha('#f3eadc', 0.18)} strokeDasharray="4 6" />
      </svg>
    </div>
  );
};

export const DutyCycle: React.FC = () => {
  const cue = useCue();
  const tr = useTr();
  return (
    <Panel label={tr('電流波形：工作週期決定功耗', 'Current Draw: Duty Cycle Sets Power')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 26}}>
        <Waveform tech="classic" label={tr('傳統藍牙串流音樂 · 無線電幾乎持續活動', 'Classic music streaming · radio almost always active')} p={cue(2)} />
        <Waveform tech="le" label={tr('BLE 感測器 · 每秒醒來一次、每次 1–2 ms', 'BLE sensor · wakes once a second for 1–2 ms')} p={cue(3)} />
        <Reveal p={cue(1)}>
          <Note>{tr('省電關鍵不是發射功率，而是讓無線電大部分時間睡覺', 'Key: keep the radio asleep, not just lower TX power')}</Note>
        </Reveal>
        <Reveal p={cue(4)}>
          <TechPill tech="le">{tr('平均電流 → 微安培（µA）等級', 'Average current → microamps (µA)')}</TechPill>
        </Reveal>
      </div>
    </Panel>
  );
};

export const ClassicPowerModes: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  const row = (label: string, gap: number, p: number) => (
    <Reveal p={p}>
      <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
        <div style={{width: 250, fontSize: 28, fontWeight: 600}}>{label}</div>
        <div style={{flex: 1, height: 46, position: 'relative', background: withAlpha('#f3eadc', 0.04)}}>
          {Array.from({length: Math.floor(680 / gap)}).map((_, i) => (
            <div key={i} style={{position: 'absolute', left: i * gap, width: 14, top: 4, bottom: 4, background: t.classicColor}} />
          ))}
        </div>
      </div>
    </Reveal>
  );
  return (
    <Panel label={tr('傳統藍牙的省電模式', 'Classic Power-Saving Modes')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 26}}>
        {row(tr('連線（Active）', 'Active'), 18, cue(0))}
        {row(tr('嗅探 Sniff', 'Sniff'), 90, cue(1))}
        {row(tr('嗅探子速率', 'Sniff subrating'), 220, cue(2))}
        <Reveal p={cue(3)}>
          <Block tech="classic" style={{textAlign: 'left'}}>{tr('藍牙滑鼠 / 鍵盤：靠這些模式撐過好幾個月', 'Bluetooth mice / keyboards: months of battery thanks to these modes')}</Block>
        </Reveal>
        <Reveal p={cue(4)}>
          <Note>{tr('仍需維持跳頻同步 → 待機成本始終比 BLE 高', 'Hop sync must still be kept → idle cost stays above BLE')}</Note>
        </Reveal>
      </div>
    </Panel>
  );
};

export const BatteryLife: React.FC = () => {
  const cue = useCue();
  const tr = useTr();
  return (
    <Panel label={tr('典型續航（對數刻度）', 'Typical Battery Life (log scale)')}>
      <BarChart
        log
        min={1}
        max={20000}
        labelWidth={300}
        barHeight={60}
        data={[
          {label: tr('藍牙耳機（串流）', 'Earbuds (streaming)'), value: 6, display: tr('數小時', 'Hours'), note: tr('一次充電', 'per charge'), tech: 'classic', cue: 1},
          {label: tr('BLE 信標 · CR2032', 'BLE beacon · CR2032'), value: 10000, display: tr('一年以上', 'Over a year'), tech: 'le', cue: 2},
        ]}
      />
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, display: 'flex', flexDirection: 'column', gap: 14}}>
        <Reveal p={cue(3)}>
          <Note>{tr('兩者是完全不同的工作負載', 'These are completely different workloads')}</Note>
        </Reveal>
        <Reveal p={cue(4)}>
          <Note>{tr('BLE 若持續高速傳輸，耗電一樣大幅上升', 'Stream fast and continuously over BLE, and power rises sharply too')}</Note>
        </Reveal>
      </div>
    </Panel>
  );
};

export const PowerCalc: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  const line = (p: number, left: React.ReactNode, right: React.ReactNode, strong = false) => (
    <Reveal p={p}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          padding: '14px 20px',
          borderBottom: `1px solid ${withAlpha('#f3eadc', 0.12)}`,
          background: strong ? withAlpha(t.leColor, 0.12) : undefined,
        }}
      >
        <span style={{fontSize: 30}}>{left}</span>
        <span style={{fontSize: strong ? 40 : 34, fontWeight: 800, color: t.leColor}}>{right}</span>
      </div>
    </Reveal>
  );
  return (
    <Panel label={tr('算一次：BLE 溫度感測器', 'Worked Example: BLE Temperature Sensor')}>
      <div style={{display: 'flex', flexDirection: 'column'}}>
        {line(cue(1), tr('每秒醒來 1 次 · 5 mA × 2 ms', 'Wake 1×/s · 5 mA × 2 ms'), <Mono size={34} color={t.leColor}>5 mA × 2/1000</Mono>)}
        {line(cue(2), tr('主動傳輸的平均電流', 'Average active current'), '≈ 10 µA')}
        {line(cue(3), tr('+ 睡眠漏電 ≈ 2 µA', '+ sleep leakage ≈ 2 µA'), '≈ 12 µA', true)}
        {line(cue(4), 'CR2032 ≈ 225 mAh ÷ 0.012 mA', '≈ 18,750 h')}
        {line(cue(4, 15), tr('理論 ≈ 2.1 年；計入自放電與截止電壓', 'Theory ≈ 2.1 yr; less self-discharge'), tr('將近兩年', '≈ 2 years'), true)}
      </div>
      <Reveal p={cue(5)} style={{position: 'absolute', left: 0, right: 0, bottom: 0}}>
        <Block tech="classic" style={{textAlign: 'left'}}>{tr('同一顆電池拿去串流音訊：可能只撐幾個小時', 'Same cell streaming audio: maybe only a few hours')}</Block>
      </Reveal>
    </Panel>
  );
};

export const Throughput: React.FC = () => {
  const cue = useCue();
  const tr = useTr();
  return (
    <Panel label={tr('應用層傳輸量（約略值）', 'Application Throughput (approx.)')}>
      <BarChart
        max={3}
        labelWidth={330}
        barHeight={50}
        data={[
          {label: tr('Classic EDR 空中速率', 'Classic EDR air rate'), value: 3, display: '3 Mbps', tech: 'classic', cue: 1},
          {label: tr('Classic EDR 應用層', 'Classic EDR app layer'), value: 2.1, display: '≈ 2 Mbps', tech: 'classic', cue: 1},
          {label: tr('BLE 4.0 早期', 'BLE 4.0 (early)'), value: 0.3, display: tr('數百 kbps', 'Few hundred kbps'), tech: 'le', cue: 2},
          {label: tr('BLE 4.2 · 資料長度延伸', 'BLE 4.2 · Data Length Ext.'), value: 0.8, display: tr('251 B / 封包', '251 B / packet'), tech: 'le', cue: 3},
          {label: 'BLE 5 · LE 2M + DLE', value: 1.4, display: tr('≈ 1.4 Mbps（理論）', '≈ 1.4 Mbps (theory)'), tech: 'le', cue: 4},
        ]}
      />
      <Reveal p={cue(5)} style={{position: 'absolute', left: 0, right: 0, bottom: 0}}>
        <Note>{tr('實際值受手機作業系統與連線參數限制，通常更低', 'Real numbers are usually lower, limited by phone OS and link parameters')}</Note>
      </Reveal>
    </Panel>
  );
};

export const Tradeoff: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const knob = (Math.sin((frame / fps) * 0.9) + 1) / 2;
  const tr = useTr();
  return (
    <Panel label={tr('延遲 vs 功耗：連線間隔的取捨', 'Latency vs Power: Choosing the Interval')}>
      <Reveal p={cue(1)}>
        <div style={{position: 'relative', height: 160}}>
          <div style={{position: 'absolute', left: 40, right: 40, top: 70, height: 10, borderRadius: 5, background: `linear-gradient(90deg, ${t.leColor}, ${withAlpha(t.leColor, 0.2)})`}} />
          <div
            style={{
              position: 'absolute',
              left: `calc(40px + ${knob} * (100% - 80px) - 22px)`,
              top: 53,
              width: 44,
              height: 44,
              borderRadius: 99,
              background: '#fff3df',
              boxShadow: `0 0 20px ${t.leColor}`,
            }}
          />
          <div style={{position: 'absolute', left: 0, top: 0, fontSize: 28, fontWeight: 700}}>7.5 ms</div>
          <div style={{position: 'absolute', right: 0, top: 0, fontSize: 28, fontWeight: 700}}>4 s</div>
          <div style={{position: 'absolute', left: 0, top: 112, fontSize: 26, color: t.muted}}>{tr('反應快 · 耗電高', 'Responsive · more power')}</div>
          <div style={{position: 'absolute', right: 0, top: 112, fontSize: 26, color: t.muted}}>{tr('省電 · 等下一個事件', 'Low power · wait for next event')}</div>
        </div>
      </Reveal>
      <div style={{display: 'flex', flexDirection: 'column', gap: 18, marginTop: 20}}>
        <Reveal p={cue(2)}>
          <Block tech="le" style={{textAlign: 'left'}}>{tr('間隔拉長 → 省電，但資料要等下一個連線事件', 'Longer interval → saves power, but data waits for the next event')}</Block>
        </Reveal>
        <Reveal p={cue(3)}>
          <Block tech="classic" style={{textAlign: 'left'}}>{tr('傳統藍牙：延遲穩定，但始終付出較高的待機成本', 'Classic: steady latency, but always a higher idle cost')}</Block>
        </Reveal>
        <Reveal p={cue(4)}>
          <div style={{display: 'flex', gap: 20, justifyContent: 'center', marginTop: 10}}>
            <TechPill tech="classic" size={32}>{tr('持續資料流？', 'Continuous stream?')}</TechPill>
            <span style={{fontSize: 32, color: t.muted}}>{tr('還是', 'or')}</span>
            <TechPill tech="le" size={32}>{tr('偶發小封包？', 'Occasional small packets?')}</TechPill>
          </div>
        </Reveal>
      </div>
    </Panel>
  );
};
