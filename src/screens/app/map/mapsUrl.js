import { Platform } from 'react-native';

// The phone's own maps app: at the point when there is one, searching for
// the address otherwise.
export const mapsUrl = (address, os = Platform.OS, point) => {
  const query = encodeURIComponent(address || '');
  if (point) {
    const at = `${point.latitude},${point.longitude}`;
    return os === 'ios' ? `maps:?ll=${at}&q=${query || at}` : `geo:${at}?q=${at}(${query})`;
  }
  return os === 'ios' ? `maps:?q=${query}` : `geo:0,0?q=${query}`;
};
