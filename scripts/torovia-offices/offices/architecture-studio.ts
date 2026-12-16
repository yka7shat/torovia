/**
 * Architecture Studio: a C-shaped drafting studio wrapped round the model shop
 * in the middle of the floor. Drafting tables run along the north windows, CAD
 * benches down both sides, project pods along the south; then the crit room,
 * the material library and reception. Outside the east wall, an open roof
 * terrace (no walls, just planters and sky).
 *
 *   rows 3-10   drafting tables ──────────────────┐
 *   rows 11-26  CAD bench │ [ model shop ] │ CAD bench │  roof terrace
 *   rows 27-34  project pods ─────────────────────┘     (cols 44-55)
 *   rows 36-44  crit room │ material library │ reception (front door)
 */
import { Office, R, type OfficePlan } from '../builder.js';
import {
  bench,
  boardroom,
  cafeTable,
  FLOORS,
  lounge,
  plantRow,
  pod,
  RUGS,
  TINTS,
  WALLS,
} from '../office-kit.js';

function build(): Office {
  const o = new Office('architecture-studio', 56, 47, WALLS.white);
  o.wall(R(0, 2, 43, 45));

  o.room('Studio', '#c8b898', R(1, 3, 42, 34), FLOORS.ash);
  o.wall(R(12, 11, 31, 26));
  o.room('Model Shop', '#8a8a7a', R(13, 12, 30, 25), FLOORS.concrete);
  o.door(R(21, 11, 22, 11), FLOORS.concrete);
  o.door(R(21, 26, 22, 26), FLOORS.concrete);
  o.room('Crit Room', '#a86a5a', R(1, 36, 14, 44), FLOORS.carpetGrey);
  o.room('Material Library', '#8a7a5a', R(16, 36, 27, 44), FLOORS.oak);
  o.room('Reception', '#d8c8a8', R(29, 36, 42, 44), FLOORS.terrazzo);
  o.door(R(7, 35, 8, 35), FLOORS.carpetGrey);
  o.door(R(21, 35, 22, 35), FLOORS.oak);
  o.door(R(35, 35, 36, 35), FLOORS.terrazzo);
  o.floor(R(29, 46, 42, 46), FLOORS.slate);
  o.door(R(34, 45, 37, 45), FLOORS.terrazzo, 'Reception');

  // The terrace: grass with a decking path, open to the sky.
  o.room('Roof Terrace', '#6a9a5a', R(44, 3, 55, 44), FLOORS.grass);
  o.floor(R(44, 20, 55, 23), FLOORS.oak);
  o.floor(R(48, 3, 50, 44), FLOORS.oak);
  o.door(R(43, 20, 43, 23), FLOORS.oak, 'Roof Terrace');

  // ── Drafting tables under the north windows ──
  for (const c of [2, 10, 18, 26, 34]) o.hang('TO_BLUEPRINT', c, 2);
  o.hang('TO_MOOD_BOARD', 38, 2);
  for (const r of [4, 8])
    for (let c = 2; c <= 38; c += 3) {
      o.put('TO_DRAFT_TABLE', c, r);
      o.put('TO_TASK_CHAIR_BACK', c, r + 2);
    }

  // ── CAD benches either side of the model shop ──
  for (const r of [12, 16, 20]) {
    bench(o, 1, r, 3, { screen: 'TO_ALL_IN_ONE', wood: TINTS.paleWood }, [
      'TO_DESK_PLANT',
      'DESK_LAMP',
      'TO_PEN_CUP',
    ]);
    bench(o, 32, r, 3, { screen: 'TO_ALL_IN_ONE', wood: TINTS.paleWood }, [
      'DESK_LAMP',
      'TO_PAPER_TRAY',
      'TO_DESK_PLANT',
    ]);
  }
  o.put('TO_PRINTER', 1, 24);
  o.put('TO_PLANTER_DIVIDER', 5, 24);
  o.put('TO_PLANTER_DIVIDER', 35, 24);
  o.put('TO_WATER_COOLER', 41, 24);

  // ── Project pods along the south ──
  for (const c of [3, 17, 31]) pod(o, c, 28, 4, { desk: 'TO_OAK_DESK', wood: TINTS.paleWood });
  o.put('TO_FIDDLE_FIG', 1, 33);
  o.put('TO_FIDDLE_FIG', 42, 33);

  // ── Model shop ──
  o.hang('TO_EXIT_SIGN', 14, 11);
  o.hang('TO_FRAME_TRIO', 26, 11);
  for (const [c, r] of [
    [14, 13],
    [18, 13],
    [25, 13],
    [14, 18],
    [27, 18],
  ])
    o.put('TO_ARCH_MODEL', c, r);
  o.put('TO_CONF_TABLE', 19, 18);
  o.put('TW_MAP_TABLE', 28, 13);
  for (let c = 19; c <= 22; c++) o.put('TO_TASK_CHAIR_BACK', c, 20);
  o.put('TO_DRAFT_TABLE', 15, 22);
  o.put('TO_TASK_CHAIR_BACK', 15, 24);
  o.put('TO_DRAFT_TABLE', 26, 22);
  o.put('TO_TASK_CHAIR_BACK', 26, 24);
  o.put('TO_FILE_BOXES', 13, 25);
  o.put('TO_FILE_BOXES', 30, 25);
  o.put('TO_PRINTER', 23, 23);

  // ── Crit room: everyone round one table, pinned work on the walls ──
  o.hang('TO_FRAME_TRIO', 2, 35);
  o.hang('TO_SLIM_TV', 11, 35);
  boardroom(o, 4, 38, TINTS.greyFabric, TINTS.paleWood);
  o.put('TO_WHITEBOARD', 1, 42);
  o.put('TO_WHITEBOARD', 11, 42);
  o.put('TO_SNAKE_PLANT', 13, 36);

  // ── Material library: samples on shelves, a big table to lay them out ──
  o.put('TO_MAIL_SHELF', 16, 36);
  o.put('TO_MAIL_SHELF', 24, 36);
  o.put('TO_TALL_BOOKCASE', 18, 36);
  o.put('TO_TALL_BOOKCASE', 26, 36);
  o.put('TO_KITCHEN_ISLAND', 20, 39);
  o.put('TO_BAR_STOOL', 20, 41);
  o.put('TO_BAR_STOOL', 22, 41);
  o.put('TO_FILE_BOXES', 16, 43);
  o.put('TW_SAND_URN', 27, 43);
  o.put('TW_ROCK', 26, 43);

  // ── Reception ──
  o.hang('TO_WORLD_CLOCKS', 30, 35);
  o.hang('TO_EXIT_SIGN', 41, 35);
  o.put('OFFICE_CHAIR_FRONT', 36, 37);
  o.put('RECEPTION_DESK', 35, 38, TINTS.paleWood);
  lounge(o, 30, 40, TINTS.greyFabric, RUGS.grey);
  o.put('TO_ARCH_MODEL', 39, 40);
  o.put('TO_COAT_RACK', 41, 42);

  // ── Roof terrace ──
  for (let r = 4; r <= 42; r += 4) {
    o.put('TW_PINE_TREE', 44, r);
    o.put('TW_PINE_TREE', 55, r);
  }
  cafeTable(o, 51, 6);
  cafeTable(o, 51, 11);
  cafeTable(o, 44, 26 + 0);
  lounge(o, 51, 25, TINTS.greenFabric);
  o.put('TO_MONSTERA', 46, 14);
  o.put('TO_PLANTER_DIVIDER', 51, 31);
  o.put('TO_PLANTER_DIVIDER', 45, 31);
  o.put('TW_KOI_POND', 52, 36);
  o.put('TO_BIKE_RACK', 45, 41);
  o.put('TO_RECYCLE', 53, 43);
  plantRow(o, 45, 17, 3);
  return o;
}

export const architectureStudio: OfficePlan = {
  name: 'architecture-studio',
  title: 'Architecture Studio',
  blurb:
    'A C-shaped drafting studio round a central model shop: drafting tables along the windows, CAD benches, project pods, a crit room, a material library, and an open roof terrace with a koi pond.',
  minSeats: 70,
  build,
};
