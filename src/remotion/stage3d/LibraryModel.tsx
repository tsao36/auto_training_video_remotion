import {useGLTF} from '@react-three/drei';
import React, {useMemo} from 'react';
import {staticFile} from 'remotion';
import {type Anchor, fitModel, MODEL_LIBRARY, type ModelName, type Vec3} from './modelLibrary';
import {useFloorY} from './StudioCanvas';

type LibraryModelProps = {
  name: ModelName;
  /** Longest side, in scene units. */
  size: number;
  /** For floor-anchored models the y value is a lift above the floor (usually 0). */
  position?: Vec3;
  /** Turn relative to "upright and facing the camera". */
  rotation?: Vec3;
  anchor?: Anchor;
  /** Entrance animation scale; the model keeps its footing while it grows. */
  grow?: number;
};

export const LibraryModel: React.FC<LibraryModelProps> = ({
  name,
  size,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  anchor,
  grow = 1,
}) => {
  const entry = MODEL_LIBRARY[name];
  const gltf = useGLTF(staticFile(entry.file));
  const floorY = useFloorY();
  const [rx, ry, rz] = rotation;
  const fitted = useMemo(
    () => fitModel(gltf.scene, size, entry.orientation, [rx, ry, rz]),
    [gltf.scene, size, entry, rx, ry, rz],
  );
  const y = (anchor ?? entry.anchor) === 'floor' ? floorY + fitted.restHeight * grow + position[1] : position[1];

  return (
    <group position={[position[0], y, position[2]]} scale={grow}>
      {/* Yaw is applied after tilt, so models turn without rolling. */}
      <group rotation={[0, ry, 0]}>
        <group rotation={[rx, 0, rz]}>
          <group rotation={entry.orientation}>
            <primitive object={fitted.model} scale={fitted.scale} position={fitted.offset} />
          </group>
        </group>
      </group>
    </group>
  );
};

export const preloadLibrary = (names: readonly ModelName[]) => {
  for (const name of names) useGLTF.preload(staticFile(MODEL_LIBRARY[name].file));
};
