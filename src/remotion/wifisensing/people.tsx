/**
 * Shaded vector people for the Wi-Fi + Vision explainer.
 * Light comes from the upper-left; a cyan rim light on the right ties the figures into the blue scene.
 * All components draw in local units; place them with an SVG transform. Include <PeopleDefs/> once per <svg>.
 */
import React from 'react';

export const PeopleDefs: React.FC = () => (
  <defs>
    <radialGradient id="pp-skin" cx="0.38" cy="0.34" r="0.78">
      <stop offset="0" stopColor="#fbe0ca" />
      <stop offset="0.55" stopColor="#ecbb97" />
      <stop offset="1" stopColor="#c4845f" />
    </radialGradient>
    <linearGradient id="pp-skinShade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="rgba(0,0,0,0)" />
      <stop offset="0.55" stopColor="rgba(0,0,0,0)" />
      <stop offset="1" stopColor="rgba(105,45,25,0.38)" />
    </linearGradient>
    <linearGradient id="pp-neck" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#a96a4a" />
      <stop offset="0.5" stopColor="#d9a17c" />
      <stop offset="1" stopColor="#e6b08b" />
    </linearGradient>
    <linearGradient id="pp-hair" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#5a3e2e" />
      <stop offset="0.5" stopColor="#2e1e15" />
      <stop offset="1" stopColor="#160d08" />
    </linearGradient>
    <radialGradient id="pp-iris" cx="0.42" cy="0.4" r="0.62">
      <stop offset="0" stopColor="#9a6a3e" />
      <stop offset="0.7" stopColor="#5a3a20" />
      <stop offset="1" stopColor="#24150a" />
    </radialGradient>
    <linearGradient id="pp-jacket" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#4a6ab0" />
      <stop offset="0.45" stopColor="#2f4b8c" />
      <stop offset="1" stopColor="#182851" />
    </linearGradient>
    <linearGradient id="pp-jacketDark" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#2f4b8c" />
      <stop offset="1" stopColor="#14214a" />
    </linearGradient>
    <linearGradient id="pp-hoodie" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#b8c0d4" />
      <stop offset="0.5" stopColor="#8d97b3" />
      <stop offset="1" stopColor="#5d6683" />
    </linearGradient>
    <linearGradient id="pp-shirt" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#ffffff" />
      <stop offset="1" stopColor="#c3cde4" />
    </linearGradient>
    <linearGradient id="pp-pants" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#454b66" />
      <stop offset="0.5" stopColor="#2c3149" />
      <stop offset="1" stopColor="#191d2e" />
    </linearGradient>
    <linearGradient id="pp-lip" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#c8746b" />
      <stop offset="1" stopColor="#a4524c" />
    </linearGradient>
    <linearGradient id="pp-rim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0.72" stopColor="rgba(46,230,255,0)" />
      <stop offset="1" stopColor="rgba(46,230,255,0.85)" />
    </linearGradient>
    <linearGradient id="pp-shoe" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#f4f6fb" />
      <stop offset="1" stopColor="#b9c2d6" />
    </linearGradient>
    <clipPath id="pp-eyeL">
      <path d="M -44 -30 Q -27 -43 -10 -30 Q -27 -20 -44 -30 Z" />
    </clipPath>
    <clipPath id="pp-eyeR">
      <path d="M 44 -30 Q 27 -43 10 -30 Q 27 -20 44 -30 Z" />
    </clipPath>
    <filter id="pp-blur3" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="3" />
    </filter>
    <filter id="pp-blur8" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="8" />
    </filter>
  </defs>
);

/* ---------- front-facing head (local origin = centre of the face, chin at y≈60) ---------- */
const HEAD = 'M 0 -128 C 58 -128 68 -78 66 -32 C 64 18 38 56 0 60 C -38 56 -64 18 -66 -32 C -68 -78 -58 -128 0 -128 Z';
const HAIR_FRONT =
  'M -71 -34 C -80 -102 -44 -148 6 -146 C 58 -144 84 -104 71 -34 C 68 -60 62 -80 48 -94 C 30 -78 -4 -74 -30 -90 C -46 -80 -60 -64 -66 -48 Z';

const Eye: React.FC<{side: 1 | -1; blink: number}> = ({side, blink}) => {
  const cx = 27 * side;
  return (
    <g>
      <g transform={`translate(0 ${-30}) scale(1 ${1 - blink * 0.9}) translate(0 30)`}>
        <path
          d={`M ${44 * side} -30 Q ${cx} -43 ${10 * side} -30 Q ${cx} -20 ${44 * side} -30 Z`}
          fill="#fbf7f2"
        />
        <g clipPath={`url(#${side === -1 ? 'pp-eyeL' : 'pp-eyeR'})`}>
          <circle cx={cx} cy={-30} r={7.8} fill="url(#pp-iris)" />
          <circle cx={cx} cy={-30} r={3.6} fill="#0a0605" />
          <circle cx={cx + 2.6} cy={-32.6} r={2.1} fill="#fff" />
          <rect x={cx - 20} y={-44} width={40} height={6} fill="rgba(80,40,25,0.25)" />
        </g>
      </g>
      {/* upper lid + lashes, crease, lower lid */}
      <path d={`M ${45 * side} -29 Q ${cx} -45 ${9 * side} -31`} stroke="#2e1a10" strokeWidth={2.8} fill="none" strokeLinecap="round" />
      <path d={`M ${45 * side} -29 l ${4 * side} -3`} stroke="#2e1a10" strokeWidth={2.4} strokeLinecap="round" />
      <path d={`M ${42 * side} -37 Q ${cx} -48 ${12 * side} -38`} stroke="rgba(120,60,40,0.38)" strokeWidth={1.6} fill="none" />
      <path d={`M ${41 * side} -27 Q ${cx} -19 ${13 * side} -28`} stroke="rgba(120,60,40,0.3)" strokeWidth={1.3} fill="none" />
    </g>
  );
};

export const FaceFront: React.FC<{blink?: number}> = ({blink = 0}) => (
  <g>
    {/* ears */}
    {[-1, 1].map((s) => (
      <g key={s}>
        <ellipse cx={64 * s} cy={-28} rx={12} ry={22} fill={s < 0 ? '#e2a883' : '#c98b66'} />
        <path d={`M ${66 * s} -40 Q ${72 * s} -28 ${66 * s} -14`} stroke="rgba(120,55,35,0.5)" strokeWidth={3} fill="none" />
      </g>
    ))}
    <path d={HEAD} fill="url(#pp-skin)" />
    <path d={HEAD} fill="url(#pp-skinShade)" />
    {/* cheeks, jaw and temple modelling */}
    <ellipse cx={-40} cy={6} rx={14} ry={9} fill="#e58f7c" opacity={0.22} filter="url(#pp-blur3)" />
    <ellipse cx={40} cy={6} rx={14} ry={9} fill="#d9806e" opacity={0.2} filter="url(#pp-blur3)" />
    <path d="M -50 22 Q -30 58 0 60 Q 30 58 50 22 Q 30 50 0 52 Q -30 50 -50 22 Z" fill="rgba(110,50,30,0.18)" filter="url(#pp-blur3)" />
    {/* brows */}
    <path d="M -48 -48 Q -32 -60 -12 -56" stroke="#2a1a12" strokeWidth={6.5} fill="none" strokeLinecap="round" />
    <path d="M 48 -48 Q 32 -60 12 -56" stroke="#2a1a12" strokeWidth={6.5} fill="none" strokeLinecap="round" />
    <Eye side={-1} blink={blink} />
    <Eye side={1} blink={blink} />
    {/* nose */}
    <path d="M 5 -28 Q 9 -4 13 7" stroke="rgba(130,60,38,0.4)" strokeWidth={3.5} fill="none" strokeLinecap="round" filter="url(#pp-blur3)" />
    <ellipse cx={-2} cy={-2} rx={4} ry={12} fill="rgba(255,255,255,0.16)" />
    <path d="M -15 8 Q -9 17 0 14 Q 9 17 15 8" stroke="rgba(130,60,38,0.6)" strokeWidth={2.6} fill="none" strokeLinecap="round" />
    <ellipse cx={-7} cy={11.5} rx={3.6} ry={2} fill="rgba(80,35,22,0.65)" />
    <ellipse cx={7} cy={11.5} rx={3.6} ry={2} fill="rgba(80,35,22,0.65)" />
    <ellipse cx={0} cy={5} rx={5.5} ry={4} fill="rgba(255,255,255,0.2)" />
    {/* mouth */}
    <path d="M -22 31 Q -11 24 0 28 Q 11 24 22 31 Q 11 32 0 32 Q -11 32 -22 31 Z" fill="url(#pp-lip)" />
    <path d="M -19 32 Q 0 45 19 32 Q 0 35 -19 32 Z" fill="#c97a70" />
    <path d="M -23 31 Q 0 34 23 31" stroke="#7a3732" strokeWidth={1.6} fill="none" strokeLinecap="round" />
    <ellipse cx={0} cy={37} rx={7} ry={2.2} fill="rgba(255,255,255,0.28)" />
    <path d="M -26 29 q -3 2 -2 5 M 26 29 q 3 2 2 5" stroke="rgba(120,55,35,0.35)" strokeWidth={1.4} fill="none" />
    {/* hair */}
    <path d={HAIR_FRONT} fill="url(#pp-hair)" />
    <path d="M -42 -118 C -12 -138 28 -136 52 -112" stroke="rgba(255,235,210,0.18)" strokeWidth={7} fill="none" strokeLinecap="round" />
    <path d="M -24 -98 C -6 -112 20 -112 36 -100" stroke="rgba(255,235,210,0.12)" strokeWidth={4} fill="none" strokeLinecap="round" />
    {/* rim light */}
    <path d={HEAD} fill="none" stroke="url(#pp-rim)" strokeWidth={4} />
  </g>
);

/** Back of the head: hair, ears, no face. */
export const FaceBack: React.FC = () => (
  <g>
    {[-1, 1].map((s) => (
      <ellipse key={s} cx={64 * s} cy={-28} rx={12} ry={22} fill={s < 0 ? '#e2a883' : '#c98b66'} />
    ))}
    <path d={HEAD} fill="url(#pp-hair)" />
    <path d="M -40 -110 C -10 -130 30 -128 52 -104" stroke="rgba(255,235,210,0.16)" strokeWidth={7} fill="none" strokeLinecap="round" />
    <path d="M -50 10 Q 0 40 50 10 Q 40 50 0 58 Q -40 50 -50 10 Z" fill="#2a1a12" opacity={0.6} />
    <path d={HEAD} fill="none" stroke="url(#pp-rim)" strokeWidth={4} />
  </g>
);

/* ---------- head-and-shoulders bust (used in the camera view) ---------- */
const Shoulders: React.FC = () => (
  <g>
    <path d="M -24 28 L -27 88 Q 0 104 27 88 L 24 28 Z" fill="url(#pp-neck)" />
    <path d="M -156 200 C -150 112 -104 86 -46 74 L 46 74 C 104 86 150 112 156 200 Z" fill="url(#pp-jacket)" />
    <path d="M -38 74 L 0 142 L 38 74 Q 0 92 -38 74 Z" fill="url(#pp-shirt)" />
    <path d="M -46 74 L -8 152 L -30 200 L -78 92 Z" fill="#243a72" />
    <path d="M 46 74 L 8 152 L 30 200 L 78 92 Z" fill="#162650" />
    <path d="M -156 200 C -150 112 -104 86 -46 74" stroke="rgba(255,255,255,0.12)" strokeWidth={3} fill="none" />
    <path d="M 156 200 C 150 112 104 86 46 74" stroke="rgba(46,230,255,0.6)" strokeWidth={3} fill="none" />
  </g>
);

export const Bust: React.FC<{blink?: number; back?: boolean}> = ({blink = 0, back}) => (
  <g>
    <Shoulders />
    {back ? <FaceBack /> : <FaceFront blink={blink} />}
  </g>
);

/** Approximate 68-point style landmarks on FaceFront, grouped for staged reveal. */
export const LANDMARKS = {
  eyes: [
    [-44, -30], [-36, -37], [-22, -38], [-10, -30], [-22, -24], [-36, -24],
    [44, -30], [36, -37], [22, -38], [10, -30], [22, -24], [36, -24],
    [-46, -51], [-37, -57], [-28, -58], [-19, -56], [-12, -53],
    [46, -51], [37, -57], [28, -58], [19, -56], [12, -53],
  ],
  nose: [[0, -28], [0, -18], [0, -8], [0, 2], [-14, 9], [-7, 13], [0, 15], [7, 13], [14, 9]],
  mouth: [
    [-22, 31], [-14, 26], [-6, 27], [0, 28], [6, 27], [14, 26], [22, 31],
    [14, 37], [6, 40], [0, 41], [-6, 40], [-14, 37],
  ],
  jaw: [
    [-65, -28], [-63, -8], [-59, 12], [-51, 30], [-39, 45], [-22, 55], [0, 60],
    [22, 55], [39, 45], [51, 30], [59, 12], [63, -8], [65, -28],
  ],
} as const;

/* ---------- full-body, front-facing (feet at y=726, head top ≈ -146) ---------- */
export const PersonFront: React.FC<{swing?: number; blink?: number; glow?: number}> = ({swing = 0, blink = 0, glow = 0}) => (
  <g>
    <ellipse cx={0} cy={728} rx={150} ry={22} fill="rgba(0,0,15,0.5)" filter="url(#pp-blur8)" />
    {/* legs */}
    <path d="M -108 380 L -98 700 L -24 700 L -6 430 L 6 430 L 24 700 L 98 700 L 108 380 Z" fill="url(#pp-pants)" />
    <path d="M -60 420 L -58 698 M 60 420 L 58 698" stroke="rgba(255,255,255,0.06)" strokeWidth={4} />
    {[-1, 1].map((s) => (
      <g key={s}>
        <path
          d={`M ${-100 * s} 698 L ${-18 * s} 698 Q ${-8 * s} 720 ${-22 * s} 728 L ${-114 * s} 728 Q ${-122 * s} 712 ${-100 * s} 698 Z`}
          fill="url(#pp-shoe)"
        />
        <path d={`M ${-114 * s} 724 L ${-22 * s} 724`} stroke="#8f9ab3" strokeWidth={4} />
      </g>
    ))}
    {/* arms (behind torso edges) */}
    <g transform={`rotate(${swing * 10} -120 120)`}>
      <path d="M -128 112 C -152 170 -158 260 -152 362 L -120 364 C -118 280 -114 200 -104 150 Z" fill="url(#pp-jacketDark)" />
      <ellipse cx={-137} cy={382} rx={17} ry={24} fill="url(#pp-skin)" />
    </g>
    <g transform={`rotate(${-swing * 10} 120 120)`}>
      <path d="M 128 112 C 152 170 158 260 152 362 L 120 364 C 118 280 114 200 104 150 Z" fill="#14214a" />
      <ellipse cx={137} cy={382} rx={17} ry={24} fill="#c98b66" />
      <path d="M 152 362 C 158 260 152 170 128 112" stroke="rgba(46,230,255,0.55)" strokeWidth={3} fill="none" />
    </g>
    {/* torso */}
    <path d="M -24 28 L -27 88 Q 0 104 27 88 L 24 28 Z" fill="url(#pp-neck)" />
    <path d="M -46 74 C -100 82 -126 98 -132 142 L -122 390 Q 0 404 122 390 L 132 142 C 126 98 100 82 46 74 Z" fill="url(#pp-jacket)" />
    <path d="M -38 74 L 0 142 L 38 74 Q 0 92 -38 74 Z" fill="url(#pp-shirt)" />
    <path d="M 0 142 L 0 396" stroke="#14214a" strokeWidth={4} />
    <path d="M -46 74 L -8 152 L -30 210 L -80 94 Z" fill="#243a72" />
    <path d="M 46 74 L 8 152 L 30 210 L 80 94 Z" fill="#162650" />
    <path d="M -110 300 L -40 304 M 110 300 L 40 304" stroke="rgba(0,0,20,0.35)" strokeWidth={4} />
    <path d="M 132 142 L 122 390" stroke="rgba(46,230,255,0.55)" strokeWidth={3} />
    {glow > 0 && (
      <path
        d="M -46 74 C -100 82 -126 98 -132 142 L -122 390 Q 0 404 122 390 L 132 142 C 126 98 100 82 46 74 Z"
        fill="rgba(46,160,255,0.35)"
        opacity={glow}
      />
    )}
    <FaceFront blink={blink} />
  </g>
);

/* ---------- small isometric-scene figure (feet at origin, ≈205px tall) ---------- */
export const IsoFigure: React.FC<{
  walking: boolean;
  phase: number;
  outfit: 'hoodie' | 'jacket';
  facing: 'side' | 'back';
  badge?: boolean;
}> = ({walking, phase, outfit, facing, badge}) => {
  const sw = walking ? Math.sin(phase) : 0;
  const bob = walking ? Math.abs(Math.cos(phase)) * 4 : 0;
  const top = outfit === 'hoodie' ? 'url(#pp-hoodie)' : 'url(#pp-jacket)';
  const sleeve = outfit === 'hoodie' ? '#7d87a3' : '#203466';
  return (
    <g>
      <ellipse cx={0} cy={0} rx={36} ry={13} fill="rgba(0,0,10,0.5)" filter="url(#pp-blur3)" />
      <g transform={`translate(0 ${-bob})`}>
        {/* legs + shoes */}
        <g transform={`rotate(${sw * 18} 0 -92)`}>
          <path d="M -14 -94 L -13 -6 L -1 -6 L 0 -94 Z" fill="url(#pp-pants)" />
          <path d="M -15 -8 L 2 -8 Q 8 -2 4 1 L -15 1 Z" fill="url(#pp-shoe)" />
        </g>
        <g transform={`rotate(${-sw * 18} 0 -92)`}>
          <path d="M 0 -94 L 1 -6 L 13 -6 L 14 -94 Z" fill="#232840" />
          <path d="M -1 -8 L 16 -8 Q 22 -2 18 1 L -1 1 Z" fill="#c9d1e3" />
        </g>
        {/* back arm */}
        <g transform={`rotate(${-sw * 22} -24 -160)`}>
          <path d="M -30 -164 L -34 -100 L -24 -98 L -20 -160 Z" fill={sleeve} />
          <circle cx={-29} cy={-95} r={6} fill="#c98b66" />
        </g>
        {/* torso */}
        <path d="M -25 -172 Q -31 -168 -31 -150 L -28 -92 Q 0 -86 28 -92 L 31 -150 Q 31 -168 25 -172 Q 0 -178 -25 -172 Z" fill={top} />
        <path d="M 31 -150 L 28 -92" stroke="rgba(46,230,255,0.6)" strokeWidth={2} />
        {outfit === 'jacket' && facing !== 'back' && <path d="M -10 -174 L 0 -150 L 10 -174 Z" fill="url(#pp-shirt)" />}
        {outfit === 'hoodie' && <path d="M -16 -174 Q 0 -160 16 -174" stroke="#6b7491" strokeWidth={5} fill="none" />}
        {badge && facing !== 'back' && (
          <g>
            <path d="M -6 -172 L -2 -140 M 6 -172 L 2 -140" stroke={'#2EE6FF'} strokeWidth={1.5} />
            <rect x={-8} y={-142} width={16} height={21} rx={2} fill="#fff" />
            <rect x={-5} y={-138} width={10} height={4} fill="#2EE6FF" />
          </g>
        )}
        {/* front arm */}
        <g transform={`rotate(${sw * 22} 24 -160)`}>
          <path d="M 22 -164 L 28 -100 L 37 -102 L 32 -164 Z" fill={sleeve} />
          <circle cx={33} cy={-96} r={6} fill="url(#pp-skin)" />
        </g>
        {/* neck + head */}
        <path d="M -7 -184 L -7 -170 L 7 -170 L 7 -184 Z" fill="url(#pp-neck)" />
        <g transform="translate(0 -198) scale(0.31)">
          {facing === 'back' ? (
            <FaceBack />
          ) : (
            <g>
              {/* three-quarter profile: features shifted toward the walking direction */}
              <ellipse cx={-30} cy={-28} rx={13} ry={23} fill="#d79a74" />
              <path d={HEAD} fill="url(#pp-skin)" />
              <path d={HEAD} fill="url(#pp-skinShade)" />
              <path d="M 4 -52 Q 22 -62 46 -54" stroke="#2a1a12" strokeWidth={7} fill="none" strokeLinecap="round" />
              <ellipse cx={28} cy={-30} rx={9} ry={7} fill="#fbf7f2" />
              <circle cx={32} cy={-30} r={5.5} fill="#2e1b0f" />
              <path d="M 52 -26 Q 72 4 58 12 Q 50 14 46 8" fill="#e3a782" stroke="rgba(130,60,38,0.55)" strokeWidth={3} />
              <path d="M 20 32 Q 36 36 48 28" stroke="#9a4b44" strokeWidth={5} fill="none" strokeLinecap="round" />
              <path d="M -71 -34 C -80 -102 -44 -148 6 -146 C 58 -144 84 -104 71 -50 C 60 -84 30 -98 0 -96 C -30 -90 -40 -60 -44 -20 C -52 -10 -66 -16 -71 -34 Z" fill="url(#pp-hair)" />
              <path d={HEAD} fill="none" stroke="url(#pp-rim)" strokeWidth={5} />
            </g>
          )}
        </g>
      </g>
    </g>
  );
};
