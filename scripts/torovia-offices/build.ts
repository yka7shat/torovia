/**
 * Build every Torovia office and list them:
 *
 *   npx tsx scripts/torovia-offices/build.ts
 *
 * Writes webview-ui/public/assets/layouts/<name>.json for each office and the
 * list torovia-offices.json beside them (read by the office picker and the
 * test, webview-ui/test/toroviaOffices.test.ts). Never touches the default
 * office (default-layout-*.json).
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type OfficePlan, ROOT } from './builder.js';
import { lawChambers } from './offices/law-chambers.js';
import { coworkingHub } from './offices/coworking-hub.js';
import { tradingFloor } from './offices/trading-floor.js';
import { newsroom } from './offices/newsroom.js';
import { architectureStudio } from './offices/architecture-studio.js';
import { startupLoft } from './offices/startup-loft.js';

export const OFFICES: OfficePlan[] = [
  startupLoft,
  lawChambers,
  coworkingHub,
  tradingFloor,
  newsroom,
  architectureStudio,
];

const only = process.argv[2];
for (const plan of OFFICES) {
  if (only && plan.name !== only) continue;
  const office = plan.build();
  office.save();
  console.log(`${plan.title}: ${office.cols}x${office.rows}, ${office.furniture.length} pieces`);
}
writeFileSync(
  join(ROOT, 'webview-ui/public/assets/layouts/torovia-offices.json'),
  `${JSON.stringify(
    {
      offices: OFFICES.map(({ name, title, blurb, minSeats }) => ({
        name,
        title,
        blurb,
        minSeats,
      })),
    },
    null,
    2,
  )}\n`,
);
