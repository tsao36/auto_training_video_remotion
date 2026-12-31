/**
 * Wi-Fi and Vision Fusion Sensing — technology explainer (infographic short video).
 * Everything happens on one laptop: its Wi-Fi antennas provide always-on sensing,
 * and its built-in camera wakes only to confirm a face.
 * Visual language follows the Intel Connection Suite infographic reference.
 */
import React from 'react';
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  Easing,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {Audio} from '@remotion/media';
import {Camera, ScanFace, ShieldCheck, Wifi, Zap, type LucideIcon} from 'lucide-react';
import {Bust, IsoFigure, LANDMARKS, PeopleDefs, PersonFront} from './people';

/* ---------------- fonts (Intel One, bundled locally) ---------------- */
const DISPLAY = 'WvDisplay';
const TEXT = 'WvText';
const MONO = 'WvMono';
const FONTS: Array<[string, string, string]> = [
  [DISPLAY, 'Intelone-display-bold.ttf', '800'],
  [DISPLAY, 'Intelone-display-medium.ttf', '500'],
  [TEXT, 'IntelOneText-Regular.ttf', '400'],
  [TEXT, 'IntelOneText-Medium.ttf', '600'],
  [MONO, 'intelone-mono-font-family-bold.ttf', '700'],
];
if (typeof document !== 'undefined') {
  FONTS.forEach(([family, file, weight]) => {
    const handle = delayRender(`font ${family} ${weight}`);
    new FontFace(family, `url("${staticFile(`sci-demo/fonts/${file}`)}") format("truetype")`, {weight})
      .load()
      .then((face) => document.fonts.add(face))
      .catch((e) => console.error('Font failed', file, e))
      .finally(() => continueRender(handle));
  });
}

/* ---------------- tokens ---------------- */
const C = {
  ink: '#FFFFFF',
  dim: '#AFC0E8',
  cyan: '#2EE6FF',
  amber: '#FFC83D',
  orange: '#FF6A3D',
  green: '#3CF0A0',
  red: '#FF5470',
  panel: 'rgba(8,14,60,0.72)',
  line: 'rgba(120,160,255,0.28)',
};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);

/* ---------------- timeline (30 fps), sized to fit the 1.5x narration ---------------- */
export const WV_FPS = 30;
const T = {
  intro: {from: 0, dur: 150},
  wifi: {from: 150, dur: 495},
  vision: {from: 645, dur: 360},
  stage: {from: 1005, dur: 840},
  recap: {from: 1845, dur: 210},
  outro: {from: 2055, dur: 105},
};
/* Explainer beats (scene-local frames), timed to the narration. */
const WX = {waves: 24, reflect: 185, absorb: 245, move: 312, detect: 405};
const VX = {camOn: 30, box: 95, eyes: 128, nose: 146, mouth: 162, jaw: 176, confirm: 198, noFace: 258, off: 305};
export const WV_TOTAL = T.outro.from + T.outro.dur;

/* Stage-local beats. */
const B = {
  step2: 150,
  passerIn: 165,
  motion1: 205,
  camOn1: 255,
  step3: 330,
  noFace: 410,
  camOff1: 455,
  passerOut: 480,
  payoff: 540,
  attendeeIn: 545,
  motion2: 562,
  camOn2: 577,
  faceOk: 605,
  wake: 615,
  attendeeStop: 640,
  camOff2: 665,
  note: 680, // reminder: presence detection, not face recognition
};

/* Narration cues (absolute frames). Files: public/wifi-vision/vo/<id>.wav */
const VO: Array<{id: string; at: number}> = [
  {id: 'intro', at: T.intro.from + 8},
  {id: 'wifi1', at: T.wifi.from + 12},
  {id: 'wifi2', at: T.wifi.from + 156},
  {id: 'wifi3', at: T.wifi.from + 306},
  {id: 'vision1', at: T.vision.from + 12},
  {id: 'vision2', at: T.vision.from + 190},
  {id: 'step1', at: T.stage.from + 10},
  {id: 'step2', at: T.stage.from + B.step2 + 10},
  {id: 'step3', at: T.stage.from + B.step3 + 6},
  {id: 'payoff', at: T.stage.from + B.payoff + 8},
  {id: 'note', at: T.stage.from + B.note + 6},
  {id: 'recap', at: T.recap.from + 20},
];

/* ---------------- shared bits ---------------- */
const fadeInOut = (f: number, dur: number, inF = 12, outF = 12) =>
  interpolate(f, [0, inF, dur - outF, dur], [0, 1, 1, 0], clamp);

const Background: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: 'linear-gradient(180deg, #010208 0%, #05083a 38%, #1015a6 78%, #1b22d0 100%)'}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 70% 45% at ${50 + Math.sin(f / 120) * 8}% 100%, rgba(60,90,255,0.45) 0%, transparent 70%)`,
        }}
      />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0,0,0,0.45) 100%)'}} />
    </AbsoluteFill>
  );
};

/** Own mark: rounded square with Wi-Fi arcs over a camera lens (Wi-Fi + vision). */
const Mark: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <defs>
      <linearGradient id="markg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#7DF3FF" />
        <stop offset="1" stopColor="#1E8BFF" />
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="56" height="56" rx="10" fill="none" stroke="url(#markg)" strokeWidth="6" />
    <path d="M16 27a22 22 0 0 1 32 0" stroke="url(#markg)" strokeWidth="5.5" fill="none" strokeLinecap="round" />
    <path d="M22 33a13 13 0 0 1 20 0" stroke="url(#markg)" strokeWidth="5.5" fill="none" strokeLinecap="round" />
    <circle cx="32" cy="44" r="7.5" fill="none" stroke="url(#markg)" strokeWidth="4.5" />
    <circle cx="32" cy="44" r="2.6" fill="url(#markg)" />
  </svg>
);

const BrandChip: React.FC<{brand: string}> = ({brand}) => (
  <div style={{position: 'absolute', left: 150, top: 58, display: 'flex', alignItems: 'center', gap: 18}}>
    <Mark size={56} />
    <span style={{fontFamily: TEXT, fontWeight: 400, fontSize: 42, color: C.ink, letterSpacing: -0.5}}>{brand}</span>
  </div>
);

const FeatureTitle: React.FC<{title: string; sub: string; kicker?: string; dur: number; width?: number}> = ({
  title,
  sub,
  kicker,
  dur,
  width = 760,
}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tIn = spring({frame: f, fps, config: {damping: 200}, durationInFrames: 22});
  const sIn = interpolate(f, [8, 26], [0, 1], {...clamp, easing: ease});
  const out = interpolate(f, [dur - 12, dur], [1, 0], clamp);
  const bullet = spring({frame: f - 4, fps, config: {damping: 12, stiffness: 160}});
  return (
    <div style={{position: 'absolute', left: 150, top: 132, opacity: out, width}}>
      {kicker && (
        <div style={{fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: 5, color: C.cyan, opacity: tIn, marginBottom: 2}}>
          {kicker}
        </div>
      )}
      <div
        style={{
          fontFamily: DISPLAY,
          fontWeight: 800,
          fontSize: 96,
          lineHeight: 1.05,
          color: C.ink,
          letterSpacing: -2.5,
          transform: `translateX(${(1 - tIn) * -60}px) skewX(-11deg)`,
          transformOrigin: 'left bottom',
          opacity: tIn,
          textShadow: '0 6px 30px rgba(0,0,0,0.35)',
        }}
      >
        {title}
      </div>
      <div style={{position: 'relative', marginTop: 14, paddingLeft: 50}}>
        <div
          style={{
            position: 'absolute',
            left: -50,
            top: -8,
            width: 38,
            height: 38,
            borderRadius: 4,
            background: '#fff',
            boxShadow: '0 0 22px 6px rgba(255,255,255,0.75)',
            transform: `scale(${bullet})`,
          }}
        />
        <div
          style={{
            fontFamily: TEXT,
            fontWeight: 600,
            fontSize: 40,
            lineHeight: 1.25,
            color: C.ink,
            opacity: sIn,
            transform: `translateY(${(1 - sIn) * 16}px)`,
          }}
        >
          {sub}
        </div>
      </div>
    </div>
  );
};

/* ---------------- isometric helpers ---------------- */
const S = 60;
const O = {x: 1250, y: 300};
const C30 = Math.cos(Math.PI / 6);
type P = {x: number; y: number};
const iso = (x: number, y: number, z = 0): P => ({x: O.x + (x - y) * C30 * S, y: O.y + (x + y) * 0.5 * S - z * S});
const pts = (a: P[]) => a.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
const lerpP = (a: P, b: P, t: number): P => ({x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t});
const isoRing = (r: number) => ({rx: r * S * C30 * Math.SQRT2, ry: r * S * 0.5 * Math.SQRT2});
const xy = (a: P, b: P) => ({x1: a.x, y1: a.y, x2: b.x, y2: b.y});

const IsoBox: React.FC<{
  x0: number; x1: number; y0: number; y1: number; z0: number; z1: number;
  top: string; left: string; right: string; stroke?: string;
}> = ({x0, x1, y0, y1, z0, z1, top, left, right, stroke = 'rgba(255,255,255,0.18)'}) => (
  <g stroke={stroke} strokeWidth={1} strokeLinejoin="round">
    <polygon points={pts([iso(x0, y1, z1), iso(x1, y1, z1), iso(x1, y1, z0), iso(x0, y1, z0)])} fill={left} />
    <polygon points={pts([iso(x1, y0, z1), iso(x1, y1, z1), iso(x1, y1, z0), iso(x1, y0, z0)])} fill={right} />
    <polygon points={pts([iso(x0, y0, z1), iso(x1, y0, z1), iso(x1, y1, z1), iso(x0, y1, z1)])} fill={top} />
  </g>
);

/** Matrix mapping a flat px canvas onto the plane y = const (surface faces +y). */
const planeMatrix = (x0: number, y: number, zTop: number, unitsPerPx: number) => {
  const o = iso(x0, y, zTop);
  const k = unitsPerPx * S;
  return `matrix(${C30 * k} ${0.5 * k} 0 ${k} ${o.x} ${o.y})`;
};

const Label: React.FC<{p: P; text: string; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end'}> = ({
  p,
  text,
  color = C.cyan,
  size = 30,
  anchor = 'middle',
}) => (
  <text x={p.x} y={p.y} textAnchor={anchor} fontFamily={DISPLAY} fontWeight={800} fontSize={size} fill={color} style={{fontStyle: 'italic'}} filter="url(#soft)">
    {text}
  </text>
);

const Pill: React.FC<{p: P; text: string; color: string; t: number}> = ({p, text, color, t}) => {
  const w = text.length * 16.5 + 60;
  return (
    <g transform={`translate(${p.x} ${p.y - (1 - t) * 14})`} opacity={t}>
      <rect x={-w / 2} y={-26} width={w} height={46} rx={23} fill="rgba(4,8,40,0.85)" stroke={color} strokeWidth={2.5} />
      <circle cx={-w / 2 + 24} cy={-3} r={7} fill={color} />
      <text x={-w / 2 + 40} y={6} fontFamily={MONO} fontWeight={700} fontSize={24} fill={color} letterSpacing={1}>
        {text}
      </text>
    </g>
  );
};

const SvgDefs: React.FC = () => (
  <defs>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="10" />
    </filter>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="3" result="b" />
      <feMerge>
        <feMergeNode in="b" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <linearGradient id="wallL" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stopColor="rgba(60,90,255,0.35)" />
      <stop offset="1" stopColor="rgba(60,90,255,0)" />
    </linearGradient>
    <radialGradient id="floorg" cx="0.5" cy="0.5" r="0.6">
      <stop offset="0" stopColor="rgba(50,80,255,0.55)" />
      <stop offset="1" stopColor="rgba(20,30,160,0.25)" />
    </radialGradient>
    <linearGradient id="awakeScreen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#2b6bff" />
      <stop offset="1" stopColor="#21d4ff" />
    </linearGradient>
  </defs>
);

/* ---------------- Scene 1: intro ---------------- */
const Intro: React.FC<{brand: string; tagline: string}> = ({brand, tagline}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = fadeInOut(f, T.intro.dur, 1, 14);
  const m = spring({frame: f - 4, fps, config: {damping: 14, stiffness: 120}});
  const t = interpolate(f, [16, 36], [0, 1], {...clamp, easing: ease});
  const s = interpolate(f, [30, 50], [0, 1], {...clamp, easing: ease});
  return (
    <AbsoluteFill style={{opacity: op, alignItems: 'center', justifyContent: 'center'}}>
      {[180, 560, 1240, 1600].map((x, i) => (
        <div
          key={x}
          style={{
            position: 'absolute',
            left: x + Math.sin((f + i * 40) / 50) * 20,
            top: 0,
            width: 120 + i * 30,
            height: 1080,
            background: 'linear-gradient(90deg, transparent, rgba(40,70,255,0.35), transparent)',
            opacity: 0.5 + 0.3 * Math.sin((f + i * 30) / 30),
          }}
        />
      ))}
      <div style={{textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        <div style={{transform: `scale(${m})`, filter: 'drop-shadow(0 0 30px rgba(46,230,255,0.6))'}}>
          <Mark size={170} />
        </div>
        <div style={{fontFamily: TEXT, fontSize: 88, color: C.ink, marginTop: 34, opacity: t, transform: `translateY(${(1 - t) * 24}px)`, letterSpacing: -1}}>
          {brand}
        </div>
        <div style={{fontFamily: TEXT, fontSize: 48, color: C.ink, marginTop: 30, opacity: s, lineHeight: 1.3, maxWidth: 1200, whiteSpace: 'pre-line'}}>
          {tagline}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Scene 2: how Wi-Fi sensing works ---------------- */
const ANT = {x: 318, y: 512};
const PERSON_X = 1000;
const FLOOR_Y = 930;
const PS = 0.6;
const WAVE_SPEED = 9;
const WAVE_EVERY = 16;

const arcPath = (c: P, r: number, a0: number, a1: number) => {
  const rad = Math.PI / 180;
  const s = {x: c.x + r * Math.cos(a0 * rad), y: c.y + r * Math.sin(a0 * rad)};
  const e = {x: c.x + r * Math.cos(a1 * rad), y: c.y + r * Math.sin(a1 * rad)};
  return `M ${s.x} ${s.y} A ${r} ${r} 0 0 1 ${e.x} ${e.y}`;
};

/** Received-signal trace: steady while the person stands still, fluctuating once they move. */
const rxSignal = (t: number) => {
  const base = 0.04 * Math.sin(t * 0.22) + 0.02 * Math.sin(t * 0.61 + 1);
  const env = interpolate(t, [WX.move, WX.move + 40], [0, 1], clamp);
  return base + env * (0.5 * Math.sin(t * 0.21) + 0.28 * Math.sin(t * 0.53 + 1.3));
};

const StepTag: React.FC<{n: number; text: string; x: number; y: number; color: string; t: number}> = ({n, text, x, y, color, t}) => (
  <g opacity={t} transform={`translate(${x} ${y - (1 - t) * 12})`}>
    <circle cx={0} cy={-11} r={19} fill={color} />
    <text x={0} y={-2} textAnchor="middle" fontFamily={DISPLAY} fontWeight={800} fontSize={24} fill="#05083a">
      {n}
    </text>
    <text x={30} y={0} fontFamily={DISPLAY} fontWeight={800} fontSize={32} fill={color} style={{fontStyle: 'italic'}}>
      {text}
    </text>
  </g>
);

const blinkAt = (f: number, period = 96, offset = 20) => {
  const k = (f + offset) % period;
  return k < 3 ? 1 - Math.abs(k - 1.5) / 1.5 : 0;
};

const WifiExplain: React.FC<{brand: string}> = ({brand}) => {
  const f = useCurrentFrame();
  const op = fadeInOut(f, T.wifi.dur);
  const tag = (s: number) => interpolate(f, [s, s + 14], [0, 1], {...clamp, easing: ease});
  const moveEnv = interpolate(f, [WX.move, WX.move + 30], [0, 1], clamp);
  const sway = moveEnv * 70 * Math.sin((f - WX.move) / 14);
  const swing = moveEnv * Math.sin((f - WX.move) / 7);
  const reflectAt = {x: PERSON_X - 85 + sway, y: 650};
  const reflectOn = interpolate(f, [WX.reflect, WX.reflect + 15], [0, 1], clamp);
  const absorbOn = interpolate(f, [WX.absorb, WX.absorb + 20], [0, 1], clamp);
  const farOp = interpolate(f, [WX.absorb, WX.absorb + 30], [0.85, 0.28], clamp);
  const panelIn = interpolate(f, [40, 60], [0, 1], clamp);
  const detected = f >= WX.detect;

  const local = f - WX.waves;
  const dist = Math.hypot(reflectAt.x - ANT.x, reflectAt.y - ANT.y);
  const out: React.ReactNode[] = [];
  const back: React.ReactNode[] = [];
  for (let i = 0; local >= 0 && i * WAVE_EVERY <= local; i++) {
    const age = local - i * WAVE_EVERY;
    const r = 30 + age * WAVE_SPEED;
    if (r < 1750) {
      const o = interpolate(r, [30, 160, 1500, 1750], [0, 0.9, 0.3, 0], clamp);
      out.push(<path key={i} d={arcPath(ANT, r, -50, 50)} stroke={C.cyan} strokeWidth={5} fill="none" opacity={o} strokeLinecap="round" />);
    }
    const r2 = r - dist + 20;
    if (r2 > 20 && r2 < dist - 40) {
      const o2 = reflectOn * interpolate(r2, [20, 80, dist - 140, dist - 40], [0, 0.95, 0.5, 0], clamp);
      back.push(<path key={i} d={arcPath(reflectAt, r2, 150, 210)} stroke={C.amber} strokeWidth={5} fill="none" opacity={o2} strokeLinecap="round" />);
    }
  }

  // Water molecules inside the body (person-local coordinates).
  const MOLS: Array<[number, number]> = [
    [-70, 140], [10, 120], [80, 170], [-40, 220], [50, 250], [-90, 300], [20, 320], [90, 340],
    [-60, 460], [-55, 580], [60, 480], [55, 620],
  ];
  const toScreen = (x: number, y: number) => ({x: PERSON_X + sway + x * PS, y: FLOOR_Y - (726 - y) * PS});

  // Signal panel.
  const PX0 = 1398;
  const PX1 = 1792;
  const PMID = 610;
  const AMP = 110;
  const N = 150;
  const before: string[] = [];
  const after: string[] = [];
  for (let k = 0; k <= N; k++) {
    const t = f - (N - k);
    const pt = `${(PX0 + (k / N) * (PX1 - PX0)).toFixed(1)},${(PMID - rxSignal(t) * AMP).toFixed(1)}`;
    (t < WX.move ? before : after).push(pt);
  }
  if (before.length && after.length) after.unshift(before[before.length - 1]);

  return (
    <AbsoluteFill style={{opacity: op}}>
      <svg width={1920} height={1080} style={{position: 'absolute'}}>
        <SvgDefs />
        <PeopleDefs />
        <defs>
          <clipPath id="wx-near">
            <rect x={0} y={360} width={PERSON_X - 30 + sway} height={720} />
          </clipPath>
          <clipPath id="wx-far">
            <rect x={PERSON_X - 30 + sway} y={360} width={1920} height={720} />
          </clipPath>
        </defs>
        {/* floor */}
        <rect x={0} y={FLOOR_Y} width={1920} height={150} fill="rgba(40,70,255,0.18)" />
        <line x1={0} y1={FLOOR_Y} x2={1920} y2={FLOOR_Y} stroke="rgba(120,170,255,0.6)" strokeWidth={2} />

        {/* outgoing waves: full strength up to the person, weaker beyond (absorbed) */}
        <g clipPath="url(#wx-near)" filter="url(#soft)">{out}</g>
        <g clipPath="url(#wx-far)" opacity={farOp}>{out}</g>

        {/* desk + laptop (side view) */}
        <rect x={170} y={700} width={460} height={16} rx={4} fill="#dfe6f7" />
        <rect x={190} y={716} width={12} height={FLOOR_Y - 716} fill="#8f9cc6" />
        <rect x={598} y={716} width={12} height={FLOOR_Y - 716} fill="#8f9cc6" />
        <rect x={330} y={684} width={240} height={16} rx={5} fill="#e9eefb" />
        <polygon points="330,700 348,700 322,506 304,506" fill="#4a5584" />
        <line x1={346} y1={698} x2={321} y2={512} stroke="#2EE6FF" strokeWidth={2} opacity={0.35} />
        <circle cx={ANT.x - 6} cy={ANT.y - 2} r={8} fill={C.cyan} filter="url(#soft)" opacity={0.65 + 0.35 * Math.sin(f / 5)} />
        <circle cx={ANT.x - 6} cy={ANT.y - 2} r={26} fill="rgba(46,230,255,0.35)" filter="url(#glow)" />

        {/* reflected waves */}
        <g filter="url(#soft)">{back}</g>

        {/* person */}
        <g transform={`translate(${PERSON_X + sway} ${FLOOR_Y - 726 * PS}) scale(${PS})`}>
          <PersonFront swing={swing} blink={blinkAt(f)} glow={absorbOn * (0.55 + 0.25 * Math.sin(f / 6))} />
        </g>
        <g opacity={absorbOn}>
          {MOLS.map(([x, y], i) => {
            const p = toScreen(x, y);
            const pulse = 0.65 + 0.35 * Math.sin(f / 5 + i);
            return (
              <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${(i * 47 + f * 2) % 360})`} opacity={pulse}>
                <circle cx={0} cy={0} r={8} fill="#3aa0ff" stroke="#bfe6ff" strokeWidth={1.5} />
                <circle cx={10} cy={-6} r={4.5} fill="#ffffff" />
                <circle cx={-10} cy={-6} r={4.5} fill="#ffffff" />
              </g>
            );
          })}
        </g>

        {/* step tags */}
        <StepTag n={1} text="Laptop antennas send Wi-Fi waves" x={140} y={430} color={C.cyan} t={tag(WX.waves + 20)} />
        <StepTag n={2} text="Part reflects back" x={470} y={500} color={C.amber} t={tag(WX.reflect)} />
        <StepTag n={3} text="Part is absorbed by water in the body" x={700} y={370} color="#7cc4ff" t={tag(WX.absorb)} />

        {/* received-signal panel */}
        <g opacity={panelIn}>
          <rect x={1370} y={400} width={450} height={420} rx={18} fill={C.panel} stroke={C.line} strokeWidth={1.5} />
          <text x={PX0} y={448} fontFamily={MONO} fontWeight={700} fontSize={22} fill={C.cyan} letterSpacing={3}>
            SIGNAL BACK AT THE LAPTOP
          </text>
          <line x1={PX0} y1={PMID - 0.3 * AMP} x2={PX1} y2={PMID - 0.3 * AMP} stroke="rgba(255,255,255,0.3)" strokeDasharray="8 8" />
          <line x1={PX0} y1={PMID + 0.3 * AMP} x2={PX1} y2={PMID + 0.3 * AMP} stroke="rgba(255,255,255,0.3)" strokeDasharray="8 8" />
          {before.length > 1 && <polyline points={before.join(' ')} fill="none" stroke={C.cyan} strokeWidth={4} filter="url(#soft)" />}
          {after.length > 1 && <polyline points={after.join(' ')} fill="none" stroke={C.amber} strokeWidth={4} filter="url(#soft)" />}
          <text x={PX0} y={770} fontFamily={TEXT} fontWeight={600} fontSize={28} fill={f < WX.move ? C.cyan : C.amber}>
            {f < WX.move ? 'Standing still: steady signal' : 'Moving: the signal changes'}
          </text>
        </g>
        <StepTag n={4} text="Movement changes the signal" x={1390} y={880} color={C.amber} t={tag(WX.move + 10)} />
        <Pill p={{x: 1595, y: 520}} text="MOVEMENT DETECTED" color={C.amber} t={interpolate(f, [WX.detect, WX.detect + 10], [0, 1], clamp) * (detected ? 1 : 0)} />
      </svg>
      <BrandChip brand={brand} />
      <FeatureTitle kicker="THE TECHNOLOGY · 1" title="How Wi-Fi Sensing Works" sub="Radio waves from the laptop sense a person's movement" dur={T.wifi.dur + 20} width={1240} />
    </AbsoluteFill>
  );
};

/* ---------------- Scene 3: how vision sensing works ---------------- */
const VF = {x: 840, y: 380, w: 940, h: 570};
const FACE = {x: 1310, y: 715, s: 1.55};
const lm = ([x, y]: readonly [number, number] | readonly number[]) => ({x: FACE.x + x * FACE.s, y: FACE.y + y * FACE.s});

const VisionExplain: React.FC<{brand: string}> = ({brand}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = fadeInOut(f, T.vision.dur);
  const on = interpolate(f, [VX.camOn, VX.camOn + 12], [0, 1], clamp) * interpolate(f, [VX.off, VX.off + 14], [1, 0], clamp);
  const box = interpolate(f, [VX.box, VX.box + 18], [0, 1], {...clamp, easing: ease});
  const confirmed = f >= VX.confirm;
  const boxCol = confirmed ? C.green : C.cyan;
  const scanning = f >= VX.camOn && f < VX.box + 10;
  const zoom = interpolate(f, [VX.camOn, VX.confirm], [1, 1.06], clamp);
  const group = (s: number) => (i: number) => spring({frame: f - s - i * 0.6, fps, config: {damping: 14, stiffness: 200}});
  const b0 = lm([-80, -150]);
  const b1 = lm([80, 74]);
  const L = 44;
  const corners = [
    [b0.x, b0.y, 1, 1],
    [b1.x, b0.y, -1, 1],
    [b0.x, b1.y, 1, -1],
    [b1.x, b1.y, -1, -1],
  ];
  const callout = (label: string, from: P, y: number, t: number) => (
    <g opacity={t}>
      <line x1={from.x} y1={from.y} x2={1590} y2={y} stroke={C.cyan} strokeWidth={2} opacity={0.7} />
      <circle cx={1590} cy={y} r={4} fill={C.cyan} />
      <text x={1604} y={y + 9} fontFamily={MONO} fontWeight={700} fontSize={26} fill={C.cyan} letterSpacing={3}>
        {label}
      </text>
    </g>
  );
  const appear = (s: number) => interpolate(f, [s, s + 10], [0, 1], clamp);
  const cardA = interpolate(f, [VX.noFace, VX.noFace + 12], [0.45, 1], clamp);
  const cardB = interpolate(f, [VX.confirm, VX.confirm + 12], [0.45, 1], clamp);

  return (
    <AbsoluteFill style={{opacity: op}}>
      <svg width={1920} height={1080} style={{position: 'absolute'}}>
        <SvgDefs />
        <PeopleDefs />
        <defs>
          <clipPath id="vx-frame">
            <rect x={VF.x} y={VF.y} width={VF.w} height={VF.h} rx={16} />
          </clipPath>
          <linearGradient id="vx-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1a2a6e" />
            <stop offset="1" stopColor="#0a1238" />
          </linearGradient>
        </defs>

        {/* viewfinder */}
        <rect x={VF.x} y={VF.y} width={VF.w} height={VF.h} rx={16} fill="#02040e" stroke={on > 0.5 ? C.cyan : C.line} strokeWidth={2} />
        <g clipPath="url(#vx-frame)" opacity={on}>
          <rect x={VF.x} y={VF.y} width={VF.w} height={VF.h} fill="url(#vx-bg)" />
          <g transform={`translate(${FACE.x} ${FACE.y}) scale(${FACE.s * zoom}) translate(0 0)`}>
            <Bust blink={blinkAt(f, 80, 10)} />
          </g>
          {scanning && <rect x={VF.x} y={VF.y + ((f - VX.camOn) * 14) % VF.h} width={VF.w} height={5} fill={C.cyan} opacity={0.7} filter="url(#soft)" />}
          {/* detection box */}
          <g opacity={box}>
            {corners.map(([x, y, dx, dy], i) => (
              <path key={i} d={`M ${x} ${y + dy * L * box} L ${x} ${y} L ${x + dx * L * box} ${y}`} stroke={boxCol} strokeWidth={5} fill="none" strokeLinecap="round" />
            ))}
            <rect x={b0.x} y={b0.y} width={b1.x - b0.x} height={b1.y - b0.y} fill="none" stroke={boxCol} strokeWidth={1.5} opacity={0.5} />
          </g>
          {/* landmarks */}
          {(
            [
              ['eyes', VX.eyes],
              ['nose', VX.nose],
              ['mouth', VX.mouth],
              ['jaw', VX.jaw],
            ] as const
          ).map(([k, s]) => {
            const g = group(s);
            const pts2 = LANDMARKS[k].map(lm);
            return (
              <g key={k}>
                {(k === 'jaw' || k === 'mouth') && (
                  <polyline
                    points={pts2.map((p) => `${p.x},${p.y}`).join(' ') + (k === 'mouth' ? ` ${pts2[0].x},${pts2[0].y}` : '')}
                    fill="none"
                    stroke={boxCol}
                    strokeWidth={1.5}
                    opacity={0.5 * appear(s + 6)}
                  />
                )}
                {pts2.map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r={4.5 * g(i)} fill={boxCol} filter="url(#soft)" />
                ))}
              </g>
            );
          })}
          {callout('EYES', lm([22, -38]), 500, appear(VX.eyes))}
          {callout('NOSE', lm([14, 9]), 640, appear(VX.nose))}
          {callout('MOUTH', lm([22, 31]), 780, appear(VX.mouth))}
          <g transform={`translate(${VF.x + 24} ${VF.y + 40})`}>
            <circle cx={8} cy={-8} r={8} fill={C.red} opacity={0.6 + 0.4 * Math.sin(f / 4)} />
            <text x={26} y={0} fontFamily={MONO} fontWeight={700} fontSize={22} fill={C.ink} letterSpacing={2}>
              CAMERA ON · FACE CHECK
            </text>
          </g>
        </g>
        {/* camera off state */}
        <g opacity={1 - on}>
          <text x={VF.x + VF.w / 2} y={VF.y + VF.h / 2 + 70} textAnchor="middle" fontFamily={MONO} fontWeight={700} fontSize={30} fill="#3b4a80" letterSpacing={4}>
            CAMERA OFF
          </text>
        </g>
        <Pill p={{x: VF.x + VF.w / 2, y: VF.y - 8}} text="FACE FOUND → WAKE" color={C.green} t={interpolate(f, [VX.confirm, VX.confirm + 10, VX.off + 10, VX.off + 24], [0, 1, 1, 0], clamp)} />

        {/* comparison cards */}
        {[
          {y: 410, back: true, title: 'Back of head / passer-by', result: 'No face → stays asleep', col: C.red, t: cardA},
          {y: 690, back: false, title: 'Someone facing the laptop', result: 'Face found → wakes', col: C.green, t: cardB},
        ].map((c) => (
          <g key={c.title} opacity={c.t}>
            <rect x={150} y={c.y} width={620} height={240} rx={18} fill={C.panel} stroke={c.t > 0.9 ? c.col : C.line} strokeWidth={c.t > 0.9 ? 3 : 1.5} />
            <g transform={`translate(${260} ${c.y + 140}) scale(0.5)`}>
              <Bust back={c.back} blink={c.back ? 0 : blinkAt(f, 90, 50)} />
            </g>
            <text x={370} y={c.y + 90} fontFamily={DISPLAY} fontWeight={800} fontSize={32} fill={C.ink} style={{fontStyle: 'italic'}}>
              {c.title}
            </text>
            <text x={370} y={c.y + 150} fontFamily={MONO} fontWeight={700} fontSize={26} fill={c.col} letterSpacing={1}>
              {c.result}
            </text>
          </g>
        ))}
      </svg>
      <BrandChip brand={brand} />
      <FeatureTitle kicker="THE TECHNOLOGY · 2" title="How Vision Sensing Works" sub="The laptop's camera looks for a face, then turns off" dur={T.vision.dur + 20} width={1300} />
    </AbsoluteFill>
  );
};

/* ---------------- Scene 3: the room (steps 1-3 + payoff) ---------------- */
type CamFace = 'off' | 'scan-side' | 'none' | 'scan-front' | 'ok';

const stageState = (f: number) => {
  const passerWalking = f >= B.passerIn && f < B.passerOut;
  const attendeeWalking = f >= B.attendeeIn && f < B.attendeeStop;
  const motion = (f >= B.motion1 && f < B.passerOut - 20) || (f >= B.motion2 && f < B.attendeeStop);
  const camOn = (f >= B.camOn1 && f < B.camOff1) || (f >= B.camOn2 && f < B.camOff2);
  let face: CamFace = 'off';
  if (f >= B.camOn1 && f < B.noFace) face = 'scan-side';
  else if (f >= B.noFace && f < B.camOff1 + 40) face = 'none';
  else if (f >= B.camOn2 && f < B.faceOk) face = 'scan-front';
  else if (f >= B.faceOk) face = 'ok';
  const awake = f >= B.wake;
  const power = interpolate(
    f,
    [0, B.camOn1, B.camOn1 + 12, B.camOff1, B.camOff1 + 12, B.camOn2, B.camOn2 + 12, B.wake, B.wake + 16],
    [0.15, 0.15, 0.4, 0.4, 0.15, 0.15, 0.4, 0.4, 0.9],
    clamp,
  );
  return {passerWalking, attendeeWalking, motion, camOn, face, awake, power};
};

const passerPos = (f: number) => {
  const t = interpolate(f, [B.passerIn, B.passerOut], [0, 1], clamp);
  return {x: 1.4 + (10.9 - 1.4) * t, y: 11.6 + (6.2 - 11.6) * t};
};
const attendeePos = (f: number) => {
  const t = interpolate(f, [B.attendeeIn, B.attendeeStop], [0, 1], {...clamp, easing: Easing.out(Easing.quad)});
  return {x: 0.6 + (5.4 - 0.6) * t, y: 11.6 + (3.8 - 11.6) * t};
};

/* Laptop geometry (iso units). Lid faces +y, toward the room. */
const LT = {x0: 4.5, x1: 7.5, baseY0: 0.75, baseY1: 1.85, deskZ: 1.55, baseZ: 1.68, lidY0: 0.6, lidY1: 0.74, lidTop: 3.6};
const LENS = iso(6, LT.lidY1, 3.47);
const ANT_L: [P, P] = [iso(4.65, LT.lidY1, LT.lidTop), iso(5.3, LT.lidY1, LT.lidTop)];
const ANT_R: [P, P] = [iso(6.7, LT.lidY1, LT.lidTop), iso(7.35, LT.lidY1, LT.lidTop)];
const ANT_C = lerpP(ANT_L[0], ANT_L[1], 0.5);

const Room: React.FC = () => {
  const f = useCurrentFrame();
  const st = stageState(f);

  const floor = [iso(0, 0), iso(10, 0), iso(10, 10), iso(0, 10)];
  const grid: React.ReactNode[] = [];
  for (let i = 1; i < 10; i++) {
    grid.push(<line key={`a${i}`} {...xy(iso(i, 0), iso(i, 10))} stroke={C.line} strokeWidth={1} />);
    grid.push(<line key={`b${i}`} {...xy(iso(0, i), iso(10, i))} stroke={C.line} strokeWidth={1} />);
  }

  // Always-on Wi-Fi sensing field, radiating from the laptop on the desk.
  const fieldC = iso(6, 1.3, 0);
  const field = [0, 1, 2, 3].map((i) => {
    const p = ((f + i * 30) % 120) / 120;
    const r = isoRing(0.8 + p * 9.5);
    return <ellipse key={i} cx={fieldC.x} cy={fieldC.y} rx={r.rx} ry={r.ry} fill="none" stroke={C.cyan} strokeWidth={3} opacity={(1 - p) * 0.55} />;
  });
  // Small Wi-Fi arcs leaving each antenna.
  const antArcs = [ANT_L, ANT_R].map(([a, b], j) => {
    const c = lerpP(a, b, 0.5);
    return [0, 1, 2].map((i) => {
      const p = ((f + i * 12 + j * 6) % 36) / 36;
      const r = 14 + p * 46;
      return (
        <path
          key={`${j}-${i}`}
          d={`M ${c.x - r} ${c.y - 6} A ${r} ${r * 0.8} 0 0 1 ${c.x + r} ${c.y - 6}`}
          stroke={C.cyan}
          strokeWidth={4}
          fill="none"
          opacity={(1 - p) * 0.9}
          strokeLinecap="round"
        />
      );
    });
  });

  // People
  const pp = passerPos(f);
  const passerOp = interpolate(f, [B.passerIn, B.passerIn + 14], [0, 1], clamp) * interpolate(f, [B.passerOut - 24, B.passerOut], [1, 0], clamp);
  const ap = attendeePos(f);
  const attendeeOp = interpolate(f, [B.attendeeIn, B.attendeeIn + 14], [0, 1], clamp);
  const mover = f < B.payoff ? pp : ap;
  const moverP = iso(mover.x, mover.y);

  const ripples = st.motion
    ? [0, 1, 2].map((i) => {
        const p = ((f + i * 14) % 42) / 42;
        const r = isoRing(0.4 + p * 1.8);
        return <ellipse key={i} cx={moverP.x} cy={moverP.y} rx={r.rx} ry={r.ry} fill="none" stroke={C.amber} strokeWidth={4} opacity={(1 - p) * 0.9} />;
      })
    : null;

  // Echo: the movement disturbs the Wi-Fi signal; dots travel person -> laptop antenna.
  const echoFrom = iso(mover.x, mover.y, 1.9);
  const echo = st.motion ? (
    <g>
      <line {...xy(echoFrom, ANT_C)} stroke={C.amber} strokeWidth={2.5} strokeDasharray="6 10" opacity={0.55} />
      {[0, 1, 2, 3].map((i) => {
        const t = ((f * 1.6 + i * 25) % 100) / 100;
        const q = lerpP(echoFrom, ANT_C, t);
        return <circle key={i} cx={q.x} cy={q.y} r={7} fill={C.amber} filter="url(#soft)" opacity={1 - t * 0.3} />;
      })}
    </g>
  ) : null;

  // Trigger: antenna -> camera along the lid's top bezel.
  const trigStart = f < B.payoff ? B.camOn1 - 16 : B.camOn2 - 14;
  const trigT = interpolate(f, [trigStart, trigStart + 14], [0, 1], clamp);
  const trigP = lerpP(ANT_C, LENS, trigT);

  // Camera cone on the floor + scanning band.
  const camStart = f < B.payoff ? B.camOn1 : B.camOn2;
  const camOp = st.camOn ? interpolate(f, [camStart, camStart + 8], [0, 1], clamp) : 0;
  const zA = iso(3.6, 2.6);
  const zB = iso(8.4, 2.6);
  const zC = iso(9.6, 9.6);
  const zD = iso(2.4, 9.6);
  const scan = (Math.sin(f / 7) + 1) / 2;
  const sl = lerpP(zA, zD, scan);
  const sr = lerpP(zB, zC, scan);

  const pillT = (s: number, e: number) => interpolate(f, [s, s + 8, e - 8, e], [0, 1, 1, 0], clamp);
  const screenWake = interpolate(f, [B.wake, B.wake + 14], [0, 1], clamp);
  const antGlow = 0.65 + 0.35 * Math.sin(f / 5);

  return (
    <svg width={1920} height={1080} style={{position: 'absolute'}}>
      <SvgDefs />
      <PeopleDefs />
      <polygon points={pts([iso(0, 0, 0), iso(0, 10, 0), iso(0, 10, 5), iso(0, 0, 5)])} fill="url(#wallL)" />
      <polygon points={pts([iso(0, 0, 0), iso(10, 0, 0), iso(10, 0, 5), iso(0, 0, 5)])} fill="url(#wallL)" opacity={0.75} />
      <polygon points={pts(floor)} fill="url(#floorg)" stroke="rgba(120,170,255,0.6)" strokeWidth={2} />
      {grid}
      <g filter="url(#soft)">{field}</g>

      <g opacity={camOp}>
        <polygon points={pts([zA, zB, zC, zD])} fill="rgba(46,230,255,0.12)" stroke="rgba(46,230,255,0.5)" strokeWidth={2} />
        <line x1={sl.x} y1={sl.y} x2={sr.x} y2={sr.y} stroke={C.cyan} strokeWidth={4} filter="url(#soft)" />
      </g>
      {ripples}

      {/* desk */}
      <IsoBox x0={3.3} x1={8.7} y0={0.2} y1={1.9} z0={1.42} z1={LT.deskZ} top="#dfe6f7" left="#9aa7cc" right="#7f8db8" />
      {[
        [3.4, 1.7],
        [8.5, 1.7],
      ].map(([x, y]) => (
        <IsoBox key={x} x0={x} x1={x + 0.12} y0={y} y1={y + 0.12} z0={0} z1={1.42} top="#9aa7cc" left="#7f8db8" right="#6b79a6" />
      ))}

      {/* laptop: lid (antennas + camera in the top bezel) and base */}
      <IsoBox x0={LT.x0} x1={LT.x1} y0={LT.lidY0} y1={LT.lidY1} z0={LT.baseZ} z1={LT.lidTop} top="#d7def2" left="#2a3160" right="#4a5584" />
      <g transform={planeMatrix(LT.x0 + 0.1, LT.lidY1, LT.lidTop - 0.25, 0.01)}>
        <rect x={0} y={0} width={280} height={160} rx={4} fill="#050817" />
        <text x={140} y={88} textAnchor="middle" fontFamily={TEXT} fontSize={26} fill="#3b4a80">
          Asleep
        </text>
        <g opacity={screenWake}>
          <rect x={0} y={0} width={280} height={160} rx={4} fill="url(#awakeScreen)" />
          <text x={140} y={78} textAnchor="middle" fontFamily={DISPLAY} fontWeight={800} fontSize={36} fill="#fff">
            Welcome!
          </text>
          <text x={140} y={110} textAnchor="middle" fontFamily={TEXT} fontSize={19} fill="#eaf4ff">
            System awake
          </text>
        </g>
      </g>
      <IsoBox x0={LT.x0} x1={LT.x1} y0={LT.baseY0} y1={LT.baseY1} z0={LT.deskZ} z1={LT.baseZ} top="#e9eefb" left="#aab6d8" right="#8f9cc6" />
      {/* keyboard hint */}
      <polygon
        points={pts([iso(4.75, 0.9, LT.baseZ), iso(7.25, 0.9, LT.baseZ), iso(7.25, 1.4, LT.baseZ), iso(4.75, 1.4, LT.baseZ)])}
        fill="rgba(120,140,190,0.45)"
      />

      {/* antennas glow along the lid's top edge */}
      {[ANT_L, ANT_R].map(([a, b], i) => (
        <line key={i} {...xy(a, b)} stroke={C.cyan} strokeWidth={6} strokeLinecap="round" opacity={antGlow} filter="url(#soft)" />
      ))}
      <g filter="url(#soft)">{antArcs}</g>

      {/* camera lens in the bezel */}
      <circle cx={LENS.x} cy={LENS.y} r={5} fill={st.camOn ? C.cyan : '#1b2036'} stroke="#8a96c0" strokeWidth={1.5} />
      {st.camOn && <circle cx={LENS.x} cy={LENS.y} r={22} fill="rgba(46,230,255,0.4)" filter="url(#glow)" />}

      {/* labels with leader lines */}
      <line {...xy(ANT_L[0], {x: ANT_L[0].x - 110, y: ANT_L[0].y - 70})} stroke={C.cyan} strokeWidth={2} opacity={0.7} />
      <Label p={{x: ANT_L[0].x - 118, y: ANT_L[0].y - 78}} text="Laptop Wi-Fi antennas" anchor="end" />
      <line {...xy(LENS, {x: LENS.x + 80, y: LENS.y - 100})} stroke={C.cyan} strokeWidth={2} opacity={0.7} />
      <Label p={{x: LENS.x + 86, y: LENS.y - 108}} text="Built-in camera" anchor="start" size={28} />

      {echo}
      {trigT > 0 && trigT < 1 && <circle cx={trigP.x} cy={trigP.y} r={10} fill={C.amber} filter="url(#soft)" />}

      {passerOp > 0 && (
        <g transform={`translate(${iso(pp.x, pp.y).x} ${iso(pp.x, pp.y).y})`} opacity={passerOp}>
          <IsoFigure walking={st.passerWalking} phase={f / 3.2} outfit="hoodie" facing="side" />
        </g>
      )}
      {attendeeOp > 0 && (
        <g transform={`translate(${iso(ap.x, ap.y).x} ${iso(ap.x, ap.y).y})`} opacity={attendeeOp}>
          <IsoFigure walking={st.attendeeWalking} phase={f / 3.2} outfit="jacket" facing="back" badge />
        </g>
      )}

      <Pill p={{x: iso(pp.x, pp.y).x, y: iso(pp.x, pp.y).y - 250}} text="MOTION DETECTED" color={C.amber} t={pillT(B.motion1, B.motion1 + 70)} />
      <Pill p={{x: LENS.x - 20, y: LENS.y - 190}} text="NO FACE · CAMERA OFF" color={C.red} t={pillT(B.noFace, B.camOff1 + 40)} />
      <Pill p={{x: iso(ap.x, ap.y).x - 40, y: iso(ap.x, ap.y).y - 250}} text="MOTION DETECTED" color={C.amber} t={pillT(B.motion2, B.motion2 + 40)} />
      <Pill p={{x: LENS.x - 20, y: LENS.y - 190}} text="FACE DETECTED" color={C.green} t={pillT(B.faceOk, B.camOff2)} />
      <Pill p={{x: LENS.x - 20, y: LENS.y - 190}} text="AWAKE · CAMERA OFF" color={C.green} t={pillT(B.camOff2, 900)} />
    </svg>
  );
};

/* ---------------- dashboard overlay ---------------- */
const Row: React.FC<{label: string; value: string; color: string; pulse?: boolean}> = ({label, value, color, pulse}) => {
  const f = useCurrentFrame();
  return (
    <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 0', borderBottom: `1px solid ${C.line}`}}>
      <span style={{fontFamily: TEXT, fontSize: 25, color: C.dim}}>{label}</span>
      <span style={{display: 'flex', alignItems: 'center', gap: 10, fontFamily: MONO, fontWeight: 700, fontSize: 23, color, letterSpacing: 1}}>
        <span style={{width: 12, height: 12, borderRadius: 6, background: color, boxShadow: `0 0 12px ${color}`, opacity: pulse ? 0.55 + 0.45 * Math.sin(f / 4) : 1}} />
        {value}
      </span>
    </div>
  );
};

const CameraView: React.FC<{face: CamFace}> = ({face}) => {
  const f = useCurrentFrame();
  const live = face !== 'off' && !(face === 'none' && f >= B.camOff1) && !(face === 'ok' && f >= B.camOff2);
  const sideX = interpolate(f, [B.camOn1, B.camOff1], [30, 190], clamp);
  const front = interpolate(f, [B.camOn2, B.faceOk], [0.75, 1], clamp);
  const box = face === 'ok' ? C.green : face === 'none' ? C.red : C.cyan;
  return (
    <div style={{position: 'relative', width: 230, height: 150, borderRadius: 10, overflow: 'hidden', background: '#02040e', border: `2px solid ${live ? C.cyan : C.line}`}}>
      {live ? (
        <svg width={230} height={150}>
          <rect width={230} height={150} fill="#0b1640" />
          <PeopleDefs />
          {face === 'scan-side' || face === 'none' ? (
            <g transform={`translate(${sideX} 78) scale(0.3)`} opacity={0.85}>
              <Bust back />
            </g>
          ) : (
            <g transform={`translate(115 82) scale(${0.36 * front})`}>
              <Bust />
            </g>
          )}
          {face === 'scan-side' || face === 'scan-front' ? (
            <rect x={0} y={((f * 6) % 150) - 2} width={230} height={4} fill={C.cyan} opacity={0.7} />
          ) : (
            <rect
              x={face === 'ok' ? 72 : sideX - 30}
              y={face === 'ok' ? 18 : 22}
              width={face === 'ok' ? 86 : 60}
              height={face === 'ok' ? 94 : 60}
              fill="none"
              stroke={box}
              strokeWidth={3}
              strokeDasharray={face === 'none' ? '8 6' : undefined}
            />
          )}
        </svg>
      ) : (
        <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6}}>
          <Camera size={40} color="#3b4a80" />
          <span style={{fontFamily: MONO, fontWeight: 700, fontSize: 20, color: '#3b4a80', letterSpacing: 2}}>CAMERA OFF</span>
        </div>
      )}
      {live && <div style={{position: 'absolute', right: 8, top: 5, fontFamily: MONO, fontWeight: 700, fontSize: 15, color: C.red}}>● LIVE CHECK</div>}
    </div>
  );
};

const Dashboard: React.FC = () => {
  const f = useCurrentFrame();
  const st = stageState(f);
  const inT = interpolate(f, [6, 26], [0, 1], {...clamp, easing: ease});
  const faceText: Record<CamFace, [string, string]> = {
    off: ['—', C.dim],
    'scan-side': ['CHECKING…', C.cyan],
    'scan-front': ['CHECKING…', C.cyan],
    none: ['NO FACE', C.red],
    ok: ['DETECTED', C.green],
  };
  const [fv, fc] = faceText[st.face];
  const segs = 12;
  const lit = Math.round(st.power * segs);
  const powerLabel = st.awake ? 'ACTIVE' : st.camOn ? 'BRIEF CHECK' : 'LOW POWER';
  const powerColor = st.awake ? C.green : st.camOn ? C.amber : C.cyan;
  return (
    <div
      style={{
        position: 'absolute',
        left: 96,
        top: 520,
        width: 540,
        padding: '22px 28px 24px',
        borderRadius: 18,
        background: C.panel,
        border: `1.5px solid ${C.line}`,
        boxShadow: '0 20px 60px rgba(0,0,0,0.45)',
        opacity: inT,
        transform: `translateY(${(1 - inT) * 30}px)`,
      }}
    >
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8}}>
        <div>
          <div style={{fontFamily: MONO, fontWeight: 700, fontSize: 20, color: C.cyan, letterSpacing: 4}}>LAPTOP STATUS</div>
          <div style={{fontFamily: DISPLAY, fontWeight: 800, fontSize: 34, color: C.ink, marginTop: 4}}>{st.awake ? 'System awake' : 'System asleep'}</div>
        </div>
        <CameraView face={st.face} />
      </div>
      <Row label="Wi-Fi sensing" value="ACTIVE" color={C.cyan} pulse />
      <Row label="Motion" value={st.motion ? 'DETECTED' : 'NONE'} color={st.motion ? C.amber : C.dim} />
      <Row label="Camera" value={st.camOn ? 'ON' : 'OFF'} color={st.camOn ? C.cyan : C.dim} />
      <Row label="Face" value={fv} color={fc} />
      <div style={{marginTop: 14, display: 'flex', alignItems: 'center', gap: 14}}>
        <span style={{fontFamily: TEXT, fontSize: 25, color: C.dim, width: 92}}>Power</span>
        <div style={{display: 'flex', gap: 4, flex: 1}}>
          {new Array(segs).fill(0).map((_, i) => (
            <div
              key={i}
              style={{flex: 1, height: 22, borderRadius: 3, background: i < lit ? powerColor : 'rgba(120,150,255,0.15)', boxShadow: i < lit ? `0 0 10px ${powerColor}` : undefined}}
            />
          ))}
        </div>
        <span style={{fontFamily: MONO, fontWeight: 700, fontSize: 20, color: powerColor, width: 150, textAlign: 'right'}}>{powerLabel}</span>
      </div>
    </div>
  );
};

const STEPS: Array<{from: number; to: number; kicker: string; title: string; sub: string}> = [
  {from: 0, to: B.step2, kicker: 'STEP 1', title: 'Idle State', sub: 'Only Wi-Fi sensing runs. Camera off, low power.'},
  {from: B.step2, to: B.step3, kicker: 'STEP 2', title: 'Motion Detected', sub: "The laptop's Wi-Fi senses movement and triggers its camera"},
  {from: B.step3, to: B.payoff, kicker: 'STEP 3', title: 'Face Check', sub: 'No face? The camera turns off again. System stays asleep.'},
  {from: B.payoff, to: T.stage.dur, kicker: 'PAYOFF', title: 'Instant Wake', sub: 'Face detected: wakes in real time. Camera returns to off.'},
];

const Stage: React.FC<{brand: string}> = ({brand}) => {
  const f = useCurrentFrame();
  const op = fadeInOut(f, T.stage.dur, 14, 14);
  const zoom = interpolate(f, [0, T.stage.dur], [1.0, 1.04]);
  return (
    <AbsoluteFill style={{opacity: op}}>
      <AbsoluteFill style={{transform: `scale(${zoom})`, transformOrigin: '62% 45%'}}>
        <Room />
      </AbsoluteFill>
      <BrandChip brand={brand} />
      {STEPS.map((s) => (
        <Sequence key={s.kicker} from={s.from} durationInFrames={s.to - s.from} layout="none" name={s.kicker}>
          <FeatureTitle kicker={s.kicker} title={s.title} sub={s.sub} dur={s.to - s.from} />
        </Sequence>
      ))}
      <Dashboard />
      <NoteCard />
    </AbsoluteFill>
  );
};

/** Reminder shown once the laptop wakes: this is presence detection, not authentication. */
const NoteCard: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - B.note, fps, config: {damping: 18, stiffness: 140}});
  if (f < B.note) return null;
  return (
    <div
      style={{
        position: 'absolute',
        right: 96,
        bottom: 64,
        width: 900,
        display: 'flex',
        gap: 24,
        alignItems: 'center',
        padding: '24px 30px',
        borderRadius: 18,
        background: 'rgba(8,14,60,0.88)',
        border: `2px solid ${C.amber}`,
        boxShadow: `0 0 30px rgba(255,200,61,0.25), 0 20px 60px rgba(0,0,0,0.45)`,
        opacity: s,
        transform: `translateY(${(1 - s) * 40}px)`,
      }}
    >
      <div style={{filter: `drop-shadow(0 0 12px ${C.amber})`, flexShrink: 0}}>
        <ShieldCheck size={68} color={C.amber} strokeWidth={1.7} />
      </div>
      <div>
        <div style={{fontFamily: DISPLAY, fontWeight: 800, fontSize: 36, color: C.ink, whiteSpace: 'nowrap', transform: 'skewX(-8deg)', transformOrigin: 'left'}}>
          Presence detection, not face recognition
        </div>
        <div style={{fontFamily: TEXT, fontSize: 28, color: C.dim, marginTop: 8, lineHeight: 1.3}}>
          It only detects that a human face is there. It does not identify who you are or sign you in.
        </div>
      </div>
    </div>
  );
};

/* ---------------- Scene 4: technology recap ---------------- */
const PILLARS: Array<{icon: LucideIcon; head: string; body: string; color: string}> = [
  {icon: Wifi, head: 'Always-on Wi-Fi sensing', body: "Detects movement with the laptop's own Wi-Fi antennas", color: C.cyan},
  {icon: ScanFace, head: 'Vision on demand', body: "The laptop's camera wakes only to confirm a face", color: C.amber},
  {icon: Zap, head: 'Real-time wake', body: 'Face detected: the system wakes, the camera returns to off', color: C.green},
];

const Recap: React.FC<{brand: string}> = ({brand}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = fadeInOut(f, T.recap.dur);
  return (
    <AbsoluteFill style={{opacity: op}}>
      <BrandChip brand={brand} />
      <FeatureTitle title="Sense First, Confirm Second" sub="Repeatable and fully automatic" dur={T.recap.dur + 20} width={1400} />
      <div style={{position: 'absolute', left: 150, right: 150, top: 480, display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        {PILLARS.map(({icon: Icon, head, body, color}, i) => {
          const s = spring({frame: f - 16 - i * 8, fps, config: {damping: 16, stiffness: 140}});
          const arrow = interpolate(f, [30 + i * 8, 44 + i * 8], [0, 1], clamp);
          return (
            <React.Fragment key={head}>
              {i > 0 && (
                <svg width={70} height={40} style={{opacity: arrow, flexShrink: 0}}>
                  <path d="M4 20 H56 M44 8 L60 20 L44 32" stroke={C.dim} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              <div
                style={{
                  width: 470,
                  height: 390,
                  borderRadius: 20,
                  background: C.panel,
                  border: `1.5px solid ${C.line}`,
                  borderTop: `4px solid ${color}`,
                  padding: '34px 34px',
                  boxSizing: 'border-box',
                  opacity: s,
                  transform: `translateY(${(1 - s) * 40}px)`,
                  boxShadow: '0 16px 40px rgba(0,0,0,0.35)',
                }}
              >
                <div style={{filter: `drop-shadow(0 0 14px ${color})`}}>
                  <Icon size={76} color={color} strokeWidth={1.6} />
                </div>
                <div style={{fontFamily: DISPLAY, fontWeight: 800, fontSize: 40, color: C.ink, marginTop: 22, transform: 'skewX(-8deg)', transformOrigin: 'left'}}>
                  {head}
                </div>
                <div style={{fontFamily: TEXT, fontSize: 30, color: C.dim, marginTop: 12, lineHeight: 1.3}}>{body}</div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Scene 5: outro ---------------- */
const Outro: React.FC<{brand: string; closing: string}> = ({brand, closing}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const op = fadeInOut(f, T.outro.dur, 12, 1);
  const m = spring({frame: f, fps, config: {damping: 14}});
  const t = interpolate(f, [10, 30], [0, 1], {...clamp, easing: ease});
  return (
    <AbsoluteFill style={{opacity: op, alignItems: 'center', justifyContent: 'center', flexDirection: 'column'}}>
      <div style={{transform: `scale(${m})`, filter: 'drop-shadow(0 0 40px rgba(46,230,255,0.7))'}}>
        <Mark size={150} />
      </div>
      <div style={{fontFamily: TEXT, fontSize: 80, color: C.ink, marginTop: 30, opacity: t}}>{brand}</div>
      <div style={{fontFamily: DISPLAY, fontWeight: 800, fontSize: 54, color: C.cyan, marginTop: 20, opacity: t, transform: 'skewX(-10deg)'}}>{closing}</div>
    </AbsoluteFill>
  );
};

/* ---------------- root ---------------- */
export type WifiVisionFusionProps = {
  brand: string;
  tagline: string;
  closing: string;
  narration: boolean;
  musicVolume: number;
  narrationVolume: number;
};

export const wifiVisionDefaultProps: WifiVisionFusionProps = {
  brand: 'Wi-Fi and Vision Fusion Sensing',
  tagline: 'Always-on presence detection, built into the laptop.\nThe camera wakes only to confirm a face.',
  closing: 'Wi-Fi senses. Vision confirms.',
  narration: false,
  musicVolume: 0.5,
  narrationVolume: 1,
};

export const WifiVisionFusion: React.FC<WifiVisionFusionProps> = ({brand, tagline, closing, narration, musicVolume, narrationVolume}) => {
  const {durationInFrames, fps} = useVideoConfig();
  // Music sits lower under narration.
  const bed = narration ? musicVolume * 0.3 : musicVolume;
  return (
    <AbsoluteFill style={{backgroundColor: '#010208'}}>
      <Background />
      <Sequence name="Intro" from={T.intro.from} durationInFrames={T.intro.dur}>
        <Intro brand={brand} tagline={tagline} />
      </Sequence>
      <Sequence name="How Wi-Fi sensing works" from={T.wifi.from} durationInFrames={T.wifi.dur}>
        <WifiExplain brand={brand} />
      </Sequence>
      <Sequence name="How vision sensing works" from={T.vision.from} durationInFrames={T.vision.dur}>
        <VisionExplain brand={brand} />
      </Sequence>
      <Sequence name="Laptop: steps 1-3 + payoff" from={T.stage.from} durationInFrames={T.stage.dur}>
        <Stage brand={brand} />
      </Sequence>
      <Sequence name="Recap" from={T.recap.from} durationInFrames={T.recap.dur}>
        <Recap brand={brand} />
      </Sequence>
      <Sequence name="Outro" from={T.outro.from} durationInFrames={T.outro.dur}>
        <Outro brand={brand} closing={closing} />
      </Sequence>
      {narration &&
        VO.map((v) => (
          <Sequence key={v.id} name={`VO ${v.id}`} from={v.at} layout="none">
            <Audio src={staticFile(`wifi-vision/vo/${v.id}.wav`)} volume={narrationVolume} />
          </Sequence>
        ))}
      <Audio
        src={staticFile('music/danyvin-lofi-chill-638526.mp3')}
        volume={(fr) => bed * interpolate(fr, [0, fps, durationInFrames - fps * 2.5, durationInFrames], [0, 1, 1, 0], clamp)}
      />
    </AbsoluteFill>
  );
};
