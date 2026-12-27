import fs from 'node:fs';

interface Direction {
  mode: 'concrete-3d' | 'abstract-remotion';
  objects: string[];
  relations: string[];
  overlays: string[];
  elements: string[];
}

const directions: Record<number, Direction> = {
  1: { mode: 'concrete-3d', objects: ['toy-car', 'windmill', 'magnifying-glass'], relations: ['windmill attached_to toy-car'], overlays: [], elements: [] },
  2: { mode: 'concrete-3d', objects: ['ball', 'ball', 'ball'], relations: ['three balls arranged as ordered lesson markers'], overlays: ['highlight first ball'], elements: [] },
  3: { mode: 'concrete-3d', objects: ['signal', 'wall'], relations: ['signal pulse reflects_from wall'], overlays: ['return pulse path'], elements: [] },
  4: { mode: 'concrete-3d', objects: ['transmitter', 'room', 'receiver'], relations: ['transmitter emits_toward room', 'room reflects_toward receiver'], overlays: ['signal path'], elements: [] },
  5: { mode: 'concrete-3d', objects: ['person', 'person', 'ball', 'wall'], relations: ['person throws ball toward wall', 'ball returns to second person'], overlays: ['ball trajectory'], elements: [] },
  6: { mode: 'concrete-3d', objects: ['room', 'room', 'obstacle'], relations: ['empty room compared_with cluttered room'], overlays: ['clear echo', 'distorted echo'], elements: [] },
  7: { mode: 'concrete-3d', objects: ['obstacle', 'wall', 'person', 'person'], relations: ['obstacle blocks signal', 'people move inside same area'], overlays: ['failure paths'], elements: [] },
  8: { mode: 'concrete-3d', objects: ['ball', 'wall'], relations: ['ball pulse reflects from wall'], overlays: ['echo pulse'], elements: [] },
  9: { mode: 'concrete-3d', objects: ['wall', 'signal'], relations: ['signal approaches wall'], overlays: ['pulse line'], elements: [] },
  10: { mode: 'concrete-3d', objects: ['ball', 'device', 'device', 'device'], relations: ['ball passes three checkpoints in order'], overlays: ['send', 'wait', 'analyze'], elements: [] },
  11: { mode: 'concrete-3d', objects: ['door', 'person'], relations: ['person knocks on door', 'echo emerges behind door'], overlays: ['sound pulse'], elements: [] },
  12: { mode: 'concrete-3d', objects: ['disc', 'disc', 'disc'], relations: ['three discs represent clarity, stability, and accuracy'], overlays: ['high-middle-low metric labels'], elements: [] },
  13: { mode: 'abstract-remotion', objects: [], relations: [], overlays: [], elements: ['state', 'flow', 'caption'] },
  14: { mode: 'concrete-3d', objects: ['ball', 'arrow-path', 'checkmark'], relations: ['ball advances through send, wait, and observe markers'], overlays: ['three-step timing'], elements: [] },
  15: { mode: 'concrete-3d', objects: ['light', 'lock'], relations: ['light beside lock represent convenience and protection'], overlays: ['smile and warning symbols'], elements: [] },
  16: { mode: 'concrete-3d', objects: ['light', 'person', 'pet', 'person'], relations: ['light turns on for nearby person', 'person finds pet'], overlays: ['fall reminder'], elements: [] },
  17: { mode: 'concrete-3d', objects: ['light', 'heart', 'person'], relations: ['light and heart support person without becoming a visible character'], overlays: ['invisible helper'], elements: [] },
  18: { mode: 'concrete-3d', objects: ['light', 'lock'], relations: ['light compared_with lock'], overlays: ['benefit and privacy labels'], elements: [] },
  19: { mode: 'abstract-remotion', objects: [], relations: [], overlays: [], elements: ['checklist', 'caption'] },
  20: { mode: 'concrete-3d', objects: ['light', 'lock'], relations: ['light balanced_with lock'], overlays: ['quote emphasis'], elements: [] },
  21: { mode: 'concrete-3d', objects: ['bed', 'light', 'person'], relations: ['person approaches bed', 'light turns_on after detection'], overlays: ['detection pulse'], elements: [] },
  22: { mode: 'concrete-3d', objects: ['room', 'pet', 'arrow-path'], relations: ['pet moves through room', 'camera follows estimated route'], overlays: ['tracked path'], elements: [] },
  23: { mode: 'concrete-3d', objects: ['person', 'toy-car'], relations: ['person gesture controls toy-car start and stop'], overlays: ['gesture response'], elements: [] },
  24: { mode: 'abstract-remotion', objects: [], relations: [], overlays: [], elements: ['checklist', 'caption'] },
  25: { mode: 'concrete-3d', objects: ['question-box', 'switch', 'device'], relations: ['ask, switch off, and position represented as three ordered props'], overlays: ['step labels'], elements: [] },
  26: { mode: 'concrete-3d', objects: ['device', 'obstacle', 'arrow-path'], relations: ['device moves_high', 'obstacle moved_away'], overlays: ['before-after markers'], elements: [] },
  27: { mode: 'abstract-remotion', objects: [], relations: [], overlays: [], elements: ['question-box', 'caption'] },
  28: { mode: 'concrete-3d', objects: ['device', 'light', 'person'], relations: ['device placed high in room', 'person watches light turn on'], overlays: ['task completion'], elements: [] },
  29: { mode: 'concrete-3d', objects: ['person', 'person', 'pet', 'room'], relations: ['detective cares for family and pet in one room'], overlays: [], elements: [] },
  30: { mode: 'concrete-3d', objects: ['question-box', 'question-box', 'question-box'], relations: ['boxes illuminate in question order'], overlays: ['interactive answer labels'], elements: [] },
  31: { mode: 'concrete-3d', objects: ['pet', 'plant', 'light'], relations: ['three application ideas shown as physical miniatures'], overlays: ['connecting path'], elements: [] },
  32: { mode: 'abstract-remotion', objects: [], relations: [], overlays: [], elements: ['checklist', 'caption'] },
  33: { mode: 'concrete-3d', objects: ['face', 'lock'], relations: ['face and lock lifted together'], overlays: ['shared responsible-use label'], elements: [] },
  34: { mode: 'concrete-3d', objects: ['disc', 'disc', 'disc'], relations: ['three recap discs presented left to right'], overlays: ['echo', 'flow', 'light'], elements: [] },
};

function migrateDescription(description: string, direction: Direction): string {
  const clean = description.replace(/\n\[(?:具體 3D|抽象模式)\][\s\S]*$/, '').trim();
  if (direction.mode === 'abstract-remotion') {
    return `[抽象模式] ${clean}\n[Remotion 元素] ${direction.elements.join('、')}；不建立額外實體物件。`;
  }
  return `[具體 3D] ${clean}\n[具體物件] ${direction.objects.join('、')}。\n[關係] ${direction.relations.join('；')}。${direction.overlays.length ? `\n[抽象疊加] ${direction.overlays.join('、')}。` : ''}`;
}

const filePath = process.argv[2];
if (!filePath) throw new Error('Usage: tsx scripts/migrate-visual-direction.ts <project.json>');

const record = JSON.parse(fs.readFileSync(filePath, 'utf8'));
const project = record.project;
if (!project?.scenes?.length) throw new Error('Project file has no scenes.');

for (const scene of project.scenes) {
  const direction = directions[scene.index + 1];
  if (!direction) throw new Error(`No visual direction for scene ${scene.index + 1}.`);
  scene.visualDescription = migrateDescription(scene.visualDescription || '', direction);
  scene.diagramData ??= {};
  scene.diagramData.modelScene ??= { preset: 'abstract-3d' };
  Object.assign(scene.diagramData.modelScene, {
    visualMode: direction.mode,
    concreteObjects: direction.objects,
    objectRelations: direction.relations,
    abstractOverlays: direction.overlays,
    remotionElements: direction.elements,
  });
  if (direction.mode === 'abstract-remotion') {
    scene.remotionPrimitives = Array.from(new Set([...(scene.remotionPrimitives || []), 'popping-word-captions']));
  } else {
    scene.remotionPrimitives = [];
  }
}

record.updatedAt = new Date().toISOString();
fs.writeFileSync(filePath, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
console.log(`Migrated ${project.scenes.length} scenes: ${project.scenes.filter((scene: any) => scene.diagramData.modelScene.visualMode === 'concrete-3d').length} concrete, ${project.scenes.filter((scene: any) => scene.diagramData.modelScene.visualMode === 'abstract-remotion').length} abstract-remotion.`);
