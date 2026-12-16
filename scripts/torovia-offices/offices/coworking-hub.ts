/**
 * Coworking Hub: a members' workspace built as a ring. An oak corridor loops
 * round a planted courtyard café; hot-desk halls, phone booths, reception, a
 * team room and dedicated desks open off it, and a hallway along the south side
 * leads to bookable meeting pods, an event space and the lockers.
 *
 *   rows 3-12   hot desks A          │ hot desks B
 *   rows 14-35  booths/reception │ ring ▢ courtyard café ▢ ring │ team room/dedicated
 *   rows 37-38  hallway
 *   rows 40-46  pod 1-4 │ event space │ lockers & mail
 */
import { Office, R, type OfficePlan } from '../builder.js';
import {
  boardroom,
  bench,
  cafeTable,
  FLOORS,
  huddle,
  island,
  lounge,
  pod,
  RUGS,
  TINTS,
  WALLS,
} from '../office-kit.js';

function build(): Office {
  const o = new Office('coworking-hub', 60, 48, WALLS.white);
  o.wall(R(0, 2, 59, 47));

  // ── The ring and its courtyard ──
  o.room('Ring', '#c8a878', R(18, 14, 41, 35), FLOORS.ash);
  o.wall(R(19, 15, 40, 34));
  o.room('Courtyard Café', '#7aa86a', R(20, 16, 39, 33), FLOORS.grass);
  o.floor(R(21, 17, 38, 32), FLOORS.terrazzo);
  o.door(R(29, 15, 30, 15), FLOORS.terrazzo, 'Courtyard Café');
  o.door(R(29, 34, 30, 34), FLOORS.terrazzo, 'Courtyard Café');
  o.door(R(19, 24, 19, 25), FLOORS.terrazzo, 'Courtyard Café');
  o.door(R(40, 24, 40, 25), FLOORS.terrazzo, 'Courtyard Café');

  // ── Rooms around it ──
  o.room('Hot Desks A', '#8a98a8', R(1, 3, 29, 12), FLOORS.carpetGrey);
  o.room('Hot Desks B', '#98a88a', R(31, 3, 58, 12), FLOORS.carpetGrey);
  o.door(R(24, 13, 25, 13), FLOORS.ash);
  o.door(R(34, 13, 35, 13), FLOORS.ash);
  o.room('Phone Booths', '#6a7a8a', R(1, 14, 16, 24), FLOORS.slate);
  o.door(R(17, 19, 17, 20), FLOORS.ash);
  o.room('Reception', '#d8b878', R(1, 26, 16, 35), FLOORS.terrazzo);
  o.door(R(17, 30, 17, 31), FLOORS.ash);
  o.door(R(0, 30, 0, 31), FLOORS.terrazzo, 'Reception');
  o.door(R(7, 25, 8, 25), FLOORS.slate);
  o.room('Team Room', '#8a6a9a', R(43, 14, 58, 23), FLOORS.carpetNavy);
  o.door(R(42, 18, 42, 19), FLOORS.ash);
  o.room('Dedicated Desks', '#6a9a8a', R(43, 25, 58, 35), FLOORS.carpetGreen);
  o.door(R(42, 29, 42, 30), FLOORS.ash);
  o.room('Hallway', '#b0b0a8', R(1, 37, 58, 38), FLOORS.polished);
  o.door(R(29, 36, 30, 36), FLOORS.polished);
  o.door(R(8, 36, 9, 36), FLOORS.polished);
  o.door(R(50, 36, 51, 36), FLOORS.polished);
  for (const [i, c] of [1, 7, 13, 19].entries()) {
    o.room(
      `Pod ${i + 1}`,
      ['#c0705a', '#5a8ac0', '#c0a05a', '#7ac05a'][i],
      R(c, 40, c + 4, 46),
      FLOORS.carpetRust,
    );
    o.door(R(c + 2, 39, c + 2, 39), FLOORS.polished);
  }
  o.room('Event Space', '#a85a5a', R(25, 40, 44, 46), FLOORS.oak);
  o.door(R(26, 39, 27, 39), FLOORS.polished);
  o.room('Lockers & Mail', '#7a7a8a', R(46, 40, 58, 46), FLOORS.slate);
  o.door(R(51, 39, 52, 39), FLOORS.polished);

  // ── Hot desks: laptop pods ──
  o.hang('TO_NOTICE_BOARD', 3, 2);
  o.hang('TO_WORLD_CLOCKS', 13, 2);
  o.hang('TO_FRAMED_PRINT', 33, 2);
  o.hang('TO_WALL_TV', 44, 2);
  for (const c of [2, 16, 32, 46])
    pod(o, c, 5, 4, { desk: 'TO_OAK_DESK', screen: 'TO_LAPTOP', wood: TINTS.paleWood });
  o.put('TO_PRINTER', 27, 3);
  o.put('TO_WATER_COOLER', 31, 3);
  o.put('TO_FIDDLE_FIG', 58, 3);
  o.put('TO_FIDDLE_FIG', 1, 3);
  o.put('TO_PLANTER_DIVIDER', 6, 10);
  o.put('TO_PLANTER_DIVIDER', 49, 10);

  // ── Phone booths ──
  for (const c of [1, 4, 7, 10, 13]) o.put('TO_PHONE_BOOTH', c, 14);
  for (const c of [1, 4, 10, 13]) o.put('TO_PHONE_BOOTH', c, 20);
  o.put('TO_SNAKE_PLANT', 7, 22);

  // ── Reception ──
  o.hang('TO_WORLD_CLOCKS', 10, 25);
  o.put('OFFICE_CHAIR_FRONT', 9, 27);
  o.put('RECEPTION_DESK', 8, 28, TINTS.paleWood);
  lounge(o, 2, 31, TINTS.greenFabric, RUGS.sage);
  o.put('TO_BIKE_RACK', 10, 34);
  o.put('TO_COAT_RACK', 14, 32);
  o.put('LARGE_PLANT', 14, 26);
  o.put('TO_FIDDLE_FIG', 1, 26);

  // ── Courtyard café ──
  o.put('TO_COFFEE_STATION', 21, 17);
  o.put('KITCHEN_COUNTER', 23, 17);
  o.put('FRIDGE', 25, 17);
  o.put('TW_VENDING', 26, 17);
  island(o, 32, 18);
  for (const r of [23, 27, 31]) for (const c of [22, 34]) cafeTable(o, c, r);
  o.put('TW_KOI_POND', 29, 25);
  o.put('LARGE_PLANT', 28, 21);
  o.put('LARGE_PLANT', 31, 28);
  o.put('TO_MONSTERA', 37, 21);
  o.put('TW_PINE_TREE', 20, 32);
  o.put('TW_PINE_TREE', 39, 32);
  o.put('TW_PINE_TREE', 20, 16);
  o.put('TW_PINE_TREE', 39, 16);

  // ── The ring: a few things to pass ──
  o.put('PLANT', 18, 14);
  o.put('PLANT_2', 41, 14);
  o.put('PLANT', 18, 34);
  o.put('PLANT_2', 41, 34);
  o.put('TO_RECYCLE', 22, 35);
  o.put('TO_ARMCHAIR_FRONT', 36, 14, TINTS.redFabric);

  // ── Team room ──
  o.hang('TO_SLIM_TV', 49, 13);
  boardroom(o, 46, 16, TINTS.blueFabric, TINTS.paleWood);
  o.put('TO_WHITEBOARD', 54, 15);
  o.put('TO_WHITEBOARD', 54, 19);
  o.put('TO_SNAKE_PLANT', 44, 22);

  // ── Dedicated desks ──
  o.hang('TO_FRAME_TRIO', 45, 24);
  o.hang('TO_FRAME_TRIO', 54, 24);
  bench(o, 44, 26, 4, { desk: 'TO_STANDING_DESK' }, [
    'TO_DESK_PLANT',
    'TO_PHOTO_FRAME',
    'TO_PEN_CUP',
    'DESK_LAMP',
  ]);
  bench(o, 44, 31, 4, { desk: 'TO_STANDING_DESK' }, [
    'TO_PHOTO_FRAME',
    'TO_DESK_PLANT',
    'COFFEE',
    'TO_PAPER_TRAY',
  ]);
  o.put('TO_LOCKERS', 56, 34 - 1);

  // ── Hallway ──
  o.put('TO_SNAKE_PLANT', 1, 37);
  o.put('TO_SNAKE_PLANT', 58, 37);

  // ── Meeting pods ──
  for (const c of [1, 7, 13, 19]) huddle(o, c, 41);

  // ── Event space: rows of chairs facing a projector ──
  o.hang('TO_SLIM_TV', 34, 39);
  o.put('SMALL_TABLE_FRONT', 29, 40);
  o.put('TO_LAPTOP', 30, 41);
  for (const r of [43, 45])
    for (let c = 28; c <= 41; c++)
      if (c !== 34 && c !== 35) o.put('TO_MEETING_CHAIR_BACK', c, r, TINTS.redFabric);
  o.put('LARGE_PLANT', 25, 44);
  o.put('LARGE_PLANT', 43, 44);

  // ── Lockers & mail ──
  o.put('TO_LOCKERS', 46, 40);
  o.put('TO_LOCKERS', 48, 40);
  o.put('TO_MAIL_SHELF', 54, 40);
  o.put('TO_PRINTER', 56, 40);
  o.put('TO_BIKE_RACK', 47, 45);
  o.put('TO_BIKE_RACK', 50, 45);
  o.put('TO_FILE_BOXES', 57, 45);
  return o;
}

export const coworkingHub: OfficePlan = {
  name: 'coworking-hub',
  title: 'Coworking Hub',
  blurb:
    'A members’ workspace built as a ring: an oak corridor loops round a planted courtyard café with a koi pond, with hot-desk halls, phone booths, a team room, dedicated desks, meeting pods and an event space off it.',
  minSeats: 70,
  build,
};
