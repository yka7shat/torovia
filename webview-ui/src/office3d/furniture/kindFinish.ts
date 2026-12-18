import {
  VOXEL_CABINET_COLOR,
  VOXEL_CHAIR_FRAME_COLOR,
  VOXEL_LAMP_COLOR,
  VOXEL_METAL_COLOR,
  VOXEL_MONITOR_COLOR,
  VOXEL_RUBBER_COLOR,
  VOXEL_SINK_COLOR,
  VOXEL_SPLASHBACK_COLOR,
  VOXEL_STONE_TOP_COLOR,
  VOXEL_WOOD_COLOR,
  VOXEL_WOOD_DARK_COLOR,
  VOXEL_WORKTOP_COLOR,
} from '../../constants.js';
import type { Finish } from '../world/realMaterials.js';
import type { FurnitureKind, ModelBox } from './furnitureModels.js';

/**
 * Tara HQ2: the finish a furniture part gets when its recipe doesn't name one.
 * First the shared colours that always mean one material (the metal grey is
 * metal, the chair-frame black is plastic...), then the kind's usual material.
 */
const COLOR_FINISH: Record<string, Finish> = {
  [VOXEL_METAL_COLOR]: 'metal',
  [VOXEL_CHAIR_FRAME_COLOR]: 'plastic',
  [VOXEL_MONITOR_COLOR]: 'plastic',
  [VOXEL_LAMP_COLOR]: 'metal',
  [VOXEL_RUBBER_COLOR]: 'rubber',
  [VOXEL_SINK_COLOR]: 'metal',
  [VOXEL_WORKTOP_COLOR]: 'stone',
  [VOXEL_STONE_TOP_COLOR]: 'stone',
  [VOXEL_SPLASHBACK_COLOR]: 'ceramic',
  [VOXEL_CABINET_COLOR]: 'metal',
  [VOXEL_WOOD_COLOR]: 'wood',
  [VOXEL_WOOD_DARK_COLOR]: 'wood',
};

const KIND_FINISH: Partial<Record<FurnitureKind, Finish>> = {
  desk: 'wood',
  lowTable: 'wood',
  chair: 'wood',
  stool: 'wood',
  shelf: 'wood',
  counter: 'paint',
  reception: 'wood',
  logoWall: 'wood',
  pingPong: 'paint',
  foosball: 'wood',
  cushionedChair: 'fabric',
  sofa: 'fabric',
  beanBag: 'fabric',
  bed: 'fabric',
  officeChair: 'fabric',
  plant: 'leaf',
  largePlant: 'leaf',
  cactus: 'leaf',
  hangingPlant: 'leaf',
  pot: 'ceramic',
  computer: 'plastic',
  tv: 'plastic',
  revenueScreen: 'plastic',
  cinemaScreen: 'plastic',
  serverRack: 'metal',
  arcade: 'plastic',
  camera: 'plastic',
  ringLight: 'plastic',
  mic: 'metal',
  mug: 'ceramic',
  bin: 'metal',
  fridge: 'metal',
  filingCabinet: 'metal',
  lamp: 'metal',
  floorLamp: 'metal',
  treadmill: 'rubber',
  dumbbellRack: 'metal',
  weightBench: 'leather',
  punchingBag: 'leather',
  gong: 'metal',
  neonSign: 'plastic',
};

export function finishFor(kind: FurnitureKind, box: ModelBox): Finish {
  return COLOR_FINISH[box.color.toLowerCase()] ?? KIND_FINISH[kind] ?? 'paint';
}
