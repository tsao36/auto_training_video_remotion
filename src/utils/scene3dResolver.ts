import type { Scene3dObject, Scene3dObjectKind, SceneSpec } from '../types/training';

const SEMANTIC_RENDER_PATTERNS: Array<{ kind: Scene3dObjectKind; label: string; pattern: RegExp }> = [
  { kind: 'router', label: 'Wi-Fi access point', pattern: /\b(?:access point|router)\b|路由器|基地台/i },
  { kind: 'laptop', label: 'Laptop / PC', pattern: /\b(?:laptop|pc|client|phone|mobile|smartphone)\b|筆電|電腦|手機|行動裝置/i },
  { kind: 'transmitter', label: 'Signal transmitter', pattern: /發射器|發送器|transmitter/i },
  { kind: 'receiver', label: 'Signal receiver', pattern: /接收器|receiver/i },
  { kind: 'room', label: 'Room', pattern: /房間|空間|room/i },
  { kind: 'wall', label: 'Wall', pattern: /牆面|牆|wall/i },
  { kind: 'person', label: 'Little Detective', pattern: /小偵探|偵探|小人|小朋友|朋友|人員|detective|person|people/i },
  { kind: 'signal', label: 'Wi-Fi signal', pattern: /訊號|信號|回聲|脈衝|彈力球|圓球|signal|echo|pulse/i },
  { kind: 'toy-car', label: 'Toy Car', pattern: /玩具車|小車|toy car/i },
  { kind: 'windmill', label: 'Windmill', pattern: /小風車|風車|windmill|pinwheel/i },
  { kind: 'magnifying-glass', label: 'Magnifying Glass', pattern: /放大鏡|magnifying glass/i },
  { kind: 'door', label: 'Door', pattern: /門口|大門|door/i },
  { kind: 'light', label: 'Light / Lamp', pattern: /小夜燈|床邊燈|燈泡|智慧燈|\b燈\b|lamp|light bulb/i },
  { kind: 'lock', label: 'Privacy Lock', pattern: /鎖|隱私|privacy|protected|lock/i },
  { kind: 'bed', label: 'Bed', pattern: /床邊|床|bed/i },
  { kind: 'pet', label: 'Pet', pattern: /毛小孩|寵物|pet|走失/i },
  { kind: 'checkmark', label: 'Check Mark', pattern: /勾選|核對|checklist|tick/i },
  { kind: 'arrow-path', label: 'Path / Arrow', pattern: /箭頭|路徑|動線|流程|path|arrow/i },
  { kind: 'switch', label: 'Switch', pattern: /開關|按鍵|switch|toggle/i },
  { kind: 'device', label: 'Wi-Fi Device', pattern: /裝置|設備|device|感測器/i },
  { kind: 'question-box', label: 'Question Box', pattern: /問號|問題|question/i },
  { kind: 'face', label: 'Smile / Face', pattern: /笑臉|表情|face/i },
  { kind: 'heart', label: 'Heart / Care', pattern: /愛心|守護|care|heart/i },
  { kind: 'disc', label: 'KPI Disc', pattern: /圓盤|disc|KPI|指標/i },
  { kind: 'ball', label: 'Toy Ball', pattern: /玩具球|小球|球體|ball/i },
  { kind: 'plant', label: 'Plant', pattern: /植物|花草|plant/i },
  { kind: 'obstacle', label: 'Obstacle', pattern: /障礙物|雜物|玩具堆|冰箱|obstacle|clutter/i },
  { kind: 'packet', label: 'Data packet', pattern: /封包|資料包|packet|data frame/i },
];

export const resolveScene3dObjects = (scene: SceneSpec): Scene3dObject[] => {
  const existing = scene.diagramData?.modelScene?.objects ?? [];
  const context = scene.visualDescription?.trim() || [scene.script, scene.title, ...scene.keyPoints].filter(Boolean).join(' ');
  const semantic = SEMANTIC_RENDER_PATTERNS.filter(({ pattern }) => pattern.test(context)).slice(0, 4);
  if (semantic.length === 0 && existing.some((object) => object.kind)) return existing;
  const source = semantic.length > 0
    ? semantic
    : (scene.diagramData?.modelScene?.labels ?? scene.keyPoints.slice(0, 4)).map((label) => ({
        kind: 'generic' as const,
        label,
      }));
  const count = Math.max(2, source.length);

  return source.map(({ kind, label }, index) => {
    const previous = existing.find((object) => object.kind === kind);
    const previousWasDirected = Boolean(previous?.kind);
    const defaultStartX = -1.8 + index * (3.6 / Math.max(1, count - 1));
    const defaultEndX = -1.5 + index * (3 / Math.max(1, count - 1));
    const rolePosition: Partial<Record<Scene3dObjectKind, [number, number, number]>> = {
      router: [-1.8, -0.1, 0],
      laptop: [1.8, -0.1, 0],
      person: [0.85, -0.08, 0.15],
      wall: [-1.85, -0.05, 0],
      room: [0, -0.42, -0.3],
      signal: [-0.35, 0.05, 0.95],
      transmitter: [-1.6, -0.08, 0.15],
      receiver: [1.6, -0.08, 0.15],
      obstacle: [0, -0.08, -0.15],
      'toy-car': [-0.65, -0.28, 0.2],
      windmill: [-0.65, 0.48, 0.2],
      'magnifying-glass': [1.55, 0.18, 0.15],
      door: [1.65, -0.05, -0.15],
      packet: [0, 0.45, 0.5],
      light: [-1.25, 0.35, 0.05],
      lock: [1.25, 0.05, 0.1],
      bed: [0.65, -0.2, -0.1],
      pet: [1.35, -0.2, 0.2],
      checkmark: [-0.8, 0.2, 0.2],
      'arrow-path': [0, 0.25, 0.8],
      switch: [1.35, 0.05, 0],
      device: [-1.25, -0.05, 0],
      'question-box': [0.8, 0.1, 0.2],
      face: [0.4, 0.2, 0.1],
      heart: [1.1, 0.35, 0.15],
      disc: [0.7, 0.1, 0],
      ball: [-0.75, 0.1, 0.55],
      plant: [1.45, -0.08, -0.1],
      generic: [defaultStartX, -0.15, index % 2 === 0 ? 0.2 : -0.35],
    };
    const start = rolePosition[kind] ?? rolePosition.generic!;
    const end: [number, number, number] = [start[0] + (kind === 'signal' || kind === 'packet' ? -0.18 : 0.08), start[1] + 0.08, start[2]];
    return {
      id: previous?.id ?? `${kind}-${index + 1}`,
      label,
      kind,
      shape: kind === 'signal' ? 'sphere' : 'box',
      startPosition: previousWasDirected ? previous!.startPosition : (kind === 'generic' ? [defaultStartX, -0.15, start[2]] : start),
      endPosition: previousWasDirected ? previous!.endPosition : (kind === 'generic' ? [defaultEndX, 0.05, start[2]] : end),
      targetSize: previousWasDirected ? previous!.targetSize : (kind === 'room' ? 1.35 : kind === 'person' ? 1.18 : kind === 'wall' ? 1 : 0.9),
    };
  });
};
