import { RoundedBox } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useLayoutEffect } from "react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  Sequence,
  Track,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const COLORS = {
  ink: "#F7F9FC",
  muted: "#91A0B8",
  background: "#05070B",
  cyan: "#22D3EE",
  blue: "#3B82F6",
  green: "#34D399",
  amber: "#FBBF24",
  coral: "#FB7185",
};

const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const EASE_IN_OUT = Easing.inOut(Easing.cubic);
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

type SceneCopy = {
  number: string;
  kicker: string;
  title: string;
  description: string;
  packet: string;
  accent: string;
};

const SCENES: SceneCopy[] = [
  {
    number: "01",
    kicker: "DISCOVERY",
    title: "The AP announces itself",
    description: "Beacon frames advertise the network name, security, and supported capabilities.",
    packet: "BEACON / PROBE",
    accent: COLORS.cyan,
  },
  {
    number: "02",
    kicker: "AUTHENTICATION",
    title: "The AP accepts the station",
    description: "The PC completes the 802.11 authentication exchange required by the network security mode.",
    packet: "AUTH REQUEST / RESPONSE",
    accent: COLORS.amber,
  },
  {
    number: "03",
    kicker: "ASSOCIATION",
    title: "The link is negotiated",
    description: "The PC and AP agree on radio capabilities and create an associated Wi-Fi link.",
    packet: "ASSOC REQUEST / RESPONSE",
    accent: COLORS.blue,
  },
  {
    number: "04",
    kicker: "KEY EXCHANGE",
    title: "Unique keys are created",
    description: "A protected four-way handshake derives fresh session keys for encrypted traffic.",
    packet: "4-WAY HANDSHAKE",
    accent: COLORS.coral,
  },
  {
    number: "05",
    kicker: "NETWORK READY",
    title: "An IP address is assigned",
    description: "DHCP supplies network settings, then encrypted data can flow to the LAN or internet.",
    packet: "DHCP / ENCRYPTED DATA",
    accent: COLORS.green,
  },
];

const CameraRig: React.FC<{ index: number }> = ({ index }) => {
  const frame = useCurrentFrame();
  const camera = useThree((state) => state.camera);
  const { durationInFrames } = useVideoConfig();
  const shot = interpolate(frame, [0, durationInFrames - 1], [0, 1], CLAMP);
  const yaw = Math.sin(shot * Math.PI * 2) * 0.32 + index * 0.08;
  const x = Math.sin(yaw) * 8.2;
  const z = Math.cos(yaw) * 8.2;
  const push = interpolate(frame, [0, 30, durationInFrames - 20, durationInFrames - 1], [1.3, 0, 0, 0.3], {
    ...CLAMP,
    easing: EASE_IN_OUT,
  });

  useLayoutEffect(() => {
    camera.position.set(x, 2.4 + push * 0.22, z + push);
    camera.lookAt(0, 0.35, 0);
    camera.updateMatrixWorld();
  }, [camera, push, x, z]);

  return null;
};

const AccessPoint: React.FC<{ accent: string; pulse: number }> = ({ accent, pulse }) => (
  <group position={[-2.5, -0.35, 0]}>
    <RoundedBox args={[2.8, 0.62, 2.1]} radius={0.22} smoothness={5}>
      <meshPhysicalMaterial
        color="#E8EEF5"
        metalness={0.25}
        roughness={0.25}
        clearcoat={1}
        clearcoatRoughness={0.1}
      />
    </RoundedBox>
    <mesh position={[0, 0.322, 0]}>
      <boxGeometry args={[1.62, 0.025, 0.065]} />
      <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.8} />
    </mesh>
    <mesh position={[-0.86, 0.43, 0]}>
      <sphereGeometry args={[0.065, 24, 24]} />
      <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2.4 * pulse} />
    </mesh>
    {[-0.72, 0.72].map((x) => (
      <group key={x} position={[x, 0.96, 0.5]} rotation={[0.05, 0, x * 0.1]}>
        <mesh>
          <cylinderGeometry args={[0.065, 0.085, 1.25, 20]} />
          <meshStandardMaterial color="#9BA7B6" metalness={0.65} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.67, 0]}>
          <sphereGeometry args={[0.08, 20, 20]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.8} />
        </mesh>
      </group>
    ))}
  </group>
);

const Laptop: React.FC<{ accent: string }> = ({ accent }) => (
  <group position={[2.65, -0.2, 0.2]} rotation-y={-0.2}>
    <RoundedBox args={[2.7, 0.2, 1.75]} radius={0.08} smoothness={5} position={[0, 0, 0.35]} rotation-x={-0.08}>
      <meshPhysicalMaterial color="#D8E0EA" metalness={0.65} roughness={0.25} />
    </RoundedBox>
    <group position={[0, 0.92, -0.43]} rotation-x={-0.13}>
      <RoundedBox args={[2.65, 1.65, 0.12]} radius={0.12} smoothness={5}>
        <meshPhysicalMaterial color="#151B25" metalness={0.4} roughness={0.22} />
      </RoundedBox>
      <mesh position={[0, 0, 0.071]}>
        <planeGeometry args={[2.28, 1.29]} />
        <meshStandardMaterial color="#07131E" emissive="#0E3550" emissiveIntensity={0.72} />
      </mesh>
      <mesh position={[0, 0.02, 0.079]} rotation-z={-0.18}>
        <torusGeometry args={[0.38, 0.025, 16, 72, Math.PI]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2.2} />
      </mesh>
    </group>
  </group>
);

const SignalRings: React.FC<{ accent: string; progress: number }> = ({ accent, progress }) => (
  <group position={[-2.5, 0.85, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
    {[0.6, 1.12, 1.66].map((radius, index) => {
      const local = (progress - index * 0.16 + 1) % 1;
      return (
        <mesh key={radius} scale={0.72 + local * 0.45} rotation-z={-Math.PI / 4}>
          <torusGeometry args={[radius, 0.018, 12, 96, Math.PI * 0.82]} />
          <meshBasicMaterial color={accent} transparent opacity={0.68 * (1 - local)} />
        </mesh>
      );
    })}
  </group>
);

const DataPacket: React.FC<{ progress: number; color: string; direction?: 1 | -1 }> = ({
  progress,
  color,
  direction = 1,
}) => {
  const travel = direction === 1 ? progress : 1 - progress;
  const x = interpolate(travel, [0, 1], [-1.1, 1.15]);
  return (
    <group position={[x, 1.16, 0.05]}>
      <RoundedBox args={[0.5, 0.22, 0.3]} radius={0.08} smoothness={4}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.8} />
      </RoundedBox>
      <pointLight color={color} intensity={1.6} distance={1.9} />
    </group>
  );
};

const HandshakeScene: React.FC<{ index: number; accent: string }> = ({ index, accent }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames, fps } = useVideoConfig();
  const progress = interpolate(frame, [0, durationInFrames], [0, 1], CLAMP);
  const pulse = 0.7 + Math.sin((frame / fps) * Math.PI * 3) * 0.3;
  const packetOne = (progress * (index === 4 ? 3.2 : 1.8)) % 1;
  const packetTwo = (progress * 1.5 + 0.5) % 1;
  const showReverse = index > 0;

  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{ position: [0, 2.4, 8.2], fov: 38 }}
      style={{ position: "absolute", inset: 0 }}
    >
      <CameraRig index={index} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[-5, 8, 7]} intensity={2.4} color="#D9EEFF" />
      <pointLight position={[0, 3, 2]} intensity={4.4} color={accent} distance={14} />
      <pointLight position={[4, 0, -3]} intensity={2.2} color={COLORS.blue} distance={10} />
      <mesh position={[0, -0.85, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[7.8, 96]} />
        <meshStandardMaterial color="#0A1019" metalness={0.35} roughness={0.62} />
      </mesh>
      <AccessPoint accent={accent} pulse={pulse} />
      <Laptop accent={accent} />
      {(index === 0 || index === 4) && <SignalRings accent={accent} progress={progress} />}
      {index > 0 && <DataPacket progress={packetOne} color={accent} direction={index === 4 ? 1 : -1} />}
      {showReverse && <DataPacket progress={packetTwo} color={COLORS.ink} direction={1} />}
      {index === 2 && (
        <group position={[0, 0.95, 0]} rotation-y={progress * Math.PI * 2}>
          <mesh rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.46, 0.025, 12, 64]} />
            <meshBasicMaterial color={accent} transparent opacity={0.86} />
          </mesh>
          <mesh>
            <octahedronGeometry args={[0.22, 0]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.4} metalness={0.3} />
          </mesh>
        </group>
      )}
      {index === 3 &&
        [0, 1, 2, 3].map((key) => (
          <mesh
            key={key}
            position={[-0.9 + key * 0.6, 1.9 + Math.sin(progress * Math.PI * 2 + key) * 0.1, -0.1]}
            rotation={[progress * 2, progress * -1.4, 0]}
          >
            <octahedronGeometry args={[0.13 + key * 0.018, 0]} />
            <meshStandardMaterial
              color={accent}
              emissive={accent}
              emissiveIntensity={0.9}
              metalness={0.45}
              roughness={0.2}
            />
          </mesh>
        ))}
    </ThreeCanvas>
  );
};

const StepRail: React.FC<{ active: number }> = ({ active }) => (
  <div
    style={{
      position: "absolute",
      top: 58,
      left: 72,
      right: 72,
      display: "grid",
      gridTemplateColumns: `repeat(${SCENES.length}, 1fr)`,
      gap: 12,
    }}
  >
    {SCENES.map((scene, index) => (
      <div key={scene.number}>
        <div
          style={{
            height: 3,
            backgroundColor: index <= active ? scene.accent : "#263244",
            opacity: index === active ? 1 : 0.52,
            boxShadow: index === active ? `0 0 18px ${scene.accent}88` : "none",
          }}
        />
        <div
          style={{
            marginTop: 12,
            color: index === active ? scene.accent : "#64748B",
            fontFamily: '"JetBrains Mono", Consolas, monospace',
            fontSize: 15,
            fontWeight: 800,
          }}
        >
          {scene.number} / {scene.kicker}
        </div>
      </div>
    ))}
  </div>
);

const SceneOverlay: React.FC<{ scene: SceneCopy; index: number }> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const entry = interpolate(frame, [0, 24], [0, 1], { ...CLAMP, easing: EASE_OUT });
  const exit = interpolate(frame, [durationInFrames - 16, durationInFrames - 1], [1, 0], {
    ...CLAMP,
    easing: Easing.in(Easing.cubic),
  });
  const opacity = entry * exit;

  return (
    <AbsoluteFill style={{ fontFamily: 'Inter, "Noto Sans TC", system-ui, sans-serif' }}>
      <StepRail active={index} />
      <Interactive.Div
        name={`${scene.kicker} title`}
        style={{
          position: "absolute",
          left: 78,
          bottom: 126,
          width: 920,
          opacity,
          translate: interpolate(frame, [0, 24], ["0px 38px", "0px 0px"], { ...CLAMP, easing: EASE_OUT }),
          color: COLORS.ink,
        }}
      >
        <div
          style={{
            color: scene.accent,
            fontFamily: '"JetBrains Mono", Consolas, monospace',
            fontSize: 21,
            fontWeight: 800,
            marginBottom: 18,
          }}
        >
          {scene.kicker} / {scene.packet}
        </div>
        <div
          style={{
            fontSize: 72,
            lineHeight: 1.02,
            fontWeight: 780,
            letterSpacing: 0,
            textWrap: "balance",
          }}
        >
          {scene.title}
        </div>
        <div
          style={{
            marginTop: 22,
            maxWidth: 840,
            color: COLORS.muted,
            fontSize: 31,
            lineHeight: 1.38,
            fontWeight: 500,
          }}
        >
          {scene.description}
        </div>
      </Interactive.Div>
      <div
        style={{
          position: "absolute",
          right: 76,
          bottom: 70,
          width: 250,
          padding: "15px 18px",
          borderLeft: `3px solid ${scene.accent}`,
          color: scene.accent,
          background: `${COLORS.background}D9`,
          fontFamily: '"JetBrains Mono", Consolas, monospace',
          fontSize: 16,
          lineHeight: 1.5,
          fontWeight: 700,
        }}
      >
        WIFI CONNECTION PROCESS
        <br />
        <span style={{ color: COLORS.ink }}>STEP {scene.number} OF 05</span>
      </div>
    </AbsoluteFill>
  );
};

const WifiScene: React.FC<{ scene: SceneCopy; index: number }> = ({ scene, index }) => (
  <AbsoluteFill style={{ overflow: "hidden", backgroundColor: COLORS.background }}>
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: `radial-gradient(circle at 72% 42%, ${scene.accent}22 0%, transparent 37%), linear-gradient(155deg, #080C14 0%, #05070B 62%, #0A111B 100%)`,
      }}
    />
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 0.12,
        backgroundImage:
          "linear-gradient(rgba(148, 163, 184, 0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, 0.15) 1px, transparent 1px)",
        backgroundSize: "72px 72px",
        transform: "perspective(900px) rotateX(58deg) translateY(340px) scale(1.5)",
        transformOrigin: "center bottom",
      }}
    />
    <HandshakeScene index={index} accent={scene.accent} />
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "linear-gradient(90deg, rgba(5,7,11,0.9) 0%, rgba(5,7,11,0.24) 43%, transparent 67%)",
        pointerEvents: "none",
      }}
    />
    <SceneOverlay scene={scene} index={index} />
  </AbsoluteFill>
);

export const WifiConnectionProcess: React.FC = () => {
  const { fps } = useVideoConfig();
  const sceneDuration = 6 * fps;

  return (
    <Track name="Wi-Fi connection sequence">
      {SCENES.map((scene, index) => (
        <Sequence
          key={scene.number}
          name={`${scene.number} ${scene.kicker}`}
          from={index * sceneDuration}
          durationInFrames={sceneDuration}
        >
          <WifiScene scene={scene} index={index} />
        </Sequence>
      ))}
    </Track>
  );
};
