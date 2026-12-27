import {Environment, Lightformer} from '@react-three/drei';
import React from 'react';

/**
 * Soft studio reflections for metallic and glossy materials.
 * Built from Lightformers so renders never fetch an HDRI from a CDN.
 */
export const StudioEnvironment: React.FC<{rimColor: string; accentColor: string}> = ({rimColor, accentColor}) => (
  <Environment resolution={256} frames={1}>
    <Lightformer intensity={2.5} position={[0, 5, 1]} rotation-x={Math.PI / 2} scale={[10, 5, 1]} />
    <Lightformer intensity={1} position={[0, 2, 6]} rotation-y={Math.PI} scale={[8, 2, 1]} />
    <Lightformer intensity={2} position={[-5, 1.5, -1]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} color={rimColor} />
    <Lightformer intensity={1.8} position={[5, 1.5, -1]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} color={accentColor} />
  </Environment>
);
