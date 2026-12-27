import {ContactShadows} from '@react-three/drei';
import {ThreeCanvas} from '@remotion/three';
import React, {createContext, useContext} from 'react';
import {StudioEnvironment} from '../components/StudioEnvironment';
import type {Vec3} from './modelLibrary';

const FloorContext = createContext(-0.8);
export const useFloorY = () => useContext(FloorContext);

type StudioCanvasProps = {
  width: number;
  height: number;
  camera?: {position: Vec3; fov?: number};
  style?: React.CSSProperties;
  rimColor?: string;
  accentColor?: string;
  ambient?: number;
  /** Scene-specific lights. Omit to get the default key light. */
  lights?: React.ReactNode;
  floor?: {y?: number; radius?: number; color?: string; roughness?: number; metalness?: number; reflection?: number};
  children: React.ReactNode;
};

/** The shared 3D stage: reflections, lights, floor and contact shadows. Camera moves stay with the scene. */
export const StudioCanvas: React.FC<StudioCanvasProps> = ({
  width,
  height,
  camera,
  style,
  rimColor = '#7DB7FF',
  accentColor = '#FFAD42',
  ambient = 0.35,
  lights,
  floor = {},
  children,
}) => {
  const {y = -0.8, radius = 7, color = '#0E1520', roughness = 0.85, metalness = 0.1, reflection = 0.5} = floor;
  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{position: camera?.position ?? [0, 1.6, 6], fov: camera?.fov ?? 34}}
      style={style}
      gl={{antialias: true}}
    >
      <FloorContext.Provider value={y}>
        <StudioEnvironment rimColor={rimColor} accentColor={accentColor} />
        <ambientLight intensity={ambient} />
        {lights ?? <directionalLight position={[3, 6, 5]} intensity={1.8} color="#FFF1DC" />}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]}>
          <circleGeometry args={[radius, 96]} />
          <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} envMapIntensity={reflection} />
        </mesh>
        <ContactShadows position={[0, y + 0.01, 0]} opacity={0.75} scale={12} blur={2.2} far={2.4} resolution={1024} frames={Infinity} />
        {children}
      </FloorContext.Provider>
    </ThreeCanvas>
  );
};
