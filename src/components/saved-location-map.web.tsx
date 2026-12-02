import type { LocationMapProps } from './saved-location-map';

export function SavedLocationMap({ pins, selected }: LocationMapProps) {
  const point = selected?.coordinates ?? pins[0]?.coordinates;
  if (!point) return null;
  const { latitude, longitude } = point;
  const params = new URLSearchParams({
    bbox: [longitude - 0.012, latitude - 0.008, longitude + 0.012, latitude + 0.008].join(','),
    layer: 'mapnik',
    marker: [latitude, longitude].join(','),
  });
  return <iframe title="Map of saved song location" src={`https://www.openstreetmap.org/export/embed.html?${params}`}
    style={{ border: 0, width: '100%', height: 290 }} />;
}
