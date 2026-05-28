import { fetchEarthquakes } from './feeds/usgs.ts';
import { evaluateEarthquake } from './filters/earthquake.ts';
import { sendSlackAlert } from './notifiers/slack.ts';

const POLL_INTERVAL_MS = 15_000;

// In-memory dedup: store event IDs seen in the last 2 hours
const seenIds = new Map<string, number>();

function cleanupSeenIds() {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [id, ts] of seenIds) {
    if (ts < cutoff) seenIds.delete(id);
  }
}

async function poll() {
  try {
    const earthquakes = await fetchEarthquakes();

    for (const quake of earthquakes) {
      if (seenIds.has(quake.id)) continue;
      seenIds.set(quake.id, Date.now());

      const event = evaluateEarthquake(quake);
      if (!event) continue;

      console.log(`[${event.severity}] M${quake.magnitude} — ${quake.place} (~${event.distanceKm}km from CDMX)`);
      await sendSlackAlert(event);
    }

    cleanupSeenIds();
  } catch (err) {
    console.error('[poll error]', err instanceof Error ? err.message : err);
  }
}

console.log('Earthquake alert worker started. Polling USGS every 15s...');
poll();
setInterval(poll, POLL_INTERVAL_MS);
