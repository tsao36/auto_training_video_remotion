import {Box3, Euler, Group, Object3D, Vector3} from 'three';

export type Vec3 = [number, number, number];
/** `floor`: the model's lowest point sits on the stage floor. `center`: the model is placed by its centre (hovering). */
export type Anchor = 'floor' | 'center';

export type ModelEntry = {
  /** Path under public/. */
  readonly file: string;
  /** Rotation that turns the authored model upright and facing the camera (+Z). */
  readonly orientation: Vec3;
  readonly anchor: Anchor;
};

// Flat Blender devices are exported lying on their back.
const STAND_UP: Vec3 = [Math.PI / 2, 0, 0];
const AS_AUTHORED: Vec3 = [0, 0, 0];

/** Add each new model here once; scenes then only say where it goes and how to turn it. */
export const MODEL_LIBRARY = {
  // laptop.glb is authored with its screen facing +X.
  laptop: {file: 'models/laptop.glb', orientation: [0, -Math.PI / 2, 0], anchor: 'floor'},
  router: {file: 'models/modern-router.glb', orientation: AS_AUTHORED, anchor: 'floor'},
  phone: {file: 'models/bt-phone.glb', orientation: STAND_UP, anchor: 'center'},
  watch: {file: 'models/bt-watch.glb', orientation: STAND_UP, anchor: 'center'},
  sensor: {file: 'models/bt-sensor.glb', orientation: STAND_UP, anchor: 'center'},
  chip: {file: 'models/bt-chip.glb', orientation: STAND_UP, anchor: 'center'},
  earbuds: {file: 'models/bt-earbuds.glb', orientation: AS_AUTHORED, anchor: 'center'},
  speaker: {file: 'models/bt-speaker.glb', orientation: AS_AUTHORED, anchor: 'center'},
} satisfies Record<string, ModelEntry>;

export type ModelName = keyof typeof MODEL_LIBRARY;

/**
 * Scales a copy of `source` so its longest side equals `size`, centres it, and reports
 * how far its centre must sit above the floor once oriented and turned by `rotation`.
 */
export const fitModel = (source: Object3D, size: number, orientation: Vec3, rotation: Vec3) => {
  const model = source.clone(true);
  const bounds = new Box3().setFromObject(model);
  const dims = bounds.getSize(new Vector3());
  const scale = size / Math.max(dims.x, dims.y, dims.z, 0.0001);
  const offset = bounds.getCenter(new Vector3()).multiplyScalar(-scale).toArray() as Vec3;

  const probe = model.clone(true);
  probe.scale.multiplyScalar(scale);
  probe.position.multiplyScalar(scale).add(new Vector3(...offset));
  const oriented = new Group().add(probe);
  oriented.rotation.copy(new Euler(...orientation));
  const turned = new Group().add(oriented);
  turned.rotation.copy(new Euler(...rotation));
  turned.updateMatrixWorld(true);
  const restHeight = -new Box3().setFromObject(turned).min.y;

  return {model, scale, offset, restHeight};
};
