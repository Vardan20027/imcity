// The city the Home and Services headers show and filter by: one choice
// for both screens, kept for the session. `id` goes to the lists as
// `city_id`; null means every city (no filter), which is where it starts.
import { useSyncExternalStore } from 'react';
import { useGetCitiesQuery } from './api';
import { CITY_NAMES, pickCities } from '../constants/cities';
import { nameOf } from './reads/shape';
import { toPhrase } from '../locales/catalog';

export const ALL_CITIES = { id: null, name: 'Բոլոր քաղաքները' };

let current = ALL_CITIES;
const listeners = new Set();

const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => current;

export const setCity = city => {
  current = city?.name ? { id: city.id ?? null, name: city.name } : ALL_CITIES;
  listeners.forEach(listener => listener());
};

export const useCity = () => useSyncExternalStore(subscribe, snapshot, snapshot);

// "All cities", then the header's cities, with their server ids once
// /cities has answered (names only before that).
export const cityOptions = remoteCities => {
  const list = remoteCities?.length
    ? pickCities(remoteCities).map(city => ({ id: city.id ?? null, name: toPhrase(nameOf(city)) }))
    : CITY_NAMES.map(name => ({ id: null, name }));
  return [ALL_CITIES, ...list];
};

export const useCityOptions = () => {
  const { data } = useGetCitiesQuery();
  return cityOptions(data);
};
