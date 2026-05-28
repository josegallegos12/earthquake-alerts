# earthquake-alerts

Automated Slack alerts for earthquakes that could affect Mexico City. Polls the USGS earthquake feed every 15 seconds and notifies a Slack channel when a significant event is detected near CDMX.

Built to help distributed teams quickly activate their earthquake safety protocol without relying on manual updates during a stressful situation.

## How it works

```
USGS GeoJSON Feed (every 15s)
        ↓
Filter: magnitude + proximity to CDMX (<450km)
        ↓
Deduplication (in-memory)
        ↓
Slack Incoming Webhook → #earthquake-alerts
```

## Alert levels

| Level | Trigger | Slack color |
|---|---|---|
| 🟡 INFO | M4.5 – 5.4 in a relevant region | Yellow |
| 🟠 WARNING | M5.5 – 6.4 | Orange |
| 🔴 EVACUATE | M6.5+ | Red + safety protocol message |

Relevant regions: Guerrero, Oaxaca, Michoacán, Puebla, Colima, Jalisco, Veracruz, Morelos, Hidalgo, and any epicenter within 450 km of CDMX.

## Getting started

### Prerequisites

- Node.js 20+
- A [Slack Incoming Webhook](https://api.slack.com/messaging/webhooks) URL

### Setup

```bash
git clone git@github.com:josegallegos12/earthquake-alerts.git
cd earthquake-alerts
npm install
cp .env.example .env
```

Edit `.env` and add your Slack webhook URL:

```
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/XXX/YYY/ZZZ
```

### Run

```bash
# Production
npm start

# Development (restarts on file changes)
npm run dev
```

## Testing

Test that the USGS feed is reachable and show any current Mexico-region events:

```bash
npm run test:feed
```

Preview all three alert levels as they would appear in Slack (no message sent):

```bash
npm run test:mock
```

Send the mock alerts to your actual Slack channel:

```bash
npm run test:mock:slack
```

You can also target a specific severity:

```bash
node_modules/.bin/tsx scripts/test-mock.ts warning
```

## Docker

```bash
docker build -t earthquake-alerts .
docker run --env-file .env -p 3000:3000 earthquake-alerts
```

## HTTP test endpoints

The worker also exposes a small HTTP server on `PORT` (default `3000`) so the test scripts can be triggered remotely once deployed:

| Endpoint | Purpose |
|---|---|
| `GET /health` | Health check (used by Railway) |
| `GET /test/feed` | Fetches the live USGS feed and returns events that *would* alert |
| `GET /test/mock` | Sends all three mock alerts to Slack |
| `GET /test/mock/info` \| `/warning` \| `/evacuate` | Sends a single mock alert of that severity |

Set `DRY_RUN=true` to make `/test/mock` print the payload instead of posting to Slack.

## Deploy to Railway

1. Push this repo to GitHub.
2. In Railway, **New Project → Deploy from GitHub repo** and pick this repo. The included `railway.json` selects the Dockerfile builder and sets `/health` as the health check.
3. Under **Variables**, add `SLACK_WEBHOOK_URL`. Railway injects `PORT` automatically.
4. Under **Settings → Networking**, click **Generate Domain** to get a public URL.
5. Hit `https://<your-domain>/test/mock/info` to verify the deploy end-to-end.

## Data source

Earthquake data is provided by the [USGS Earthquake Hazards Program](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) via its public GeoJSON feed. The USGS feed typically reports events 1–2 minutes after detection.

## Project structure

```
src/
├── feeds/usgs.ts        — fetches the USGS GeoJSON feed
├── filters/earthquake.ts — magnitude, geofencing, and severity logic
├── notifiers/slack.ts   — builds and sends Slack Block Kit messages
├── types.ts             — shared TypeScript types
└── worker.ts            — main polling loop with deduplication

scripts/
├── test-feed.ts         — validates the live USGS feed
└── test-mock.ts         — sends mock alerts for UI testing
```

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `SLACK_WEBHOOK_URL` | Yes | Slack Incoming Webhook URL |
| `DRY_RUN` | No | Set to `true` to print payloads instead of sending |
