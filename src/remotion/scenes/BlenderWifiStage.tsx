import { useGLTF } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { ThreeCanvas } from '@remotion/three';
import React, { Suspense, useLayoutEffect, useMemo } from 'react';
import { Box3, Vector3 } from 'three';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { Scene3dObject, Scene3dObjectKind, Scene3dShot, SceneSpec } from '../../types/training';
import { resolveScene3dObjects } from '../../utils/scene3dResolver';

export { resolveScene3dObjects };

const ROUTER_URL = staticFile('models/modern-router.glb');
const LAPTOP_URL = staticFile('models/laptop.glb');

interface ModelProps {
  targetSize: number;
  position: [number, number, number];
  rotation?: [number, number, number];
  endPosition?: [number, number, number];
  endRotation?: [number, number, number];
}

const NormalizedModel: React.FC<ModelProps & { url: string }> = ({
  url,
  targetSize,
  position,
  rotation = [0, 0, 0],
  endPosition,
  endRotation,
}) => {
  const gltf = useGLTF(url);
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const motion = interpolate(frame, [0, durationInFrames - 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const animatedPosition = position.map((value, index) =>
    interpolate(motion, [0, 1], [value, endPosition?.[index] ?? value])
  ) as [number, number, number];
  const animatedRotation = rotation.map((value, index) =>
    interpolate(motion, [0, 1], [value, endRotation?.[index] ?? value])
  ) as [number, number, number];
  const { model, scale, centeredPosition } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const bounds = new Box3().setFromObject(clone);
    const dimensions = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const fittedScale = targetSize / Math.max(dimensions.x, dimensions.y, dimensions.z, 0.0001);
    return {
      model: clone,
      scale: fittedScale,
      centeredPosition: center.multiplyScalar(-fittedScale).toArray() as [number, number, number],
    };
  }, [gltf.scene, targetSize]);

  return (
    <group position={animatedPosition} rotation={animatedRotation}>
      <primitive object={model} scale={scale} position={centeredPosition} />
    </group>
  );
};

const RouterModel: React.FC<ModelProps> = (props) => <NormalizedModel {...props} url={ROUTER_URL} />;
const LaptopModel: React.FC<ModelProps> = (props) => <NormalizedModel {...props} url={LAPTOP_URL} />;

const WirelessPacket: React.FC<{ offset: number; reverse?: boolean; color: string }> = ({
  offset,
  reverse = false,
  color,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const travel = interpolate(frame, [0, durationInFrames], [offset, offset + 1], {
    extrapolateRight: 'extend',
  }) % 1;
  const direction = reverse ? 1 - travel : travel;
  const x = interpolate(direction, [0, 1], [-1.35, 1.5]);
  const y = 0.72 + Math.sin(direction * Math.PI) * 0.34;

  return (
    <group position={[x, y, 0.15]}>
      <mesh>
        <boxGeometry args={[0.22, 0.14, 0.14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.1} />
      </mesh>
      <pointLight color={color} intensity={1.8} distance={1.3} />
    </group>
  );
};

const shapeGeometry = (shape: Scene3dObject['shape'], size: number) => {
  if (shape === 'sphere') return <sphereGeometry args={[size * 0.52, 32, 24]} />;
  if (shape === 'icosahedron') return <icosahedronGeometry args={[size * 0.58, 1]} />;
  if (shape === 'cylinder') return <cylinderGeometry args={[size * 0.4, size * 0.48, size, 32]} />;
  return <boxGeometry args={[size, size, size]} />;
};

const SignalModel: React.FC<{ accent: string; size: number }> = ({ accent, size }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pulse = 0.82 + Math.sin((frame / fps) * Math.PI * 2) * 0.18;
  return (
    <group>
      <mesh>
        <sphereGeometry args={[size * 0.24, 28, 20]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.8} />
      </mesh>
      {[0.48, 0.76, 1.04].map((radius, index) => (
        <mesh key={radius} rotation-x={Math.PI / 2} scale={pulse + index * 0.04}>
          <torusGeometry args={[size * radius, size * 0.018, 10, 64, Math.PI * 1.65]} />
          <meshBasicMaterial color={accent} transparent opacity={0.64 - index * 0.13} />
        </mesh>
      ))}
    </group>
  );
};

const PersonModel: React.FC<{ accent: string; size: number; detective?: boolean }> = ({ accent, size, detective = false }) => (
  <group>
    <mesh position={[0, size * 0.52, 0]}>
      <sphereGeometry args={[size * 0.18, 24, 18]} />
      <meshStandardMaterial color="#E6C7A8" roughness={0.72} />
    </mesh>
    {detective && (
      <group position={[0, size * 0.7, 0]}>
        <mesh>
          <cylinderGeometry args={[size * 0.2, size * 0.22, size * 0.075, 24]} />
          <meshStandardMaterial color="#B88A45" roughness={0.72} />
        </mesh>
        <mesh position={[0, size * 0.08, 0]}>
          <cylinderGeometry args={[size * 0.11, size * 0.13, size * 0.16, 24]} />
          <meshStandardMaterial color="#D0A45B" roughness={0.68} />
        </mesh>
      </group>
    )}
    <mesh position={[0, size * 0.18, 0]}>
      <capsuleGeometry args={[size * 0.16, size * 0.3, 8, 16]} />
      <meshStandardMaterial color={detective ? '#A97835' : accent} roughness={0.58} />
    </mesh>
    {detective && (
      <group position={[size * 0.34, size * 0.27, size * 0.06]} rotation-z={-0.45}>
        <mesh>
          <torusGeometry args={[size * 0.12, size * 0.026, 12, 32]} />
          <meshStandardMaterial color="#F4D06F" metalness={0.58} roughness={0.25} />
        </mesh>
        <mesh position={[size * 0.11, -size * 0.11, 0]} rotation-z={-0.72}>
          <cylinderGeometry args={[size * 0.025, size * 0.025, size * 0.28, 10]} />
          <meshStandardMaterial color="#334155" metalness={0.42} />
        </mesh>
      </group>
    )}
    <mesh position={[-size * 0.09, -size * 0.12, 0]}>
      <cylinderGeometry args={[size * 0.055, size * 0.065, size * 0.38, 12]} />
      <meshStandardMaterial color="#1E293B" />
    </mesh>
    <mesh position={[size * 0.09, -size * 0.12, 0]}>
      <cylinderGeometry args={[size * 0.055, size * 0.065, size * 0.38, 12]} />
      <meshStandardMaterial color="#1E293B" />
    </mesh>
  </group>
);

const ToyCarModel: React.FC<{ accent: string; size: number }> = ({ accent, size }) => (
  <group>
    <mesh position={[0, size * 0.08, 0]}>
      <boxGeometry args={[size * 1.65, size * 0.32, size * 0.72]} />
      <meshStandardMaterial color={accent} metalness={0.18} roughness={0.35} />
    </mesh>
    <mesh position={[size * 0.28, size * 0.38, 0]}>
      <boxGeometry args={[size * 0.72, size * 0.38, size * 0.64]} />
      <meshPhysicalMaterial color="#C9E8F7" transparent opacity={0.82} roughness={0.18} />
    </mesh>
    {[-0.55, 0.55].flatMap((x) => [-0.38, 0.38].map((z) => (
      <mesh key={`${x}-${z}`} position={[x * size, -size * 0.12, z * size]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[size * 0.17, size * 0.17, size * 0.1, 24]} />
        <meshStandardMaterial color="#111827" roughness={0.74} />
      </mesh>
    )))}
  </group>
);

const WindmillModel: React.FC<{ accent: string; size: number }> = ({ accent, size }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <group>
      <mesh position={[0, -size * 0.24, 0]}>
        <cylinderGeometry args={[size * 0.035, size * 0.06, size * 0.8, 14]} />
        <meshStandardMaterial color="#D6B26E" roughness={0.68} />
      </mesh>
      <group position={[0, size * 0.18, 0.03]} rotation-z={(frame / fps) * 2.6}>
        {[0, 1, 2, 3].map((blade) => (
          <mesh key={blade} position={[0, size * 0.28, 0]} rotation-z={blade * Math.PI / 2}>
            <planeGeometry args={[size * 0.16, size * 0.58]} />
            <meshStandardMaterial color={blade % 2 === 0 ? accent : '#FDE68A'} side={2} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, size * 0.18, size * 0.05]}>
        <sphereGeometry args={[size * 0.08, 18, 14]} />
        <meshStandardMaterial color="#F59E0B" metalness={0.25} />
      </mesh>
    </group>
  );
};

const MagnifyingGlassModel: React.FC<{ accent: string; size: number }> = ({ accent, size }) => (
  <group rotation={[0.12, 0, -0.62]}>
    <mesh>
      <torusGeometry args={[size * 0.38, size * 0.055, 14, 48]} />
      <meshStandardMaterial color={accent} metalness={0.5} roughness={0.26} />
    </mesh>
    <mesh position={[0, 0, -size * 0.015]}>
      <circleGeometry args={[size * 0.33, 48]} />
      <meshPhysicalMaterial color="#BFE7FF" transparent opacity={0.26} transmission={0.45} roughness={0.08} />
    </mesh>
    <mesh position={[size * 0.32, -size * 0.4, 0]} rotation-z={-0.82}>
      <cylinderGeometry args={[size * 0.055, size * 0.07, size * 0.7, 18]} />
      <meshStandardMaterial color="#475569" metalness={0.38} roughness={0.34} />
    </mesh>
  </group>
);

const SymbolicSemanticModel: React.FC<{ kind: Scene3dObjectKind; accent: string; size: number }> = ({
  kind,
  accent,
  size,
}) => {
  if (kind === 'light') {
    return (
      <group>
        <mesh position={[0, -size * 0.34, 0]}>
          <cylinderGeometry args={[size * 0.3, size * 0.4, size * 0.12, 28]} />
          <meshStandardMaterial color="#64748B" metalness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[size * 0.035, size * 0.05, size * 0.7, 14]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.38} />
        </mesh>
        <mesh position={[0, size * 0.42, 0]}>
          <sphereGeometry args={[size * 0.22, 28, 20]} />
          <meshStandardMaterial color="#FFF4B8" emissive="#FFE066" emissiveIntensity={2.2} />
        </mesh>
        <pointLight position={[0, size * 0.45, 0]} color="#FFE066" intensity={2.2} distance={3} />
      </group>
    );
  }
  if (kind === 'lock') {
    return (
      <group>
        <mesh position={[0, -size * 0.18, 0]}>
          <boxGeometry args={[size * 0.72, size * 0.62, size * 0.2]} />
          <meshStandardMaterial color={accent} metalness={0.38} roughness={0.28} />
        </mesh>
        <mesh position={[0, size * 0.25, 0]} rotation-y={Math.PI / 2}>
          <torusGeometry args={[size * 0.25, size * 0.055, 12, 40, Math.PI]} />
          <meshStandardMaterial color="#F4D06F" metalness={0.72} roughness={0.2} />
        </mesh>
        <mesh position={[0, -size * 0.18, size * 0.12]}>
          <circleGeometry args={[size * 0.065, 20]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
      </group>
    );
  }
  if (kind === 'bed') {
    return (
      <group>
        <mesh position={[0, -size * 0.18, 0]}>
          <boxGeometry args={[size * 1.55, size * 0.28, size * 0.92]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.74} />
        </mesh>
        <mesh position={[-size * 0.5, size * 0.08, 0]}>
          <boxGeometry args={[size * 0.48, size * 0.18, size * 0.82]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.9} />
        </mesh>
        <mesh position={[size * 0.75, size * 0.05, 0]}>
          <boxGeometry args={[size * 0.08, size * 0.7, size * 0.95]} />
          <meshStandardMaterial color="#8B5E3C" />
        </mesh>
      </group>
    );
  }
  if (kind === 'pet') {
    return (
      <group>
        <mesh>
          <capsuleGeometry args={[size * 0.24, size * 0.46, 8, 18]} />
          <meshStandardMaterial color="#C98A52" roughness={0.72} />
        </mesh>
        <mesh position={[0, size * 0.42, 0]}>
          <sphereGeometry args={[size * 0.25, 22, 16]} />
          <meshStandardMaterial color="#D6A06D" roughness={0.72} />
        </mesh>
        {[-0.17, 0.17].map((x) => (
          <mesh key={x} position={[x * size, size * 0.62, 0]} rotation-z={x < 0 ? -0.35 : 0.35}>
            <coneGeometry args={[size * 0.1, size * 0.22, 3]} />
            <meshStandardMaterial color="#8B5E3C" />
          </mesh>
        ))}
        <mesh position={[-size * 0.35, 0, 0]} rotation-z={-0.8}>
          <cylinderGeometry args={[size * 0.045, size * 0.065, size * 0.55, 12]} />
          <meshStandardMaterial color="#C98A52" />
        </mesh>
      </group>
    );
  }
  if (kind === 'checkmark') {
    return (
      <group>
        {[-0.32, 0, 0.32].map((x, index) => (
          <group key={x} position={[x * size, (index - 1) * size * 0.08, 0]}>
            <mesh>
              <boxGeometry args={[size * 0.22, size * 0.5, size * 0.08]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0, size * 0.05]} rotation-z={-0.7}>
              <boxGeometry args={[size * 0.06, size * 0.28, size * 0.04]} />
              <meshStandardMaterial color={index === 2 ? accent : '#34D399'} emissive={accent} emissiveIntensity={0.18} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }
  if (kind === 'arrow-path') {
    return (
      <group rotation-z={-0.2}>
        <mesh rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[size * 0.045, size * 0.045, size * 1.8, 14]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[size * 0.92, 0, 0]} rotation-z={-Math.PI / 2}>
          <coneGeometry args={[size * 0.2, size * 0.38, 24]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.45} />
        </mesh>
      </group>
    );
  }
  if (kind === 'switch') {
    return (
      <group>
        <mesh>
          <boxGeometry args={[size * 0.9, size * 0.48, size * 0.12]} />
          <meshStandardMaterial color="#334155" metalness={0.22} roughness={0.36} />
        </mesh>
        <mesh position={[size * 0.2, 0, size * 0.09]}>
          <sphereGeometry args={[size * 0.19, 24, 18]} />
          <meshStandardMaterial color="#34D399" emissive="#34D399" emissiveIntensity={0.45} />
        </mesh>
      </group>
    );
  }
  if (kind === 'device') {
    return (
      <group>
        <mesh>
          <boxGeometry args={[size * 0.9, size * 0.52, size * 0.16]} />
          <meshStandardMaterial color="#D9E2EC" metalness={0.32} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0, size * 0.1]}>
          <planeGeometry args={[size * 0.62, size * 0.3]} />
          <meshStandardMaterial color="#0F2538" emissive={accent} emissiveIntensity={0.22} />
        </mesh>
        <mesh position={[size * 0.3, -size * 0.18, size * 0.11]}>
          <sphereGeometry args={[size * 0.035, 16, 12]} />
          <meshStandardMaterial color="#34D399" emissive="#34D399" emissiveIntensity={1.5} />
        </mesh>
      </group>
    );
  }
  if (kind === 'question-box') {
    return (
      <group>
        <mesh>
          <boxGeometry args={[size * 0.85, size * 0.85, size * 0.72]} />
          <meshStandardMaterial color="#FBBF24" metalness={0.18} roughness={0.36} />
        </mesh>
        <mesh position={[0, size * 0.22, size * 0.38]}>
          <torusGeometry args={[size * 0.16, size * 0.035, 10, 28, Math.PI * 1.55]} />
          <meshStandardMaterial color="#FFFFFF" />
        </mesh>
        <mesh position={[size * 0.02, -size * 0.2, size * 0.39]}>
          <sphereGeometry args={[size * 0.045, 16, 12]} />
          <meshStandardMaterial color="#FFFFFF" />
        </mesh>
      </group>
    );
  }
  if (kind === 'face') {
    return (
      <group>
        <mesh>
          <sphereGeometry args={[size * 0.48, 28, 20]} />
          <meshStandardMaterial color="#FCD34D" roughness={0.62} />
        </mesh>
        {[-0.18, 0.18].map((x) => (
          <mesh key={x} position={[x * size, size * 0.08, size * 0.42]}>
            <sphereGeometry args={[size * 0.04, 12, 10]} />
            <meshStandardMaterial color="#1F2937" />
          </mesh>
        ))}
        <mesh position={[0, -size * 0.12, size * 0.43]} rotation-z={Math.PI}>
          <torusGeometry args={[size * 0.18, size * 0.026, 10, 32, Math.PI]} />
          <meshStandardMaterial color="#7C2D12" />
        </mesh>
      </group>
    );
  }
  if (kind === 'heart') {
    return (
      <group>
        <mesh position={[-size * 0.19, size * 0.18, 0]}>
          <sphereGeometry args={[size * 0.25, 24, 18]} />
          <meshStandardMaterial color="#FB7185" emissive="#FB7185" emissiveIntensity={0.12} />
        </mesh>
        <mesh position={[size * 0.19, size * 0.18, 0]}>
          <sphereGeometry args={[size * 0.25, 24, 18]} />
          <meshStandardMaterial color="#FB7185" emissive="#FB7185" emissiveIntensity={0.12} />
        </mesh>
        <mesh position={[0, -size * 0.14, 0]} rotation-z={Math.PI}>
          <coneGeometry args={[size * 0.38, size * 0.56, 4]} />
          <meshStandardMaterial color="#FB7185" />
        </mesh>
      </group>
    );
  }
  if (kind === 'disc') {
    return (
      <group rotation-x={Math.PI / 2}>
        <mesh>
          <cylinderGeometry args={[size * 0.48, size * 0.48, size * 0.12, 40]} />
          <meshStandardMaterial color={accent} metalness={0.25} roughness={0.32} />
        </mesh>
        <mesh position={[0, size * 0.08, 0]}>
          <torusGeometry args={[size * 0.3, size * 0.035, 10, 40]} />
          <meshStandardMaterial color="#FFFFFF" emissive="#FFFFFF" emissiveIntensity={0.25} />
        </mesh>
      </group>
    );
  }
  if (kind === 'ball') {
    return (
      <mesh>
        <sphereGeometry args={[size * 0.5, 36, 24]} />
        <meshPhysicalMaterial color={accent} clearcoat={0.8} roughness={0.24} />
      </mesh>
    );
  }
  if (kind === 'plant') {
    return (
      <group>
        <mesh position={[0, -size * 0.28, 0]}>
          <cylinderGeometry args={[size * 0.28, size * 0.22, size * 0.35, 20]} />
          <meshStandardMaterial color="#A16207" roughness={0.76} />
        </mesh>
        {[-0.24, 0, 0.24].map((x, index) => (
          <mesh key={x} position={[x * size, size * (0.05 + index * 0.12), 0]} rotation-z={x * 2.3}>
            <sphereGeometry args={[size * (0.18 + index * 0.02), 20, 14]} />
            <meshStandardMaterial color={index === 1 ? '#22C55E' : '#16A34A'} roughness={0.62} />
          </mesh>
        ))}
      </group>
    );
  }
  return null;
};

const SemanticObjectModel: React.FC<{ object: Scene3dObject; accent: string; index: number }> = ({
  object,
  accent,
  index,
}) => {
  const size = object.targetSize ?? 0.9;
  const kind = object.kind ?? 'generic';
  if (kind === 'router') return <RouterModel targetSize={size * 1.55} position={[0, 0, 0]} rotation={[0, 0.15, 0]} />;
  if (kind === 'laptop') return <LaptopModel targetSize={size * 2.1} position={[0, 0, 0]} rotation={[0, -0.35, 0]} />;
  if (kind === 'signal' || kind === 'packet') return <SignalModel accent={accent} size={size} />;
  if (kind === 'toy-car') return <ToyCarModel accent={accent} size={size} />;
  if (kind === 'windmill') return <WindmillModel accent={accent} size={size} />;
  if (kind === 'magnifying-glass') return <MagnifyingGlassModel accent={accent} size={size} />;
  const symbolic = <SymbolicSemanticModel kind={kind} accent={accent} size={size} />;
  if (['light', 'lock', 'bed', 'pet', 'checkmark', 'arrow-path', 'switch', 'device', 'question-box', 'face', 'heart', 'disc', 'ball', 'plant'].includes(kind)) return symbolic;
  if (kind === 'person') return <PersonModel accent={index % 2 === 0 ? accent : '#FBBF24'} size={size} detective={/偵探|detective/i.test(object.label)} />;
  if (kind === 'wall') {
    return (
      <mesh>
        <boxGeometry args={[size * 2.4, size * 1.05, size * 0.18]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.84} metalness={0.08} />
      </mesh>
    );
  }
  if (kind === 'room') {
    return (
      <group>
        <mesh position={[0, -size * 0.5, 0]}>
          <boxGeometry args={[size * 2.5, size * 0.08, size * 1.8]} />
          <meshStandardMaterial color="#273449" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0, -size * 0.9]}>
          <boxGeometry args={[size * 2.5, size * 1.1, size * 0.08]} />
          <meshStandardMaterial color="#536173" roughness={0.84} />
        </mesh>
        <mesh position={[-size * 1.25, 0, 0]} rotation-y={Math.PI / 2}>
          <boxGeometry args={[size * 1.8, size * 1.1, size * 0.08]} />
          <meshStandardMaterial color="#3C495C" roughness={0.84} />
        </mesh>
      </group>
    );
  }
  if (kind === 'transmitter' || kind === 'receiver') {
    return (
      <group>
        <mesh position={[0, -size * 0.25, 0]}>
          <cylinderGeometry args={[size * 0.28, size * 0.34, size * 0.35, 24]} />
          <meshStandardMaterial color="#D8E0EA" metalness={0.45} roughness={0.3} />
        </mesh>
        <mesh position={[0, size * 0.22, 0]}>
          <cylinderGeometry args={[size * 0.035, size * 0.05, size * 0.9, 12]} />
          <meshStandardMaterial color={kind === 'transmitter' ? accent : '#FBBF24'} metalness={0.3} />
        </mesh>
        <mesh position={[0, size * 0.68, 0]}>
          <sphereGeometry args={[size * 0.09, 20, 16]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.6} />
        </mesh>
      </group>
    );
  }
  if (kind === 'door') {
    return (
      <group>
        <mesh>
          <boxGeometry args={[size * 0.7, size * 1.5, size * 0.08]} />
          <meshStandardMaterial color="#8B5E3C" roughness={0.72} />
        </mesh>
        <mesh position={[size * 0.22, 0, size * 0.06]}>
          <sphereGeometry args={[size * 0.045, 16, 12]} />
          <meshStandardMaterial color="#FBBF24" metalness={0.72} />
        </mesh>
      </group>
    );
  }
  if (kind === 'obstacle') {
    return (
      <group>
        {[-0.32, 0, 0.34].map((x, obstacleIndex) => (
          <mesh key={x} position={[x * size, obstacleIndex * size * 0.18, (obstacleIndex % 2) * size * 0.2]}>
            <boxGeometry args={[size * 0.55, size * (0.45 + obstacleIndex * 0.14), size * 0.5]} />
            <meshStandardMaterial color={obstacleIndex === 1 ? accent : '#64748B'} roughness={0.62} />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <mesh castShadow receiveShadow>
      {shapeGeometry(object.shape, size)}
      <meshPhysicalMaterial color={index === 0 ? accent : '#DCE6F2'} emissive={accent} emissiveIntensity={0.08} metalness={0.35} roughness={0.28} />
    </mesh>
  );
};

const Abstract3dObjects: React.FC<{ accent: string; objects: Scene3dObject[] }> = ({ accent, objects }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = interpolate(frame, [0, durationInFrames - 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  return (
    <group>
      {objects.map((object, index) => {
        const position = object.startPosition.map((value, axis) =>
          interpolate(progress, [0, 1], [value, object.endPosition[axis]])
        ) as [number, number, number];
        const startRotation = object.startRotation ?? [0.12, index * 0.4, 0];
        const endRotation = object.endRotation ?? [0.12, index * 0.4 + Math.PI * 0.3, 0];
        const rotation = startRotation.map((value, axis) =>
          interpolate(progress, [0, 1], [value, endRotation[axis]])
        ) as [number, number, number];
        const color = index === 0 ? accent : index % 3 === 0 ? '#34D399' : index % 2 === 0 ? '#DCE6F2' : '#FBBF24';

        return (
          <group key={object.id} position={position} rotation={rotation}>
            <SemanticObjectModel object={object} accent={color} index={index} />
          </group>
        );
      })}
    </group>
  );
};

const cameraPreset = (shot: Scene3dShot, shotProgress: number): [number, number, number] => {
  if (shot.cameraFrom && shot.cameraTo) {
    return shot.cameraFrom.map((value, axis) =>
      interpolate(shotProgress, [0, 1], [value, shot.cameraTo![axis]])
    ) as [number, number, number];
  }
  if (shot.camera === 'close-up') return [1.1 + shotProgress * 0.25, 1.35, 4.35];
  if (shot.camera === 'medium') return [-0.15 + shotProgress * 0.3, 1.75, 5.8];
  if (shot.camera === 'top') return [0.2, 6.4 - shotProgress * 0.2, 0.01];
  if (shot.camera === 'orbit') return [Math.sin(shotProgress * Math.PI) * 3.5, 2.1, Math.cos(shotProgress * Math.PI) * 6.2];
  return [-0.5 + shotProgress * 0.8, 2.3, 7.4];
};

const DirectorCamera: React.FC<{ shots: Scene3dShot[]; sceneDurationSeconds: number }> = ({
  shots,
  sceneDurationSeconds,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const camera = useThree((state) => state.camera);
  const usableShots = shots.length > 0
    ? shots
    : [{ durationSeconds: sceneDurationSeconds, camera: 'wide' as const, action: 'Establish scene' }];
  const elapsed = frame / fps;
  const totalShotSeconds = usableShots.reduce((sum, shot) => sum + shot.durationSeconds, 0);
  let cursor = 0;
  let activeShot = usableShots[0];
  let activeProgress = 0;

  usableShots.forEach((shot) => {
    const startsAt = cursor;
    const endsAt = cursor + (shot.durationSeconds / totalShotSeconds) * sceneDurationSeconds;
    if (elapsed >= startsAt && elapsed < endsAt) {
      activeShot = shot;
      activeProgress = Math.min(1, Math.max(0, (elapsed - startsAt) / Math.max(0.001, endsAt - startsAt)));
    }
    cursor = endsAt;
  });

  if (elapsed >= sceneDurationSeconds) {
    activeProgress = 1;
    activeShot = usableShots[usableShots.length - 1];
  }

  useLayoutEffect(() => {
    const position = cameraPreset(activeShot, activeProgress);
    camera.position.set(...position);
    camera.lookAt(...(activeShot.lookAt ?? [0.45, 0.05, 0]));
    camera.updateMatrixWorld();
  }, [activeProgress, activeShot, camera]);

  return null;
};

const ModelScene: React.FC<{ scene: SceneSpec; accent: string }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const modelScene = scene.diagramData?.modelScene;
  const pulse = 0.65 + Math.sin((frame / fps) * Math.PI * 2.5) * 0.2;
  const customAssets = modelScene?.assets ?? [];
  const useWifiPreset = modelScene?.preset === 'wifi-ap-pc' || (!modelScene && scene.domain === 'wifi');
  const objects = resolveScene3dObjects(scene);
  const lighting = modelScene?.lighting ?? 'technical';
  const environment = modelScene?.environment ?? 'dark-studio';

  return (
    <ThreeCanvas
      width={1920}
      height={1080}
      camera={{ position: [-0.5, 2.3, 7.4], fov: 34 }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <DirectorCamera shots={modelScene?.shots ?? []} sceneDurationSeconds={scene.durationSeconds} />
      <ambientLight intensity={lighting === 'dramatic' ? 0.25 : 0.65} />
      <directionalLight position={[-4, 7, 6]} intensity={lighting === 'softbox' ? 1.6 : 2.4} color="#D8EEFF" />
      <pointLight position={[0, 2.4, 2]} intensity={lighting === 'dramatic' ? 6 : 4.5} color={accent} distance={12} />
      <mesh position={[0, -0.76, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[7.5, 96]} />
        <meshStandardMaterial
          color={environment === 'signal-space' ? '#0B1324' : environment === 'engineering-lab' ? '#0B1118' : '#07101A'}
          roughness={environment === 'dark-studio' ? 0.82 : 0.6}
          metalness={environment === 'engineering-lab' ? 0.28 : 0.16}
        />
      </mesh>
      {customAssets.length > 0 ? (
        customAssets.map((asset, index) => {
          const url = asset.url.startsWith('http')
            ? asset.url
            : staticFile(asset.url.replace(/^\//, ''));
          return (
            <NormalizedModel
              key={`${asset.url}-${index}`}
              url={url}
              targetSize={asset.targetSize ?? 2}
              position={asset.position ?? [index * 1.6 - (customAssets.length - 1) * 0.8, -0.2, 0]}
              rotation={asset.rotation}
              endPosition={asset.endPosition}
              endRotation={asset.endRotation}
            />
          );
        })
      ) : useWifiPreset ? (
        <>
          <RouterModel targetSize={1.45} position={[0.15, -0.05, 0]} rotation={[0, 0.22, 0]} />
          <LaptopModel targetSize={2.6} position={[2.35, -0.15, 0]} rotation={[0, -0.4, 0]} />
          <WirelessPacket offset={0} color={accent} />
          <WirelessPacket offset={0.5} color="#FFFFFF" reverse />
          {[0.55, 0.92, 1.3].map((radius, index) => (
            <mesh key={radius} position={[0.15, 0.05, -0.1]} rotation-x={Math.PI / 2}>
              <torusGeometry args={[radius, 0.018, 12, 72, Math.PI * 1.05]} />
              <meshBasicMaterial color={accent} transparent opacity={pulse * (0.65 - index * 0.13)} />
            </mesh>
          ))}
        </>
      ) : (
        <Abstract3dObjects accent={accent} objects={objects} />
      )}
    </ThreeCanvas>
  );
};

export const BlenderWifiStage: React.FC<{ scene: SceneSpec; accent: string }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const reveal = spring({ frame, fps, config: { damping: 18, stiffness: 180, mass: 0.72 } });
  const keyPoints = scene.keyPoints.slice(0, 3);

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#05070B' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(circle at 72% 42%, ${accent}24 0%, transparent 38%), linear-gradient(145deg, #0A111B 0%, #05070B 62%, #10151D 100%)`,
        }}
      />
      <Suspense fallback={null}>
        <ModelScene scene={scene} accent={accent} />
      </Suspense>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(90deg, rgba(5,7,11,0.94) 0%, rgba(5,7,11,0.68) 31%, transparent 62%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 82,
          top: 90,
          width: 760,
          opacity: reveal,
          translate: `0px ${interpolate(reveal, [0, 1], [30, 0], { easing: Easing.out(Easing.cubic) })}px`,
        }}
      >
        <div style={{ color: accent, fontFamily: '"JetBrains Mono", Consolas, monospace', fontSize: 20, fontWeight: 800 }}>
          3D MODEL SCENE / {scene.subtitle.toUpperCase()}
        </div>
        <h2 style={{ margin: '18px 0 0', color: '#F8FAFC', fontSize: 70, lineHeight: 1.02, letterSpacing: 0 }}>
          {scene.title}
        </h2>
        <div style={{ marginTop: 24, color: '#A9B5C7', fontSize: 30, lineHeight: 1.4 }}>
          {scene.script}
        </div>
        {keyPoints.length > 0 && (
          <div style={{ marginTop: 34, display: 'grid', gap: 12 }}>
            {keyPoints.map((point, index) => (
              <div key={`${point}-${index}`} style={{ display: 'flex', alignItems: 'center', gap: 14, color: '#E7EDF5', fontSize: 23 }}>
                <span style={{ width: 9, height: 9, backgroundColor: accent, boxShadow: `0 0 18px ${accent}` }} />
                <span>{point}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div
        style={{
          position: 'absolute',
          right: 74,
          bottom: 64,
          padding: '13px 17px',
          borderLeft: `3px solid ${accent}`,
          background: '#05070BD9',
          color: '#CBD5E1',
          fontFamily: '"JetBrains Mono", Consolas, monospace',
          fontSize: 15,
          lineHeight: 1.5,
        }}
      >
        3D MODEL MODE
        <br />
        <span style={{ color: accent }}>{scene.domain === 'wifi' ? 'AP + PC / GLB PACK' : 'SCENE-AUTHORED 3D'}</span>
      </div>
    </AbsoluteFill>
  );
};
