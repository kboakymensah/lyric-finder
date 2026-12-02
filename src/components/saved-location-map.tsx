import MapView, { Marker } from 'react-native-maps';
import { useEffect, useRef, useState } from 'react';

import type { SavedSongLocation } from '../lib/song-locations';

export type LocationMapProps = {
  pins: SavedSongLocation[];
  selected: SavedSongLocation | undefined;
  onSelect: (id: string) => void;
};

export function SavedLocationMap({ pins, selected, onSelect }: LocationMapProps) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const point = selected?.coordinates ?? (pins.length === 1 ? pins[0].coordinates : null);
    if (point) {
      map.current?.animateToRegion({ ...point, latitudeDelta: 0.012, longitudeDelta: 0.012 });
    } else {
      map.current?.fitToCoordinates(pins.flatMap(({ coordinates }) => coordinates ? [coordinates] : []), {
        edgePadding: { top: 45, right: 45, bottom: 45, left: 45 },
        animated: true,
      });
    }
  }, [pins, ready, selected]);

  return <MapView ref={map} style={{ height: 290 }} accessibilityLabel="Map of saved song locations"
    onMapReady={() => setReady(true)}>
    {pins.map(({ id, coordinates, song, place }) => coordinates && <Marker
      key={id} coordinate={coordinates} title={song.title} description={place}
      pinColor={selected?.id === id ? '#F7C948' : '#EA664F'} onPress={() => onSelect(id)}
    />)}
  </MapView>;
}
