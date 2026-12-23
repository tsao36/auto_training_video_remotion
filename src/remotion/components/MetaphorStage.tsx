import { EverydayTableau, everydayTableauKind } from './EverydayTableau';
import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type {
  ContentLanguage,
  MetaphorSceneSpec,
  SvgMotionObject,
  SvgMotionPrimitiveShape,
  SvgMotionSpec,
} from '../../types/training';
import {
  alignMetaphorWithScript,
  DEFAULT_SVG_STAGE_HEIGHT,
  DEFAULT_SVG_STAGE_WIDTH,
  getDefaultAnchorsForShape,
} from '../../utils/metaphorInference';

interface MetaphorStageProps {
  spec: MetaphorSceneSpec;
  script?: string;
  title?: string;
  keyPoints?: string[];
  accentColor: string;
  secondaryAccent?: string;
  panelSurface?: string;
  panelBorder?: string;
  labelFontFamily?: string;
  titleFontFamily?: string;
  sceneTotalFrames: number;
  /** Project content language. Defaults to Traditional Chinese when omitted, matching prior behavior. */
  language?: ContentLanguage;
}

/**
 * The 3-step beat-pill labels for each curated preset used to be hardcoded in Traditional
 * Chinese regardless of the project's language — so an English (or other non-Chinese) video
 * would show stray untranslated Chinese text burned into the rendered frame. This table keys
 * the labels by language so StageBeatPills always matches the project's spoken language.
 * (Other preset-internal fallback strings below `||` are a separate, smaller follow-up.)
 */
const PRESET_STEP_LABELS: Record<
  'key-derivation' | 'highway-lanes' | 'envelope-handshake' | 'traffic-gate' | 'water-pipe-pressure' | 'shield-filter',
  { zh: [string, string, string]; en: [string, string, string] }
> = {
  'key-derivation': {
    zh: ['01 主鑰輸入', '02 混入原料', '03 衍生子鑰'],
    en: ['01 Master Key In', '02 Mix Ingredients', '03 Derive Sub-Key'],
  },
  'highway-lanes': {
    zh: ['01 建立車道', '02 並行分流', '03 吞吐倍增'],
    en: ['01 Build Lanes', '02 Split Traffic', '03 Throughput Up'],
  },
  'envelope-handshake': {
    zh: ['01 寄出封蠟信', '02 核對簽章', '03 雙方授權'],
    en: ['01 Send Sealed Letter', '02 Verify Seal', '03 Mutual Auth'],
  },
  'traffic-gate': {
    zh: ['01 偵測通道', '02 綠燈開閘', '03 有序放行'],
    en: ['01 Detect Channel', '02 Green Light', '03 Orderly Pass'],
  },
  'water-pipe-pressure': {
    zh: ['01 上游輸入', '02 瓶頸壓降', '03 擴容暢通'],
    en: ['01 Upstream In', '02 Bottleneck Drop', '03 Widen & Flow'],
  },
  'shield-filter': {
    zh: ['01 混合輸入', '02 盾牌濾除', '03 乾淨輸出'],
    en: ['01 Mixed Input', '02 Shield Filters', '03 Clean Output'],
  },
};

function getPresetStepLabels(
  preset: keyof typeof PRESET_STEP_LABELS,
  language?: ContentLanguage
): [string, string, string] {
  const isChinese = language === 'zh-TW' || language === 'zh-CN' || !language;
  return isChinese ? PRESET_STEP_LABELS[preset].zh : PRESET_STEP_LABELS[preset].en;
}

const BEAT_BOUNDARIES = [0, 0.35, 0.7] as const;

function useBeatSprings(frame: number, fps: number, sceneTotalFrames: number) {
  const b0Frame = 0;
  const b1Frame = Math.round(sceneTotalFrames * BEAT_BOUNDARIES[1]);
  const b2Frame = Math.round(sceneTotalFrames * BEAT_BOUNDARIES[2]);
  const progress = Math.min(1, Math.max(0, frame / Math.max(1, sceneTotalFrames)));
  const activeBeat: 0 | 1 | 2 = progress < BEAT_BOUNDARIES[1] ? 0 : progress < BEAT_BOUNDARIES[2] ? 1 : 2;

  const s0 = spring({ frame: Math.max(0, frame - b0Frame), fps, config: { damping: 16, stiffness: 150, mass: 0.75 } });
  const s1 = spring({ frame: Math.max(0, frame - b1Frame), fps, config: { damping: 15, stiffness: 130, mass: 0.8 } });
  const s2 = spring({ frame: Math.max(0, frame - b2Frame), fps, config: { damping: 13, stiffness: 160, mass: 0.7 } });

  return { progress, activeBeat, s0, s1, s2, b1Frame, b2Frame };
}

/* ============================================================================
 * 1. LOCK & KEY METAPHOR (Real padlock + cutaway pins + key insertion & unlock)
 * ============================================================================ */
const LockAndKeyPreset: React.FC<{
  spec: MetaphorSceneSpec;
  accentColor: string;
  secondaryAccent: string;
  labelFontFamily: string;
  titleFontFamily: string;
  sceneTotalFrames: number;
}> = ({ spec, accentColor, secondaryAccent, labelFontFamily, titleFontFamily, sceneTotalFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { activeBeat, s0, s2, b1Frame, b2Frame } = useBeatSprings(frame, fps, sceneTotalFrames);
  const isReject = spec.outcome === 'reject';

  // Key insertion occurs in first 60% of beat 1; key turn occurs in last 40% of beat 1.
  const beat1Duration = Math.max(18, b2Frame - b1Frame);
  const insertProgress = spring({
    frame: Math.max(0, frame - b1Frame),
    fps,
    config: { damping: 16, stiffness: 120, mass: 0.8 },
  });
  const turnStart = b1Frame + Math.round(beat1Duration * 0.52);
  const turnProgress = spring({
    frame: Math.max(0, frame - turnStart),
    fps,
    config: { damping: 14, stiffness: 180, mass: 0.65 },
  });

  // Key coordinates: starts on left (x=210), glides right into the keyhole at x=538
  const keyEntryX = interpolate(s0, [0, 1], [-120, 0]);
  const rejectBounce = isReject
    ? Math.sin(interpolate(s2, [0, 1], [0, Math.PI * 3])) * (1 - s2) * 26
    : 0;
  const keySlideX = interpolate(insertProgress, [0, 1], [0, 326]) + rejectBounce;
  const keyX = 212 + keyEntryX + keySlideX;
  const keyY = 344;
  // Perspective twist when key turns inside lock
  const keyScaleY = isReject
    ? 1
    : interpolate(turnProgress, [0, 0.5, 1], [1, 0.42, 0.72]);
  const keyRotate = isReject
    ? Math.sin(interpolate(s2, [0, 1], [0, Math.PI * 4])) * (1 - s2) * 14
    : interpolate(turnProgress, [0, 1], [0, -10]);

  // Shackle lifts & swings open in Beat 2 if unlocked
  const shackleLiftY = isReject ? 0 : interpolate(s2, [0, 1], [0, -48]);
  const shackleSwingDeg = isReject ? 0 : interpolate(s2, [0, 1], [0, -24]);

  // Tumbler pins lift sequentially as key blade enters
  const pinLifts = [0, 1, 2].map((idx) => {
    const pinStart = b1Frame + idx * 5;
    const p = spring({ frame: Math.max(0, frame - pinStart), fps, config: { damping: 15, stiffness: 200 } });
    return interpolate(p, [0, 1], [0, isReject && idx === 2 ? -6 : -18]);
  });

  const statusColor = isReject
    ? s2 > 0.2 ? '#F43F5E' : '#F59E0B'
    : s2 > 0.25 ? '#10B981' : accentColor;

  const unlockGlow = isReject ? 0 : s2;
  const lockScale = interpolate(s0, [0, 1], [0.85, 1]);

  return (
    <svg viewBox="0 0 1200 540" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
      <defs>
        <linearGradient id="lockBodyGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="keyMetalGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="shackleGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <filter id="metaphorGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Subtle technical guide track between key and keyhole */}
      <line
        x1={240}
        y1={keyY}
        x2={640}
        y2={keyY}
        stroke={accentColor}
        strokeOpacity={0.28}
        strokeWidth={2}
        strokeDasharray="8 8"
      />
      <circle cx={664} cy={keyY} r={10 + turnProgress * 22} fill="none" stroke={statusColor} strokeOpacity={0.35 * (1 - unlockGlow * 0.5)} strokeWidth={2.5} />

      {/* PADLOCK ASSEMBLY (center-right at x=720, y=320) */}
      <g transform={`translate(720, 320) scale(${lockScale})`} opacity={s0}>
        {/* Unlock aura */}
        {unlockGlow > 0.05 && (
          <circle
            cx={0}
            cy={10}
            r={130 + unlockGlow * 36}
            fill={statusColor}
            fillOpacity={0.14 * unlockGlow}
          />
        )}

        {/* Padlock Shackle (lifts and swings open on unlock) */}
        <g transform={`translate(0, ${shackleLiftY}) rotate(${shackleSwingDeg}, 58, -72)`}>
          <path
            d="M -58 -68 L -58 -134 A 58 58 0 0 1 58 -134 L 58 -68"
            fill="none"
            stroke="url(#shackleGrad)"
            strokeWidth={24}
            strokeLinecap="round"
          />
          <path
            d="M -58 -68 L -58 -134 A 58 58 0 0 1 58 -134 L 58 -68"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={0.35}
            strokeWidth={5}
            strokeLinecap="round"
          />
        </g>

        {/* Padlock Body */}
        <rect
          x={-114}
          y={-76}
          width={228}
          height={204}
          rx={26}
          fill="url(#lockBodyGrad)"
          stroke={statusColor}
          strokeWidth={3.5}
          filter="url(#metaphorGlow)"
        />
        {/* Metallic bezel accent */}
        <rect
          x={-100}
          y={-62}
          width={200}
          height={176}
          rx={18}
          fill="none"
          stroke="#94A3B8"
          strokeOpacity={0.22}
          strokeWidth={1.5}
        />

        {/* Cutaway Tumbler Pin Chamber (top-left of lock body) */}
        <rect x={-82} y={-44} width={118} height={54} rx={8} fill="#020617" stroke={accentColor} strokeOpacity={0.35} strokeWidth={1.5} />
        <line x1={-76} y1={-12} x2={30} y2={-12} stroke={statusColor} strokeWidth={1.5} strokeDasharray="4 4" strokeOpacity={0.75} />
        {pinLifts.map((lift, idx) => (
          <g key={idx} transform={`translate(${-56 + idx * 34}, ${-36 + lift})`}>
            <rect x={-7} y={0} width={14} height={26} rx={3} fill={s2 > 0.25 && !isReject ? '#10B981' : '#38BDF8'} />
          </g>
        ))}

        {/* Keyhole / Cylinder */}
        <g transform="translate(-26, 24)">
          <circle cx={0} cy={0} r={34} fill="#0B1220" stroke={statusColor} strokeWidth={2.5} />
          <circle cx={0} cy={-5} r={11} fill={statusColor} fillOpacity={0.9} />
          <path d="M -5 0 L 5 0 L 8 22 L -8 22 Z" fill={statusColor} fillOpacity={0.9} />
        </g>

        {/* Status LED on right side of lock body */}
        <circle cx={68} cy={-26} r={11} fill={statusColor} filter="url(#metaphorGlow)" />
        <text
          x={68}
          y={6}
          textAnchor="middle"
          fill={statusColor}
          fontFamily={labelFontFamily}
          fontSize={13}
          fontWeight={800}
        >
          {isReject ? (s2 > 0.2 ? 'DENY' : 'CHECK') : s2 > 0.25 ? 'OPEN' : 'LOCK'}
        </text>

        {/* Subject label below padlock */}
        <g transform="translate(0, 158)">
          <rect x={-128} y={-20} width={256} height={40} rx={10} fill="rgba(15,23,42,0.9)" stroke={statusColor} strokeWidth={1.8} />
          <text
            x={0}
            y={6}
            textAnchor="middle"
            fill="#F8FAFC"
            fontFamily={titleFontFamily}
            fontSize={20}
            fontWeight={800}
          >
            {spec.subjectLabel || 'EAPOL 門禁鎖'}
          </text>
        </g>
      </g>

      {/* METALLIC KEY (slides from left into keyhole and turns) */}
      <g
        transform={`translate(${keyX}, ${keyY}) rotate(${keyRotate}) scale(1, ${keyScaleY})`}
        opacity={s0}
      >
        {/* Key bow (ring handle) */}
        <circle cx={-66} cy={0} r={38} fill="url(#keyMetalGrad)" stroke="#FEF3C7" strokeWidth={3} />
        <circle cx={-74} cy={0} r={15} fill="#0F172A" stroke="#FEF3C7" strokeWidth={2} />
        {/* Key blade / shaft */}
        <rect x={-30} y={-10} width={156} height={20} rx={5} fill="url(#keyMetalGrad)" stroke="#FEF3C7" strokeWidth={2} />
        {/* Key teeth (bitting) */}
        <path
          d="M 46 10 L 46 30 L 62 30 L 62 18 L 76 18 L 76 32 L 94 32 L 94 16 L 108 16 L 108 28 L 122 28 L 122 10 Z"
          fill="url(#keyMetalGrad)"
          stroke="#FEF3C7"
          strokeWidth={1.8}
        />
        {/* Shine line */}
        <line x1={-18} y1={-3} x2={114} y2={-3} stroke="#FFFBEB" strokeOpacity={0.7} strokeWidth={2.5} strokeLinecap="round" />
      </g>

      {/* Actor label following key smoothly (without squashing when key turns) */}
      <g transform={`translate(${keyX - 30}, ${keyY - 72})`} opacity={s0}>
        <rect x={-104} y={-20} width={208} height={38} rx={10} fill="rgba(245,158,11,0.16)" stroke="#F59E0B" strokeWidth={1.8} />
        <text
          x={0}
          y={5}
          textAnchor="middle"
          fill="#FDE68A"
          fontFamily={titleFontFamily}
          fontSize={19}
          fontWeight={800}
        >
          {spec.actorLabel || 'PMK / PTK 金鑰'}
        </text>
      </g>

      {/* Beat 2 Outcome + Diagnostic Contrast Cards on the right */}
      <g transform={`translate(930, 175)`} opacity={s2}>
        <rect
          x={0}
          y={0}
          width={248}
          height={92}
          rx={14}
          fill={isReject ? 'rgba(244,63,94,0.16)' : 'rgba(16,185,129,0.16)'}
          stroke={isReject ? '#F43F5E' : '#10B981'}
          strokeWidth={2}
        />
        <text x={20} y={32} fill={isReject ? '#FDA4AF' : '#6EE7B7'} fontFamily={labelFontFamily} fontSize={13} fontWeight={800}>
          {isReject ? 'ACCESS DENIED' : 'ACCESS GRANTED'}
        </text>
        <text x={20} y={66} fill="#F8FAFC" fontFamily={titleFontFamily} fontSize={20} fontWeight={800}>
          {(spec.outcomeLabel || (isReject ? '金鑰不符 → 拒絕入場' : '金鑰吻合 → 放行入場')).slice(0, 16)}
        </text>
      </g>

      {spec.failureLabel && (
        <g transform={`translate(930, 290)`} opacity={s2 * 0.92}>
          <rect
            x={0}
            y={0}
            width={248}
            height={84}
            rx={14}
            fill="rgba(15,23,42,0.82)"
            stroke={secondaryAccent}
            strokeOpacity={0.55}
            strokeWidth={1.5}
          />
          <text x={20} y={30} fill="#94A3B8" fontFamily={labelFontFamily} fontSize={12} fontWeight={700}>
            DEBUG DIAGNOSTIC
          </text>
          <text x={20} y={60} fill="#E2E8F0" fontFamily={titleFontFamily} fontSize={17} fontWeight={700}>
            {spec.failureLabel.slice(0, 18)}
          </text>
        </g>
      )}

      {/* Stage step indicator pills */}
      <g transform="translate(80, 48)">
        {['01 門禁目標', '02 插入驗證', isReject ? '03 拒絕鎖定' : '03 解鎖放行'].map((label, idx) => {
          const isCurrent = activeBeat === idx;
          return (
            <g key={label} transform={`translate(${idx * 176}, 0)`}>
              <rect
                x={0}
                y={0}
                width={160}
                height={34}
                rx={17}
                fill={isCurrent ? `${statusColor}28` : 'rgba(15,23,42,0.6)'}
                stroke={isCurrent ? statusColor : 'rgba(148,163,184,0.28)'}
                strokeWidth={1.6}
              />
              <text
                x={80}
                y={22}
                textAnchor="middle"
                fill={isCurrent ? '#F8FAFC' : '#94A3B8'}
                fontFamily={labelFontFamily}
                fontSize={14}
                fontWeight={700}
              >
                {label}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
};

/* ============================================================================
 * 2. UPGRADED CURATED ENGINEERING METAPHOR PRESETS (ALL MATCHING LOCK-AND-KEY POLISH)
 * ============================================================================ */
const StageBeatPills: React.FC<{
  labels: [string, string, string];
  activeBeat: 0 | 1 | 2;
  statusColor: string;
  labelFontFamily: string;
}> = ({ labels, activeBeat, statusColor, labelFontFamily }) => (
  <g transform="translate(56, 26)">
    {labels.map((label, idx) => {
      const isCurrent = activeBeat === idx;
      return (
        <g key={label} transform={`translate(${idx * 198}, 0)`}>
          <rect
            x={0}
            y={0}
            width={182}
            height={38}
            rx={19}
            fill={isCurrent ? `${statusColor}28` : 'rgba(15,23,42,0.68)'}
            stroke={isCurrent ? statusColor : 'rgba(148,163,184,0.28)'}
            strokeWidth={1.8}
          />
          <text
            x={91}
            y={25}
            textAnchor="middle"
            fill={isCurrent ? '#F8FAFC' : '#94A3B8'}
            fontFamily={labelFontFamily}
            fontSize={16}
            fontWeight={800}
          >
            {label}
          </text>
        </g>
      );
    })}
  </g>
);

const KeyDerivationPreset: React.FC<{
  spec: MetaphorSceneSpec;
  accentColor: string;
  secondaryAccent: string;
  labelFontFamily: string;
  titleFontFamily: string;
  sceneTotalFrames: number;
  language?: ContentLanguage;
}> = ({ spec, accentColor, secondaryAccent, labelFontFamily, titleFontFamily, sceneTotalFrames, language }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { activeBeat, s0, s1, s2 } = useBeatSprings(frame, fps, sceneTotalFrames);

  const masterKeyX = interpolate(s1, [0, 1], [190, 468]);
  const nonceX = interpolate(s1, [0, 1], [190, 476]);
  const chamberSpin = frame * 2.2;
  const subKeyX = interpolate(s2, [0, 1], [630, 950]);
  const subKeyScale = interpolate(s2, [0, 1], [0.5, 1]);
  const statusColor = s2 > 0.25 ? '#10B981' : accentColor;

  return (
    <svg viewBox="0 0 1200 540" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
      <defs>
        <linearGradient id="masterKeyGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="sessionKeyCyan" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <filter id="deriveGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <StageBeatPills
        labels={getPresetStepLabels('key-derivation', language)}
        activeBeat={activeBeat}
        statusColor={statusColor}
        labelFontFamily={labelFontFamily}
      />

      {/* Guide flow tracks into PRF Forge */}
      <path d="M 240 210 C 370 210, 420 265, 520 280" fill="none" stroke="#F59E0B" strokeOpacity={0.35} strokeWidth={2.5} strokeDasharray="8 8" />
      <path d="M 240 385 C 370 385, 420 330, 520 315" fill="none" stroke={secondaryAccent} strokeOpacity={0.35} strokeWidth={2.5} strokeDasharray="8 8" />
      <line x1={685} y1={296} x2={930} y2={296} stroke="#10B981" strokeOpacity={0.45} strokeWidth={3} strokeDasharray="8 8" />

      {/* Master Key (top-left gliding into forge) */}
      <g transform={`translate(${masterKeyX}, ${interpolate(s1, [0, 1], [210, 272])}) scale(${interpolate(s1, [0, 0.85, 1], [1, 0.86, 0.72])})`} opacity={s0}>
        <circle cx={-54} cy={0} r={30} fill="url(#masterKeyGold)" stroke="#FEF3C7" strokeWidth={2.5} />
        <circle cx={-60} cy={0} r={11} fill="#0F172A" />
        <rect x={-26} y={-8} width={118} height={16} rx={4} fill="url(#masterKeyGold)" stroke="#FEF3C7" strokeWidth={1.6} />
        <path d="M 38 8 L 38 24 L 52 24 L 52 14 L 66 14 L 66 26 L 82 26 L 82 8 Z" fill="url(#masterKeyGold)" />
        <rect x={-94} y={-68} width={188} height={34} rx={9} fill="rgba(245,158,11,0.16)" stroke="#F59E0B" strokeWidth={1.6} />
        <text x={0} y={-45} textAnchor="middle" fill="#FDE68A" fontFamily={titleFontFamily} fontSize={17} fontWeight={800}>
          {spec.subjectLabel || 'PMK 主鑰'}
        </text>
      </g>

      {/* Nonce / Salt Ingredients (bottom-left gliding into forge) */}
      <g transform={`translate(${nonceX}, ${interpolate(s1, [0, 1], [385, 326])}) scale(${interpolate(s1, [0, 0.85, 1], [1, 0.88, 0.72])})`} opacity={s0}>
        <rect x={-86} y={-30} width={172} height={60} rx={14} fill="rgba(14,165,233,0.18)" stroke={secondaryAccent} strokeWidth={2.2} />
        <circle cx={-56} cy={0} r={12} fill={secondaryAccent} />
        <circle cx={-26} cy={0} r={8} fill="#A5F3FC" />
        <text x={24} y={6} textAnchor="middle" fill="#E0F2FE" fontFamily={labelFontFamily} fontSize={15} fontWeight={800}>
          NONCE
        </text>
        <text x={0} y={56} textAnchor="middle" fill="#BAE6FD" fontFamily={titleFontFamily} fontSize={17} fontWeight={800}>
          {spec.actorLabel || 'ANonce + SNonce 原料'}
        </text>
      </g>

      {/* Central Cryptographic PRF Derivation Chamber */}
      <g transform="translate(600, 296)" opacity={s0}>
        <circle cx={0} cy={0} r={104 + s2 * 16} fill={statusColor} fillOpacity={0.1 + s2 * 0.08} />
        <circle cx={0} cy={0} r={86} fill="#0F172A" stroke={statusColor} strokeWidth={3.5} filter="url(#deriveGlow)" />
        <g transform={`rotate(${chamberSpin})`}>
          <circle cx={0} cy={0} r={66} fill="none" stroke={accentColor} strokeWidth={2.5} strokeDasharray="16 12" strokeOpacity={0.75} />
        </g>
        <g transform={`rotate(${-chamberSpin * 0.7})`}>
          <circle cx={0} cy={0} r={46} fill="none" stroke="#F59E0B" strokeWidth={2} strokeDasharray="10 10" strokeOpacity={0.7} />
        </g>
        <text x={0} y={-6} textAnchor="middle" fill="#F8FAFC" fontFamily={labelFontFamily} fontSize={18} fontWeight={900}>
          PRF / KDF
        </text>
        <text x={0} y={18} textAnchor="middle" fill="#94A3B8" fontFamily={titleFontFamily} fontSize={14} fontWeight={700}>
          金鑰衍生核心
        </text>
      </g>

      {/* Newly Forged Session Sub-Key (emerging right in Beat 2) */}
      <g transform={`translate(${subKeyX}, 296) scale(${subKeyScale})`} opacity={s2}>
        <circle cx={0} cy={0} r={78} fill="#10B981" fillOpacity={0.16} />
        <circle cx={-48} cy={0} r={26} fill="url(#sessionKeyCyan)" stroke="#D1FAE5" strokeWidth={2.5} filter="url(#deriveGlow)" />
        <circle cx={-53} cy={0} r={9} fill="#064E3B" />
        <rect x={-24} y={-7} width={104} height={14} rx={4} fill="url(#sessionKeyCyan)" stroke="#D1FAE5" strokeWidth={1.6} />
        <path d="M 32 7 L 32 22 L 44 22 L 44 13 L 58 13 L 58 24 L 72 24 L 72 7 Z" fill="url(#sessionKeyCyan)" />
        <g transform="translate(0, 74)">
          <rect x={-118} y={-20} width={236} height={42} rx={10} fill="rgba(16,185,129,0.18)" stroke="#10B981" strokeWidth={2} />
          <text x={0} y={7} textAnchor="middle" fill="#D1FAE5" fontFamily={titleFontFamily} fontSize={19} fontWeight={800}>
            {spec.outcomeLabel || 'PTK 專屬會話子鑰'}
          </text>
        </g>
      </g>

      {/* Diagnostic / security property note */}
      <g transform="translate(824, 34)" opacity={0.3 + s2 * 0.7}>
        <rect x={0} y={0} width={312} height={44} rx={10} fill="rgba(15,23,42,0.84)" stroke={secondaryAccent} strokeOpacity={0.5} strokeWidth={1.5} />
        <text x={156} y={27} textAnchor="middle" fill="#E2E8F0" fontFamily={titleFontFamily} fontSize={15} fontWeight={700}>
          {(spec.failureLabel || '每次握手 Nonce 唯一 → 子鑰獨立安全').slice(0, 22)}
        </text>
      </g>
    </svg>
  );
};

const HighwayLanesPreset: React.FC<{
  spec: MetaphorSceneSpec;
  accentColor: string;
  secondaryAccent: string;
  labelFontFamily: string;
  titleFontFamily: string;
  sceneTotalFrames: number;
  language?: ContentLanguage;
}> = ({ spec, accentColor, secondaryAccent, labelFontFamily, titleFontFamily, sceneTotalFrames, language }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { activeBeat, s0, s1, s2 } = useBeatSprings(frame, fps, sceneTotalFrames);
  const lanes = [
    { label: 'LANE 01 • PRIMARY', y: 168, color: accentColor, speed: 5.8 },
    { label: 'LANE 02 • HIGH-SPEED', y: 268, color: secondaryAccent, speed: 7.4 },
    { label: 'LANE 03 • BACKUP', y: 368, color: '#10B981', speed: 4.9 },
  ];
  return (
    <svg viewBox="0 0 1200 540" style={{ width: '100%', height: '100%' }}>
      <StageBeatPills
        labels={getPresetStepLabels('highway-lanes', language)}
        activeBeat={activeBeat}
        statusColor={s2 > 0.3 ? '#10B981' : accentColor}
        labelFontFamily={labelFontFamily}
      />
      <text x={1136} y={56} textAnchor="end" fill="#F8FAFC" fontFamily={titleFontFamily} fontSize={22} fontWeight={800} opacity={s0}>
        {spec.subjectLabel || '多線道並行傳輸'}
      </text>
      {lanes.map((lane, idx) => {
        const carX = 160 + ((frame * lane.speed + idx * 240) % 860);
        const car2X = 160 + ((frame * lane.speed + idx * 240 + 430) % 860);
        return (
          <g key={lane.label} opacity={s0}>
            <rect x={64} y={lane.y - 36} width={1072} height={74} rx={14} fill="rgba(15,23,42,0.88)" stroke={lane.color} strokeOpacity={0.5} strokeWidth={2} />
            <line x1={96} y1={lane.y + 4} x2={1112} y2={lane.y + 4} stroke="#94A3B8" strokeOpacity={0.3} strokeWidth={2} strokeDasharray="18 14" />
            <text x={92} y={lane.y - 12} fill={lane.color} fontFamily={labelFontFamily} fontSize={12.5} fontWeight={800}>
              {lane.label}
            </text>
            {[carX, car2X].map((cx, ci) => (
              <g key={ci} transform={`translate(${cx}, ${lane.y - 11})`} opacity={0.35 + s1 * 0.65}>
                <rect x={0} y={0} width={102} height={32} rx={9} fill={lane.color} />
                <circle cx={92} cy={16} r={4} fill="#FFFFFF" fillOpacity={0.85} />
                <text x={46} y={21} textAnchor="middle" fill="#030712" fontFamily={labelFontFamily} fontSize={12.5} fontWeight={900}>
                  {(spec.actorLabel || 'PKT').slice(0, 6)} #{idx + 1}{ci + 1}
                </text>
              </g>
            ))}
          </g>
        );
      })}
      <g transform="translate(64, 444)" opacity={s2}>
        <rect x={0} y={0} width={1072} height={58} rx={12} fill="rgba(16,185,129,0.16)" stroke="#10B981" strokeWidth={2} />
        <text x={536} y={36} textAnchor="middle" fill="#D1FAE5" fontFamily={titleFontFamily} fontSize={21} fontWeight={800}>
          {spec.outcomeLabel || '多通道並行分流，吞吐倍增且降低塞車延遲'}
        </text>
      </g>
    </svg>
  );
};

const EnvelopeHandshakePreset: React.FC<{
  spec: MetaphorSceneSpec;
  accentColor: string;
  secondaryAccent: string;
  labelFontFamily: string;
  titleFontFamily: string;
  sceneTotalFrames: number;
  language?: ContentLanguage;
}> = ({ spec, accentColor, secondaryAccent, labelFontFamily, titleFontFamily, sceneTotalFrames, language }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { activeBeat, s0, s1, s2 } = useBeatSprings(frame, fps, sceneTotalFrames);
  const env1X = interpolate(s1, [0, 1], [310, 810]);
  const env2X = interpolate(s2, [0, 1], [810, 310]);
  const sealPulse = 1 + Math.sin(frame * 0.2) * 0.08;
  const statusColor = s2 > 0.3 ? '#10B981' : accentColor;

  return (
    <svg viewBox="0 0 1200 540" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
      <defs>
        <linearGradient id="waxSealGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <filter id="envGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <StageBeatPills
        labels={getPresetStepLabels('envelope-handshake', language)}
        activeBeat={activeBeat}
        statusColor={statusColor}
        labelFontFamily={labelFontFamily}
      />

      {/* Bidirectional dashed courier lanes */}
      <line x1={296} y1={202} x2={900} y2={202} stroke={accentColor} strokeOpacity={0.32} strokeWidth={2.5} strokeDasharray="8 8" />
      <line x1={296} y1={346} x2={900} y2={346} stroke="#10B981" strokeOpacity={0.36} strokeWidth={2.5} strokeDasharray="8 8" />

      {/* Left & Right Endpoints bound to spec labels */}
      {[
        { x: 76, badge: 'NODE A', label: spec.subjectLabel || 'AP / 發起端', color: accentColor },
        { x: 912, badge: 'NODE B', label: spec.actorLabel || 'Supplicant / 接收端', color: secondaryAccent },
      ].map((node) => (
        <g key={node.badge} transform={`translate(${node.x}, 126)`} opacity={s0}>
          <rect x={0} y={0} width={212} height={272} rx={20} fill="rgba(15,23,42,0.9)" stroke={node.color} strokeWidth={2.8} />
          <rect x={18} y={18} width={176} height={30} rx={8} fill={`${node.color}1F`} />
          <text x={106} y={38} textAnchor="middle" fill={node.color} fontFamily={labelFontFamily} fontSize={12.5} fontWeight={800}>
            {node.badge}
          </text>
          <circle cx={106} cy={118} r={42} fill={`${node.color}1A`} stroke={node.color} strokeWidth={2.2} />
          <path d="M 88 118 L 100 130 L 126 104" fill="none" stroke={s2 > 0.35 ? '#10B981' : node.color} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
          <text x={106} y={208} textAnchor="middle" fill="#F8FAFC" fontFamily={titleFontFamily} fontSize={20} fontWeight={800}>
            {node.label.slice(0, 14)}
          </text>
          <text x={106} y={240} textAnchor="middle" fill="#94A3B8" fontFamily={labelFontFamily} fontSize={12} fontWeight={700}>
            {s2 > 0.35 ? 'VERIFIED' : 'AWAITING SEAL'}
          </text>
        </g>
      ))}

      {/* Outbound wax-sealed envelope */}
      <g transform={`translate(${env1X}, 202)`} opacity={s0}>
        <rect x={-66} y={-40} width={132} height={80} rx={10} fill="#1E293B" stroke={accentColor} strokeWidth={2.8} filter="url(#envGlow)" />
        <path d="M -62 -36 L 0 10 L 62 -36" fill="none" stroke={accentColor} strokeWidth={2.5} />
        <g transform={`translate(0, 8) scale(${sealPulse})`}>
          <circle cx={0} cy={0} r={16} fill="url(#waxSealGold)" stroke="#FEF3C7" strokeWidth={2} />
          <text x={0} y={4} textAnchor="middle" fill="#451A03" fontFamily={labelFontFamily} fontSize={10} fontWeight={900}>
            MIC
          </text>
        </g>
        <text x={0} y={-52} textAnchor="middle" fill="#E2E8F0" fontFamily={titleFontFamily} fontSize={16} fontWeight={800}>
          封蠟簽章訊息 →
        </text>
      </g>

      {/* Return verified envelope */}
      <g transform={`translate(${env2X}, 346)`} opacity={s1}>
        <rect x={-66} y={-40} width={132} height={80} rx={10} fill="#064E3B" stroke="#10B981" strokeWidth={2.8} filter="url(#envGlow)" />
        <path d="M -62 -36 L 0 10 L 62 -36" fill="none" stroke="#10B981" strokeWidth={2.5} />
        <circle cx={0} cy={8} r={16} fill="#10B981" stroke="#D1FAE5" strokeWidth={2} />
        <path d="M -6 8 L -1 13 L 7 3" fill="none" stroke="#022C22" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        <text x={0} y={62} textAnchor="middle" fill="#6EE7B7" fontFamily={titleFontFamily} fontSize={17} fontWeight={800}>
          ← {spec.outcomeLabel || 'MIC 驗章一致 • 授權通過'}
        </text>
      </g>

      {/* Bottom status banner */}
      <g transform="translate(324, 444)" opacity={s2}>
        <rect x={0} y={0} width={552} height={54} rx={12} fill="rgba(16,185,129,0.16)" stroke="#10B981" strokeWidth={1.8} />
        <text x={276} y={34} textAnchor="middle" fill="#D1FAE5" fontFamily={titleFontFamily} fontSize={19} fontWeight={800}>
          {spec.failureLabel || '簽章完全吻合 → 確認未被竄改，建立安全連線'}
        </text>
      </g>
    </svg>
  );
};

const TrafficGatePreset: React.FC<{
  spec: MetaphorSceneSpec;
  accentColor: string;
  secondaryAccent: string;
  labelFontFamily: string;
  titleFontFamily: string;
  sceneTotalFrames: number;
  language?: ContentLanguage;
}> = ({ spec, accentColor, secondaryAccent, labelFontFamily, titleFontFamily, sceneTotalFrames, language }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { activeBeat, s0, s1, s2 } = useBeatSprings(frame, fps, sceneTotalFrames);
  const gateOpenDeg = interpolate(s1, [0, 1], [0, -76]);
  const packetX = interpolate(s2, [0, 1], [290, 940]);
  const isGreen = s1 > 0.45;
  const statusColor = isGreen ? '#10B981' : '#F43F5E';

  return (
    <svg viewBox="0 0 1200 540" style={{ width: '100%', height: '100%' }}>
      <StageBeatPills
        labels={getPresetStepLabels('traffic-gate', language)}
        activeBeat={activeBeat}
        statusColor={statusColor}
        labelFontFamily={labelFontFamily}
      />
      <text x={1136} y={56} textAnchor="end" fill="#E2E8F0" fontFamily={titleFontFamily} fontSize={21} fontWeight={800} opacity={s0}>
        {spec.subjectLabel || '閘門仲裁機制'}
      </text>
      {/* Road */}
      <rect x={64} y={292} width={1072} height={116} rx={18} fill="rgba(15,23,42,0.88)" stroke="rgba(148,163,184,0.34)" strokeWidth={2} />
      <line x1={96} y1={350} x2={1104} y2={350} stroke="#64748B" strokeOpacity={0.35} strokeWidth={2} strokeDasharray="16 14" />
      {/* Traffic signal post */}
      <g transform="translate(556, 102)" opacity={s0}>
        <rect x={28} y={136} width={12} height={58} fill="#475569" />
        <rect x={0} y={0} width={68} height={142} rx={16} fill="#0F172A" stroke="#64748B" strokeWidth={2.5} />
        <circle cx={34} cy={42} r={19} fill={isGreen ? '#1E293B' : '#F43F5E'} />
        <circle cx={34} cy={100} r={19} fill={isGreen ? '#10B981' : '#1E293B'} />
      </g>
      {/* Boom barrier gate */}
      <g transform={`translate(592, 290) rotate(${gateOpenDeg})`} opacity={s0}>
        <rect x={-10} y={-9} width={236} height={18} rx={9} fill={isGreen ? '#10B981' : '#F59E0B'} />
        <circle cx={0} cy={0} r={12} fill="#E2E8F0" />
      </g>
      {/* Moving frame */}
      <g transform={`translate(${packetX}, 318)`} opacity={s0}>
        <rect x={-86} y={0} width={172} height={60} rx={14} fill={accentColor} />
        <text x={0} y={37} textAnchor="middle" fill="#030712" fontFamily={titleFontFamily} fontSize={18} fontWeight={900}>
          {(spec.actorLabel || '待傳送訊框').slice(0, 12)}
        </text>
      </g>
      <g transform="translate(64, 444)" opacity={s2}>
        <rect x={0} y={0} width={1072} height={56} rx={12} fill="rgba(16,185,129,0.16)" stroke={secondaryAccent} strokeWidth={1.8} />
        <text x={536} y={35} textAnchor="middle" fill="#F8FAFC" fontFamily={titleFontFamily} fontSize={20} fontWeight={800}>
          {spec.outcomeLabel || '確認空閒 → 閘門開啟放行，避免碰撞衝突'}
        </text>
      </g>
    </svg>
  );
};

const WaterPipePressurePreset: React.FC<{
  spec: MetaphorSceneSpec;
  accentColor: string;
  secondaryAccent: string;
  labelFontFamily: string;
  titleFontFamily: string;
  sceneTotalFrames: number;
  language?: ContentLanguage;
}> = ({ spec, accentColor, secondaryAccent, labelFontFamily, titleFontFamily, sceneTotalFrames, language }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { activeBeat, s0, s1, s2 } = useBeatSprings(frame, fps, sceneTotalFrames);
  const neckHeight = interpolate(s2, [0, 1], [44, 114]);
  const dashOffset = -(frame * 5.5) % 48;
  const statusColor = s2 > 0.45 ? '#10B981' : '#F59E0B';

  return (
    <svg viewBox="0 0 1200 540" style={{ width: '100%', height: '100%' }}>
      <StageBeatPills
        labels={getPresetStepLabels('water-pipe-pressure', language)}
        activeBeat={activeBeat}
        statusColor={statusColor}
        labelFontFamily={labelFontFamily}
      />
      <text x={1136} y={56} textAnchor="end" fill="#E2E8F0" fontFamily={titleFontFamily} fontSize={21} fontWeight={800} opacity={s0}>
        {spec.subjectLabel || '流量管線與瓶頸'}
      </text>
      {/* Wide left pipe -> bottleneck middle -> wide right pipe */}
      <path
        d={`M 80 194 L 430 194 L 516 ${272 - neckHeight / 2} L 684 ${272 - neckHeight / 2} L 770 194 L 1120 194 L 1120 350 L 770 350 L 684 ${272 + neckHeight / 2} L 516 ${272 + neckHeight / 2} L 430 350 L 80 350 Z`}
        fill="rgba(15,23,42,0.9)"
        stroke={accentColor}
        strokeWidth={3.2}
        opacity={s0}
      />
      {/* Animated stream lines */}
      <line
        x1={104}
        y1={272}
        x2={1096}
        y2={272}
        stroke={secondaryAccent}
        strokeWidth={20}
        strokeDasharray="24 24"
        strokeDashoffset={dashOffset}
        strokeLinecap="round"
        opacity={0.78 * s0}
      />
      {/* Bottleneck callout */}
      <g transform="translate(600, 134)" opacity={s1}>
        <rect x={-148} y={-22} width={296} height={44} rx={10} fill={s2 > 0.45 ? 'rgba(16,185,129,0.18)' : 'rgba(245,158,11,0.18)'} stroke={statusColor} strokeWidth={1.8} />
        <text x={0} y={6} textAnchor="middle" fill={s2 > 0.45 ? '#D1FAE5' : '#FDE68A'} fontFamily={labelFontFamily} fontSize={15} fontWeight={800}>
          {s2 > 0.45 ? 'MARGIN RESTORED • 流量暢通' : 'BOTTLENECK • 壓降受限'}
        </text>
      </g>
      <g transform="translate(80, 434)" opacity={s2}>
        <rect x={0} y={0} width={1040} height={58} rx={12} fill="rgba(16,185,129,0.14)" stroke={statusColor} strokeWidth={1.8} />
        <text x={520} y={36} textAnchor="middle" fill="#F8FAFC" fontFamily={titleFontFamily} fontSize={21} fontWeight={800}>
          {spec.outcomeLabel || '排除瓶頸後流量與餘裕恢復穩定'}
        </text>
      </g>
    </svg>
  );
};

const ShieldFilterPreset: React.FC<{
  spec: MetaphorSceneSpec;
  accentColor: string;
  secondaryAccent: string;
  labelFontFamily: string;
  titleFontFamily: string;
  sceneTotalFrames: number;
  language?: ContentLanguage;
}> = ({ spec, accentColor, labelFontFamily, titleFontFamily, sceneTotalFrames, language }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { activeBeat, s0, s1, s2 } = useBeatSprings(frame, fps, sceneTotalFrames);
  const cleanX = interpolate(s2, [0, 1], [180, 990]);
  const noiseX = interpolate(s1, [0, 0.7, 1], [180, 512, 396]);
  const noiseY = interpolate(s1, [0, 0.7, 1], [346, 346, 446]);

  return (
    <svg viewBox="0 0 1200 540" style={{ width: '100%', height: '100%' }}>
      <StageBeatPills
        labels={getPresetStepLabels('shield-filter', language)}
        activeBeat={activeBeat}
        statusColor={s2 > 0.35 ? '#10B981' : accentColor}
        labelFontFamily={labelFontFamily}
      />
      {/* Central shield barrier */}
      <g transform="translate(600, 270)" opacity={s0}>
        <path
          d="M 0 -138 L 104 -94 L 104 20 C 104 90 52 138 0 160 C -52 138 -104 90 -104 20 L -104 -94 Z"
          fill={`${accentColor}22`}
          stroke={accentColor}
          strokeWidth={3.5}
        />
        <path
          d="M 0 -114 L 82 -78 L 82 16 C 82 72 40 112 0 130 C -40 112 -82 72 -82 16 L -82 -78 Z"
          fill="none"
          stroke="#94A3B8"
          strokeOpacity={0.35}
          strokeWidth={1.6}
        />
        <text x={0} y={10} textAnchor="middle" fill="#F8FAFC" fontFamily={titleFontFamily} fontSize={20} fontWeight={800}>
          {(spec.subjectLabel || '濾波防護盾').slice(0, 12)}
        </text>
      </g>
      {/* Clean signal passing through */}
      <g transform={`translate(${cleanX}, 220)`} opacity={s0}>
        <rect x={-78} y={-24} width={156} height={48} rx={24} fill="#10B981" />
        <text x={0} y={6} textAnchor="middle" fill="#030712" fontFamily={labelFontFamily} fontSize={14} fontWeight={900}>
          CLEAN SIGNAL
        </text>
      </g>
      {/* Noise deflected */}
      <g transform={`translate(${noiseX}, ${noiseY})`} opacity={s0}>
        <rect x={-70} y={-22} width={140} height={44} rx={10} fill="#F43F5E" />
        <text x={0} y={6} textAnchor="middle" fill="#FFF1F2" fontFamily={labelFontFamily} fontSize={14} fontWeight={900}>
          EMI / NOISE
        </text>
      </g>
      <g transform="translate(240, 452)" opacity={s2}>
        <rect x={0} y={0} width={720} height={52} rx={12} fill="rgba(16,185,129,0.16)" stroke="#10B981" strokeWidth={1.8} />
        <text x={360} y={33} textAnchor="middle" fill="#D1FAE5" fontFamily={titleFontFamily} fontSize={20} fontWeight={800}>
          {spec.outcomeLabel || '阻擋帶外干擾並完整保留有效訊號'}
        </text>
      </g>
    </svg>
  );
};

/* ============================================================================
 * 3. GENERIC DECLARATIVE SVG MOTION COMPOSER (Custom LLM-authored Metaphors)
 * ============================================================================ */
const PrimitiveVectorGlyph: React.FC<{
  shape: SvgMotionPrimitiveShape;
  color: string;
  width: number;
  height: number;
  unlockLift?: number;
}> = ({ shape, color, width, height, unlockLift = 0 }) => {
  const hw = width / 2;
  const hh = height / 2;
  switch (shape) {
    case 'lock':
      return (
        <g>
          <path
            d={`M -30 ${-hh + 28 - unlockLift} L -30 ${-hh - 8 - unlockLift} A 30 30 0 0 1 30 ${-hh - 8 - unlockLift} L 30 ${-hh + 28 - unlockLift}`}
            fill="none"
            stroke="#CBD5E1"
            strokeWidth={12}
            strokeLinecap="round"
          />
          <rect x={-hw} y={-hh + 24} width={width} height={height - 24} rx={16} fill="#0F172A" stroke={color} strokeWidth={3} />
          <circle cx={0} cy={14} r={12} fill={color} />
          <path d="M -5 18 L 5 18 L 7 34 L -7 34 Z" fill={color} />
        </g>
      );
    case 'key':
      return (
        <g>
          <circle cx={-hw + 26} cy={0} r={24} fill={color} stroke="#FEF3C7" strokeWidth={2.5} />
          <circle cx={-hw + 22} cy={0} r={9} fill="#0F172A" />
          <rect x={-hw + 46} y={-7} width={width - 48} height={14} rx={4} fill={color} />
          <path d={`M ${hw - 36} 7 L ${hw - 36} 22 L ${hw - 24} 22 L ${hw - 24} 14 L ${hw - 12} 14 L ${hw - 12} 22 L ${hw - 2} 22 L ${hw - 2} 7 Z`} fill={color} />
        </g>
      );
    case 'shield':
      return (
        <path
          d={`M 0 ${-hh} L ${hw} ${-hh * 0.55} L ${hw} ${hh * 0.15} C ${hw} ${hh * 0.68} ${hw * 0.5} ${hh * 0.92} 0 ${hh} C ${-hw * 0.5} ${hh * 0.92} ${-hw} ${hh * 0.68} ${-hw} ${hh * 0.15} L ${-hw} ${-hh * 0.55} Z`}
          fill={`${color}22`}
          stroke={color}
          strokeWidth={3}
        />
      );
    case 'envelope':
      return (
        <g>
          <rect x={-hw} y={-hh * 0.72} width={width} height={height * 0.72 * 2} rx={10} fill="#1E293B" stroke={color} strokeWidth={2.8} />
          <path d={`M ${-hw + 4} ${-hh * 0.68} L 0 8 L ${hw - 4} ${-hh * 0.68}`} fill="none" stroke={color} strokeWidth={2.5} />
        </g>
      );
    case 'packet':
      return (
        <g>
          <rect x={-hw} y={-hh * 0.65} width={width} height={height * 1.3 * 0.5} rx={10} fill={`${color}26`} stroke={color} strokeWidth={2.5} />
          <line x1={-hw + 14} y1={-4} x2={hw - 14} y2={-4} stroke={color} strokeWidth={3} />
          <line x1={-hw + 14} y1={10} x2={hw - 34} y2={10} stroke={color} strokeOpacity={0.6} strokeWidth={3} />
        </g>
      );
    case 'gate':
      return (
        <g>
          <rect x={-hw} y={-hh} width={20} height={height} rx={6} fill="#334155" stroke={color} strokeWidth={2} />
          <rect x={-hw + 14} y={-8 - unlockLift} width={width - 14} height={16} rx={6} fill={color} />
        </g>
      );
    case 'pipe':
      return (
        <rect x={-hw} y={-hh * 0.45} width={width} height={height * 0.9} rx={14} fill="rgba(15,23,42,0.85)" stroke={color} strokeWidth={3} />
      );
    case 'chip':
      return (
        <g>
          <rect x={-hw * 0.72} y={-hh * 0.72} width={width * 0.72} height={height * 0.72} rx={10} fill="#0F172A" stroke={color} strokeWidth={3} />
          {[-20, 0, 20].map((off) => (
            <React.Fragment key={off}>
              <line x1={off} y1={-hh} x2={off} y2={-hh * 0.72} stroke={color} strokeWidth={3} />
              <line x1={off} y1={hh * 0.72} x2={off} y2={hh} stroke={color} strokeWidth={3} />
            </React.Fragment>
          ))}
        </g>
      );
    case 'signal-wave':
      return (
        <path
          d={`M ${-hw} 0 Q ${-hw * 0.5} ${-hh} 0 0 T ${hw} 0`}
          fill="none"
          stroke={color}
          strokeWidth={5}
          strokeLinecap="round"
        />
      );
    case 'arrow':
      return (
        <path
          d={`M ${-hw} 0 L ${hw - 16} 0 M ${hw - 26} -14 L ${hw - 8} 0 L ${hw - 26} 14`}
          fill="none"
          stroke={color}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case 'circle':
    case 'node':
      return <circle cx={0} cy={0} r={Math.min(hw, hh)} fill={`${color}22`} stroke={color} strokeWidth={3} />;
    case 'badge':
      return <rect x={-hw} y={-hh * 0.55} width={width} height={height * 0.55 * 2} rx={height * 0.55} fill={`${color}26`} stroke={color} strokeWidth={2.4} />;
    case 'rect':
    default:
      return <rect x={-hw} y={-hh} width={width} height={height} rx={14} fill="rgba(15,23,42,0.85)" stroke={color} strokeWidth={2.8} />;
  }
};

export const SvgMotionComposer: React.FC<{
  spec: SvgMotionSpec;
  accentColor: string;
  titleFontFamily: string;
  sceneTotalFrames: number;
}> = ({ spec, accentColor, titleFontFamily, sceneTotalFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { s0, s1, s2 } = useBeatSprings(frame, fps, sceneTotalFrames);
  const beatSprings = [s0, s1, s2] as const;

  const stageW = spec.stageWidth || DEFAULT_SVG_STAGE_WIDTH;
  const tableau = everydayTableauKind(spec.objects);
  if (tableau) return <EverydayTableau kind={tableau} progress={frame / Math.max(1, sceneTotalFrames - 1)} />;
  const stageH = spec.stageHeight || DEFAULT_SVG_STAGE_HEIGHT;
  const objectById = new Map<string, SvgMotionObject>(spec.objects.map((o) => [o.id, o]));

  const resolveAnchorPoint = (
    movingObj: SvgMotionObject,
    anchorRef?: string
  ): { x: number; y: number } | null => {
    if (!anchorRef) return null;
    const [objId, anchorName = 'center'] = anchorRef.split('.');
    const targetObj = objectById.get(objId);
    if (!targetObj) return null;
    const anchors = { ...getDefaultAnchorsForShape(targetObj.shape), ...(targetObj.anchors || {}) };
    const offset = anchors[anchorName] || { dx: 0, dy: 0 };

    // Avoid direct overlap when moving toward a generic center anchor (except key -> lock.keyhole)
    if (anchorName === 'center' && targetObj.shape !== 'lock') {
      const movingW = movingObj.width || (movingObj.shape === 'key' ? 150 : 124);
      const targetW = targetObj.width || (targetObj.shape === 'key' ? 150 : 124);
      const clearance = Math.round((movingW + targetW) / 2) + 22;
      const dirX = movingObj.x <= targetObj.x ? -1 : 1;
      return {
        x: Math.max(96, Math.min(stageW - 96, targetObj.x + dirX * clearance)),
        y: targetObj.y,
      };
    }

    return {
      x: Math.max(96, Math.min(stageW - 96, targetObj.x + offset.dx)),
      y: Math.max(88, Math.min(stageH - 96, targetObj.y + offset.dy)),
    };
  };

  const renderedObjects = spec.objects.map((obj) => {
    const w = obj.width || (obj.shape === 'key' ? 150 : 124);
    const h = obj.height || (obj.shape === 'key' ? 68 : 124);
    let dx = 0;
    let dy = 0;
    let rotate = 0;
    let scale = interpolate(s0, [0, 1], [0.85, 1]);
    let opacity = s0;
    let color = obj.color || accentColor;
    let unlockLift = 0;
    let isMover = false;

    for (const step of spec.steps.filter((s) => s.target === obj.id)) {
      const p = beatSprings[step.beat] ?? s1;
      if (step.action === 'enter') {
        opacity = p;
        scale = interpolate(p, [0, 1], [0.75, 1]);
      } else if (step.action === 'move-to-anchor') {
        isMover = true;
        const pt = resolveAnchorPoint(obj, step.anchor);
        if (pt) {
          dx += (pt.x - obj.x) * p;
          dy += (pt.y - obj.y) * p;
        }
      } else if (step.action === 'move-by') {
        isMover = true;
        dx += (step.dx || 0) * p;
        dy += (step.dy || 0) * p;
      } else if (step.action === 'rotate') {
        rotate += (step.deg || 0) * p;
      } else if (step.action === 'scale') {
        scale *= interpolate(p, [0, 1], [1, step.scale || 1.15]);
      } else if (step.action === 'pulse') {
        scale *= 1 + Math.sin(p * Math.PI) * 0.14;
      } else if (step.action === 'unlock-lift') {
        unlockLift += 34 * p;
      } else if (step.action === 'color-shift' && step.toColor && p > 0.45) {
        color = step.toColor;
      }
    }

    return {
      obj,
      w,
      h,
      x: obj.x + dx,
      y: obj.y + dy,
      rotate,
      scale,
      opacity,
      color,
      unlockLift,
      isMover,
    };
  });

  return (
    <svg viewBox={`0 0 ${stageW} ${stageH}`} style={{ width: '100%', height: '100%' }}>
      {/* Layer 1: Vector glyphs */}
      {renderedObjects.map(({ obj, w, h, x, y, rotate, scale, opacity, color, unlockLift }) => (
        <g
          key={obj.id}
          transform={`translate(${x}, ${y}) rotate(${rotate}) scale(${scale})`}
          opacity={opacity}
        >
          <PrimitiveVectorGlyph shape={obj.shape} color={color} width={w} height={h} unlockLift={unlockLift} />
        </g>
      ))}

      {/* Layer 2: Pill-framed labels rendered on top; movers place label above shape to avoid colliding with target labels */}
      {renderedObjects.map(({ obj, h, x, y, opacity, color, isMover }) => {
        if (!obj.label) return null;
        const cleanLabel = obj.label.slice(0, 18);
        const pillWidth = Math.max(108, Math.min(300, cleanLabel.length * 22 + 34));
        const pillHeight = 38;
        const labelOffsetY = isMover ? -(h / 2 + 34) : h / 2 + 34;
        const clampedLabelY = Math.max(30, Math.min(stageH - 26, y + labelOffsetY));
        const clampedLabelX = Math.max(pillWidth / 2 + 12, Math.min(stageW - pillWidth / 2 - 12, x));

        return (
          <g key={`${obj.id}-label`} transform={`translate(${clampedLabelX}, ${clampedLabelY})`} opacity={opacity}>
            <rect
              x={-pillWidth / 2}
              y={-pillHeight / 2}
              width={pillWidth}
              height={pillHeight}
              rx={10}
              fill="rgba(2, 6, 23, 0.9)"
              stroke={color}
              strokeOpacity={0.7}
              strokeWidth={1.6}
            />
            <text
              x={0}
              y={8}
              textAnchor="middle"
              fill="#F8FAFC"
              fontFamily={titleFontFamily}
              fontSize={22}
              fontWeight={800}
            >
              {cleanLabel}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

/* ============================================================================
 * 4. UNIFIED METAPHOR STAGE WRAPPER (Full-height graphic, zero redundant text bar)
 * ============================================================================ */
export const MetaphorStage: React.FC<MetaphorStageProps> = ({
  spec: rawSpec,
  script,
  title,
  keyPoints,
  accentColor,
  secondaryAccent = '#0EA5E9',
  panelSurface = 'rgba(7, 16, 30, 0.78)',
  panelBorder = 'rgba(56, 189, 248, 0.32)',
  labelFontFamily = 'JetBrains Mono, Consolas, monospace',
  titleFontFamily = 'Inter, "Noto Sans TC", system-ui, sans-serif',
  sceneTotalFrames,
  language,
}) => {
  // Render-time semantic alignment guard: guarantees graphics and labels match the scene's script
  const spec = script ? alignMetaphorWithScript(rawSpec, script, title, keyPoints) : rawSpec;

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        marginTop: 6,
        marginBottom: 6,
      }}
    >
      <div
        style={{
          flex: 1,
          position: 'relative',
          backgroundColor: panelSurface,
          border: `1px solid ${panelBorder}`,
          borderRadius: 16,
          overflow: 'hidden',
          boxShadow: '0 22px 54px rgba(2, 6, 23, 0.45)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '10px 16px',
        }}
      >
        {spec.mode === 'custom' && spec.svgMotionSpec ? (
          <SvgMotionComposer
            spec={spec.svgMotionSpec}
            accentColor={accentColor}
            titleFontFamily={titleFontFamily}
            sceneTotalFrames={sceneTotalFrames}
          />
        ) : spec.preset === 'key-derivation' ? (
          <KeyDerivationPreset
            spec={spec}
            accentColor={accentColor}
            secondaryAccent={secondaryAccent}
            labelFontFamily={labelFontFamily}
            titleFontFamily={titleFontFamily}
            sceneTotalFrames={sceneTotalFrames}
            language={language}
          />
        ) : spec.preset === 'highway-lanes' ? (
          <HighwayLanesPreset
            spec={spec}
            accentColor={accentColor}
            secondaryAccent={secondaryAccent}
            labelFontFamily={labelFontFamily}
            titleFontFamily={titleFontFamily}
            sceneTotalFrames={sceneTotalFrames}
            language={language}
          />
        ) : spec.preset === 'envelope-handshake' ? (
          <EnvelopeHandshakePreset
            spec={spec}
            accentColor={accentColor}
            secondaryAccent={secondaryAccent}
            labelFontFamily={labelFontFamily}
            titleFontFamily={titleFontFamily}
            sceneTotalFrames={sceneTotalFrames}
            language={language}
          />
        ) : spec.preset === 'traffic-gate' ? (
          <TrafficGatePreset
            spec={spec}
            accentColor={accentColor}
            secondaryAccent={secondaryAccent}
            labelFontFamily={labelFontFamily}
            titleFontFamily={titleFontFamily}
            sceneTotalFrames={sceneTotalFrames}
            language={language}
          />
        ) : spec.preset === 'water-pipe-pressure' ? (
          <WaterPipePressurePreset
            spec={spec}
            accentColor={accentColor}
            secondaryAccent={secondaryAccent}
            labelFontFamily={labelFontFamily}
            titleFontFamily={titleFontFamily}
            sceneTotalFrames={sceneTotalFrames}
            language={language}
          />
        ) : spec.preset === 'shield-filter' ? (
          <ShieldFilterPreset
            spec={spec}
            accentColor={accentColor}
            secondaryAccent={secondaryAccent}
            labelFontFamily={labelFontFamily}
            titleFontFamily={titleFontFamily}
            sceneTotalFrames={sceneTotalFrames}
            language={language}
          />
        ) : (
          <LockAndKeyPreset
            spec={spec}
            accentColor={accentColor}
            secondaryAccent={secondaryAccent}
            labelFontFamily={labelFontFamily}
            titleFontFamily={titleFontFamily}
            sceneTotalFrames={sceneTotalFrames}
          />
        )}
      </div>
    </div>
  );
};
