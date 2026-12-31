import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {Audio} from '@remotion/media';
import {continueRender, delayRender} from 'remotion';

const loadFont = ({family, url, weight}: {family: string; url: string; weight: string; format: string}) => {
  if (typeof document === 'undefined') return;
  const handle = delayRender(`Loading font ${family} ${weight}`);
  const face = new FontFace(family, `url("${url}") format("truetype")`, {weight});
  face
    .load()
    .then(() => document.fonts.add(face))
    .catch((e) => console.error('Font failed', url, e))
    .finally(() => continueRender(handle));
};

/* Intel One fonts bundled locally (no network needed at render time). */
const INTER = 'SciDisplay';
const MONO = 'SciMono';
const FONTS: Array<[string, string, string]> = [
  [INTER, 'IntelOneText-Regular.ttf', '400'],
  [INTER, 'IntelOneText-Medium.ttf', '600'],
  [INTER, 'Intelone-display-bold.ttf', '800'],
  [MONO, 'intelone-mono-font-family-medium.ttf', '500'],
  [MONO, 'intelone-mono-font-family-bold.ttf', '700'],
];
FONTS.forEach(([family, file, weight]) =>
  loadFont({family, url: staticFile(`sci-demo/fonts/${file}`), weight, format: 'truetype'}),
);

/* ---------- design tokens ---------- */
const C = {
  bg0: '#040914',
  bg1: '#0a1630',
  blue: '#0068B5',
  cyan: '#00C7FD',
  off: '#FF4D6A',
  on: '#2CE5B4',
  ink: '#F2F6FC',
  dim: '#8CA0BF',
};

/* ---------- measured data (read from the in-app "Round Complete" screens) ---------- */
const DATA = {
  off: {interval: 7.5, avgHz: 92, peakHz: 114, score: 4650, sliced: 31},
  on: {interval: 1.35, avgHz: 649, peakHz: 758, score: 6375, sliced: 39},
};

/* ---------- timeline (30 fps) ---------- */
export const SCI_FPS = 30;
const T = {
  intro: {from: 0, dur: 150},
  concept: {from: 150, dur: 240},
  game: {from: 390, dur: 300},
  slow: {from: 690, dur: 240},
  results: {from: 930, dur: 300},
  outro: {from: 1230, dur: 150},
};
export const SCI_TOTAL = T.outro.from + T.outro.dur;

/* Clips are offset so both rounds are synced on the game's own countdown timer. */
const CLIP = {
  off: {src: 'sci-demo/sci-off.mp4', gameStart: 0.7},
  on: {src: 'sci-demo/sci-on.mp4', gameStart: 0.0},
};

/* ---------- helpers ---------- */
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);

const useSceneFade = (dur: number, inF = 14, outF = 14) => {
  const f = useCurrentFrame();
  return interpolate(f, [0, inF, dur - outF, dur], [0, 1, 1, 0], clamp);
};

const Rise: React.FC<{delay?: number; children: React.ReactNode; style?: React.CSSProperties; dist?: number}> = ({
  delay = 0,
  children,
  style,
  dist = 40,
}) => {
  const f = useCurrentFrame();
  const p = interpolate(f - delay, [0, 22], [0, 1], {...clamp, easing: ease});
  return (
    <div style={{opacity: p, transform: `translateY(${(1 - p) * dist}px)`, filter: `blur(${(1 - p) * 8}px)`, ...style}}>
      {children}
    </div>
  );
};

const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  const drift = f * 0.4;
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 30%, ${C.bg1} 0%, ${C.bg0} 70%)`}}>
      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(rgba(0,199,253,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(0,199,253,0.06) 1px, transparent 1px)',
          backgroundSize: '80px 80px',
          backgroundPosition: `${drift}px ${drift}px`,
          maskImage: 'radial-gradient(ellipse at 50% 50%, black 20%, transparent 75%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 1200,
          height: 1200,
          left: 360 + Math.sin(f / 90) * 120,
          top: -500,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${C.blue}40 0%, transparent 60%)`,
        }}
      />
    </AbsoluteFill>
  );
};

const Kicker: React.FC<{children: React.ReactNode; color?: string}> = ({children, color = C.cyan}) => (
  <div style={{fontFamily: MONO, fontSize: 24, letterSpacing: 6, color, textTransform: 'uppercase', fontWeight: 700}}>
    {children}
  </div>
);

const Badge: React.FC<{on: boolean; label: string}> = ({on, label}) => {
  const col = on ? C.on : C.off;
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 14,
        padding: '10px 22px',
        borderRadius: 999,
        border: `2px solid ${col}`,
        background: `${col}1f`,
        fontFamily: MONO,
        fontWeight: 700,
        fontSize: 26,
        color: col,
        letterSpacing: 2,
      }}
    >
      <span style={{width: 14, height: 14, borderRadius: 7, background: col, boxShadow: `0 0 16px ${col}`}} />
      {label}
    </div>
  );
};

/* ---------- Scene 1: intro ---------- */
const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const fade = useSceneFade(T.intro.dur, 1, 16);
  const s = spring({frame: f - 10, fps, config: {damping: 200}});
  const line = interpolate(f, [30, 70], [0, 1], {...clamp, easing: ease});
  return (
    <AbsoluteFill style={{opacity: fade, alignItems: 'center', justifyContent: 'center'}}>
      {/* radiating pulses = connection events */}
      {[0, 1, 2, 3].map((i) => {
        const p = ((f + i * 22) % 90) / 90;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              width: 300 + p * 1100,
              height: 300 + p * 1100,
              borderRadius: '50%',
              border: `2px solid ${C.cyan}`,
              opacity: (1 - p) * 0.25,
            }}
          />
        );
      })}
      <div style={{textAlign: 'center', transform: `scale(${0.92 + s * 0.08})`}}>
        <Rise delay={4}>
          <Kicker>Bluetooth Low Energy · Input Devices</Kicker>
        </Rise>
        <Rise delay={12}>
          <div
            style={{
              fontFamily: INTER,
              fontWeight: 800,
              fontSize: 168,
              color: C.ink,
              letterSpacing: -5,
              lineHeight: 1.05,
              marginTop: 24,
            }}
          >
            Bluetooth
            <span style={{color: C.cyan}}> SCI</span>
          </div>
        </Rise>
        <div
          style={{
            height: 4,
            width: 900 * line,
            margin: '20px auto',
            background: `linear-gradient(90deg, transparent, ${C.cyan}, transparent)`,
          }}
        />
        <Rise delay={26}>
          <div style={{fontFamily: INTER, fontWeight: 600, fontSize: 52, color: C.ink}}>Short Connection Interval</div>
        </Rise>
        <Rise delay={40}>
          <div style={{fontFamily: INTER, fontWeight: 400, fontSize: 34, color: C.dim, marginTop: 22}}>
            Wireless freedom with wired-class responsiveness
          </div>
        </Rise>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Scene 2: concept ---------- */
const TickLane: React.FC<{intervalMs: number; color: string; label: string; sub: string; delay: number}> = ({
  intervalMs,
  color,
  label,
  sub,
  delay,
}) => {
  const f = useCurrentFrame();
  const W = 1300;
  const windowMs = 60; // visible window
  const pxPerMs = W / windowMs;
  const reveal = interpolate(f - delay, [0, 30], [0, 1], {...clamp, easing: ease});
  const scroll = ((f - delay) * 0.5) % intervalMs; // slow scroll for visual motion
  const ticks: number[] = [];
  for (let t = -scroll; t <= windowMs; t += intervalMs) if (t >= 0) ticks.push(t);
  return (
    <Rise delay={delay} style={{display: 'flex', alignItems: 'center', gap: 50}}>
      <div style={{width: 360, textAlign: 'right'}}>
        <div style={{fontFamily: INTER, fontWeight: 800, fontSize: 40, color}}>{label}</div>
        <div style={{fontFamily: MONO, fontSize: 24, color: C.dim, marginTop: 6}}>{sub}</div>
      </div>
      <div
        style={{
          position: 'relative',
          width: W,
          height: 120,
          borderRadius: 18,
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.08)',
          overflow: 'hidden',
        }}
      >
        <div style={{position: 'absolute', left: 0, right: 0, top: 60, height: 2, background: 'rgba(255,255,255,0.12)'}} />
        {ticks.map((t, i) => {
          const x = t * pxPerMs;
          const vis = x / W < reveal ? 1 : 0;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: x - 5,
                top: 30,
                width: 10,
                height: 60,
                borderRadius: 5,
                background: color,
                boxShadow: `0 0 14px ${color}`,
                opacity: vis,
              }}
            />
          );
        })}
      </div>
    </Rise>
  );
};

const Concept: React.FC = () => {
  const fade = useSceneFade(T.concept.dur);
  return (
    <AbsoluteFill style={{opacity: fade, padding: '110px 120px', flexDirection: 'column'}}>
      <Rise>
        <Kicker>How it works</Kicker>
      </Rise>
      <Rise delay={6}>
        <div style={{fontFamily: INTER, fontWeight: 800, fontSize: 76, color: C.ink, marginTop: 16, letterSpacing: 0, wordSpacing: 10}}>
          More connection events. Fresher cursor data.
        </div>
      </Rise>
      <Rise delay={14}>
        <div style={{fontFamily: INTER, fontSize: 34, color: C.dim, marginTop: 18, maxWidth: 1500, lineHeight: 1.4}}>
          A Bluetooth mouse can only report movement when the radio link wakes up. SCI shortens the connection
          interval, so the mouse reports far more often.
        </div>
      </Rise>
      <div style={{display: 'flex', flexDirection: 'column', gap: 50, marginTop: 90}}>
        <TickLane intervalMs={7.5} color={C.off} label="Standard" sub="7.5 ms · ~100 Hz" delay={40} />
        <TickLane intervalMs={1.25} color={C.on} label="SCI" sub="1.25 ms · up to 800 Hz" delay={80} />
      </div>
      <Rise delay={130} style={{marginTop: 50, marginLeft: 410}}>
        <div style={{fontFamily: MONO, fontSize: 24, color: C.dim}}>← 60 ms window · each bar = one connection event →</div>
      </Rise>
    </AbsoluteFill>
  );
};

/* ---------- framed video panel ---------- */
const Panel: React.FC<{
  on: boolean;
  width: number;
  height: number;
  children: React.ReactNode;
  delay?: number;
}> = ({on, width, height, children, delay = 0}) => {
  const f = useCurrentFrame();
  const col = on ? C.on : C.off;
  const p = interpolate(f - delay, [0, 24], [0, 1], {...clamp, easing: ease});
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 24,
        overflow: 'hidden',
        position: 'relative',
        border: `3px solid ${col}`,
        boxShadow: `0 0 60px ${col}40, 0 30px 80px rgba(0,0,0,0.6)`,
        opacity: p,
        transform: `translateY(${(1 - p) * 60}px) scale(${0.96 + p * 0.04})`,
      }}
    >
      {children}
    </div>
  );
};

const Clip: React.FC<{
  which: 'off' | 'on';
  startSec: number;
  rate?: number;
  zoom?: number;
  originX?: number;
  originY?: number;
}> = ({which, startSec, rate = 1, zoom = 1.12, originX = 50, originY = 50}) => (
  <OffthreadVideo
    src={staticFile(CLIP[which].src)}
    muted
    trimBefore={Math.round(startSec * SCI_FPS)}
    playbackRate={rate}
    style={{
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      transform: `scale(${zoom})`,
      transformOrigin: `${originX}% ${originY}%`,
    }}
  />
);

/* ---------- Scene 3: side-by-side gameplay ---------- */
const GAME_LEAD = 20; // frames before clips start
const Game: React.FC = () => {
  const f = useCurrentFrame();
  const fade = useSceneFade(T.game.dur, 12, 14);
  const W = 860;
  const H = 645;
  const progress = interpolate(f, [GAME_LEAD, GAME_LEAD + 273], [0, 1], clamp);
  return (
    <AbsoluteFill style={{opacity: fade, alignItems: 'center', paddingTop: 70}}>
      <Rise>
        <Kicker>Live comparison · Fruit Ninja Dot</Kicker>
      </Rise>
      <Rise delay={4}>
        <div style={{fontFamily: INTER, fontWeight: 800, fontSize: 60, color: C.ink, marginTop: 12, letterSpacing: 0, wordSpacing: 10}}>
          Same mouse. Same game. Same 10-second round.
        </div>
      </Rise>
      <div style={{display: 'flex', gap: 60, marginTop: 44}}>
        {(['off', 'on'] as const).map((w, i) => (
          <div key={w} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22}}>
            <Panel on={w === 'on'} width={W} height={H} delay={6 + i * 6}>
              <Sequence from={GAME_LEAD} layout="none">
                <Clip which={w} startSec={CLIP[w].gameStart} zoom={1.15} originY={45} />
              </Sequence>
            </Panel>
            <Rise delay={14 + i * 6}>
              <Badge
                on={w === 'on'}
                label={w === 'on' ? 'SCI ON · 1.35 ms · ~700 Hz' : 'SCI OFF · 7.5 ms · ~100 Hz'}
              />
            </Rise>
          </div>
        ))}
      </div>
      {/* synced round progress */}
      <div style={{position: 'absolute', bottom: 54, width: 1780, height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.08)'}}>
        <div
          style={{
            width: `${progress * 100}%`,
            height: '100%',
            borderRadius: 3,
            background: `linear-gradient(90deg, ${C.blue}, ${C.cyan})`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Scene 4: slow-motion detail ---------- */
const Slow: React.FC = () => {
  const f = useCurrentFrame();
  const fade = useSceneFade(T.slow.dur);
  const zoom = interpolate(f, [0, T.slow.dur], [1.9, 2.25], clamp);
  const W = 860;
  const H = 560;
  return (
    <AbsoluteFill style={{opacity: fade, alignItems: 'center', paddingTop: 70}}>
      <Rise>
        <Kicker>Slowed down 4×</Kicker>
      </Rise>
      <Rise delay={4}>
        <div style={{fontFamily: INTER, fontWeight: 800, fontSize: 60, color: C.ink, marginTop: 12, letterSpacing: 0, wordSpacing: 10}}>
          Every dot is one cursor report.
        </div>
      </Rise>
      <div style={{display: 'flex', gap: 60, marginTop: 50}}>
        {(['off', 'on'] as const).map((w, i) => (
          <div key={w} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26}}>
            <Panel on={w === 'on'} width={W} height={H} delay={6 + i * 6}>
              <Clip
                which={w}
                startSec={w === 'off' ? 3.4 : 3.45}
                rate={0.25}
                zoom={zoom}
                originX={w === 'off' ? 40 : 46}
                originY={w === 'off' ? 58 : 56}
              />
            </Panel>
            <Rise delay={20 + i * 8} style={{textAlign: 'center'}}>
              <div style={{fontFamily: INTER, fontWeight: 800, fontSize: 40, color: w === 'on' ? C.on : C.off}}>
                {w === 'on' ? 'Continuous, precise trail' : 'Sparse, gappy trail'}
              </div>
              <div style={{fontFamily: INTER, fontSize: 28, color: C.dim, marginTop: 8}}>
                {w === 'on' ? 'Movement is captured as it happens' : 'Fast swipes skip past targets'}
              </div>
            </Rise>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Scene 5: results ---------- */
const fmt = (n: number, dec = 0) => n.toLocaleString('en-US', {minimumFractionDigits: dec, maximumFractionDigits: dec});

const MetricRow: React.FC<{
  label: string;
  unit: string;
  off: number;
  on: number;
  dec?: number;
  delta: string;
  lowerIsBetter?: boolean;
  delay: number;
}> = ({label, unit, off, on, dec = 0, delta, lowerIsBetter, delay}) => {
  const f = useCurrentFrame();
  const p = interpolate(f - delay, [0, 40], [0, 1], {...clamp, easing: ease});
  const max = Math.max(off, on);
  const BAR = 640;
  const bar = (v: number, col: string) => (
    <div style={{display: 'flex', alignItems: 'center', gap: 18, height: 34}}>
      <div style={{width: BAR, height: 22, borderRadius: 11, background: 'rgba(255,255,255,0.06)'}}>
        <div
          style={{
            width: (v / max) * BAR * p,
            height: '100%',
            borderRadius: 11,
            background: col,
            boxShadow: `0 0 20px ${col}80`,
          }}
        />
      </div>
      <div style={{fontFamily: MONO, fontWeight: 700, fontSize: 30, color: col, width: 220}}>
        {fmt(v * p, dec)} <span style={{fontSize: 20, color: C.dim}}>{unit}</span>
      </div>
    </div>
  );
  const pop = interpolate(f - delay - 30, [0, 14], [0, 1], {...clamp, easing: ease});
  return (
    <Rise delay={delay} style={{display: 'flex', alignItems: 'center', gap: 36}}>
      <div style={{width: 280}}>
        <div style={{fontFamily: INTER, fontWeight: 600, fontSize: 30, color: C.ink}}>{label}</div>
        {lowerIsBetter && <div style={{fontFamily: MONO, fontSize: 18, color: C.dim, marginTop: 4}}>lower is better</div>}
      </div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
        {bar(off, C.off)}
        {bar(on, C.on)}
      </div>
      <div
        style={{
          fontFamily: INTER,
          fontWeight: 800,
          fontSize: 50,
          color: C.on,
          opacity: pop,
          transform: `scale(${0.6 + pop * 0.4})`,
          width: 200,
        }}
      >
        {delta}
      </div>
    </Rise>
  );
};

const Results: React.FC = () => {
  const fade = useSceneFade(T.results.dur);
  return (
    <AbsoluteFill style={{opacity: fade, padding: '80px 110px', flexDirection: 'column'}}>
      <Rise>
        <Kicker>Measured results</Kicker>
      </Rise>
      <Rise delay={4}>
        <div style={{fontFamily: INTER, fontWeight: 800, fontSize: 68, color: C.ink, marginTop: 12, letterSpacing: 0, wordSpacing: 10}}>
          7× the report rate. Better gameplay.
        </div>
      </Rise>
      <div style={{display: 'flex', gap: 70, marginTop: 50}}>
        <div style={{display: 'flex', flexDirection: 'column', gap: 40}}>
          <Rise delay={10} style={{display: 'flex', gap: 30, marginLeft: 316}}>
            <Badge on={false} label="SCI OFF" />
            <Badge on label="SCI ON" />
          </Rise>
          <MetricRow label="Avg report rate" unit="Hz" off={DATA.off.avgHz} on={DATA.on.avgHz} delta="7×" delay={20} />
          <MetricRow
            label="Connection interval"
            unit="ms"
            off={DATA.off.interval}
            on={DATA.on.interval}
            dec={2}
            delta="−82%"
            lowerIsBetter
            delay={45}
          />
          <MetricRow label="Game score" unit="pts" off={DATA.off.score} on={DATA.on.score} delta="+37%" delay={70} />
          <MetricRow label="Fruit sliced" unit="/ 60" off={DATA.off.sliced} on={DATA.on.sliced} delta="+26%" delay={95} />
        </div>
      </div>
      {/* evidence thumbnails */}
      <div style={{position: 'absolute', right: 110, top: 300, display: 'flex', flexDirection: 'column', gap: 26}}>
        {(['off', 'on'] as const).map((w, i) => (
          <Rise key={w} delay={130 + i * 10}>
            <div
              style={{
                width: 300,
                height: 225,
                borderRadius: 14,
                overflow: 'hidden',
                border: `2px solid ${w === 'on' ? C.on : C.off}`,
              }}
            >
              <Img
                src={staticFile(`sci-demo/result-${w}.png`)}
                style={{width: '100%', height: '100%', objectFit: 'cover'}}
              />
            </div>
          </Rise>
        ))}
        <Rise delay={150}>
          <div style={{fontFamily: MONO, fontSize: 17, color: C.dim, width: 300, lineHeight: 1.5}}>
            In-app “Round Complete” screens,
            <br />
            10 s round, same test setup
          </div>
        </Rise>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Scene 6: outro ---------- */
const Outro: React.FC = () => {
  const f = useCurrentFrame();
  const fade = interpolate(f, [0, 16, T.outro.dur - 30, T.outro.dur], [0, 1, 1, 0], clamp);
  const glow = 0.5 + Math.sin(f / 10) * 0.2;
  return (
    <AbsoluteFill style={{opacity: fade, alignItems: 'center', justifyContent: 'center', textAlign: 'center'}}>
      <Rise>
        <div style={{fontFamily: INTER, fontWeight: 800, fontSize: 140, color: C.ink, letterSpacing: -4}}>
          Bluetooth <span style={{color: C.cyan, textShadow: `0 0 ${60 * glow}px ${C.cyan}`}}>SCI</span>
        </div>
      </Rise>
      <Rise delay={10}>
        <div style={{display: 'flex', gap: 40, justifyContent: 'center', marginTop: 30}}>
          {['Lower latency', 'Smoother tracking', 'Wireless freedom'].map((t, i) => (
            <div key={t} style={{display: 'flex', alignItems: 'center', gap: 40}}>
              {i > 0 && <span style={{width: 8, height: 8, borderRadius: 4, background: C.cyan}} />}
              <span style={{fontFamily: INTER, fontWeight: 600, fontSize: 44, color: C.ink}}>{t}</span>
            </div>
          ))}
        </div>
      </Rise>
      <Rise delay={24}>
        <div style={{fontFamily: INTER, fontSize: 30, color: C.dim, marginTop: 40}}>
          Short Connection Interval for Bluetooth LE mice
        </div>
      </Rise>
    </AbsoluteFill>
  );
};

/* ---------- root ---------- */
export type SciDemoProps = {musicVolume: number};

export const SciDemo: React.FC<SciDemoProps> = ({musicVolume}) => {
  const {durationInFrames, fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{backgroundColor: C.bg0}}>
      <Backdrop />
      <Sequence name="Intro" from={T.intro.from} durationInFrames={T.intro.dur}>
        <Intro />
      </Sequence>
      <Sequence name="Concept" from={T.concept.from} durationInFrames={T.concept.dur}>
        <Concept />
      </Sequence>
      <Sequence name="Side-by-side" from={T.game.from} durationInFrames={T.game.dur}>
        <Game />
      </Sequence>
      <Sequence name="Slow motion" from={T.slow.from} durationInFrames={T.slow.dur}>
        <Slow />
      </Sequence>
      <Sequence name="Results" from={T.results.from} durationInFrames={T.results.dur}>
        <Results />
      </Sequence>
      <Sequence name="Outro" from={T.outro.from} durationInFrames={T.outro.dur}>
        <Outro />
      </Sequence>
      <Audio
        src={staticFile('music/danyvin-lofi-chill-638526.mp3')}
        volume={(f) =>
          musicVolume *
          interpolate(f, [0, fps, durationInFrames - fps * 2.5, durationInFrames], [0, 1, 1, 0], clamp)
        }
      />
    </AbsoluteFill>
  );
};
