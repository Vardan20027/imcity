import {
  countdown,
  countsByIcon,
  formatDay,
  formatPrice,
  formatTime,
  groupItems,
  isMissing,
  localized,
  mapEvent,
  mapItem,
  mapPlace,
  mapSection,
} from '../src/state/api/content';
import { composeFeed, feedItems, filterFeed, nextList } from '../src/state/api/feed';
import { mapEmotion } from '../src/state/api/mappers';

jest.mock('../src/constants/emotions/data', () => ({ EMOTIONS: [] }));

// Made-up replies (see fixtures/guessed/README.md): they pin what the mappers
// read, not what the server sends.
const place = require('./fixtures/guessed/place-detail.json');
const event = require('./fixtures/guessed/event-detail.json');
// Real reply.
const emotions = require('./fixtures/emotions.hy.json').map(mapEmotion);

describe('places', () => {
  test('read the create DTO field names', () => {
    expect(mapPlace(place)).toMatchObject({
      id: 12,
      name: 'Արմենիա հյուրանոց',
      description: 'Հյուրանոց Երևանի կենտրոնում',
      image: { uri: 'https://api.imcity.am/uploads/places/12/cover.jpg' },
      logo: { uri: 'https://cdn.example.com/logo.png' },
      address: 'Երևան, Աբովյան 14',
      phone: '+37477543321',
      website: 'https://armenia.example.com',
      latitude: 40.18,
      longitude: 44.51,
      category: 'Հյուրանոցներ',
      emotionIds: [1, 3],
    });
  });

  test('a nested owner is not mistaken for the place', () => {
    expect(mapPlace(place)).toMatchObject({ id: 12, name: 'Արմենիա հյուրանոց' });
    expect(mapPlace({ data: place })).toMatchObject({ id: 12 });
  });

  test('an empty detail reply is "not found"', () => {
    // GET /places/{id}/detail answers 200 with an empty body for a missing id.
    expect(isMissing('')).toBe(true);
    expect(isMissing({})).toBe(true);
    expect(isMissing(place)).toBe(false);
    expect(mapPlace('')).toBeNull();
  });
});

describe('translated fields', () => {
  test('top-level first, then the app language, then any other', () => {
    expect(localized({ name: 'Top', en: { name: 'En' } }, 'name', 'en')).toBe('Top');
    expect(localized(event, 'name', 'en')).toBe('Rock night');
    expect(localized(event, 'name', 'hy')).toBe('Ռոք երեկո');
    expect(localized(event, 'name', 'ru')).toBe('Ռոք երեկո');
    expect(
      localized({ translations: [{ locale: 'ru', name: 'Ру' }, { locale: 'en', name: 'En' }] }, 'name', 'ru'),
    ).toBe('Ру');
    expect(localized({}, 'name')).toBe('');
  });
});

describe('events', () => {
  test('map the detail, with the place nested', () => {
    expect(mapEvent(event, 'hy')).toMatchObject({
      id: 7,
      name: 'Ռոք երեկո',
      description: 'Կենդանի երաժշտություն',
      image: { uri: 'https://api.imcity.am/uploads/events/7.jpg' },
      start: '2026-12-15T19:00:00',
      address: 'Event Hub',
      price: 15000,
      maxAttendees: 200,
      placeId: 12,
      emotionIds: [2, 4],
      goingCount: null,
    });
    expect(mapEvent(event).place).toMatchObject({ id: 12, logo: { uri: 'https://api.imcity.am/uploads/logo.png' } });
  });

  test('dates and prices for the cards', () => {
    expect(formatDay('2026-12-15T19:00:00', 'hy')).toBe('Դեկտեմբեր 15');
    expect(formatDay('2026-05-25T19:00:00', 'en')).toBe('May 25');
    expect(formatDay('2026-05-25T19:00:00', 'ru')).toBe('25 мая');
    expect(formatTime('2026-12-15T09:05:00')).toBe('09:05');
    expect(formatDay('not a date')).toBe('');
    expect(formatPrice(15000)).toBe('15,000 ֏');
    expect(formatPrice(0)).toBe('');
    expect(formatPrice(null)).toBe('');
  });

  test('countdown counts calendar days and stops once started', () => {
    const now = new Date(2026, 11, 13, 22, 0);
    expect(countdown(new Date(2026, 11, 13, 23, 0), 'hy', now)).toBe('Այսօր');
    expect(countdown(new Date(2026, 11, 14, 1, 0), 'en', now)).toBe('Tomorrow');
    expect(countdown(new Date(2026, 11, 15, 19, 0), 'hy', now)).toBe('2 օրից');
    expect(countdown(new Date(2026, 11, 18, 19, 0), 'ru', now)).toBe('Через 5 дней');
    expect(countdown(new Date(2026, 11, 16, 19, 0), 'ru', now)).toBe('Через 3 дня');
    expect(countdown(new Date(2026, 11, 12), 'hy', now)).toBe('');
  });
});

describe('the List tab', () => {
  const sections = [{ id: 1, name: 'Սենյակներ' }, { id: 2, name: 'Սնունդ' }].map(item => mapSection(item));

  test('groups items by section, in section order', () => {
    const items = [
      { id: 10, section_id: 2, name: 'Breakfast', price: 3000 },
      { id: 11, section_id: 1, name: 'Lux', images: ['uploads/lux.jpg'] },
    ].map(item => mapItem(item));

    const groups = groupItems(sections, items);

    expect(groups.map(group => [group.section.id, group.items.map(item => item.id)])).toEqual([
      [1, [11]],
      [2, [10]],
    ]);
    expect(groups[0].items[0].image).toEqual({ uri: 'https://api.imcity.am/uploads/lux.jpg' });
  });

  test('items whose section key is unknown still show, last', () => {
    const items = [
      { id: 10, place_section_id: 1, name: 'A' },
      { id: 11, name: 'B' },
      { id: 12, section: { id: 9 }, name: 'C' },
    ].map(item => mapItem(item));

    const groups = groupItems(sections, items);

    expect(groups).toHaveLength(2);
    expect(groups[0].items.map(item => item.id)).toEqual([10]);
    expect(groups[1]).toEqual({ section: null, items: [items[1], items[2]] });
  });
});

test('emotion counts by icon use /emotions, not fixed ids', () => {
  expect(countsByIcon({ 1: 4, 2: 9, 3: 1 }, emotions)).toMatchObject({ leaf: 4, flame: 9, heart: 1, crown: 0 });
  expect(countsByIcon({ 1: 4 }, undefined)).toEqual({});
});

describe('the home feed', () => {
  test('events first, then places, as card fields', () => {
    const cards = feedItems({ events: [event, {}], places: [place], lang: 'en' });

    expect(cards.map(card => card.id)).toEqual(['event-7', 'place-12']);
    expect(cards[0]).toMatchObject({
      apiId: 7,
      type: 'event',
      author: 'Rock night',
      date: 'December 15',
      time: '19:00',
      price: '15,000 ֏',
      count: '',
      reactors: [],
    });
    expect(cards[1]).toMatchObject({ apiId: 12, type: 'business', author: 'Արմենիա հյուրանոց' });
  });

  test('the emotion chips keep cards that carry no emotions', () => {
    const cards = [
      { id: 'a', emotions: [1] },
      { id: 'b', emotions: [2] },
      { id: 'c', emotions: [] },
    ];

    expect(filterFeed(cards, { emotionIds: new Set([1]) }).map(card => card.id)).toEqual(['a', 'c']);
    expect(filterFeed(cards, { emotionIds: new Set() })).toHaveLength(3);
  });
});

describe('composing the home feed', () => {
  const list = (items, extra = {}) => ({ items, hasNextPage: false, isLoading: false, isError: false, ...extra });
  const ids = cards => cards.map(card => card.id);

  test('places wait until every events page has loaded', () => {
    const events = list([event], { hasNextPage: true });
    expect(ids(composeFeed({ events, places: list([place]) }))).toEqual(['event-7']);
    expect(nextList({ events })).toBe('events');

    const done = list([event]);
    expect(ids(composeFeed({ events: done, places: list([place]) }))).toEqual(['event-7', 'place-12']);
    expect(nextList({ events: done })).toBe('places');
  });

  test('a failed events page lets places show and load', () => {
    const events = list([event], { hasNextPage: true, isError: true });
    expect(ids(composeFeed({ events, places: list([place]) }))).toEqual(['event-7', 'place-12']);
    expect(nextList({ events })).toBe('places');
  });

  test('a search shows matching events, then places', () => {
    const events = list([event], { hasNextPage: true });
    expect(ids(composeFeed({ search: 'arm', events, places: list([place]) }))).toEqual(['event-7']);
    expect(nextList({ search: 'arm', events })).toBe('events');
    const done = list([event]);
    expect(ids(composeFeed({ search: 'arm', events: done, places: list([place]) }))).toEqual([
      'event-7',
      'place-12',
    ]);
  });
});
