import type { AlertEvent, Severity } from '../types.ts';

const SEVERITY_CONFIG: Record<Severity, { color: string; emoji: string; label: string }> = {
  INFO:     { color: '#FFD700', emoji: '🟡', label: 'SEISMIC ACTIVITY' },
  WARNING:  { color: '#FF8C00', emoji: '🟠', label: 'EARTHQUAKE WARNING' },
  EVACUATE: { color: '#FF0000', emoji: '🔴', label: 'EVACUATE — MAJOR EARTHQUAKE' },
};

export async function sendSlackAlert(event: AlertEvent): Promise<void> {
  const { quake, severity, distanceKm } = event;
  const cfg = SEVERITY_CONFIG[severity];
  const time = new Date(quake.time).toLocaleString('en-US', { timeZone: 'America/Mexico_City' });

  const payload = {
    attachments: [
      {
        color: cfg.color,
        blocks: [
          {
            type: 'header',
            text: {
              type: 'plain_text',
              text: `${cfg.emoji} ${cfg.label}`,
            },
          },
          {
            type: 'section',
            fields: [
              { type: 'mrkdwn', text: `*Magnitude*\nM${quake.magnitude.toFixed(1)}` },
              { type: 'mrkdwn', text: `*Depth*\n${quake.depth.toFixed(1)} km` },
              { type: 'mrkdwn', text: `*Location*\n${quake.place}` },
              { type: 'mrkdwn', text: `*Distance from CDMX*\n~${distanceKm} km` },
              { type: 'mrkdwn', text: `*Time (Mexico City)*\n${time}` },
            ],
          },
          ...(severity === 'EVACUATE'
            ? [
                {
                  type: 'section',
                  text: {
                    type: 'mrkdwn',
                    text: '*:warning: Activate earthquake safety protocol. Move away from windows and find cover. Wait for the all-clear.*',
                  },
                },
              ]
            : []),
          {
            type: 'context',
            elements: [
              {
                type: 'mrkdwn',
                text: `<${quake.url}|View on USGS> · Source: USGS`,
              },
            ],
          },
        ],
      },
    ],
  };

  if (process.env.DRY_RUN === 'true') {
    console.log('\n--- DRY RUN: Slack payload ---');
    console.log(JSON.stringify(payload, null, 2));
    console.log('------------------------------\n');
    return;
  }

  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) throw new Error('SLACK_WEBHOOK_URL is not set');

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) throw new Error(`Slack webhook error: ${res.status}`);
}
