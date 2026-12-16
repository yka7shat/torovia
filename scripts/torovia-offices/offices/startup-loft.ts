/**
 * Startup Loft: a converted warehouse, L-shaped. Polished concrete, brick walls,
 * one big open hall of back-to-back desk pods, a canteen in the short wing, and
 * a row of small rooms along the street side with the front door in the middle.
 *
 *   rows 3-27   open hall (cols 1-38)       │ canteen (cols 40-56, rows 15-27)
 *   rows 29-40  war room │ focus 1 │ focus 2 │ lobby (front door) │ founders
 */
import { Office, R, type OfficePlan } from '../builder.js';
import {
  boardroom,
  cafeTable,
  execCorner,
  FLOORS,
  huddle,
  island,
  lounge,
  plantRow,
  pod,
  RUGS,
  TINTS,
  WALLS,
} from '../office-kit.js';

function build(): Office {
  const o = new Office('startup-loft', 58, 43, WALLS.brick);
  o.wall(R(0, 2, 57, 41));
  // The L: the top-right corner is open sky.
  o.clear(R(40, 2, 57, 13));

  o.room('Open Hall', '#8a8f98', R(1, 3, 38, 27), FLOORS.concrete);
  o.room('Canteen', '#c08a4a', R(40, 15, 56, 27), FLOORS.oak);
  o.door(R(39, 18, 39, 22), FLOORS.oak, 'Canteen');
  o.room('War Room', '#b05a4a', R(1, 29, 12, 40), FLOORS.carpetRust);
  o.room('Focus 1', '#5a8a6a', R(14, 29, 18, 40), FLOORS.carpetGreen);
  o.room('Focus 2', '#5a7a9a', R(20, 29, 24, 40), FLOORS.carpetNavy);
  o.room('Lobby', '#d0b070', R(26, 29, 37, 40), FLOORS.terrazzo);
  o.room("Founders' Office", '#7a5a8a', R(39, 29, 56, 40), FLOORS.walnut);
  for (const c of [6, 16, 22, 31]) o.door(R(c, 28, c + 1, 28), FLOORS.concrete);
  o.door(R(46, 28, 47, 28), FLOORS.oak);
  // Front door onto the street (a strip of pavement outside).
  o.floor(R(26, 42, 37, 42), FLOORS.slate);
  o.door(R(30, 41, 33, 41), FLOORS.terrazzo, 'Lobby');

  // ── Open hall ──
  o.hang('TO_NOTICE_BOARD', 3, 2);
  o.hang('TO_WALL_TV', 17, 2);
  o.hang('TO_WORLD_CLOCKS', 25, 2);
  o.hang('TO_FRAMED_PRINT', 33, 2);
  o.hang('TO_FRAMED_PRINT', 36, 2);
  o.put('TO_LOCKERS', 1, 3);
  o.put('TO_WHITEBOARD', 6, 3);
  o.put('TO_WHITEBOARD', 9, 3);
  o.put('TO_PRINTER', 13, 3);
  o.put('TO_WATER_COOLER', 21, 3);
  o.put('TO_TALL_BOOKCASE', 29, 3);
  o.put('TO_FIDDLE_FIG', 32, 3);
  o.put('TO_MONSTERA', 36, 3);
  for (const r of [7, 16])
    for (const c of [3, 15, 27]) pod(o, c, r, 3, { desk: 'TO_STANDING_DESK' });
  lounge(o, 2, 23, TINTS.greyFabric, RUGS.rust);
  huddle(o, 9, 23);
  o.put('TO_PLANTER_DIVIDER', 15, 24);
  o.put('TO_PLANTER_DIVIDER', 18, 24);
  for (const c of [24, 27, 30]) o.put('TO_PHONE_BOOTH', c, 23);
  o.put('TO_RECYCLE', 34, 25);
  o.put('TO_FIDDLE_FIG', 37, 25);

  // ── Canteen ──
  o.hang('TO_WALL_TV', 47, 14);
  o.put('TO_COFFEE_STATION', 41, 15);
  o.put('KITCHEN_COUNTER', 52, 15);
  o.put('FRIDGE', 55, 15);
  island(o, 44, 18);
  island(o, 50, 18);
  cafeTable(o, 41, 24);
  cafeTable(o, 47, 24);
  o.put('TO_MONSTERA', 53, 24);
  plantRow(o, 41, 22, 1);

  // ── War room ──
  o.hang('TO_PROJECTOR_SCREEN', 8, 28);
  boardroom(o, 3, 31, TINTS.redFabric);
  o.put('TO_WHITEBOARD', 2, 37);
  o.put('TO_FIDDLE_FIG', 11, 37);

  // ── Focus rooms ──
  huddle(o, 15, 31, TINTS.greenFabric);
  o.put('TO_SNAKE_PLANT', 14, 39);
  huddle(o, 21, 31, TINTS.blueFabric);
  o.put('TO_SNAKE_PLANT', 24, 39);

  // ── Lobby ──
  o.hang('TO_WORLD_CLOCKS', 33, 28);
  o.put('OFFICE_CHAIR_FRONT', 31, 32);
  o.put('RECEPTION_DESK', 30, 33);
  o.put('TO_ARMCHAIR_SIDE', 27, 36);
  o.put('TO_ARMCHAIR_SIDE:left', 36, 36);
  o.put('TO_BIKE_RACK', 26, 39);
  o.put('TO_COAT_RACK', 36, 38);
  o.put('TO_FIDDLE_FIG', 26, 29);

  // ── Founders' office ──
  o.hang('TO_BLUEPRINT', 41, 28);
  o.hang('TO_FRAMED_PRINT', 53, 28);
  execCorner(o, 41, 30);
  execCorner(o, 46, 30);
  lounge(o, 51, 30, TINTS.blueFabric, RUGS.navy);
  o.put('TO_ARCH_MODEL', 41, 37);
  o.put('TO_MONSTERA', 54, 37);
  o.put('TO_COAT_RACK', 39, 38);
  return o;
}

export const startupLoft: OfficePlan = {
  name: 'startup-loft',
  title: 'Startup Loft',
  blurb:
    'A converted brick warehouse in an L shape: one big concrete hall of standing-desk pods, a canteen with kitchen islands, and a war room, focus rooms, lobby and founders’ office along the street.',
  minSeats: 40,
  build,
};
