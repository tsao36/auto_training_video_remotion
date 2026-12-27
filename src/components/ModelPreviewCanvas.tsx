import React, { Component, Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import { Box3, Vector3 } from 'three';

class PreviewErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidUpdate(prevProps: { children: React.ReactNode; fallback: React.ReactNode }) {
    if (prevProps.children !== this.props.children && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

const NormalizedGlbMesh: React.FC<{ url: string }> = ({ url }) => {
  const gltf = useGLTF(url);
  const normalized = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    const bounds = new Box3().setFromObject(cloned);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
    const scale = 2.1 / maxDim;
    return {
      model: cloned,
      scale,
      position: center.multiplyScalar(-scale).toArray() as [number, number, number],
    };
  }, [gltf.scene]);

  return <primitive object={normalized.model} scale={normalized.scale} position={normalized.position} />;
};

export const ModelPreviewCanvas: React.FC<{ modelUrl: string; height?: number }> = ({
  modelUrl,
  height = 310,
}) => {
  return (
    <div
      className="relative w-full overflow-hidden bg-[#0B0A09]"
      style={{ height }}
    >
      <PreviewErrorBoundary
        fallback={
          <div className="grid h-full place-items-center px-4 text-center text-xs text-slate-400">
            無法在瀏覽器中預覽此 3D 模型，但模型檔案已儲存並可供 Remotion 渲染使用。
          </div>
        }
      >
        <Canvas camera={{ position: [0, 1.1, 3.6], fov: 38 }} dpr={[1, 2]}>
          <ambientLight intensity={0.9} />
          <directionalLight position={[4, 6, 5]} intensity={2.1} color="#E2F2FF" />
          <directionalLight position={[-4, 3, -3]} intensity={0.9} color="#38BDF8" />
          <Suspense fallback={null}>
            <NormalizedGlbMesh url={modelUrl} />
          </Suspense>
          <OrbitControls enablePan={false} autoRotate autoRotateSpeed={1.6} />
        </Canvas>
      </PreviewErrorBoundary>
      <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-slate-950/75 px-2 py-1 text-[10px] text-slate-300">
        拖曳旋轉 · 滾輪縮放 (3D GLB)
      </div>
    </div>
  );
};
