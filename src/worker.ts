import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { fetchEarthquakes } from './feeds/usgs.ts';
import { evaluateEarthquake } from './filters/earthquake.ts';
import { sendSlackAlert } from './notifiers/slack.ts';
import type { AlertEvent, Severity } from './types.ts';

const POLL_INTERVAL_MS = 15_000;
const PORT = Number(process.env.PORT ?? 3000);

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

const MOCK_EVENTS: Record<Lowercase<Severity>, AlertEvent> = {
  info: {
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
  warning: {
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
  evacuate: {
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
};

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body, null, 2));
}

async function handleTestFeed(res: ServerResponse) {
  const quakes = await fetchEarthquakes();
  const evaluated = quakes
    .map((q) => ({ quake: q, event: evaluateEarthquake(q) }))
    .filter((r) => r.event !== null);

  json(res, 200, {
    total: quakes.length,
    wouldAlert: evaluated.length,
    events: evaluated.map((r) => ({
      severity: r.event!.severity,
      magnitude: r.quake.magnitude,
      place: r.quake.place,
      distanceKm: r.event!.distanceKm,
    })),
  });
}

async function handleTestMock(res: ServerResponse, target: string) {
  const toSend =
    target === 'all'
      ? Object.values(MOCK_EVENTS)
      : MOCK_EVENTS[target as Lowercase<Severity>]
        ? [MOCK_EVENTS[target as Lowercase<Severity>]]
        : null;

  if (!toSend) {
    json(res, 400, { error: `Unknown severity: ${target}. Use: info | warning | evacuate | all` });
    return;
  }

  const sent: string[] = [];
  for (const event of toSend) {
    await sendSlackAlert(event);
    sent.push(`${event.severity} (M${event.quake.magnitude})`);
  }

  json(res, 200, { sent, dryRun: process.env.DRY_RUN === 'true' });
}

async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  try {
    if (path === '/' || path === '/health') {
      json(res, 200, {
        status: 'ok',
        seenIds: seenIds.size,
        endpoints: ['/health', '/test/feed', '/test/mock', '/test/mock/{info|warning|evacuate}'],
      });
      return;
    }

    if (path === '/test/feed') {
      await handleTestFeed(res);
      return;
    }

    if (path === '/test/mock') {
      await handleTestMock(res, 'all');
      return;
    }

    const mockMatch = path.match(/^\/test\/mock\/([a-z]+)$/i);
    if (mockMatch) {
      await handleTestMock(res, mockMatch[1].toLowerCase());
      return;
    }

    json(res, 404, { error: 'Not found' });
  } catch (err) {
    json(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
}

const server = createServer(handler);
server.listen(PORT, () => {
  console.log(`HTTP server listening on :${PORT}`);
});

console.log('Earthquake alert worker started. Polling USGS every 15s...');
poll();
setInterval(poll, POLL_INTERVAL_MS);
