// The fixes listed in docs/MOBILE_ISSUES.md (2026-12-19), pinned at the
// level of the pure helpers they rely on.
import { goingEvent } from '../src/state/api/actions';
import { groupItems, hasEnded, mapEvent, mapItem, mapPlace, mapReview, mapSection, todayBreaks } from '../src/state/api/content';
import { eventCard } from '../src/state/api/feed';
import { mapCategory, mapSubCategory } from '../src/state/api/mappers';

jest.mock('../src/constants/emotions/data', () => ({ EMOTIONS: [] }));
jest.mock('../src/state/api', () => ({ useGetCitiesQuery: () => ({}) }));
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));

const reviews = require('./fixtures/real/place-reviews.json');
const items = require('./fixtures/real/place-items.hy.json');
const placePublic = require('./fixtures/real/place-public.hy.json');

describe('1. the Going page', () => {
  test('a flat /events/goings row keeps its name and image', () => {
    // The real row's shape; the values are made up.
    const row = {
      id: 3,
      createdAt: '2026-12-19T10:00:00.000Z',
      name: 'Կենդանի երաժշտություն',
      description: 'Երեկո',
      slug: 'live-music',
      event_id: 41,
      image: 'https://picsum.photos/seed/x/600/400',
    };
    expect(goingEvent(row, 'hy')).toMatchObject({
      id: 41,
      name: 'Կենդանի երաժշտություն',
      description: 'Երեկո',
      image: { uri: 'https://picsum.photos/seed/x/600/400' },
    });
  });
});

describe('4. ended events', () => {
  const now = new Date('2026-12-19T12:00:00Z');
  test('an event is over once its end (or, with none, its start) has passed', () => {
    expect(hasEnded({ start: '2026-12-18T10:00:00Z', end: '2026-12-18T12:00:00Z' }, now)).toBe(true);
    expect(hasEnded({ start: '2026-12-19T10:00:00Z', end: '2026-12-19T14:00:00Z' }, now)).toBe(false);
    expect(hasEnded({ start: '2026-12-18T10:00:00Z' }, now)).toBe(true);
    expect(hasEnded({}, now)).toBe(false);
  });

  test('a past event card is marked ended', () => {
    const past = mapEvent({ id: 1, name: 'x', start_date: '2020-01-01T10:00:00Z', end_date: '2020-01-01T12:00:00Z' });
    const coming = mapEvent({ id: 2, name: 'y', start_date: '2099-01-01T10:00:00Z' });
    expect(eventCard(past, 'hy').ended).toBe(true);
    expect(eventCard(coming, 'hy').ended).toBe(false);
  });
});

describe('6. each card its own emotions', () => {
  test('emotion ids come most felt first', () => {
    const place = mapPlace({
      id: 1,
      name: 'x',
      emotions: [
        { emotion_id: 5, count: 1 },
        { emotion_id: 2, count: 14 },
        { emotion_id: 1, count: 25 },
      ],
    });
    expect(place.emotionIds).toEqual([1, 2, 5]);
  });
});

describe('9. memories from real reviews', () => {
  test('a review row maps to a memory card', () => {
    const [row] = reviews.reviews;
    const memory = mapReview(row);
    expect(memory.id).toBe(row.id);
    expect(memory.image).toEqual({ uri: row.images[0].thumbnail });
    expect(memory.name).toBe(`${row.user.first_name} ${row.user.last_name}`);
    expect(memory.avatar).toEqual({ uri: row.user.avatar });
    expect(memory.emotionIds).toEqual(row.emotions.map(item => item.emotion_id));
  });
  test('a row with no id is skipped', () => {
    expect(mapReview({})).toBeNull();
  });
});

describe('10. the List tab', () => {
  test('real items group under their sections', () => {
    const mapped = items.data.map(item => mapItem(item, 'hy'));
    expect(mapped[0].name).toBe(items.data[0].title);
    expect(mapped[0].sectionId).toBe(items.data[0].place_section_id);
    const sections = placePublic.place_sections.map(item => mapSection(item, 'hy'));
    const groups = groupItems(
      [...sections, { id: items.data[0].place_section_id, name: 'S' }],
      mapped,
    );
    expect(groups.every(group => group.section)).toBe(true);
  });
});

describe('15. lunch breaks', () => {
  const monday = new Date(2026, 11, 21);
  test("today's breaks", () => {
    const rows = [
      { weekday: 'monday', is_working_day: true, breaks: [{ start: '14:00:00', end: '15:00:00' }] },
      { weekday: 'tuesday', is_working_day: false, breaks: [{ start: '14:00:00', end: '15:00:00' }] },
    ];
    expect(todayBreaks(rows, monday)).toBe('14:00 - 15:00');
    expect(todayBreaks(rows, new Date(2026, 11, 22))).toBe('');
    expect(todayBreaks([{ weekday: 'monday', is_working_day: true }], monday)).toBe('');
    expect(todayBreaks(undefined, monday)).toBe('');
  });
  test('the real reply (place 48, Monday)', () => {
    expect(todayBreaks(placePublic.working_times, monday)).toBe('14:00 - 15:00');
  });
});

describe('2. Shops and Services sub-categories', () => {
  const { subCategoryRows } = require('../src/screens/app/services/subCategories');
  test('rows come from the server, with counts from /sub-categories', () => {
    const categories = [
      mapCategory({
        id: 9,
        slug: 'store',
        sub_categories: [
          { id: 1, name: 'Սուպերմարկետներ' },
          { id: 6, name: 'Խանութ' },
        ],
      }),
    ];
    const subCategories = [
      mapSubCategory({ id: 1, category_id: 9, places_count: '1' }),
      mapSubCategory({ id: 6, category_id: 9, places_count: '0' }),
    ];
    const samples = [{ title: 'Սուպերմարկետներ', icon: 'shop_super' }];
    expect(subCategoryRows({ categories, subCategories, categoryId: 9, icons: 'shop', samples })).toEqual([
      { id: 1, subCategoryId: 1, title: 'Սուպերմարկետներ', icon: 'shop_super', count: '1' },
      { id: 6, subCategoryId: 6, title: 'Խանութ', icon: 'shop_generic', count: '0' },
    ]);
    expect(subCategoryRows({ categories, subCategories, categoryId: 10 })).toEqual([]);
    // With a city picked the counts (for every city) aren't shown.
    const inCity = subCategoryRows({ categories, subCategories, categoryId: 9, allCities: false });
    expect(inCity.map(row => row.count)).toEqual(['', '']);
  });
  test('category tile counts: none with a city picked', () => {
    const { tileCount } = require('../src/screens/app/services/subCategories');
    expect(tileCount(12)).toBe('12');
    expect(tileCount(12, { allCities: false })).toBe('');
    expect(tileCount(undefined)).toBe('');
    expect(tileCount(0, { mock: '112', useMocks: true })).toBe('112');
    expect(tileCount(0, { mock: '112', useMocks: true, allCities: false })).toBe('');
  });
});

describe('18. one city', () => {
  const { ALL_CITIES, cityOptions, setCity, useCity } = require('../src/state/city');
  test('the options start with "all cities" and carry server ids', () => {
    const options = cityOptions([
      { id: 1, name: 'Երևան' },
      { id: 21, name: 'Վանաձոր' },
      { id: 99, name: 'Unknown' },
    ]);
    expect(options[0]).toBe(ALL_CITIES);
    expect(options.slice(1)).toEqual([
      { id: 1, name: 'Երևան' },
      { id: 21, name: 'Վանաձոր' },
    ]);
  });
  test('a picked city is shared by every screen that reads it', () => {
    const React = require('react');
    const ReactTestRenderer = require('react-test-renderer');
    const { Text } = require('react-native');
    const Header = () => <Text>{useCity().name}</Text>;
    let renderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <>
          <Header />
          <Header />
        </>,
      );
    });
    const names = () => renderer.root.findAllByType(Text).map(node => node.props.children);
    expect(names()).toEqual([ALL_CITIES.name, ALL_CITIES.name]);
    ReactTestRenderer.act(() => setCity({ id: 21, name: 'Վանաձոր' }));
    expect(names()).toEqual(['Վանաձոր', 'Վանաձոր']);
    ReactTestRenderer.act(() => setCity(null));
    expect(names()).toEqual([ALL_CITIES.name, ALL_CITIES.name]);
  });
});

describe('5. emotion chips go to the server', () => {
  test('picked ids become one emotion_ids value', () => {
    const { emotionParam } = require('../src/state/api/mappers');
    expect(emotionParam(new Set())).toBeUndefined();
    expect(emotionParam(undefined)).toBeUndefined();
    expect(emotionParam(new Set([3, 1]))).toBe('1,3');
  });
});
