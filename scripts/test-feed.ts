/**
 * Test script — fetches real USGS data and simulates alerts without sending to Slack.
 *
 * Uses a low threshold (M2.0+) so you always see results even when quiet.
 * Set DRY_RUN=true to also print the full Slack payload for any alertable event.
 *
 * Usage:
 *   node --experimental-strip-types scripts/test-feed.ts
 *   DRY_RUN=true node --experimental-strip-types scripts/test-feed.ts
 */

import { fetchEarthquakes } from '../src/feeds/usgs.ts';
import { evaluateEarthquake } from '../src/filters/earthquake.ts';
import { sendSlackAlert } from '../src/notifiers/slack.ts';

const TEST_MIN_MAG = 2.0;

const quakes = await fetchEarthquakes();
const mexicoQuakes = quakes.filter(
  (q) =>
    q.magnitude >= TEST_MIN_MAG &&
    (q.place.toLowerCase().includes('mexico') ||
      q.place.toLowerCase().includes('guerrero') ||
      q.place.toLowerCase().includes('oaxaca') ||
      q.place.toLowerCase().includes('michoacan') ||
      q.place.toLowerCase().includes('puebla') ||
      q.place.toLowerCase().includes('colima') ||
      q.place.toLowerCase().includes('jalisco') ||
      q.place.toLowerCase().includes('veracruz') ||
      q.place.toLowerCase().includes('morelos'))
);

console.log(`\nUSGS feed: ${quakes.length} total events in the last hour`);
console.log(`Mexico-region events (M${TEST_MIN_MAG}+): ${mexicoQuakes.length}\n`);

if (mexicoQuakes.length === 0) {
  console.log('No Mexico-region events right now. Feed is working correctly.');
  console.log('Try again later or lower TEST_MIN_MAG further.\n');
} else {
  for (const quake of mexicoQuakes) {
    const event = evaluateEarthquake(quake);
    const alertTag = event ? `[WOULD ALERT → ${event.severity}]` : '[below threshold]';
    const time = new Date(quake.time).toLocaleString('en-US', { timeZone: 'America/Mexico_City' });

    console.log(`${alertTag}`);
    console.log(`  M${quake.magnitude.toFixed(1)}  ${quake.place}`);
    console.log(`  Depth: ${quake.depth.toFixed(1)} km  |  Time: ${time}`);
    if (event) console.log(`  Distance from CDMX: ~${event.distanceKm} km`);
    console.log();

    if (event && process.env.DRY_RUN === 'true') {
      await sendSlackAlert(event);
    }
  }
}
