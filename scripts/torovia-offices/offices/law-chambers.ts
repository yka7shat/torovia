/**
 * Law Chambers: a formal, symmetric firm. A marble spine corridor runs from the
 * lobby up to the boardroom, lined on both sides by six private offices with
 * walnut desks and bookcases. The outer wings hold a library and the paralegals
 * (west) and the associates' bullpen and break room (east).
 *
 *   rows 3-10   library │        boardroom          │ associates
 *   rows 12-34  library/paralegals │ offices │ spine │ offices │ associates/break
 *   rows 36-44  paralegals │           lobby (front door)            │ break room
 */
import { Office, R, type OfficePlan } from '../builder.js';
import {
  bench,
  cafeTable,
  execCorner,
  FLOORS,
  huddle,
  island,
  pod,
  RUGS,
  TINTS,
  WALLS,
} from '../office-kit.js';

function privateOffice(o: Office, c: number, r: number, east: boolean): void {
  // An 8 x 7 room: bookcase and desk on one side, a client's armchair, a plant.
  o.hang(east ? 'TO_FRAMED_PRINT' : 'LARGE_PAINTING', c + 5, r - 1);
  execCorner(o, east ? c + 4 : c + 1, r, TINTS.darkWood);
  o.put('TO_ARMCHAIR_FRONT', east ? c + 1 : c + 6, r + 1, TINTS.blueFabric);
  o.put('TO_FIDDLE_FIG', east ? c : c + 7, r + 4);
  o.put('TO_FILE_BOXES', east ? c + 2 : c + 5, r + 5);
  o.put('TO_PEN_CUP', east ? c + 4 : c + 1, r + 3);
  o.rug(R(c + 1, r + 2, c + 6, r + 4), RUGS.burgundy);
}

function build(): Office {
  const o = new Office('law-chambers', 54, 47, WALLS.walnut);
  o.wall(R(0, 2, 53, 45));

  o.room('Boardroom', '#6a4a3a', R(15, 3, 38, 10), FLOORS.carpetGreen);
  o.room('Spine', '#c8c0b0', R(24, 12, 29, 35), FLOORS.marble);
  o.door(R(26, 11, 27, 11), FLOORS.marble, 'Spine');
  o.room('Lobby', '#d8c8a0', R(15, 36, 38, 44), FLOORS.marble);
  o.floor(R(23, 46, 30, 46), FLOORS.slate);
  o.door(R(25, 45, 28, 45), FLOORS.marble, 'Lobby');

  const offices: Array<[string, number, number, boolean]> = [];
  for (const [i, r] of [12, 20, 28].entries()) {
    offices.push([`Partner ${i + 1}`, 15, r, false]);
    offices.push([`Partner ${i + 4}`, 31, r, true]);
  }
  for (const [label, c, r, east] of offices) {
    o.room(label, '#3a4a6a', R(c, r, c + 7, r + 6), FLOORS.carpetNavy);
    o.door(R(east ? c - 1 : c + 8, r + 4, east ? c - 1 : c + 8, r + 5), FLOORS.marble);
  }

  o.room('Library', '#7a5a3a', R(1, 3, 13, 22), FLOORS.walnut);
  o.room('Paralegals', '#8a8a7a', R(1, 24, 13, 44), FLOORS.carpetGrey);
  o.door(R(6, 23, 8, 23), FLOORS.carpetGrey);
  o.door(R(14, 40, 14, 41), FLOORS.marble);
  o.room('Associates', '#5a6a8a', R(40, 3, 52, 26), FLOORS.carpetGrey);
  o.room('Break Room', '#b09060', R(40, 28, 52, 44), FLOORS.herringbone);
  o.door(R(45, 27, 47, 27), FLOORS.herringbone);
  o.door(R(39, 40, 39, 41), FLOORS.marble);
  // The boardroom also opens to the two wings, so nobody walks round the lobby.
  o.door(R(14, 6, 14, 7), FLOORS.carpetGreen);
  o.door(R(39, 6, 39, 7), FLOORS.carpetGreen);

  // ── Boardroom: one long table for sixteen ──
  o.hang('TO_PROJECTOR_SCREEN', 25, 2);
  o.hang('LARGE_PAINTING', 17, 2);
  o.hang('LARGE_PAINTING', 34, 2);
  for (let c = 21; c <= 32; c++) {
    o.put('TO_MEETING_CHAIR_FRONT', c, 5, TINTS.darkWood);
    o.put('TO_MEETING_CHAIR_BACK', c, 8, TINTS.darkWood);
  }
  for (const c of [21, 25, 29]) o.put('TO_CONF_TABLE', c, 6, TINTS.darkWood);
  o.put('TO_MEETING_CHAIR_SIDE', 20, 6);
  o.put('TO_MEETING_CHAIR_SIDE:left', 33, 7);
  o.put('TO_TALL_BOOKCASE', 15, 3);
  o.put('TO_TALL_BOOKCASE', 37, 3);
  o.put('TO_FIDDLE_FIG', 16, 8);
  o.put('TO_FIDDLE_FIG', 37, 8);

  for (const [, c, r, east] of offices) privateOffice(o, c, r, east);

  // ── Spine ──
  for (const r of [13, 21, 29]) {
    o.put('PLANT', 24, r);
    o.put('PLANT_2', 29, r);
  }
  o.rug(R(26, 12, 27, 35), RUGS.burgundy);

  // ── Lobby ──
  o.hang('TO_WORLD_CLOCKS', 17, 35);
  o.hang('TO_FRAMED_PRINT', 34, 35);
  o.put('OFFICE_CHAIR_FRONT', 27, 37);
  o.put('RECEPTION_DESK', 25, 38, TINTS.darkWood);
  o.put('TO_MOD_SOFA_FRONT', 17, 39, TINTS.greyFabric);
  o.put('COFFEE_TABLE', 17, 40);
  o.put('TO_ARMCHAIR_SIDE:left', 19, 40);
  o.put('TO_MOD_SOFA_FRONT', 34, 39, TINTS.greyFabric);
  o.put('COFFEE_TABLE', 34, 40);
  o.put('TO_ARMCHAIR_SIDE', 33, 40);
  o.put('LARGE_PLANT', 15, 41);
  o.put('LARGE_PLANT', 37, 41);
  o.put('TO_COAT_RACK', 23, 42);
  o.put('TO_COAT_RACK', 30, 42);
  o.rug(R(22, 41, 31, 43), RUGS.navy);

  // ── Library ──
  for (let c = 1; c <= 11; c += 2) o.put('TO_TALL_BOOKCASE', c, 3);
  for (const r of [7, 11]) for (const c of [2, 4, 8, 10]) o.put('TO_TALL_BOOKCASE', c, r);
  station(o, 2, 15);
  station(o, 8, 15);
  o.put('TO_ARMCHAIR_FRONT', 3, 20, TINTS.redFabric);
  o.put('TO_ARMCHAIR_FRONT', 9, 20, TINTS.redFabric);
  o.put('TW_GLOBE', 6, 19);

  // ── Paralegals ──
  for (const r of [25, 30, 35])
    bench(o, 2, r, 3, { desk: 'TO_OAK_DESK' }, ['TO_PAPER_TRAY', 'TO_PEN_CUP', 'DESK_LAMP']);
  o.put('TO_PRINTER', 2, 40);
  o.put('TO_LOCKERS', 5, 40);
  o.put('FILING_CABINET', 9, 41);
  o.put('FILING_CABINET', 10, 41);
  o.put('TO_FILE_BOXES', 12, 43);

  // ── Associates ──
  o.hang('TO_NOTICE_BOARD', 42, 2);
  o.hang('TO_WALL_TV', 48, 2);
  pod(o, 41, 5, 4, { desk: 'TO_OAK_DESK', wood: TINTS.paleWood });
  pod(o, 41, 12, 4, { desk: 'TO_OAK_DESK', wood: TINTS.paleWood });
  huddle(o, 41, 20);
  o.put('TO_WHITEBOARD', 47, 21);
  o.put('TO_SNAKE_PLANT', 51, 24);

  // ── Break room ──
  o.put('TO_COFFEE_STATION', 41, 28);
  o.put('KITCHEN_COUNTER', 44, 28);
  o.put('FRIDGE', 46, 28);
  o.put('TO_WATER_COOLER', 51, 28);
  island(o, 43, 32);
  island(o, 48, 32);
  cafeTable(o, 41, 37);
  cafeTable(o, 47, 37);
  o.put('TO_MONSTERA', 50, 41);
  o.put('TO_RECYCLE', 41, 43);
  return o;
}

/** A reading desk: oak desk, lamp and laptop, chair below. */
function station(o: Office, c: number, r: number): void {
  o.put('TO_OAK_DESK', c, r, TINTS.darkWood);
  o.put('TO_LAPTOP', c + 1, r + 1);
  o.put('DESK_LAMP', c + 2, r + 1);
  o.put('TO_TASK_CHAIR_BACK', c + 1, r + 2);
}

export const lawChambers: OfficePlan = {
  name: 'law-chambers',
  title: 'Law Chambers',
  blurb:
    'A formal, symmetric firm: a marble spine from the lobby to a sixteen-seat boardroom, six walnut partner offices off it, a library, a paralegal floor, an associates’ bullpen and a break room.',
  minSeats: 60,
  build,
};
