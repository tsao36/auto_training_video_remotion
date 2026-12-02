import { useGLTF } from '@react-three/drei';
import { ThreeCanvas } from '@remotion/three';
import React, { Suspense, useMemo } from 'react';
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
import type { SceneSpec } from '../../types/training';

const ROUTER_URL = staticFile('models/modern-router.glb');
const LAPTOP_URL = staticFile('models/laptop.glb');

interface ModelProps {
  targetSize: number;
  position: [number, number, number];
  rotation?: [number, number, number];
}

const NormalizedModel: React.FC<ModelProps & { url: string }> = ({
  url,
  targetSize,
  position,
  rotation = [0, 0, 0],
}) => {
  const gltf = useGLTF(url);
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
    <group position={position} rotation={rotation}>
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

const Abstract3dObjects: React.FC<{ accent: string; count: number }> = ({ accent, count }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const objectCount = Math.max(2, Math.min(4, count));
  const entries = Array.from({ length: objectCount }, (_, index) => index);

  return (
    <group>
      {entries.map((index) => {
        const angle = (index / objectCount) * Math.PI * 2;
        const radius = objectCount === 2 ? 1.25 : 1.65;
        const x = Math.cos(angle) * radius + 0.7;
        const z = Math.sin(angle) * radius;
        const y = 0.15 + Math.sin((frame / fps) * 1.8 + index) * 0.12;
        return (
          <group key={index} position={[x, y, z]} rotation={[0.18, (frame / fps) * 0.28 + index, 0.06]}>
            {index % 2 === 0 ? (
              <mesh>
                <boxGeometry args={[0.92, 0.92, 0.92]} />
                <meshPhysicalMaterial color={index === 0 ? accent : '#DCE6F2'} metalness={0.35} roughness={0.28} />
              </mesh>
            ) : (
              <mesh>
                <icosahedronGeometry args={[0.58, 1]} />
                <meshStandardMaterial color={index === 3 ? '#34D399' : '#FBBF24'} emissive={accent} emissiveIntensity={0.22} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
};

const ModelScene: React.FC<{ scene: SceneSpec; accent: string }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const modelScene = scene.diagramData?.modelScene;
  const cameraX = interpolate(frame, [0, durationInFrames], [-0.18, 0.32]);
  const pulse = 0.65 + Math.sin((frame / fps) * Math.PI * 2.5) * 0.2;
  const customAssets = modelScene?.assets ?? [];
  const useWifiPreset = modelScene?.preset === 'wifi-ap-pc' || (!modelScene && scene.domain === 'wifi');

  return (
    <ThreeCanvas
      width={1920}
      height={1080}
      camera={{ position: [cameraX, 2.3, 7.4], fov: 34 }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <ambientLight intensity={0.65} />
      <directionalLight position={[-4, 7, 6]} intensity={2.4} color="#D8EEFF" />
      <pointLight position={[0, 2.4, 2]} intensity={4.5} color={accent} distance={12} />
      <mesh position={[0, -0.76, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[7.5, 96]} />
        <meshStandardMaterial color="#07101A" roughness={0.68} metalness={0.2} />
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
        <Abstract3dObjects accent={accent} count={modelScene?.labels?.length ?? scene.keyPoints.length} />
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
