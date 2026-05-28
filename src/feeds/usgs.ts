import type { Earthquake } from '../types.ts';

const FEED_URL =
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson';

interface USGSFeature {
  id: string;
  properties: {
    mag: number;
    place: string;
    time: number;
    url: string;
  };
  geometry: {
    coordinates: [number, number, number]; // lon, lat, depth
  };
}

interface USGSFeed {
  features: USGSFeature[];
}

export async function fetchEarthquakes(): Promise<Earthquake[]> {
  const res = await fetch(FEED_URL);
  if (!res.ok) throw new Error(`USGS feed error: ${res.status}`);

  const data = (await res.json()) as USGSFeed;

  return data.features
    .filter((f) => f.properties.mag != null)
    .map((f) => ({
      id: f.id,
      magnitude: f.properties.mag,
      place: f.properties.place,
      time: f.properties.time,
      depth: f.geometry.coordinates[2],
      lat: f.geometry.coordinates[1],
      lon: f.geometry.coordinates[0],
      url: f.properties.url,
    }));
}
