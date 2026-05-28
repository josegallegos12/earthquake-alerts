import type { Earthquake, Severity, AlertEvent } from '../types.ts';

const CDMX = { lat: 19.4326, lon: -99.1332 };
const MAX_DISTANCE_KM = 450;

const RELEVANT_REGIONS = [
  'Guerrero',
  'Oaxaca',
  'Michoacan',
  'Puebla',
  'Mexico',
  'Colima',
  'Jalisco',
  'Veracruz',
  'Morelos',
  'Hidalgo',
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getSeverity(magnitude: number): Severity | null {
  if (magnitude >= 6.5) return 'EVACUATE';
  if (magnitude >= 5.5) return 'WARNING';
  if (magnitude >= 4.5) return 'INFO';
  return null;
}

export function evaluateEarthquake(quake: Earthquake): AlertEvent | null {
  const severity = getSeverity(quake.magnitude);
  if (!severity) return null;

  const distanceKm = haversineKm(CDMX.lat, CDMX.lon, quake.lat, quake.lon);
  const nearCDMX = distanceKm <= MAX_DISTANCE_KM;
  const inRelevantRegion = RELEVANT_REGIONS.some((r) =>
    quake.place.toLowerCase().includes(r.toLowerCase())
  );

  if (!nearCDMX && !inRelevantRegion) return null;

  return { quake, severity, distanceKm: Math.round(distanceKm) };
}
