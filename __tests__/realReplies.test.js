// The browse mappers against real server replies (fixtures/real/README.md).
import { localized, mapEvent, mapPlace, mapSection } from '../src/state/api/content';
import { feedItems } from '../src/state/api/feed';
import { asList, mapGalleryPhoto } from '../src/state/reads/shape';

jest.mock('../src/constants/emotions/data', () => ({ EMOTIONS: [] }));

const placesList = require('./fixtures/real/places-list.hy.json');
const eventsList = require('./fixtures/real/events-list.hy.json');
const placeDetail = require('./fixtures/real/place-detail.en.json');
const eventDetail = require('./fixtures/real/event-detail.en.json');
const sections = require('./fixtures/real/place-sections.json');
const gallery = require('./fixtures/real/place-gallery.json');

// Emotion ids, most felt first (cards show their top ones).
const byCount = rows =>
  [...rows].sort((a, b) => Number(b.count) - Number(a.count)).map(row => row.emotion_id);

describe('real replies', () => {
  test('list rows carry their emotion ids', () => {
    const place = mapPlace(placesList.data[0], 'hy');
    const event = mapEvent(eventsList.data[0], 'hy');
    expect(place.emotionIds).toEqual(byCount(placesList.data[0].emotions));
    expect(event.emotionIds.length).toBeGreaterThan(0);
    expect(event.emotionIds.every(Number.isFinite)).toBe(true);
  });

  test('place detail reads the translations, city and links', () => {
    const place = mapPlace(placeDetail, 'hy');
    expect(place.name).toBe(localized(placeDetail, 'name', 'hy'));
    expect(place.name).toMatch(/[Ա-֏]/);
    expect(place.city).toBe(placeDetail.city_name);
    expect(place.address).toBe(placeDetail.address);
    expect(place.logo).toEqual({ uri: placeDetail.logo });
    expect(place.categoryId).toBe(placeDetail.category_id);
  });

  test('event detail names its place from the flat fields', () => {
    const event = mapEvent(eventDetail, 'en');
    expect(event.place).toMatchObject({
      id: eventDetail.place_id,
      name: eventDetail.place_name,
      image: { uri: eventDetail.place_image },
    });
    expect(event.goingCount).toBe(Number(eventDetail.going_count));
    expect(event.category).toBe(eventDetail.category_name);
    expect(event.city).toBe(eventDetail.city_name);
  });

  test('an event list row has no place, so no made-up one', () => {
    expect(mapEvent(eventsList.data[0], 'hy').place).toBeNull();
  });

  test('section titles come from the translations', () => {
    const [first] = sections;
    const hy = first.translations.find(row => row.language === 'hy').title;
    const en = first.translations.find(row => row.language === 'en').title;
    expect(mapSection(first, 'hy').name).toBe(hy);
    expect(mapSection(first, 'en').name).toBe(en);
    expect(mapSection({ id: 1, translation: { title: 'Desserts' } }).name).toBe('Desserts');
  });

  test('gallery photos are read from the wrapped list', () => {
    const photos = asList(gallery).map(mapGalleryPhoto).filter(Boolean);
    expect(photos).toHaveLength(gallery.gallery.length);
    expect(photos[0]).toEqual({ uri: gallery.gallery[0].original, id: gallery.gallery[0].id });
  });

  test('feed cards from the lists keep price and emotions', () => {
    const cards = feedItems({ events: eventsList.data, places: placesList.data, lang: 'hy' });
    const event = cards.find(card => card.type === 'event');
    expect(event.price).toBeTruthy();
    expect(event.emotions.length).toBeGreaterThan(0);
    expect(cards.filter(card => card.type === 'business')).toHaveLength(placesList.data.length);
  });
});

describe('todayHours', () => {
  const { todayHours } = require('../src/state/api/content');
  const rows = [
    { weekday: 'monday', start_time: '10:00:00', end_time: '23:00:00', is_working_day: true },
    { weekday: 'tuesday', start_time: null, end_time: null, is_working_day: false },
  ];
  const monday = new Date(2026, 11, 21);
  const tuesday = new Date(2026, 11, 22);
  test('reads today’s row', () => {
    expect(todayHours(rows, monday)).toBe('10:00 - 23:00');
    expect(todayHours(rows, tuesday)).toBe('Այսօր փակ է');
    expect(todayHours(rows, new Date(2026, 11, 23))).toBe('');
    expect(todayHours(undefined, monday)).toBe('');
  });
});

describe('the public place reply (/places/{id})', () => {
  const placePublic = require('./fixtures/real/place-public.hy.json');
  test('what the place page reads', () => {
    const place = mapPlace(placePublic, 'hy');
    expect(place.name).toBe(placePublic.name);
    expect(place.city).toBe(placePublic.city_name);
    expect(place.workingTimes).toHaveLength(placePublic.working_times.length);
    expect(place.emotionIds).toEqual(byCount(placePublic.emotions));
    // The category came with the reply on 2026-12-19 (it had none before).
    expect(place.categoryId).toBe(placePublic.category_id);
    expect(place.categoryId).not.toBeNull();
    expect(mapSection(placePublic.place_sections[0]).name).toBe(
      placePublic.place_sections[0].translation.title,
    );
  });
});
