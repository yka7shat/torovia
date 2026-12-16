/**
 * Trading Floor: one huge hall where four long rows of dual-screen desks all
 * face a wall of market tickers and dashboards. Small rooms line both ends
 * (head of desk, risk, compliance; server room, research, client room), and a
 * café, the lift lobby and a wellness room run along the south.
 *
 *   cols 1-10 offices │ cols 12-47 trading hall │ cols 49-58 servers/research/clients
 *   rows 32-38  café │ lift lobby (front door) │ wellness
 */
import { Office, R, type OfficePlan } from '../builder.js';
import {
  bench,
  cafeTable,
  execCorner,
  FLOORS,
  huddle,
  island,
  lounge,
  RUGS,
  TINTS,
  WALLS,
} from '../office-kit.js';

function build(): Office {
  const o = new Office('trading-floor', 60, 41, WALLS.charcoal);
  o.wall(R(0, 2, 59, 39));

  o.room('Trading Hall', '#4a6a9a', R(12, 3, 47, 30), FLOORS.carpetNavy);
  o.room('Head of Desk', '#7a5a4a', R(1, 3, 10, 12), FLOORS.walnut);
  o.room('Risk', '#9a5a5a', R(1, 14, 10, 22), FLOORS.carpetGrey);
  o.room('Compliance', '#7a7a5a', R(1, 24, 10, 30), FLOORS.carpetGrey);
  o.room('Server Room', '#5a7a7a', R(49, 3, 58, 12), FLOORS.checker);
  o.room('Research', '#5a7a5a', R(49, 14, 58, 22), FLOORS.carpetGreen);
  o.room('Client Room', '#8a6a9a', R(49, 24, 58, 30), FLOORS.herringbone);
  for (const [r0, r1] of [
    [7, 8],
    [17, 18],
    [26, 27],
  ]) {
    o.door(R(11, r0, 11, r1), FLOORS.carpetNavy);
    o.door(R(48, r0, 48, r1), FLOORS.carpetNavy);
  }
  o.room('Café', '#b08a5a', R(1, 32, 28, 38), FLOORS.oak);
  o.room('Lift Lobby', '#c8c0b0', R(30, 32, 42, 38), FLOORS.marble);
  o.room('Wellness', '#7aa88a', R(44, 32, 58, 38), FLOORS.ash);
  o.door(R(14, 31, 16, 31), FLOORS.oak);
  o.door(R(35, 31, 37, 31), FLOORS.marble);
  o.door(R(52, 31, 53, 31), FLOORS.ash);
  o.floor(R(30, 40, 42, 40), FLOORS.slate);
  o.door(R(35, 39, 37, 39), FLOORS.marble, 'Lift Lobby');

  // ── Trading hall: tickers and dashboards over four long rows ──
  for (let c = 13; c + 2 <= 46; c += 3) o.hang('TO_TICKER', c, 2);
  for (const c of [14, 20, 26, 33, 39]) o.put('REVENUE_SCREEN', c, 3);
  for (const r of [7, 12, 17, 22])
    for (const c of [13, 32])
      bench(o, c, r, 5, { desk: 'TO_OAK_DESK', wood: TINTS.darkWood }, [
        'COFFEE',
        'TO_PEN_CUP',
        'TO_PAPER_TRAY',
        'DESK_LAMP',
        'TO_PHOTO_FRAME',
      ]);
  o.rug(R(28, 6, 31, 26), RUGS.burgundy);
  o.put('TO_WATER_COOLER', 12, 27);
  o.put('TO_PRINTER', 20, 27);
  o.put('TO_PRINTER', 38, 27);
  o.put('TO_WATER_COOLER', 47, 27);
  o.put('LARGE_PLANT', 25, 27);
  o.put('LARGE_PLANT', 33, 27);
  o.put('TO_RECYCLE', 43, 29);

  // ── West: head of desk, risk, compliance ──
  o.hang('TO_WORLD_CLOCKS', 3, 2);
  execCorner(o, 2, 3, TINTS.darkWood);
  lounge(o, 6, 7, TINTS.greyFabric, RUGS.navy);
  o.put('TO_FIDDLE_FIG', 9, 3);
  o.hang('TO_SLIM_TV', 4, 13);
  bench(o, 1, 15, 3, { desk: 'TO_STANDING_DESK' });
  bench(o, 1, 19, 3, { desk: 'TO_STANDING_DESK' });
  o.hang('TO_SLIM_TV', 3, 23);
  bench(o, 1, 25, 3, { screen: 'TO_ALL_IN_ONE' }, ['TO_PAPER_TRAY']);
  o.put('FILING_CABINET', 1, 28);
  o.put('FILING_CABINET', 2, 28);
  o.put('TO_FILE_BOXES', 9, 29);

  // ── East: servers, research, clients ──
  for (let c = 49; c <= 58; c++)
    if (c !== 53 && c !== 54) o.put(c % 3 === 0 ? 'FILING_CABINET' : 'SERVER_RACK', c, 3);
  for (let c = 50; c <= 57; c++) if (c !== 53 && c !== 54) o.put('SERVER_RACK', c, 7);
  o.put('SMALL_TABLE_FRONT', 53, 10);
  o.put('TO_LAPTOP', 54, 11);
  o.hang('TO_FRAME_TRIO', 51, 13);
  bench(o, 49, 15, 3, {}, ['TW_BOOK_PILE', 'DESK_LAMP', 'TO_DESK_PLANT']);
  o.put('TO_TALL_BOOKCASE', 49, 19);
  o.put('TO_TALL_BOOKCASE', 51, 19);
  o.put('TO_TALL_BOOKCASE', 55, 19);
  o.put('TO_TALL_BOOKCASE', 57, 19);
  o.hang('TO_FRAME_TRIO', 51, 23);
  huddle(o, 50, 25, TINTS.redFabric);
  o.put('TO_MONSTERA', 56, 25);
  o.put('TO_COAT_RACK', 57, 28);

  // ── South: café, lift lobby, wellness ──
  o.put('TO_COFFEE_STATION', 2, 32);
  o.put('KITCHEN_COUNTER', 4, 32);
  o.put('FRIDGE', 6, 32);
  o.put('TW_VENDING', 7, 32);
  island(o, 9, 33);
  island(o, 18, 33);
  cafeTable(o, 2, 36);
  cafeTable(o, 23, 34);
  cafeTable(o, 13, 37);
  o.put('TO_MONSTERA', 26, 37);
  o.hang('TO_WORLD_CLOCKS', 32, 31);
  o.put('OFFICE_CHAIR_FRONT', 37, 33);
  o.put('RECEPTION_DESK', 36, 34, TINTS.darkWood);
  o.put('LARGE_PLANT', 30, 36);
  o.put('LARGE_PLANT', 41, 36);
  o.put('TREADMILL', 45, 32);
  o.put('TW_AQUARIUM', 55, 32);
  lounge(o, 48, 34, TINTS.greenFabric, RUGS.sage);
  o.put('TO_FIDDLE_FIG', 57, 36);
  o.put('TO_SNAKE_PLANT', 44, 37);
  return o;
}

export const tradingFloor: OfficePlan = {
  name: 'trading-floor',
  title: 'Trading Floor',
  blurb:
    'One huge hall of forty dual-screen desks in long rows, all facing a wall of market tickers and dashboards, with offices, a server room and research at the ends and a café, lift lobby and wellness room along the south.',
  minSeats: 60,
  build,
};
