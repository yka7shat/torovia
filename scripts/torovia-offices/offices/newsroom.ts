/**
 * Newsroom: the floor is a plus sign. Reporters' pods fill the long north–south
 * bar, the editors sit back to back where the bars cross, and the sports and
 * world desks run out east and west. The four corners are rooms: a TV studio,
 * four edit suites, the photo archive, and the editor-in-chief's office beside
 * the front-page meeting room.
 *
 *          TV studio │ north bar │ edit suites
 *   sports desk ──── editors' hub ──── world desk
 *      archive       │ south bar │ editor's office / front-page room
 */
import { Office, R, type OfficePlan } from '../builder.js';
import {
  bench,
  boardroom,
  execCorner,
  FLOORS,
  lounge,
  pod,
  RUGS,
  TINTS,
  WALLS,
} from '../office-kit.js';

function build(): Office {
  const o = new Office('newsroom', 56, 50, WALLS.slate);
  o.wall(R(0, 2, 55, 48));

  // The plus: a vertical bar and a horizontal bar.
  o.room('North Desk', '#8a98a8', R(20, 3, 35, 20), FLOORS.polished);
  o.room('Editors’ Hub', '#c0705a', R(20, 21, 35, 28), FLOORS.carpetRust);
  o.room('South Desk', '#8a98a8', R(20, 29, 35, 47), FLOORS.polished);
  o.room('Sports Desk', '#5a9a6a', R(1, 21, 19, 28), FLOORS.carpetGreen);
  o.room('World Desk', '#5a7aaa', R(36, 21, 54, 28), FLOORS.carpetNavy);
  o.floor(R(22, 49, 33, 49), FLOORS.slate);
  o.door(R(26, 48, 29, 48), FLOORS.polished, 'South Desk');

  // Corners.
  o.room('TV Studio', '#4a4a5a', R(1, 3, 18, 19), FLOORS.slate);
  o.door(R(19, 12, 19, 13), FLOORS.polished);
  for (const [i, [c0, r0]] of [
    [37, 3],
    [47, 3],
    [37, 12],
    [47, 12],
  ].entries()) {
    o.room(
      `Edit Suite ${i + 1}`,
      '#6a5a8a',
      R(c0, r0, c0 + (c0 === 37 ? 8 : 7), r0 + 7),
      FLOORS.carpetGrey,
    );
  }
  o.door(R(36, 6, 36, 7), FLOORS.carpetGrey);
  o.door(R(36, 15, 36, 16), FLOORS.carpetGrey);
  o.door(R(50, 11, 51, 11), FLOORS.carpetGrey);
  o.door(R(50, 20, 51, 20), FLOORS.carpetNavy);
  o.room('Photo Archive', '#9a8a6a', R(1, 30, 18, 47), FLOORS.oak);
  o.door(R(9, 29, 10, 29), FLOORS.carpetGreen);
  o.room('Editor-in-Chief', '#7a4a3a', R(37, 30, 54, 37), FLOORS.walnut);
  o.door(R(36, 33, 36, 34), FLOORS.polished);
  o.room('Front Page Room', '#aa8a4a', R(37, 39, 54, 47), FLOORS.herringbone);
  o.door(R(36, 42, 36, 43), FLOORS.polished);

  // ── North desk: reporters ──
  o.hang('TO_WALL_TV', 22, 2);
  o.hang('TO_WORLD_CLOCKS', 26, 2);
  o.hang('TO_WALL_TV', 32, 2);
  o.put('TO_PRINTER', 30, 3);
  o.put('TO_WATER_COOLER', 21, 3);
  pod(o, 22, 6, 4, { desk: 'TO_OAK_DESK', wood: TINTS.paleWood });
  pod(o, 22, 13, 4, { desk: 'TO_OAK_DESK', wood: TINTS.paleWood });
  o.put('PLANT', 20, 18);
  o.put('PLANT_2', 35, 18);

  // ── Editors' hub: back to back, under a big screen ──
  pod(o, 22, 22, 4, { desk: 'TO_EXEC_DESK' }, [
    'TO_PAPER_TRAY',
    'COFFEE',
    'DESK_LAMP',
    'TO_PEN_CUP',
  ]);
  o.put('TO_WHITEBOARD', 20, 26);
  o.put('TO_WHITEBOARD', 34, 26);

  // ── South desk: more reporters, and the way in ──
  pod(o, 22, 31, 4, { desk: 'TO_OAK_DESK', wood: TINTS.paleWood });
  pod(o, 22, 37, 4, { desk: 'TO_OAK_DESK', wood: TINTS.paleWood });
  o.put('OFFICE_CHAIR_FRONT', 27, 43);
  o.put('RECEPTION_DESK', 26, 44);
  o.put('LARGE_PLANT', 20, 45);
  o.put('LARGE_PLANT', 34, 45);
  o.put('TO_COAT_RACK', 23, 46);
  o.rug(R(26, 46, 29, 47), RUGS.rust);

  // ── Sports and world desks ──
  o.hang('TO_SLIM_TV', 4, 20);
  o.hang('TO_SLIM_TV', 13, 20);
  bench(o, 2, 22, 5, { desk: 'TO_STANDING_DESK' });
  bench(o, 2, 25, 5, { desk: 'TO_STANDING_DESK' });
  o.hang('TO_WORLD_CLOCKS', 39, 20);
  o.hang('TO_TICKER', 45, 20);
  bench(o, 38, 22, 5, { desk: 'TO_STANDING_DESK' });
  bench(o, 38, 25, 5, { desk: 'TO_STANDING_DESK' });

  // ── TV studio: anchors behind a desk, cameras and lights facing them ──
  o.hang('TO_WALL_TV', 5, 2);
  o.hang('TO_WORLD_CLOCKS', 9, 2);
  o.hang('TO_WALL_TV', 13, 2);
  o.put('TO_EXEC_DESK', 6, 5);
  o.put('TO_MEETING_CHAIR_FRONT', 6, 5);
  o.put('TO_MEETING_CHAIR_FRONT', 8, 5);
  o.put('TO_LAPTOP', 7, 6);
  o.put('TO_EXEC_DESK', 10, 5);
  o.put('TO_MEETING_CHAIR_FRONT', 11, 5);
  o.put('PODCAST_MIC', 12, 6);
  for (const c of [5, 9, 13]) o.put('CAMERA_RIG', c, 11);
  o.put('RING_LIGHT', 3, 9);
  o.put('RING_LIGHT', 16, 9);
  o.put('TO_MONSTERA', 1, 4);
  o.put('TO_MONSTERA', 16, 4);
  o.put('TO_ALL_IN_ONE', 3, 16);
  o.put('SMALL_TABLE_FRONT', 2, 16);
  o.put('TO_TASK_CHAIR_BACK', 3, 18);
  o.put('TV_CONSOLE', 10, 16);
  o.put('TO_TASK_CHAIR_BACK', 11, 18);

  // ── Edit suites: two screens each ──
  for (const [c0, r0] of [
    [37, 3],
    [47, 3],
    [37, 12],
    [47, 12],
  ]) {
    bench(o, c0 + 1, r0 + 1, 2, { screen: 'TO_DUAL_MONITOR', wood: TINTS.darkWood }, [
      'DESK_LAMP',
      'COFFEE',
    ]);
    o.put('TO_ARMCHAIR_FRONT', c0 + 1, r0 + 5, TINTS.greyFabric);
    o.put('TO_SNAKE_PLANT', c0 + 6, r0 + 6);
  }

  // ── Photo archive ──
  o.hang('TO_FRAME_TRIO', 3, 29);
  for (const r of [31, 35, 39])
    for (const c of [2, 4, 6, 12, 14, 16]) o.put('TO_TALL_BOOKCASE', c, r);
  o.put('TW_MAP_TABLE', 9, 33);
  o.put('TO_FILE_BOXES', 9, 37);
  o.put('TO_FILE_BOXES', 10, 37);
  bench(o, 3, 43, 2, { screen: 'TO_ALL_IN_ONE' }, ['TO_PHOTO_FRAME', 'DESK_LAMP']);
  o.put('TO_PRINTER', 12, 43);
  o.put('FILING_CABINET', 15, 44);
  o.put('FILING_CABINET', 16, 44);
  o.put('FILING_CABINET', 17, 44);

  // ── Editor-in-chief ──
  o.hang('TO_FRAME_TRIO', 40, 29);
  o.hang('TO_EXIT_SIGN', 52, 29);
  execCorner(o, 38, 31, TINTS.darkWood);
  lounge(o, 44, 31, TINTS.redFabric, RUGS.burgundy);
  o.put('TO_ARCH_MODEL', 50, 31);
  o.put('TO_FIDDLE_FIG', 53, 35);
  o.put('TO_COAT_RACK', 49, 35);

  // ── Front-page room ──
  o.hang('TO_SLIM_TV', 44, 38);
  o.hang('TO_FRAME_TRIO', 48, 38);
  boardroom(o, 41, 41, TINTS.blueFabric, TINTS.darkWood);
  o.put('TO_WHITEBOARD', 49, 40);
  o.put('TO_MONSTERA', 52, 44);
  return o;
}

export const newsroom: OfficePlan = {
  name: 'newsroom',
  title: 'Newsroom',
  blurb:
    'A newsroom shaped like a plus sign: reporters’ pods in the long bar, editors back to back where the bars cross, sports and world desks in the arms, and a TV studio, edit suites, photo archive and editor-in-chief in the corners.',
  minSeats: 80,
  build,
};
