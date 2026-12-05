export interface CityArea {
  name: string;
  lat: number;
  lng: number;
  kind: string;
}

/** How far a pin may be from an area's centre and still count as inside it, in metres. */
const MAX_DISTANCE_M = { mahalla: 900, named: 1400 } as const;

function metres(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat2 - lat1) * 111_320;
  const dLng = (lng2 - lng1) * 111_320 * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  return Math.hypot(dLat, dLng);
}

/** The nearest area within range, or null. */
export function nearestArea(
  areas: CityArea[],
  source: 'mahalla' | 'named',
  lat: number,
  lng: number,
): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let best: CityArea | null = null;
  let bestDistance = Infinity;
  for (const area of areas) {
    const d = metres(lat, lng, area.lat, area.lng);
    if (d < bestDistance) {
      best = area;
      bestDistance = d;
    }
  }
  // Official mahallas are small; kvartals, massivs and named neighbourhoods reach further.
  const limit = best?.kind === 'mahalla' ? MAX_DISTANCE_M.mahalla : MAX_DISTANCE_M[source === 'mahalla' ? 'named' : source];
  return best && bestDistance <= limit ? best.name : null;
}
