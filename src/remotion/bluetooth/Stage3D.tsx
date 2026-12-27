import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import {Color} from 'three';
import {Easing, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {LibraryModel, preloadLibrary} from '../stage3d/LibraryModel';
import {MODEL_LIBRARY, type ModelName, type Vec3} from '../stage3d/modelLibrary';
import {StudioCanvas} from '../stage3d/StudioCanvas';
import {useBtTheme} from './theme';

export type DeviceKind = ModelName;
type Placement = {kind: DeviceKind; pos: Vec3; rot?: Vec3; size: number};
type LinkMode = 'stream' | 'burst' | 'broadcast';
type Link = {from: number; to?: number; mode: LinkMode; tech: 'classic' | 'le'; period?: number};
export type StagePreset = {devices: Placement[]; links: Link[]; camera?: Vec3; lookAt?: Vec3};

// Rotations are relative to "upright and facing the camera"; `TILT` leans the top of a device back.
const TILT = (x: number, y = 0): Vec3 => [-x, y, 0];

export const STAGE_PRESETS = {
  hero: {
    camera: [0, 1.9, 7.6],
    lookAt: [0, 0.75, 0],
    devices: [
      {kind: 'phone', pos: [0, 0.1, 0], rot: TILT(0.15), size: 1.35},
      {kind: 'earbuds', pos: [-2.6, -0.3, 0.4], rot: [0.2, 0.5, 0], size: 1.05},
      {kind: 'speaker', pos: [-4.4, -0.15, -0.8], rot: [0, 0.3, 0], size: 1.3},
      {kind: 'watch', pos: [2.5, -0.2, 0.4], rot: TILT(0.35, -0.3), size: 0.85},
      {kind: 'sensor', pos: [4.3, -0.45, -0.4], rot: TILT(0.6, -0.4), size: 0.75},
    ],
    links: [
      {from: 0, to: 1, mode: 'stream', tech: 'classic'},
      {from: 0, to: 2, mode: 'stream', tech: 'classic'},
      {from: 3, to: 0, mode: 'burst', tech: 'le', period: 40},
      {from: 4, mode: 'broadcast', tech: 'le'},
    ],
  },
  classicPair: {
    devices: [
      {kind: 'phone', pos: [-0.9, 0.2, 0], rot: TILT(0.2, 0.35), size: 1.45},
      {kind: 'earbuds', pos: [1.0, -0.35, 0.3], rot: [0.25, -0.5, 0], size: 1.0},
    ],
    links: [{from: 0, to: 1, mode: 'stream', tech: 'classic'}],
  },
  lePair: {
    devices: [
      {kind: 'phone', pos: [-0.9, 0.2, 0], rot: TILT(0.2, 0.35), size: 1.45},
      {kind: 'sensor', pos: [1.0, -0.3, 0.3], rot: TILT(0.6, -0.4), size: 0.85},
    ],
    links: [{from: 1, to: 0, mode: 'burst', tech: 'le', period: 30}],
  },
  dual: {
    devices: [
      {kind: 'phone', pos: [0, 0.35, -0.2], rot: TILT(0.18), size: 1.4},
      {kind: 'earbuds', pos: [-1.25, -0.6, 0.5], rot: [0.25, 0.6, 0], size: 0.9},
      {kind: 'watch', pos: [1.25, -0.55, 0.5], rot: TILT(0.35, -0.4), size: 0.75},
    ],
    links: [
      {from: 0, to: 1, mode: 'stream', tech: 'classic'},
      {from: 2, to: 0, mode: 'burst', tech: 'le', period: 36},
    ],
  },
  chip: {
    camera: [0, 2.6, 5.2],
    devices: [{kind: 'chip', pos: [0, 0, 0], rot: [0.5 - Math.PI / 2, 0.4, 0], size: 2.3}],
    links: [],
  },
  broadcast: {
    devices: [
      {kind: 'sensor', pos: [0, -0.1, 0], rot: TILT(0.5), size: 0.95},
      {kind: 'phone', pos: [-1.35, 0.55, -0.9], rot: TILT(0.1, 0.5), size: 0.95},
      {kind: 'phone', pos: [1.35, 0.55, -0.9], rot: TILT(0.1, -0.5), size: 0.95},
    ],
    links: [{from: 0, mode: 'broadcast', tech: 'le'}],
  },
  piconet: {
    camera: [0, 3.2, 6.2],
    devices: [
      {kind: 'phone', pos: [0, 0.2, 0], rot: TILT(0.35), size: 1.0},
      {kind: 'earbuds', pos: [-1.55, -0.2, 0.2], rot: [0.2, 0.5, 0], size: 0.6},
      {kind: 'watch', pos: [1.55, -0.2, 0.2], rot: TILT(0.4, -0.4), size: 0.5},
      {kind: 'speaker', pos: [-1.0, -0.2, -1.3], rot: [0, 0.3, 0], size: 0.7},
      {kind: 'sensor', pos: [1.0, -0.3, -1.3], rot: TILT(0.7), size: 0.5},
      {kind: 'laptop', pos: [0, 0, -1.8], size: 0.9},
      {kind: 'sensor', pos: [-0.9, -0.3, 1.2], rot: TILT(0.7), size: 0.5},
      {kind: 'watch', pos: [0.9, -0.3, 1.2], rot: TILT(0.6), size: 0.45},
    ],
    links: [
      {from: 0, to: 1, mode: 'stream', tech: 'classic'},
      {from: 0, to: 2, mode: 'burst', tech: 'le', period: 34},
      {from: 0, to: 3, mode: 'stream', tech: 'classic'},
      {from: 4, to: 0, mode: 'burst', tech: 'le', period: 46},
      {from: 0, to: 5, mode: 'stream', tech: 'classic'},
      {from: 6, to: 0, mode: 'burst', tech: 'le', period: 52},
      {from: 7, to: 0, mode: 'burst', tech: 'le', period: 40},
    ],
  },
  mesh: {
    camera: [0, 3.4, 5.6],
    devices: [
      {kind: 'sensor', pos: [-1.5, -0.2, -1], rot: TILT(0.9), size: 0.55},
      {kind: 'sensor', pos: [0, -0.2, -1.4], rot: TILT(0.9), size: 0.55},
      {kind: 'sensor', pos: [1.5, -0.2, -1], rot: TILT(0.9), size: 0.55},
      {kind: 'sensor', pos: [-0.8, -0.2, 0.3], rot: TILT(0.9), size: 0.55},
      {kind: 'sensor', pos: [0.8, -0.2, 0.3], rot: TILT(0.9), size: 0.55},
      {kind: 'phone', pos: [0, 0.1, 1.4], rot: TILT(0.4), size: 0.8},
    ],
    links: [
      {from: 5, to: 3, mode: 'burst', tech: 'le', period: 48},
      {from: 3, to: 0, mode: 'burst', tech: 'le', period: 48},
      {from: 3, to: 1, mode: 'burst', tech: 'le', period: 48},
      {from: 4, to: 2, mode: 'burst', tech: 'le', period: 48},
      {from: 5, to: 4, mode: 'burst', tech: 'le', period: 48},
    ],
  },
  audio: {
    devices: [
      {kind: 'phone', pos: [-1.2, 0.25, 0], rot: TILT(0.2, 0.4), size: 1.3},
      {kind: 'earbuds', pos: [0.7, -0.4, 0.5], rot: [0.25, -0.4, 0], size: 0.85},
      {kind: 'speaker', pos: [1.6, -0.1, -0.9], rot: [0, -0.2, 0], size: 1.0},
    ],
    links: [
      {from: 0, to: 1, mode: 'stream', tech: 'le'},
      {from: 2, mode: 'broadcast', tech: 'le'},
    ],
  },
  battery: {
    camera: [0, 1.8, 5.4],
    devices: [
      {kind: 'sensor', pos: [-0.85, -0.05, 0.2], rot: [0.9 - Math.PI / 2, 0.3, 0], size: 1.25},
      {kind: 'earbuds', pos: [1.0, -0.4, 0], rot: [0.2, -0.5, 0], size: 1.0},
    ],
    links: [
      {from: 0, mode: 'broadcast', tech: 'le'},
    ],
  },
  laptop: {
    devices: [
      {kind: 'laptop', pos: [-0.55, 0, -0.3], rot: [0, 0.35, 0], size: 2.0},
      {kind: 'phone', pos: [1.35, 0.1, 0.4], rot: TILT(0.2, -0.4), size: 1.1},
    ],
    links: [{from: 1, to: 0, mode: 'burst', tech: 'le', period: 32}],
  },
  coexist: {
    devices: [
      {kind: 'laptop', pos: [-1.1, 0, -0.5], rot: [0, 0.4, 0], size: 1.6},
      {kind: 'phone', pos: [0.7, 0.2, 0.2], rot: TILT(0.2, -0.3), size: 1.1},
      {kind: 'earbuds', pos: [1.75, -0.45, 0.6], rot: [0.2, -0.5, 0], size: 0.7},
    ],
    links: [
      {from: 1, to: 2, mode: 'stream', tech: 'classic'},
      {from: 0, mode: 'broadcast', tech: 'classic'},
    ],
  },
} satisfies Record<string, StagePreset>;

export type StagePresetName = keyof typeof STAGE_PRESETS;

const Model: React.FC<{placement: Placement; index: number}> = ({placement, index}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const grounded = MODEL_LIBRARY[placement.kind].anchor === 'floor';
  const enter = spring({frame: frame - index * 4, fps, config: {damping: 18, stiffness: 120}});
  // Hovering devices bob and rise into place; grounded ones only grow.
  const bob = grounded ? 0 : Math.sin((frame / fps) * 1.2 + index * 1.7) * 0.035 - (1 - enter) * 0.6;
  const [rx, ry, rz] = placement.rot ?? [0, 0, 0];
  const sway = Math.sin((frame / fps) * 0.5 + index) * 0.08;
  return (
    <group position={[placement.pos[0], 0, placement.pos[2]]}>
      <group rotation={[0, sway, 0]}>
        <LibraryModel
          name={placement.kind}
          size={placement.size}
          position={[0, grounded ? 0 : placement.pos[1] + bob, 0]}
          rotation={[rx, ry, rz]}
          grow={Math.max(enter, 0.001)}
        />
      </group>
    </group>
  );
};

const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const Packet: React.FC<{a: Vec3; b: Vec3; t: number; color: string; size: number}> = ({a, b, t, color, size}) => {
  const p = lerp3(a, b, t);
  const lift = Math.sin(t * Math.PI) * 0.45;
  const fade = interpolate(t, [0, 0.1, 0.9, 1], [0, 1, 1, 0]);
  return (
    <mesh position={[p[0], p[1] + lift, p[2]]} scale={Math.max(fade, 0.001)}>
      <boxGeometry args={[size, size * 0.6, size * 0.6]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.4} toneMapped={false} />
    </mesh>
  );
};

const LinkFx: React.FC<{link: Link; devices: Placement[]; classic: string; le: string}> = ({link, devices, classic, le}) => {
  const frame = useCurrentFrame();
  const color = link.tech === 'classic' ? classic : le;
  const a = devices[link.from].pos;
  if (link.mode === 'broadcast') {
    return (
      <group position={[a[0], a[1] + 0.05, a[2]]}>
        {[0, 1, 2].map((i) => {
          const cycle = ((frame + i * 20) % 60) / 60;
          return (
            <mesh key={i} rotation={[Math.PI / 2, 0, 0]} scale={0.25 + cycle * 2.4}>
              <torusGeometry args={[1, 0.012, 8, 96]} />
              <meshBasicMaterial color={color} transparent opacity={(1 - cycle) * 0.85} toneMapped={false} />
            </mesh>
          );
        })}
      </group>
    );
  }
  const b = devices[link.to ?? 0].pos;
  if (link.mode === 'stream') {
    // Classic-style continuous stream: a steady train of packets.
    return (
      <>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Packet key={i} a={a} b={b} t={((frame / 42 + i / 6) % 1)} color={color} size={0.09} />
        ))}
      </>
    );
  }
  // LE-style burst: radio wakes once per period, sends a short exchange, sleeps.
  const period = link.period ?? 30;
  const local = frame % period;
  const t1 = local / 12;
  const t2 = (local - 4) / 12;
  return (
    <>
      {t1 >= 0 && t1 <= 1 ? <Packet a={a} b={b} t={t1} color={color} size={0.12} /> : null}
      {t2 >= 0 && t2 <= 1 ? <Packet a={b} b={a} t={t2} color={color} size={0.08} /> : null}
    </>
  );
};

const CameraRig: React.FC<{position: Vec3; lookAt: Vec3}> = ({position, lookAt}) => {
  const camera = useThree((s) => s.camera);
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  useLayoutEffect(() => {
    const drift = Math.sin((frame / fps) * 0.12) * 0.35;
    camera.position.set(position[0] + drift, position[1], position[2]);
    camera.lookAt(...lookAt);
    camera.updateMatrixWorld();
  }, [camera, frame, fps, position, lookAt]);
  return null;
};

const PresetScene: React.FC<{preset: StagePreset}> = ({preset}) => {
  const theme = useBtTheme();
  return (
    <>
      <CameraRig position={preset.camera ?? [0, 1.4, 5.6]} lookAt={preset.lookAt ?? [0, 0, 0]} />
      {preset.devices.map((d, i) => (
        <Model key={`${d.kind}-${i}`} placement={d} index={i} />
      ))}
      {preset.links.map((l, i) => (
        <LinkFx key={i} link={l} devices={preset.devices} classic={theme.classicColor} le={theme.leColor} />
      ))}
    </>
  );
};

export type StageSegment = {preset: StagePresetName; from: number; durationInFrames: number};

/** One WebGL canvas per chapter; each beat-group swaps its preset in a layout-less Sequence. */
export const Stage3D: React.FC<{width: number; height: number; segments: StageSegment[]}> = ({width, height, segments}) => {
  const theme = useBtTheme();
  const frame = useCurrentFrame();
  const floor = useMemo(() => new Color(theme.background).lerp(new Color(theme.leColor), 0.05), [theme]);
  return (
    <StudioCanvas
      width={width}
      height={height}
      camera={{position: [0, 1.4, 5.6]}}
      rimColor={theme.classicColor}
      accentColor={theme.leColor}
      ambient={0.3}
      lights={
        <>
          <directionalLight position={[3, 5, 4]} intensity={1.6} color="#fff1dc" />
          <directionalLight position={[-4, 2, -3]} intensity={0.9} color={theme.classicColor} />
          <pointLight position={[0, 2.5, 2]} intensity={6} distance={8} color={theme.leColor} />
        </>
      }
      floor={{y: -0.85, radius: 6, color: `#${floor.getHexString()}`, roughness: 0.9, metalness: 0, reflection: 1}}
    >
      {[1.2, 2.4, 3.6].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, interpolate(frame, [0, 900], [0, 0.4])]} position={[0, -0.84, 0]}>
          <ringGeometry args={[r, r + 0.008, 128]} />
          <meshBasicMaterial color={theme.leColor} transparent opacity={0.18} />
        </mesh>
      ))}
      {segments.map((seg) => (
        <Sequence key={`${seg.preset}-${seg.from}`} layout="none" from={seg.from} durationInFrames={seg.durationInFrames}>
          <PresetScene preset={STAGE_PRESETS[seg.preset]} />
        </Sequence>
      ))}
    </StudioCanvas>
  );
};

export const stageFade = (frame: number, fps: number) =>
  interpolate(frame, [0, 0.6 * fps], [0, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});

preloadLibrary(['phone', 'earbuds', 'watch', 'sensor', 'speaker', 'chip', 'laptop']);
