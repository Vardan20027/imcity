import { CITY_NAMES } from '../../../constants/cities';
import { toPhrase } from '../../../locales/catalog';

// City centres (the server's cities carry no coordinates), in CITY_NAMES order.
const CITY_CENTRES = [
  { latitude: 40.1792, longitude: 44.4991 }, // Երևան
  { latitude: 40.7894, longitude: 43.8475 }, // Գյումրի
  { latitude: 40.8128, longitude: 44.4883 }, // Վանաձոր
  { latitude: 39.5111, longitude: 46.3411 }, // Գորիս
  { latitude: 39.2075, longitude: 46.4058 }, // Կապան
  { latitude: 40.1546, longitude: 44.0381 }, // Արմավիր
  { latitude: 40.4977, longitude: 44.7663 }, // Հրազդան
  { latitude: 39.8302, longitude: 44.7027 }, // Արարատ
  { latitude: 39.9539, longitude: 44.5506 }, // Արտաշատ
];

const ARMENIA = { latitude: 40.15, longitude: 44.95, latitudeDelta: 2.6, longitudeDelta: 2.6 };
const CITY_ZOOM = { latitudeDelta: 0.09, longitudeDelta: 0.09 };
const POINT_ZOOM = { latitudeDelta: 0.012, longitudeDelta: 0.012 };

const coordinate = (latitude, longitude) => {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (latitude == null || longitude == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat === 0 && lng === 0) return null;
  return { latitude: lat, longitude: lng };
};

// The centre of the first city named in the text ("…, Վանաձոր"), or null.
export const cityCentre = text => {
  if (!text) return null;
  const raw = String(text);
  const index = CITY_NAMES.findIndex(name => raw.includes(name) || raw.includes(toPhrase(name)));
  return index >= 0 ? CITY_CENTRES[index] : null;
};

// What the map shows: a marker only at real coordinates; otherwise the city
// the address or the profile names (no marker: there is no geocoding), else
// all of Armenia.
export const mapTarget = ({ latitude, longitude, address, city } = {}) => {
  const point = coordinate(latitude, longitude);
  if (point) return { marker: point, region: { ...point, ...POINT_ZOOM } };
  const centre = cityCentre(address) || cityCentre(city);
  if (centre) return { marker: null, region: { ...centre, ...CITY_ZOOM } };
  return { marker: null, region: ARMENIA };
};
