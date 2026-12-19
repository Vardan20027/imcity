// "Are you here?" before Share emotions (Figma "Որոշվում է ձեր գտնվելու
// վայրը"). The phone's position comes from @react-native-community/geolocation
// (asks for "while in use" permission the first time); the check is the
// app's own: the server doesn't verify where a review was written.
import Geolocation from '@react-native-community/geolocation';

// How close counts as "at the place", in metres. The phone's reported
// accuracy is added (up to MAX_ACCURACY), so a rough indoor fix still passes.
export const NEAR_METERS = 300;
const MAX_ACCURACY = 500;

let configured = false;
const configure = () => {
  if (configured) return;
  configured = true;
  Geolocation.setRNConfiguration({
    skipPermissionRequests: false,
    authorizationLevel: 'whenInUse',
    enableBackgroundLocationUpdates: false,
    locationProvider: 'auto',
  });
};

// { latitude, longitude, accuracy } or a rejection with the library's
// { code } (1 permission denied, 2 unavailable, 3 timeout). The first check
// may reuse a fix up to a minute old; `fresh` (the "check again" button)
// asks for a new one, or the user who just walked in would get the old
// answer again.
export const currentPosition = ({ fresh = false } = {}) =>
  new Promise((resolve, reject) => {
    configure();
    Geolocation.getCurrentPosition(
      position => resolve(position.coords),
      reject,
      { enableHighAccuracy: true, timeout: 15000, maximumAge: fresh ? 0 : 60000 },
    );
  });

const toRad = value => (value * Math.PI) / 180;

// Great-circle distance in metres.
export const distanceMeters = (a, b) => {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};

export const hasPoint = point =>
  Number.isFinite(Number(point?.latitude)) &&
  Number.isFinite(Number(point?.longitude)) &&
  !(Number(point.latitude) === 0 && Number(point.longitude) === 0);

export const isNear = (place, coords) => {
  const slack = Math.min(Number(coords.accuracy) || 0, MAX_ACCURACY);
  const at = { latitude: Number(place.latitude), longitude: Number(place.longitude) };
  return distanceMeters(at, coords) <= NEAR_METERS + slack;
};

// 'here' | 'far' | 'denied' | 'unknown' (no fix: off, timed out).
export const checkPresence = async (place, options) => {
  try {
    const coords = await currentPosition(options);
    return isNear(place, coords) ? 'here' : 'far';
  } catch (error) {
    return error?.code === 1 ? 'denied' : 'unknown';
  }
};
