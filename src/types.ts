export interface Earthquake {
  id: string;
  magnitude: number;
  place: string;
  time: number;
  depth: number;
  lat: number;
  lon: number;
  url: string;
}

export type Severity = 'INFO' | 'WARNING' | 'EVACUATE';

export interface AlertEvent {
  quake: Earthquake;
  severity: Severity;
  distanceKm: number;
}
