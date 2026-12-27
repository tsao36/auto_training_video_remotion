import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Block, Mono, Note, Panel, Reveal, TechPill, useCue} from './kit';
import {type Bi, FONT_FAMILY, MONO_FAMILY, useBtTheme, useTr, withAlpha} from './theme';

// ───────────────────────── Chapter 5 ─────────────────────────

export const Stacks: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  const classic = [
    [tr('應用', 'Application'), 0],
    ['A2DP · HFP · HID · SPP', 2],
    ['RFCOMM · SDP', 1],
    ['L2CAP', 1],
    ['HCI', 0],
    [tr('LMP · 基頻', 'LMP · Baseband'), 0],
    [tr('BR/EDR 射頻', 'BR/EDR Radio'), 0],
  ] as const;
  const le = [
    [tr('應用', 'Application'), 3],
    [tr('GATT 設定檔 / 服務', 'GATT Profiles / Services'), 3],
    ['GATT · GAP', 4],
    ['ATT · SMP', 3],
    ['L2CAP', 3],
    ['HCI', 3],
    [tr('鏈路層 · LE PHY', 'Link Layer · LE PHY'), 3],
  ] as const;
  return (
    <Panel label={tr('協定堆疊', 'Protocol Stacks')}>
      <div style={{display: 'flex', gap: 40}}>
        {[
          {name: tr('傳統藍牙', 'Classic'), rows: classic, tech: 'classic' as const, base: 1},
          {name: 'BLE', rows: le, tech: 'le' as const, base: 3},
        ].map((s) => (
          <div key={s.name} style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 8}}>
            <div style={{fontSize: 30, fontWeight: 800, textAlign: 'center', color: s.tech === 'classic' ? t.classicColor : t.leColor}}>{s.name}</div>
            {s.rows.map(([label, c], i) => {
              const p = cue(Math.min(c, s.base), (s.rows.length - i) * 3);
              const hot = cue(c) > 0.5 && c >= (s.tech === 'classic' ? 1 : 3);
              return (
                <Block key={label} tech={hot ? s.tech : 'none'} p={p} size={27} style={{padding: '9px 12px'}}>
                  {label}
                </Block>
              );
            })}
          </div>
        ))}
      </div>
    </Panel>
  );
};

export const GattTree: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const bpm = 72 + Math.round(Math.sin((frame / fps) * 0.7) * 6);
  const notifyCycle = (frame % 40) / 40;
  const row = (indent: number, p: number, tech: 'le' | 'none', children: React.ReactNode) => (
    <Reveal p={p}>
      <div style={{marginLeft: indent * 56, display: 'flex', alignItems: 'center', gap: 14}}>
        {indent > 0 ? <span style={{color: t.muted, fontSize: 28}}>└</span> : null}
        <Block tech={tech} style={{textAlign: 'left', padding: '10px 18px'}}>
          {children}
        </Block>
      </div>
    </Reveal>
  );
  return (
    <Panel label={tr('GATT 資料模型', 'GATT Data Model')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
        {row(0, cue(0), 'none', <>{tr('裝置（GATT 伺服器）', 'Device (GATT Server)')}</>)}
        {row(1, cue(1), 'le', <>{tr('服務：心率', 'Service: Heart Rate')} <Mono size={24} color={t.muted}>0x180D</Mono></>)}
        {row(
          2,
          cue(2),
          'le',
          <>
            {tr('特徵值：心率量測', 'Char.: HR Measurement')} <Mono size={24} color={t.muted}>0x2A37</Mono>
            <span style={{marginLeft: 16, color: t.leColor, fontWeight: 800}}>{bpm} bpm</span>
          </>,
        )}
        {row(1, cue(1, 10), 'le', <>{tr('服務：電池', 'Service: Battery')} <Mono size={24} color={t.muted}>0x180F</Mono></>)}
        {row(2, cue(1, 16), 'le', <>{tr('特徵值：電量', 'Char.: Battery Level')} <Mono size={24} color={t.muted}>0x2A19</Mono></>)}
      </div>
      <Reveal p={cue(3)} style={{position: 'absolute', right: 0, top: 120}}>
        <div style={{display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-end'}}>
          <TechPill tech="none">{tr('Read 讀取', 'Read')}</TechPill>
          <TechPill tech="none">{tr('Write 寫入', 'Write')}</TechPill>
          <div style={{opacity: 0.4 + 0.6 * (notifyCycle < 0.3 ? 1 : 0)}}>
            <TechPill tech="le">{tr('Notify 通知', 'Notify')} ▶</TechPill>
          </div>
        </div>
      </Reveal>
      <Reveal p={cue(4)} style={{position: 'absolute', left: 0, right: 0, bottom: 0}}>
        <Note>{tr('統一模型：新裝置不必為每種用途另設協定', 'One model: new devices need no new protocol per use case')}</Note>
      </Reveal>
    </Panel>
  );
};

export const ProfileMigration: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  const rows = [
    {from: tr('HID（鍵盤 / 滑鼠）', 'HID (keyboard / mouse)'), to: 'HID over GATT', c: 1},
    {from: tr('SPP 序列埠', 'SPP serial port'), to: tr('自訂 GATT 服務', 'Custom GATT service'), c: 2},
    {from: tr('助聽器專屬方案', 'Proprietary hearing aids'), to: tr('LE Audio 標準', 'LE Audio standard'), c: 3},
  ];
  return (
    <Panel label={tr('設定檔遷移：Classic → BLE', 'Profile Migration: Classic → BLE')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 26, marginTop: 10}}>
        {rows.map((r) => {
          const p = cue(r.c);
          return (
            <div key={r.from} style={{display: 'flex', alignItems: 'center', gap: 22, opacity: interpolate(p, [0, 1], [0.15, 1])}}>
              <Block tech="classic" style={{flex: 1}}>{r.from}</Block>
              <svg width={90} height={30}>
                <line x1={0} y1={15} x2={70 * p} y2={15} stroke={t.leColor} strokeWidth={4} />
                <path d={`M${70 * p - 4} 5 L${70 * p + 10} 15 L${70 * p - 4} 25`} fill="none" stroke={t.leColor} strokeWidth={4} />
              </svg>
              <Block tech="le" style={{flex: 1}}>{r.to}</Block>
            </div>
          );
        })}
      </div>
      <Reveal p={cue(4)} style={{position: 'absolute', left: 0, right: 0, bottom: 0}}>
        <Note>{tr('BLE 正從感測器一路擴張到傳統藍牙的領域', 'BLE is expanding from sensors into Classic territory')}</Note>
      </Reveal>
    </Panel>
  );
};

export const AudioCompare: React.FC = () => {
  const t = useBtTheme();
  const en = t.lang === 'en';
  const cue = useCue();
  const tr = useTr();
  const frame = useCurrentFrame();
  const flow = (frame % 30) / 30;
  const dot = (x1: number, y1: number, x2: number, y2: number, color: string, phase = 0) => {
    const k = (flow + phase) % 1;
    return <circle cx={x1 + (x2 - x1) * k} cy={y1 + (y2 - y1) * k} r={7} fill={color} />;
  };
  const cl = cue(1);
  const le = cue(2);
  const cis = cue(4);
  const bis = cue(5);
  return (
    <Panel label={tr('音訊：A2DP vs LE Audio', 'Audio: A2DP vs LE Audio')}>
      <svg width={960} height={520} style={{position: 'absolute', left: 0, top: 0}}>
        <g opacity={cl}>
          <rect x={20} y={60} width={150} height={70} rx={6} fill="none" stroke={t.classicColor} strokeWidth={3} />
          <text x={95} y={104} fill={t.ink} fontSize={28} textAnchor="middle" fontFamily={FONT_FAMILY}>{tr('手機', 'Phone')}</text>
          <rect x={300} y={30} width={110} height={56} rx={6} fill="none" stroke={t.classicColor} strokeWidth={3} />
          <text x={355} y={67} fill={t.ink} fontSize={26} textAnchor="middle" fontFamily={FONT_FAMILY}>{tr('左耳', 'Left')}</text>
          <rect x={300} y={110} width={110} height={56} rx={6} fill="none" stroke={withAlpha(t.classicColor, 0.6)} strokeWidth={3} strokeDasharray="6 6" />
          <text x={355} y={147} fill={t.muted} fontSize={26} textAnchor="middle" fontFamily={FONT_FAMILY}>{tr('右耳', 'Right')}</text>
          <line x1={170} y1={95} x2={300} y2={58} stroke={t.classicColor} strokeWidth={4} />
          <line x1={355} y1={86} x2={355} y2={110} stroke={withAlpha(t.classicColor, 0.6)} strokeWidth={3} strokeDasharray="5 5" />
          {dot(170, 95, 300, 58, t.classicColor)}
          {dot(170, 95, 300, 58, t.classicColor, 0.5)}
        </g>
        <g opacity={le}>
          <rect x={520} y={60} width={150} height={70} rx={6} fill="none" stroke={t.leColor} strokeWidth={3} />
          <text x={595} y={104} fill={t.ink} fontSize={28} textAnchor="middle" fontFamily={FONT_FAMILY}>{tr('手機', 'Phone')}</text>
          <rect x={820} y={20} width={110} height={56} rx={6} fill="none" stroke={t.leColor} strokeWidth={3} />
          <text x={875} y={57} fill={t.ink} fontSize={26} textAnchor="middle" fontFamily={FONT_FAMILY}>{tr('左耳', 'Left')}</text>
          <rect x={820} y={110} width={110} height={56} rx={6} fill="none" stroke={t.leColor} strokeWidth={3} />
          <text x={875} y={147} fill={t.ink} fontSize={26} textAnchor="middle" fontFamily={FONT_FAMILY}>{tr('右耳', 'Right')}</text>
          <g opacity={cis}>
            <line x1={670} y1={90} x2={820} y2={48} stroke={t.leColor} strokeWidth={4} />
            <line x1={670} y1={100} x2={820} y2={138} stroke={t.leColor} strokeWidth={4} />
            {dot(670, 90, 820, 48, t.leColor)}
            {dot(670, 100, 820, 138, t.leColor, 0.3)}
          </g>
        </g>
        <g opacity={bis}>
          <rect x={530} y={300} width={130} height={60} rx={6} fill={withAlpha(t.leColor, 0.15)} stroke={t.leColor} strokeWidth={3} />
          <text x={595} y={339} fill={t.ink} fontSize={26} textAnchor="middle" fontFamily={FONT_FAMILY}>{tr('發送端', 'Source')}</text>
          {[0, 1, 2].map((i) => {
            const c = ((frame % 45) / 45 + i / 3) % 1;
            return <circle key={i} cx={595} cy={330} r={70 + c * 60} fill="none" stroke={t.leColor} strokeWidth={3} opacity={(1 - c) * 0.8} />;
          })}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <circle key={i} cx={760 + (i % 4) * 56} cy={300 + Math.floor(i / 4) * 64} r={13} fill={t.leColor} />
          ))}
        </g>
      </svg>
      <div style={{position: 'absolute', left: 0, top: 200, width: 440, display: 'flex', flexDirection: 'column', gap: 12}}>
        <Reveal p={cl}>
          <TechPill tech="classic">A2DP · SBC / AAC</TechPill>
        </Reveal>
        <Reveal p={cl}>
          <div style={{fontSize: 24, color: t.muted}}>{tr('單一串流，再由主耳轉送', 'One stream, relayed by the primary bud')}</div>
        </Reveal>
      </div>
      <div style={{position: 'absolute', left: 520, top: 184, display: 'flex', gap: 12}}>
        <Reveal p={cue(3)}>
          <TechPill tech="le">LC3</TechPill>
        </Reveal>
        <Reveal p={cis}>
          <TechPill tech="le">{tr('CIS × 2 獨立串流', '2 × CIS independent streams')}</TechPill>
        </Reveal>
      </div>
      <div style={{position: 'absolute', left: en ? 360 : 480, bottom: 0}}>
        <Reveal p={bis}>
          <TechPill tech="le">{tr('Auracast 廣播（BIS）· 不限接收數', 'Auracast broadcast (BIS) · unlimited receivers')}</TechPill>
        </Reveal>
      </div>
    </Panel>
  );
};

export const Security: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  const step = (label: string, sub: string, tech: 'classic' | 'le', ok: boolean, p: number) => (
    <Reveal p={p} style={{flex: 1}}>
      <Block tech={tech} style={ok ? {padding: 16, minHeight: 130} : {padding: 16, minHeight: 130, borderColor: withAlpha('#ff5a5a', 0.8)}}>
        <div style={{fontSize: 30, fontWeight: 800}}>
          {ok ? '✓ ' : '✗ '}
          {label}
        </div>
        <div style={{fontSize: 23, color: t.muted, marginTop: 6}}>{sub}</div>
      </Block>
    </Reveal>
  );
  return (
    <Panel label={tr('配對安全性的演進', 'Evolution of Pairing Security')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 22}}>
        <div style={{display: 'flex', gap: 16, alignItems: 'stretch'}}>
          {step(tr('PIN 碼配對', 'PIN pairing'), tr('早期 · 可暴力破解', 'Early · brute-forceable'), 'classic', false, cue(1))}
          {step(tr('2.1 簡易安全配對', '2.1 Secure Simple Pairing'), tr('橢圓曲線金鑰交換', 'Elliptic-curve key exchange'), 'classic', true, cue(2))}
        </div>
        <div style={{display: 'flex', gap: 16, alignItems: 'stretch'}}>
          {step(tr('LE 舊式配對', 'LE Legacy Pairing'), tr('4.0 / 4.1 · 可被側錄破解', '4.0 / 4.1 · crackable if sniffed'), 'le', false, cue(3))}
          {step(tr('LE 安全連線', 'LE Secure Connections'), '4.2 · ECDH P-256', 'le', true, cue(4))}
        </div>
        <Reveal p={cue(5)}>
          <Note>{tr('新產品：強制安全連線，避免無驗證的配對方式', 'New products: require Secure Connections, avoid unauthenticated pairing')}</Note>
        </Reveal>
      </div>
    </Panel>
  );
};

const hexAddr = (seed: number) => {
  const parts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const v = Math.floor(((Math.sin(seed * 31.7 + i * 7.13) + 1) / 2) * 255);
    parts.push(v.toString(16).padStart(2, '0').toUpperCase());
  }
  parts[0] = ((parseInt(parts[0], 16) & 0x3f) | 0x40).toString(16).toUpperCase().padStart(2, '0');
  return parts.join(':');
};

export const Privacy: React.FC = () => {
  const t = useBtTheme();
  const en = t.lang === 'en';
  const cue = useCue();
  const tr = useTr();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rotateP = cue(2);
  const epoch = rotateP > 0.5 ? Math.floor(frame / (2.5 * fps)) : 0;
  return (
    <Panel label={tr('BLE 隱私：可解析私有位址', 'BLE Privacy: Resolvable Private Addresses')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 26}}>
        <Reveal p={cue(1)}>
          <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
            <div style={{fontSize: 28, width: en ? 290 : 220}}>{tr('廣播位址', 'Advertising address')}</div>
            <div style={{fontFamily: MONO_FAMILY, fontSize: 42, fontWeight: 700, color: t.leColor}}>{hexAddr(epoch + 3)}</div>
          </div>
        </Reveal>
        <Reveal p={cue(1, 10)}>
          <Block tech="none" style={{textAlign: 'left'}}>
            {tr('固定位址 → 容易被追蹤者長期記錄', 'Fixed address → easy to track over time')}
          </Block>
        </Reveal>
        <Reveal p={rotateP}>
          <Block tech="le" style={{textAlign: 'left'}}>{tr('定期更換位址（RPA）→ 陌生掃描者看到的是不同裝置', 'Rotating address (RPA) → strangers see a different device each time')}</Block>
        </Reveal>
        <Reveal p={cue(3)}>
          <div style={{display: 'flex', gap: 20, alignItems: 'center'}}>
            <Block tech="le" style={{flex: 1}}>
              {tr('已配對手機（持有 IRK）', 'Bonded phone (holds the IRK)')}
              <div style={{fontSize: 26, color: t.leColor, marginTop: 6}}>{tr('→ 認出「我的手錶」', '→ recognises "my watch"')}</div>
            </Block>
            <Block tech="none" style={{flex: 1}}>
              {tr('陌生掃描者', 'Unknown scanner')}
              <div style={{fontSize: 26, color: t.muted, marginTop: 6}}>{tr('→ 無法關聯', '→ cannot link sightings')}</div>
            </Block>
          </div>
        </Reveal>
      </div>
    </Panel>
  );
};

// ───────────────────────── Chapter 6 ─────────────────────────

export const UseCases: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  const tiles: {label: string; tech: 'classic' | 'le' | 'dual'; c: number}[] = [
    {label: tr('音樂串流（既有耳機）', 'Music streaming (existing headphones)'), tech: 'classic', c: 1},
    {label: tr('車用免持通話', 'Hands-free car calls'), tech: 'classic', c: 1},
    {label: tr('舊式序列埠周邊', 'Legacy serial peripherals'), tech: 'classic', c: 1},
    {label: tr('穿戴裝置', 'Wearables'), tech: 'le', c: 2},
    {label: tr('健康量測', 'Health sensors'), tech: 'le', c: 2},
    {label: tr('智慧家居', 'Smart home'), tech: 'le', c: 2},
    {label: tr('資產追蹤', 'Asset tracking'), tech: 'le', c: 2},
    {label: tr('手機 · 筆電 · 車機：雙模', 'Phones · laptops · car head units: dual-mode'), tech: 'dual', c: 3},
  ];
  return (
    <Panel label={tr('應用版圖', 'Where Each One Fits')}>
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16}}>
        {tiles.map((tile, i) => (
          <Reveal key={tile.label} p={cue(tile.c, (i % 4) * 5)} style={tile.tech === 'dual' ? {gridColumn: 'span 2'} : undefined}>
            <Block tech={tile.tech} style={{padding: '18px 16px'}}>
              {tile.label}
              <span style={{marginLeft: 12, fontSize: 22, color: tile.tech === 'classic' ? t.classicColor : tile.tech === 'le' ? t.leColor : t.ink}}>
                {tile.tech === 'classic' ? 'Classic' : tile.tech === 'le' ? 'BLE' : 'Classic + BLE'}
              </span>
            </Block>
          </Reveal>
        ))}
      </div>
    </Panel>
  );
};

export const NewFeatures: React.FC = () => {
  const t = useBtTheme();
  const en = t.lang === 'en';
  const cue = useCue();
  const tr = useTr();
  const frame = useCurrentFrame();
  const cards = [
    {v: '5.1', name: tr('測向', 'Direction Finding'), sub: tr('AoA / AoD · 估算到達角度', 'AoA / AoD · angle estimation'), c: 1},
    {v: '6.0', name: tr('通道探測', 'Channel Sounding'), sub: tr('Channel Sounding · 精準測距', 'Precise distance measurement'), c: 2},
    {v: '2017', name: 'Mesh', sub: tr('中繼轉送 · 大量節點', 'Relayed messages · many nodes'), c: 3},
    {v: 'LE Audio', name: 'Auracast', sub: tr('廣播音訊 · 不限接收數', 'Broadcast audio · unlimited receivers'), c: 3},
  ];
  return (
    <Panel label={tr('只在 BLE 上的新功能', 'New Features Only on BLE')}>
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22}}>
        {cards.map((c, i) => {
          const p = cue(c.c, i === 3 ? 10 : 0);
          return (
            <div
              key={c.name}
              style={{
                border: `2px solid ${t.leColor}`,
                background: withAlpha(t.leColor, 0.08),
                borderRadius: 6,
                padding: 24,
                opacity: p,
                translate: `0px ${(1 - p) * 30}px`,
                minHeight: 200,
              }}
            >
              <Mono color={t.leColor} size={28}>{c.v}</Mono>
              <div style={{fontSize: en ? 40 : 44, fontWeight: 800, marginTop: 8}}>{c.name}</div>
              <div style={{fontSize: 26, color: t.muted, marginTop: 8}}>{c.sub}</div>
              {i === 0 ? (
                <svg width={300} height={40} style={{marginTop: 6}}>
                  <line x1={20} y1={30} x2={20 + 120 * Math.cos(Math.sin(frame / 20) * 0.6)} y2={30 - 30 * Math.abs(Math.sin(frame / 20))} stroke={t.leColor} strokeWidth={4} />
                </svg>
              ) : null}
            </div>
          );
        })}
      </div>
    </Panel>
  );
};

export const Decision: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  const rows: {q: string; a: string; tech: 'classic' | 'le' | 'dual'; c: number}[] = [
    {q: tr('需相容既有耳機、車機、序列埠設備？', 'Must work with existing headsets, car kits or serial gear?'), a: tr('傳統藍牙（或雙模）', 'Classic (or dual-mode)'), tech: 'classic', c: 1},
    {q: tr('電池供電、偶發小量資料？', 'Battery-powered, small occasional data?'), a: 'BLE', tech: 'le', c: 2},
    {q: tr('全新音訊產品？', 'Brand-new audio product?'), a: tr('LE Audio + A2DP 備援', 'LE Audio + A2DP fallback'), tech: 'dual', c: 3},
    {q: tr('大量節點或定位？', 'Many nodes or positioning?'), a: tr('BLE 生態系', 'BLE ecosystem'), tech: 'le', c: 4},
  ];
  return (
    <Panel label={tr('選型決策', 'Choosing a Technology')}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
        {rows.map((r) => {
          const p = cue(r.c);
          return (
            <div key={r.q} style={{display: 'flex', alignItems: 'center', gap: 18, opacity: interpolate(p, [0, 1], [0.12, 1])}}>
              <Block tech="none" style={{flex: 1.4, textAlign: 'left'}}>{r.q}</Block>
              <span style={{fontSize: 34, color: t.leColor}}>→</span>
              <Block tech={r.tech} style={{flex: 1, scale: `${0.9 + 0.1 * p}`}}>
                {r.a}
              </Block>
            </div>
          );
        })}
      </div>
    </Panel>
  );
};

export const Developer: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  const cell = (ok: 'yes' | 'no' | 'cond', text: string) => (
    <div style={{fontSize: 34, fontWeight: 700, color: ok === 'yes' ? t.leColor : ok === 'cond' ? t.classicColor : t.muted, textAlign: 'center'}}>
      {ok === 'yes' ? '✓ ' : ok === 'no' ? '✗ ' : '△ '}
      {text}
    </div>
  );
  const rows = [
    {name: 'iOS', c: 1, classic: cell('cond', tr('需 MFi', 'Needs MFi')), le: cell('yes', 'Core Bluetooth'), extra: 2},
    {name: 'Android', c: 3, classic: cell('yes', tr('支援', 'Supported')), le: cell('yes', tr('支援', 'Supported')), extra: 3},
    {name: 'Web Bluetooth', c: 4, classic: cell('no', tr('不支援', 'Not supported')), le: cell('yes', 'GATT'), extra: 4},
  ];
  return (
    <Panel label={tr('開發端的限制', 'Platform Constraints')}>
      <div style={{display: 'grid', gridTemplateColumns: '1.1fr 1fr 1fr', rowGap: 44, alignItems: 'center', marginTop: 20}}>
        <div />
        <div style={{fontSize: 34, fontWeight: 800, textAlign: 'center', color: t.classicColor}}>{tr('傳統藍牙', 'Classic')}</div>
        <div style={{fontSize: 34, fontWeight: 800, textAlign: 'center', color: t.leColor}}>BLE</div>
        {rows.map((r) => {
          const p = cue(r.c);
          const pc = r.name === 'iOS' ? cue(2) : p;
          return (
            <React.Fragment key={r.name}>
              <div style={{fontSize: 38, fontWeight: 700, opacity: p}}>{r.name}</div>
              <div style={{opacity: pc}}>{r.classic}</div>
              <div style={{opacity: p}}>{r.le}</div>
            </React.Fragment>
          );
        })}
      </div>
      <Reveal p={cue(5)} style={{position: 'absolute', left: 0, right: 0, bottom: 0}}>
        <Note>{tr('上市前：完成藍牙技術聯盟（Bluetooth SIG）認證與登錄', 'Before launch: complete Bluetooth SIG qualification and listing')}</Note>
      </Reveal>
    </Panel>
  );
};

const SCORE_ROWS: {aspect: Bi; classic: Bi; le: Bi; c: number}[] = [
  {aspect: {zh: '頻道', en: 'Channels'}, classic: {zh: '79 × 1 MHz · 1600 跳/秒', en: '79 × 1 MHz · 1600 hops/s'}, le: {zh: '40 × 2 MHz · 3 個廣播頻道', en: '40 × 2 MHz · 3 advertising channels'}, c: 1},
  {aspect: {zh: '速率', en: 'PHY rate'}, classic: {zh: '1 / 2 / 3 Mbps', en: '1 / 2 / 3 Mbps'}, le: {zh: '1M · 2M · Coded 125/500k', en: '1M · 2M · Coded 125/500k'}, c: 1},
  {aspect: {zh: '連線', en: 'Connecting'}, classic: {zh: '詢問 + 傳呼 · 秒級', en: 'Inquiry + page · seconds'}, le: {zh: '廣播 → 連線 · 毫秒級', en: 'Advertise → connect · milliseconds'}, c: 2},
  {aspect: {zh: '拓撲', en: 'Topology'}, classic: {zh: '微微網 1 + 7', en: 'Piconet 1 + 7'}, le: {zh: '星狀 · 廣播 · Mesh', en: 'Star · broadcast · Mesh'}, c: 2},
  {aspect: {zh: '功耗', en: 'Power'}, classic: {zh: '持續活動 · 小時級續航', en: 'Always active · hours of battery'}, le: {zh: '極低工作週期 · 年級續航', en: 'Tiny duty cycle · years of battery'}, c: 3},
  {aspect: {zh: '傳輸量', en: 'Throughput'}, classic: {zh: '應用層 ≈ 2 Mbps · 穩定', en: '≈ 2 Mbps app-level · steady'}, le: {zh: '最高 ≈ 1.4 Mbps（理論）', en: 'Up to ≈ 1.4 Mbps (theoretical)'}, c: 3},
  {aspect: {zh: '堆疊', en: 'Stack'}, classic: {zh: 'RFCOMM · SDP · 各式設定檔', en: 'RFCOMM · SDP · many profiles'}, le: {zh: 'ATT / GATT 統一模型', en: 'ATT / GATT unified model'}, c: 4},
  {aspect: {zh: '音訊', en: 'Audio'}, classic: {zh: 'A2DP · SBC/AAC', en: 'A2DP · SBC/AAC'}, le: {zh: 'LE Audio · LC3 · Auracast', en: 'LE Audio · LC3 · Auracast'}, c: 4},
];

export const Scorecard: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  return (
    <div style={{position: 'absolute', inset: '10px 110px', fontFamily: FONT_FAMILY, color: t.ink}}>
      <div style={{display: 'grid', gridTemplateColumns: '220px 1fr 1fr', columnGap: 24, rowGap: 6}}>
        <div />
        <div style={{fontSize: 36, fontWeight: 800, color: t.classicColor, padding: '6px 18px', opacity: cue(0)}}>{tr('傳統藍牙 BR/EDR', 'Classic BR/EDR')}</div>
        <div style={{fontSize: 36, fontWeight: 800, color: t.leColor, padding: '6px 18px', opacity: cue(0)}}>{tr('低功耗藍牙 BLE', 'Bluetooth LE')}</div>
        {SCORE_ROWS.map((r, i) => {
          const p = cue(r.c, (i % 2) * 8);
          return (
            <React.Fragment key={r.aspect.zh}>
              <div style={{fontSize: 32, fontWeight: 700, padding: '12px 0', borderTop: `1px solid ${withAlpha('#f3eadc', 0.12)}`, opacity: p}}>{tr(r.aspect)}</div>
              <div style={{fontSize: 30, padding: '12px 18px', borderTop: `1px solid ${withAlpha('#f3eadc', 0.12)}`, background: withAlpha(t.classicColor, 0.08 * p), opacity: p}}>
                {tr(r.classic)}
              </div>
              <div style={{fontSize: 30, padding: '12px 18px', borderTop: `1px solid ${withAlpha('#f3eadc', 0.12)}`, background: withAlpha(t.leColor, 0.08 * p), opacity: p}}>
                {tr(r.le)}
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

export const Outro: React.FC = () => {
  const t = useBtTheme();
  const cue = useCue();
  const tr = useTr();
  return (
    <div style={{position: 'absolute', inset: 0, fontFamily: FONT_FAMILY, color: t.ink, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 96, right: 96, top: 46, textAlign: 'center'}}>
        <Reveal p={cue(0)} dy={40}>
          <div style={{fontSize: 96, fontWeight: 800, textShadow: '0 8px 40px rgba(0,0,0,.7)'}}>{tr('互補，而非取代', 'Complementary, not competing')}</div>
        </Reveal>
        <Reveal p={cue(1)}>
          <div style={{fontSize: 40, color: t.muted, marginTop: 16}}>{tr('依工作負載，挑選最合適的無線方案', 'Pick the radio that fits the workload')}</div>
        </Reveal>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 30, display: 'flex', justifyContent: 'center', gap: 28}}>
        <Reveal p={cue(0, 10)}>
          <TechPill tech="classic" size={34}>{tr('持續串流 → 傳統藍牙', 'Continuous streaming → Classic')}</TechPill>
        </Reveal>
        <Reveal p={cue(0, 18)}>
          <TechPill tech="le" size={34}>{tr('電池 · 小封包 · 新功能 → BLE', 'Battery · small packets · new features → BLE')}</TechPill>
        </Reveal>
      </div>
    </div>
  );
};
