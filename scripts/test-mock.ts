/**
 * Sends a fake earthquake alert through the full pipeline.
 * Use DRY_RUN=true to print the Slack payload without sending.
 *
 * Usage:
 *   DRY_RUN=true node_modules/.bin/tsx scripts/test-mock.ts
 *   SLACK_WEBHOOK_URL=https://... node_modules/.bin/tsx scripts/test-mock.ts
 */

import { sendSlackAlert } from '../src/notifiers/slack.ts';
import type { AlertEvent } from '../src/types.ts';

const MOCK_EVENTS: AlertEvent[] = [
  {
    severity: 'INFO',
    distanceKm: 320,
    quake: {
      id: 'mock-info-001',
      magnitude: 4.8,
      place: '45km NW of Chilpancingo, Guerrero, Mexico',
      time: Date.now(),
      depth: 15.2,
      lat: 17.93,
      lon: -99.5,
      url: 'https://earthquake.usgs.gov/earthquakes/eventpage/mock-info-001',
    },
  },
  {
    severity: 'WARNING',
    distanceKm: 290,
    quake: {
      id: 'mock-warning-001',
      magnitude: 5.8,
      place: '12km SE of Ometepec, Guerrero, Mexico',
      time: Date.now(),
      depth: 22.0,
      lat: 16.63,
      lon: -98.35,
      url: 'https://earthquake.usgs.gov/earthquakes/eventpage/mock-warning-001',
    },
  },
  {
    severity: 'EVACUATE',
    distanceKm: 340,
    quake: {
      id: 'mock-evacuate-001',
      magnitude: 7.1,
      place: '30km SW of Pinotepa Nacional, Oaxaca, Mexico',
      time: Date.now(),
      depth: 10.0,
      lat: 16.26,
      lon: -98.2,
      url: 'https://earthquake.usgs.gov/earthquakes/eventpage/mock-evacuate-001',
    },
  },
];

const target = process.argv[2] ?? 'all';

const toSend =
  target === 'all'
    ? MOCK_EVENTS
    : MOCK_EVENTS.filter((e) => e.severity.toLowerCase() === target.toLowerCase());

if (toSend.length === 0) {
  console.error(`Unknown severity: ${target}. Use: info | warning | evacuate | all`);
  process.exit(1);
}

for (const event of toSend) {
  console.log(`Sending mock ${event.severity} alert (M${event.quake.magnitude})...`);
  await sendSlackAlert(event);
}

console.log('Done.');
