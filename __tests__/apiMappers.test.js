import {
  compareVersions,
  mapCategory,
  mapCity,
  mapEmotion,
  mapEmotionCounts,
  mapMobileStatus,
  mapSubCategory,
  mobileGate,
  nextPageParam,
  pageItems,
  toList,
  toPage,
} from '../src/state/api/mappers';

// Real replies from https://api.imcity.am, saved in __tests__/fixtures.
const cities = require('./fixtures/cities.hy.json');
const emotions = require('./fixtures/emotions.hy.json');
const categories = require('./fixtures/categories.en.json');
const subCategories = require('./fixtures/sub-categories.en.json');
const mobile = require('./fixtures/mobile.json');
const placesEmpty = require('./fixtures/places.empty.json');
const emotionCounts = require('./fixtures/emotion-counts.json');

describe('reference data', () => {
  test('cities', () => {
    const list = toList(cities).map(mapCity);
    expect(list).toHaveLength(36);
    expect(list[0]).toEqual({ id: 1, slug: 'yerevan', name: 'Երևան' });
  });

  test('emotions keep the server icon and colour', () => {
    const list = toList(emotions).map(mapEmotion);
    expect(list).toHaveLength(7);
    expect(list[0]).toEqual({ id: 1, icon: 'leaf', color: '#22c55e', name: 'Հանգիստ, հարմար' });
  });

  test('categories turn the string count into a number and map their sub-categories', () => {
    const list = toList(categories).map(mapCategory);
    expect(list).toHaveLength(12);
    expect(list.map(item => item.slug)).toEqual([
      'attractions',
      'hotels',
      'eat',
      'tourism',
      'vacation-spots',
      'entertainment',
      'transport',
      'refills',
      'store',
      'services',
      'production',
      'medicine',
    ]);
    expect(list[0]).toMatchObject({ id: 1, name: 'Attractions', placesCount: 0, subCategories: [] });
    const store = list.find(item => item.slug === 'store');
    expect(store.subCategories.length).toBeGreaterThan(0);
    expect(store.subCategories[0]).toMatchObject({ categoryId: store.id, placesCount: 0 });
  });

  test('sub-categories', () => {
    const list = toList(subCategories).map(mapSubCategory);
    expect(list).toHaveLength(13);
    expect(list[0]).toEqual({
      id: 10,
      slug: 'cosmetics-and-perfumes',
      icon: null,
      categoryId: 10,
      name: 'Cosmetics and perfumes',
      placesCount: 0,
    });
  });

  test('emotion counts become a map by emotion id', () => {
    const counts = mapEmotionCounts(emotionCounts);
    expect(Object.keys(counts)).toHaveLength(7);
    expect(counts[1]).toBe(0);
  });
});

describe('paged lists', () => {
  test('an empty page has no next page', () => {
    const page = toPage(placesEmpty);
    expect(page).toEqual({ items: [], meta: { total: 0, page: 1, limit: 10, pages: 0 } });
    expect(nextPageParam(page)).toBeUndefined();
  });

  test('asks for the next page until the last one', () => {
    const first = toPage({ data: [{ id: 1 }], meta: { total: 3, page: 1, limit: 1, pages_count: 3 } });
    const last = toPage({ data: [{ id: 3 }], meta: { total: 3, page: 3, limit: 1, pages_count: 3 } });
    expect(nextPageParam(first)).toBe(2);
    expect(nextPageParam(last)).toBeUndefined();
  });

  test('pageItems joins pages in order', () => {
    expect(pageItems({ pages: [{ items: [1, 2] }, { items: [3] }] })).toEqual([1, 2, 3]);
    expect(pageItems(undefined)).toEqual([]);
  });
});

describe('/mobile', () => {
  test('maps the reply', () => {
    expect(mapMobileStatus(mobile)).toEqual({
      iosVersion: '1.0.0',
      androidVersion: '1.0.0',
      forceUpdate: false,
      appWorking: true,
    });
  });

  test('only an explicit app_working: false means maintenance', () => {
    expect(mapMobileStatus({}).appWorking).toBe(true);
    expect(mapMobileStatus({ app_working: false }).appWorking).toBe(false);
  });

  test('compares dotted versions by number', () => {
    expect(compareVersions('1.0', '1.0.0')).toBe(0);
    expect(compareVersions('1.2', '1.10')).toBe(-1);
    expect(compareVersions('2.0.1', '2.0')).toBe(1);
  });

  const status = overrides => ({ ...mapMobileStatus(mobile), ...overrides });

  test('the live reply lets the app run', () => {
    expect(mobileGate(status(), { platform: 'ios', version: '1.0' })).toBeNull();
  });

  test('maintenance wins over everything else', () => {
    expect(mobileGate(status({ appWorking: false }), { platform: 'ios', version: '1.0' })).toBe(
      'maintenance',
    );
  });

  test('asks for an update only when forced and the app is older', () => {
    const forced = status({ forceUpdate: true, iosVersion: '1.2.0', androidVersion: '1.0.0' });
    expect(mobileGate(forced, { platform: 'ios', version: '1.0' })).toBe('update');
    expect(mobileGate(forced, { platform: 'android', version: '1.0' })).toBeNull();
    expect(mobileGate(status({ iosVersion: '9.0.0' }), { platform: 'ios', version: '1.0' })).toBeNull();
  });

  test('fails open without a reply', () => {
    expect(mobileGate(undefined, { platform: 'ios', version: '1.0' })).toBeNull();
  });
});

describe('mapCurrentUser', () => {
  const { mapCurrentUser } = require('../src/state/reads/shape');

  test('keeps the id and the city id', () => {
    expect(mapCurrentUser({ id: 4, first_name: 'Ani', city: { id: 2, name: 'Գյումրի' } })).toMatchObject({
      id: 4,
      name: 'Ani',
      city: 'Գյումրի',
      cityId: 2,
    });
    expect(mapCurrentUser({ id: 4, city_id: 3 }).cityId).toBe(3);
  });

  test('a reply with no emotions leaves the ones on the device alone', () => {
    expect(mapCurrentUser({ id: 4, emotions: [] })).not.toHaveProperty('emotions');
    expect(mapCurrentUser({ id: 4 })).not.toHaveProperty('emotions');
    expect(mapCurrentUser({ id: 4, emotions: [{ id: 7, name: 'Joy' }] }).emotions).toEqual([
      expect.objectContaining({ id: 7, title: 'Joy' }),
    ]);
  });
});
