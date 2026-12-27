import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {BarChart, Block, Mono, Note, Panel, prng, Reveal, TechPill, useCue} from './kit';
import {type Bi, FONT_FAMILY, useBtTheme, useTr, withAlpha} from './theme';

// ───────────────────────── Chapter 1 ─────────────────────────

export const TitleHero: React.FC = () => {
  const t = useBtTheme();
  const tr = useTr();
  const cue = useCue();
  return (
    <div style={{position: 'absolute', inset: 0, fontFamily: FONT_FAMILY, color: t.ink, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 96, right: 96, top: 40, textAlign: 'center'}}>
        <Reveal p={cue(0)} dy={40}>
          <div style={{fontSize: 104, fontWeight: 800, lineHeight: 1.1, letterSpacing: '0.01em', textShadow: '0 8px 40px rgba(0,0,0,.7)'}}>
            {t.title}
          </div>
        </Reveal>
        <Reveal p={cue(0, 8)}>
          <div style={{fontSize: 38, color: t.muted, marginTop: 14}}>{t.subtitle}</div>
        </Reveal>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 30, display: 'flex', justifyContent: 'center', gap: 28}}>
        <Reveal p={cue(1)}>
          <TechPill tech="classic" size={34}>{tr('傳統藍牙 · BR/EDR', 'Classic · BR/EDR')}</TechPill>
        </Reveal>
        <Reveal p={cue(2)}>
          <TechPill tech="le" size={34}>{tr('低功耗藍牙 · BLE', 'Low Energy · BLE')}</TechPill>
        </Reveal>
        <Reveal p={cue(3)}>
          <TechPill tech="dual" size={34}>{tr('共用 2.4 GHz 頻段', 'Shared 2.4 GHz band')}</TechPill>
        </Reveal>
      </div>
    </div>
  );
};

const MILESTONES: ReadonlyArray<{year: string; ver: string; text: Bi; tech: 'classic' | 'le'; cue: number}> = [
  {year: '1999', ver: '1.0', text: {zh: '取代線材', en: 'Cable replacement'}, tech: 'classic', cue: 0},
  {year: '2004', ver: '2.0 + EDR', text: {zh: '3 Mbps', en: '3 Mbps'}, tech: 'classic', cue: 2},
  {year: '2007', ver: '2.1', text: {zh: '簡易安全配對', en: 'Secure Simple Pairing'}, tech: 'classic', cue: 3},
  {year: '2010', ver: '4.0', text: {zh: '低功耗藍牙誕生', en: 'Low Energy arrives'}, tech: 'le', cue: 4},
  {year: '2016', ver: '5.0', text: {zh: '2M / Coded PHY', en: '2M / Coded PHY'}, tech: 'le', cue: 5},
  {year: '2020', ver: 'LE Audio', text: {zh: 'LC3 · Auracast', en: 'LC3 · Auracast'}, tech: 'le', cue: 5},
  {year: '2024', ver: '6.0', text: {zh: '通道探測', en: 'Channel Sounding'}, tech: 'le', cue: 5},
];

export const Timeline: React.FC = () => {
  const t = useBtTheme();
  const tr = useTr();
  const cue = useCue();
  return (
    <Panel label={tr('藍牙版本演進', 'Bluetooth version history')}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 250, height: 4, background: withAlpha('#f3eadc', 0.18)}} />
      <div style={{position: 'absolute', inset: 0, display: 'flex', justifyContent: 'space-between'}}>
        {MILESTONES.map((m, i) => {
          const p = cue(m.cue, m.cue === 5 ? (i - 4) * 10 : 0);
          const color = m.tech === 'classic' ? t.classicColor : t.leColor;
          const up = i % 2 === 0;
          return (
            <div key={m.year} style={{width: 132, position: 'relative', opacity: interpolate(p, [0, 1], [0.12, 1])}}>
              <div
                style={{
                  position: 'absolute',
                  left: 52,
                  top: 238,
                  width: 28,
                  height: 28,
                  borderRadius: 99,
                  background: color,
                  scale: `${0.4 + p * 0.6}`,
                  boxShadow: `0 0 ${24 * p}px ${color}`,
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: -12,
                  width: 156,
                  textAlign: 'center',
                  top: up ? 40 : 300,
                  translate: `0px ${(1 - p) * (up ? -20 : 20)}px`,
                }}
              >
                <div style={{fontSize: 34, fontWeight: 800, color}}>{m.year}</div>
                <div style={{fontSize: 28, fontWeight: 700}}>{m.ver}</div>
                <div style={{fontSize: t.lang === 'en' ? 21 : 24, color: t.muted, marginTop: 4, lineHeight: 1.2}}>{tr(m.text)}</div>
              </div>
            </div>
          );
        })}
      </div>
      <Reveal p={cue(5, 30)} style={{position: 'absolute', bottom: 0, left: 0, right: 0}}>
        <Note>{tr('4.0 之後，新功能幾乎都長在 BLE 這一側', 'Since 4.0, nearly every new feature lands on the LE side')}</Note>
      </Reveal>
    </Panel>
  );
};

export const FamilySplit: React.FC = () => {
  const t = useBtTheme();
  const tr = useTr();
  const cue = useCue();
  return (
    <Panel label={tr('同一個品牌，兩套技術', 'One brand, two technologies')}>
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26}}>
        <Block tech="dual" style={{width: 360}} size={34}>
          Bluetooth · 2.4 GHz
        </Block>
        <svg width={720} height={60} style={{marginTop: -18, marginBottom: -18}}>
          <path d="M360 0 L360 22 L120 22 L120 60 M360 22 L600 22 L600 60" stroke={withAlpha('#f3eadc', 0.35)} strokeWidth={3} fill="none" />
        </svg>
        <div style={{display: 'flex', gap: 40, width: '100%', justifyContent: 'center'}}>
          <Reveal p={cue(0)} style={{width: 420}}>
            <Block tech="classic" style={{padding: 22}}>
              <div style={{fontSize: 36, fontWeight: 800, color: t.classicColor}}>BR/EDR</div>
              <div style={{fontSize: 28, marginTop: 6}}>{tr('傳統藍牙 · Classic', 'Bluetooth Classic')}</div>
              <Reveal p={cue(1)}>
                <div style={{fontSize: 26, color: t.muted, marginTop: 14, lineHeight: 1.5}}>
                  {tr('BR 基本速率 · 1 Mbps', 'BR: Basic Rate · 1 Mbps')}
                  <br />
                  {tr('EDR 增強資料速率 · 2/3 Mbps', 'EDR: Enhanced Data Rate · 2/3 Mbps')}
                </div>
              </Reveal>
            </Block>
          </Reveal>
          <Reveal p={cue(2)} style={{width: 420}}>
            <Block tech="le" style={{padding: 22}}>
              <div style={{fontSize: 36, fontWeight: 800, color: t.leColor}}>LE</div>
              <div style={{fontSize: 28, marginTop: 6}}>{tr('低功耗藍牙 · BLE', 'Bluetooth Low Energy')}</div>
              <div style={{fontSize: 26, color: t.muted, marginTop: 14, lineHeight: 1.5}}>
                {tr('前身：Nokia Wibree', 'Origin: Nokia Wibree')}
                <br />
                {tr('4.0 版（2010）納入規格', 'Added in v4.0 (2010)')}
              </div>
            </Block>
          </Reveal>
        </div>
        <Reveal p={cue(3)}>
          <Note>{tr('共用品牌與頻段 · 封包格式與鏈路層完全不同', 'Same brand and band · different packets and link layer')}</Note>
        </Reveal>
      </div>
    </Panel>
  );
};

export const ModeCompat: React.FC = () => {
  const t = useBtTheme();
  const tr = useTr();
  const cue = useCue();
  const frame = useCurrentFrame();
  const node = (x: number, y: number, label: string, sub: string, tech: 'classic' | 'le' | 'dual', p: number) => (
    <div style={{position: 'absolute', left: x, top: y, width: 320, opacity: p, scale: `${0.9 + 0.1 * p}`}}>
      <Block tech={tech} style={{padding: 18}}>
        <div style={{fontSize: t.lang === 'en' ? 28 : 32, fontWeight: 800}}>{label}</div>
        <div style={{fontSize: 24, color: t.muted, marginTop: 4}}>{sub}</div>
      </Block>
    </div>
  );
  const blocked = cue(0);
  const dualP = cue(2);
  return (
    <Panel label={tr('空中互通性', 'Over-the-air compatibility')}>
      <svg width={960} height={560} style={{position: 'absolute', inset: 0}}>
        <line x1={170} y1={420} x2={790} y2={420} stroke={withAlpha('#ff5a5a', 0.8 * blocked)} strokeWidth={4} strokeDasharray="14 12" strokeDashoffset={-frame} />
        <line x1={430} y1={175} x2={200} y2={360} stroke={t.classicColor} strokeWidth={4} opacity={dualP} />
        <line x1={530} y1={175} x2={760} y2={360} stroke={t.leColor} strokeWidth={4} opacity={dualP} />
        <g opacity={cue(1)}>
          <circle cx={480} cy={420} r={34} fill="#1a0f0f" stroke="#ff5a5a" strokeWidth={4} />
          <path d="M466 406 L494 434 M494 406 L466 434" stroke="#ff5a5a" strokeWidth={5} />
        </g>
        <g opacity={dualP}>
          <text x={300} y={250} fill={t.classicColor} fontSize={30} fontWeight={800} textAnchor="middle">✓</text>
          <text x={660} y={250} fill={t.leColor} fontSize={30} fontWeight={800} textAnchor="middle">✓</text>
        </g>
      </svg>
      {node(320, 30, tr('雙模 Dual-mode', 'Dual-mode'), tr('手機 · 筆電 · 車機', 'Phones · laptops · cars'), 'dual', dualP)}
      {node(10, 360, tr('只支援傳統藍牙', 'Classic only'), tr('舊款耳機 · 車用免持', 'Older headsets · car kits'), 'classic', 1)}
      {node(630, 360, tr('單模 BLE', 'Single-mode BLE'), tr('手環 · 追蹤器 · 感測器', 'Bands · trackers · sensors'), 'le', interpolate(cue(1), [0, 1], [0.4, 1]))}
      <Reveal p={cue(3)} style={{position: 'absolute', left: 0, right: 0, bottom: -10, textAlign: 'center'}}>
        <span style={{fontSize: 26, color: t.muted}}>{tr('單模 BLE：成本更低、更省電', 'Single-mode BLE: lower cost, lower power')}</span>
      </Reveal>
    </Panel>
  );
};

export const DualModeArch: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const frame = useCurrentFrame();
  const slot = Math.floor(frame / 12) % 2;
  const tr = useTr();
  const en = t.lang === 'en';
  return (
    <Panel label={tr('雙模晶片架構', 'Dual-mode chip architecture')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'stretch'}}>
        <Reveal p={cue(4)}>
          <Block tech="dual">{tr('主機 Host：App · 設定檔 · GATT（例如：耳機音樂 + 手錶同步）', 'Host: apps · profiles · GATT (e.g. earbud music + watch sync)')}</Block>
        </Reveal>
        <Reveal p={cue(3)}>
          <Block tech="none" style={{borderStyle: 'dashed'}}>
            <Mono color={t.ink}>HCI</Mono> {tr('標準主機控制器介面', 'Host Controller Interface')}
          </Block>
        </Reveal>
        <div style={{display: 'flex', gap: 18}}>
          <Reveal p={cue(2)} style={{flex: 1}}>
            <Block tech="classic" style={{minHeight: 120, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
              {tr('BR/EDR 基頻 + 鏈路管理（LMP）', 'BR/EDR baseband + Link Manager (LMP)')}
            </Block>
          </Reveal>
          <Reveal p={cue(2, 6)} style={{flex: 1}}>
            <Block tech="le" style={{minHeight: 120, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
              {tr('LE 鏈路層（Link Layer）', 'LE Link Layer')}
            </Block>
          </Reveal>
        </div>
        <Reveal p={cue(5)}>
          <div style={{display: 'flex', alignItems: 'center', gap: 14, fontSize: 26, color: t.muted}}>
            <span style={{whiteSpace: 'nowrap'}}>{tr('時間排程器', 'Scheduler')}</span>
            {Array.from({length: en ? 13 : 14}).map((_, i) => (
              <div
                key={i}
                style={{
                  width: 40,
                  height: 26,
                  borderRadius: 3,
                  background: (i + slot) % 3 === 0 ? t.leColor : t.classicColor,
                  opacity: 0.85,
                }}
              />
            ))}
          </div>
        </Reveal>
        <Reveal p={cue(1)}>
          <Block tech="dual" style={{background: withAlpha('#f3eadc', 0.08)}}>
            {tr('共用 2.4 GHz 射頻前端 + 天線', 'Shared 2.4 GHz RF front end + antenna')}
          </Block>
        </Reveal>
      </div>
    </Panel>
  );
};

const ASPECTS: ReadonlyArray<readonly [string, Bi]> = [
  ['01', {zh: '起源與定位', en: 'Origins & roles'}],
  ['02', {zh: '射頻與實體層', en: 'Radio & PHY'}],
  ['03', {zh: '連線與拓撲', en: 'Connections & topology'}],
  ['04', {zh: '功耗與傳輸量', en: 'Power & throughput'}],
  ['05', {zh: '堆疊、音訊與安全', en: 'Stacks, audio & security'}],
  ['06', {zh: '應用與選型', en: 'Use cases & choosing'}],
];

export const AspectsMap: React.FC = () => {
  const t = useBtTheme();
  const tr = useTr();
  const cue = useCue();
  const cues = [0, 1, 1, 1, 2, 2];
  return (
    <div style={{position: 'absolute', inset: '30px 120px', fontFamily: FONT_FAMILY, color: t.ink}}>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 34, height: '100%'}}>
        {ASPECTS.map(([n, label], i) => {
          const p = cue(cues[i], i * 6);
          const now = i === 1 ? cue(3) : 0;
          return (
            <div
              key={n}
              style={{
                border: `2px solid ${i === 0 ? withAlpha('#f3eadc', 0.25) : now > 0.5 ? t.leColor : t.border}`,
                background: i === 0 ? withAlpha('#f3eadc', 0.03) : withAlpha(t.leColor, 0.05 + now * 0.1),
                borderRadius: 6,
                padding: 34,
                opacity: interpolate(p, [0, 1], [0.1, i === 0 ? 0.55 : 1]),
                translate: `0px ${(1 - p) * 30}px`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div style={{fontSize: 64, fontWeight: 800, color: t.leColor}}>{n}</div>
              <div style={{fontSize: t.lang === 'en' ? 42 : 46, fontWeight: 700, lineHeight: 1.15}}>{tr(label)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ───────────────────────── Chapter 2 ─────────────────────────

const FreqAxis: React.FC<{width: number}> = ({width}) => {
  const t = useBtTheme();
  return (
    <div style={{position: 'absolute', left: 0, width, top: 330, display: 'flex', justifyContent: 'space-between', fontSize: 24, color: t.muted}}>
      <Mono size={24} color={t.muted}>2402</Mono>
      <Mono size={24} color={t.muted}>2441 MHz</Mono>
      <Mono size={24} color={t.muted}>2480</Mono>
    </div>
  );
};

export const SpectrumClassic: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const frame = useCurrentFrame();
  const W = 960;
  const afh = cue(4);
  const blocked = (i: number) => afh > 0.5 && i >= 0 && i <= 21; // Wi-Fi ch1 ≈ 2401–2423 MHz
  let hop = Math.floor(prng(Math.floor(frame / 3)) * 79);
  if (blocked(hop)) hop = 30 + (hop % 49);
  const show = cue(1);
  const tr = useTr();
  return (
    <Panel label={tr('傳統藍牙：79 × 1 MHz 跳頻', 'Classic: 79 × 1 MHz hopping')}>
      <div style={{position: 'absolute', left: 0, width: W, top: 60, height: 260}}>
        {afh > 0 ? (
          <div
            style={{
              position: 'absolute',
              left: 0,
              width: (22 / 79) * W,
              top: 0,
              bottom: 0,
              background: withAlpha('#ff5a5a', 0.12 * afh),
              border: `2px dashed ${withAlpha('#ff5a5a', 0.6 * afh)}`,
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              fontSize: 26,
              color: '#ff8a8a',
              paddingTop: 8,
              boxSizing: 'border-box',
            }}
          >
            {tr('Wi-Fi 占用', 'Wi-Fi busy')}
          </div>
        ) : null}
        {Array.from({length: 79}).map((_, i) => {
          const active = i === hop && show > 0.5;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: (i / 79) * W + 1,
                width: W / 79 - 3,
                bottom: 0,
                height: active ? 250 : 80 + (i % 2) * 6,
                background: blocked(i) ? withAlpha('#ff5a5a', 0.35) : active ? t.classicColor : withAlpha(t.classicColor, 0.28 * show + 0.1),
                boxShadow: active ? `0 0 24px ${t.classicColor}` : undefined,
                borderRadius: 2,
              }}
            />
          );
        })}
      </div>
      <FreqAxis width={W} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 390, display: 'flex', gap: 18, flexWrap: 'wrap'}}>
        <Reveal p={cue(1)}><TechPill tech="classic">{tr('79 個頻道 · 每個 1 MHz', '79 channels · 1 MHz each')}</TechPill></Reveal>
        <Reveal p={cue(2)}><TechPill tech="classic">{tr('每秒跳頻 1600 次', '1600 hops per second')}</TechPill></Reveal>
        <Reveal p={cue(3)}><TechPill tech="classic">{tr('時槽 625 µs', '625 µs slots')}</TechPill></Reveal>
        <Reveal p={cue(4)}><TechPill tech="none">{tr('1.2 版起：適應性跳頻 AFH', 'Since 1.2: adaptive hopping (AFH)')}</TechPill></Reveal>
      </div>
    </Panel>
  );
};

const WifiHump: React.FC<{center: number; label: string; W: number; p: number}> = ({center, label, W, p}) => {
  // 2402..2481 MHz mapped across W; Wi-Fi channel ≈ 22 MHz wide.
  const x = ((center - 11 - 2401) / 80) * W;
  const w = (22 / 80) * W;
  return (
    <div style={{position: 'absolute', left: x, width: w, bottom: 0, height: 190, opacity: p}}>
      <svg width={w} height={190}>
        <path d={`M0 190 C ${w * 0.15} 20, ${w * 0.85} 20, ${w} 190 Z`} fill="rgba(160,160,170,0.16)" stroke="rgba(200,200,210,0.5)" strokeWidth={2} />
      </svg>
      <div style={{position: 'absolute', top: 40, width: '100%', textAlign: 'center', fontSize: 24, color: 'rgba(220,220,230,0.85)'}}>{label}</div>
    </div>
  );
};

export const SpectrumLE: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const frame = useCurrentFrame();
  const W = 960;
  const adv = [0, 12, 39]; // index of channels 37 (2402), 38 (2426), 39 (2480) in frequency order
  const show = cue(0);
  const advP = cue(1);
  const dataP = cue(3);
  const dataHop = Math.floor(prng(Math.floor(frame / 6) + 3) * 40);
  const tr = useTr();
  return (
    <Panel label={tr('低功耗藍牙：40 × 2 MHz', 'Low Energy: 40 × 2 MHz')}>
      <div style={{position: 'absolute', left: 0, width: W, top: 60, height: 260}}>
        <WifiHump center={2412} label="Wi-Fi 1" W={W} p={cue(2)} />
        <WifiHump center={2437} label="Wi-Fi 6" W={W} p={cue(2, 5)} />
        <WifiHump center={2462} label="Wi-Fi 11" W={W} p={cue(2, 10)} />
        {Array.from({length: 40}).map((_, i) => {
          const isAdv = adv.includes(i);
          const hot = !isAdv && dataP > 0.5 && i === dataHop;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: (i / 40) * W + 2,
                width: W / 40 - 5,
                bottom: 0,
                height: isAdv ? 90 + 150 * advP : hot ? 200 : 80,
                background: isAdv && advP > 0 ? t.leColor : hot ? t.leColor : withAlpha(t.leColor, 0.15 + 0.2 * show),
                boxShadow: isAdv && advP > 0.5 ? `0 0 26px ${t.leColor}` : undefined,
                borderRadius: 2,
              }}
            />
          );
        })}
        {[
          {i: 0, n: '37'},
          {i: 12, n: '38'},
          {i: 39, n: '39'},
        ].map((a) => (
          <div key={a.n} style={{position: 'absolute', left: (a.i / 40) * W - 20, width: 64, textAlign: 'center', top: -18, opacity: advP}}>
            <Mono color={t.leColor} size={30}>{a.n}</Mono>
          </div>
        ))}
      </div>
      <FreqAxis width={W} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 390, display: 'flex', gap: 18, flexWrap: 'wrap'}}>
        <Reveal p={cue(0)}><TechPill tech="le">{tr('40 個頻道 · 每個 2 MHz', '40 channels · 2 MHz each')}</TechPill></Reveal>
        <Reveal p={cue(1)}><TechPill tech="le">{tr('廣播頻道 37 / 38 / 39', 'Advertising ch. 37 / 38 / 39')}</TechPill></Reveal>
        <Reveal p={cue(3)}><TechPill tech="le">{tr('37 個資料頻道（連線後跳頻）', '37 data channels (hop once connected)')}</TechPill></Reveal>
        <Reveal p={cue(4)}><TechPill tech="none">{tr('廣播頻道少而固定 → 更快被找到', 'Few fixed adv. channels → found faster')}</TechPill></Reveal>
      </div>
    </Panel>
  );
};

export const Modulation: React.FC = () => {
  const tr = useTr();
  return (
  <Panel label={tr('調變與空中速率', 'Modulation & air data rate')}>
    <BarChart
      max={3}
      labelWidth={300}
      barHeight={44}
      data={[
        {label: 'BR · GFSK', value: 1, display: '1 Mbps', tech: 'classic', cue: 1},
        {label: 'EDR · π/4-DQPSK', value: 2, display: '2 Mbps', tech: 'classic', cue: 2},
        {label: 'EDR · 8DPSK', value: 3, display: '3 Mbps', tech: 'classic', cue: 2},
        {label: 'LE 1M', value: 1, display: '1 Mbps', note: '4.0', tech: 'le', cue: 3},
        {label: 'LE 2M', value: 2, display: '2 Mbps', note: '5.0', tech: 'le', cue: 4},
        {label: 'LE Coded S=2', value: 0.5, display: '500 kbps', note: tr('FEC · 更遠', 'FEC · longer'), tech: 'le', cue: 5},
        {label: 'LE Coded S=8', value: 0.125, display: '125 kbps', note: tr('FEC · 最遠', 'FEC · longest'), tech: 'le', cue: 5},
      ]}
    />
  </Panel>
  );
};

export const RangePower: React.FC = () => {
  const cue = useCue();
  const tr = useTr();
  return (
    <Panel label={tr('發射功率與典型距離（對數刻度）', 'TX power vs typical range (log scale)')}>
      <BarChart
        log
        min={3}
        max={600}
        labelWidth={330}
        barHeight={54}
        data={[
          {label: 'Class 2 · 2.5 mW', value: 10, display: '≈ 10 m', tech: 'classic', cue: 1},
          {label: 'Class 1 · 100 mW', value: 100, display: '≈ 100 m', tech: 'classic', cue: 2},
          {label: tr('BLE 5.0 · 最高 100 mW', 'BLE 5.0 · up to 100 mW'), value: 100, display: '≈ 100 m', tech: 'le', cue: 3},
          {label: 'BLE · LE Coded', value: 450, display: tr('數百 m', '100s of m'), note: tr('空曠環境', 'open field'), tech: 'le', cue: 4},
        ]}
      />
      <Reveal p={cue(5)} style={{position: 'absolute', bottom: 0, left: 0, right: 0}}>
        <Note>{tr('實際距離受天線、牆面與人體遮蔽影響', 'Real range depends on antennas, walls and body blocking')}</Note>
      </Reveal>
    </Panel>
  );
};

export const Coexistence: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const W = 960;
  const mapP = cue(1);
  const hop = Math.floor(prng(Math.floor(frame / 5)) * 40);
  const tr = useTr();
  return (
    <Panel label={tr('2.4 GHz 共存', '2.4 GHz coexistence')}>
      <div style={{position: 'absolute', left: 0, width: W, top: 10, height: 210}}>
        <WifiHump center={2437} label="Wi-Fi 6" W={W} p={cue(0)} />
        {Array.from({length: 40}).map((_, i) => {
          const f = 2402 + i * 2;
          const bad = mapP > 0.5 && f >= 2426 && f <= 2448;
          const hot = !bad && i === hop;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: (i / 40) * W + 2,
                width: W / 40 - 5,
                bottom: 0,
                height: hot ? 150 : 60,
                background: bad ? withAlpha('#ff5a5a', 0.4) : hot ? t.leColor : withAlpha(t.leColor, 0.3),
                borderRadius: 2,
              }}
            />
          );
        })}
      </div>
      <div style={{position: 'absolute', top: 240, left: 0, right: 0, display: 'flex', flexDirection: 'column', gap: 14}}>
        <Reveal p={cue(1)}>
          <Block tech="classic" style={{textAlign: 'left'}}>{tr('傳統藍牙 AFH：持續評估頻道品質，剔除壞頻道', 'Classic AFH: keeps grading channels, drops bad ones')}</Block>
        </Reveal>
        <Reveal p={cue(2)}>
          <Block tech="le" style={{textAlign: 'left'}}>{tr('BLE 頻道對應表：中央裝置可隨時更新', 'BLE channel map: the central can update it anytime')}</Block>
        </Reveal>
        <Reveal p={cue(3)}>
          <Block tech="le" style={{textAlign: 'left'}}>{tr('5.0 第二代頻道選擇演算法（CSA #2）：更隨機的跳頻順序', '5.0 Channel Selection Algorithm #2: more random hop order')}</Block>
        </Reveal>
        <Reveal p={cue(4)}>
          <Block tech="dual" style={{textAlign: 'left'}}>
            {tr('Wi-Fi + 藍牙組合晶片：硬體仲裁天線使用權', 'Combo chip: hardware arbitrates the antenna')}
            <span style={{color: t.muted, fontSize: 24, marginLeft: 12}}>{Math.floor(frame / (fps / 2)) % 2 === 0 ? '▶ Wi-Fi' : '▶ Bluetooth'}</span>
          </Block>
        </Reveal>
      </div>
    </Panel>
  );
};
