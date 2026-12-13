import { configureStore } from '@reduxjs/toolkit';
import { AxiosError } from 'axios';
import HttpClient from '../src/services/HttpClient';
import { api } from '../src/state/api';
import { getAuthToken } from '../src/services/api/auth';
import { show_toast } from '../src/state/snackbars';

jest.mock('../src/services/api/auth/token', () => ({}));
jest.mock('../src/services/api/auth', () => ({
  getAuthToken: jest.fn(),
  refreshToken: jest.fn(),
  signOut: jest.fn(),
  isSessionExpired: jest.requireActual('../src/services/api/auth/refreshToken').isSessionExpired,
}));
jest.mock('../src/utils/dispatch/dispatch', () => jest.fn());
jest.mock('../src/state/data', () => ({
  dataAPIRequest: jest.fn(),
  dataAPISuccess: jest.fn(),
  dataAPIFailure: jest.fn(),
}));
jest.mock('../src/state/snackbars', () => ({ show_toast: jest.fn() }));
jest.mock('../src/services/language', () => ({ currentLanguage: () => 'hy' }));
jest.mock('../src/assets/deviceInfo', () => ({ deviceInfo: { ios: true } }));
jest.mock('react-native-device-info', () => ({ getUniqueId: jest.fn(() => Promise.resolve('device')) }));

const categories = require('./fixtures/categories.en.json');

// Answers by path; a number answers with that error status.
const serve = routes => {
  const calls = [];
  HttpClient.defaults.adapter = config => {
    calls.push(config);
    const answer = routes[config.url];
    const status = typeof answer === 'number' ? answer : 200;
    const data = typeof answer === 'function' ? answer(config) : answer;
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) {
      return Promise.reject(new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response));
    }
    return Promise.resolve(response);
  };
  return calls;
};

let store;
const makeStore = () => {
  store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: getDefault => getDefault().concat(api.middleware),
    // Its requestAnimationFrame timers would fire after the test ends.
    enhancers: getDefault => getDefault({ autoBatch: false }),
  });
  return store;
};

// Clears the cache's removal timers so none outlive the test.
afterEach(() => store?.dispatch(api.util.resetApiState()));

beforeEach(() => {
  jest.clearAllMocks();
  getAuthToken.mockResolvedValue(null);
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

test('categories come back mapped', async () => {
  serve({ '/categories': categories });
  makeStore();

  const { data } = await store.dispatch(api.endpoints.getCategories.initiate());

  expect(data).toHaveLength(12);
  expect(data[0]).toMatchObject({ slug: 'attractions', placesCount: 0 });
});

test('places send only the filters that are set, and page through', async () => {
  const page = config => ({
    data: [{ id: config.params.page }],
    meta: { total: 2, page: config.params.page, limit: 20, pages_count: 2 },
  });
  const calls = serve({ '/places': page });
  makeStore();
  const arg = { category_id: 3, sub_category_id: undefined, search: '' };

  const first = await store.dispatch(api.endpoints.getPlaces.initiate(arg));
  expect(calls[0].params).toEqual({ category_id: 3, page: 1, limit: 20 });
  expect(first.data.pages[0].items).toEqual([{ id: 1 }]);

  const next = await store.dispatch(api.endpoints.getPlaces.initiate(arg, { direction: 'forward' }));
  expect(calls[1].params).toEqual({ category_id: 3, page: 2, limit: 20 });
  expect(next.data.pages.map(p => p.items[0].id)).toEqual([1, 2]);
});

test('a failed read is normalized and shows no toast', async () => {
  serve({ '/places/7': 404 });
  makeStore();

  const result = await store.dispatch(api.endpoints.getPlace.initiate(7));

  expect(result.error).toMatchObject({ status: 404 });
  expect(show_toast).not.toHaveBeenCalled();
});

// The profile writes, pinned to the exact bodies: the server rejects a request
// with any field its DTO doesn't list.
test('profile saves send only the fields given', async () => {
  const calls = serve({ '/users/update-profile': {}, '/users/change-password': {} });
  makeStore();

  await store.dispatch(api.endpoints.updateProfile.initiate({ city_id: 3 }));
  await store.dispatch(api.endpoints.updateProfile.initiate({ emotion_ids: [1, 4] }));
  await store.dispatch(api.endpoints.updateProfile.initiate({ locale: 'en' }));
  await store.dispatch(
    api.endpoints.changePassword.initiate({
      current_password: 'Old12345',
      password: 'New12345',
      password_confirmation: 'New12345',
    }),
  );

  expect(calls.map(call => [call.method, call.url, JSON.parse(call.data)])).toEqual([
    ['post', '/users/update-profile', { city_id: 3 }],
    ['post', '/users/update-profile', { emotion_ids: [1, 4] }],
    ['post', '/users/update-profile', { locale: 'en' }],
    [
      'post',
      '/users/change-password',
      { current_password: 'Old12345', password: 'New12345', password_confirmation: 'New12345' },
    ],
  ]);
  expect(show_toast).not.toHaveBeenCalled();
});

test('the profile image goes up as multipart form data', async () => {
  const realFormData = global.FormData;
  global.FormData = jest.requireActual('react-native/Libraries/Network/FormData').default;
  try {
    const calls = serve({ '/users/update-profile-image': { image: 'uploads/a.jpg' } });
    makeStore();

    const result = await store.dispatch(
      api.endpoints.updateProfileImage.initiate({ uri: 'file:///tmp/a.jpg', type: 'image/png' }),
    );

    expect(result.data).toEqual({ image: 'uploads/a.jpg' });
    expect(calls[0].method).toBe('post');
    expect(String(calls[0].headers['Content-Type'])).toMatch(/multipart\/form-data/);
    expect(calls[0].data.getParts()).toEqual([
      expect.objectContaining({
        fieldName: 'image',
        uri: 'file:///tmp/a.jpg',
        type: 'image/png',
        name: 'profile.jpg',
      }),
    ]);
  } finally {
    global.FormData = realFormData;
  }
});

test('a failed save comes back normalized, with no toast', async () => {
  serve({ '/users/update-profile': 400 });
  makeStore();

  const result = await store.dispatch(api.endpoints.updateProfile.initiate({ city_id: 3 }));

  expect(result.error).toMatchObject({ status: 400 });
  expect(show_toast).not.toHaveBeenCalled();
});

// Phase 2: browsing.
test('a search under 3 characters is left out (the server answers 400)', async () => {
  const calls = serve({ '/places': { data: [], meta: { total: 0, page: 1, limit: 20, pages_count: 0 } } });
  makeStore();

  await store.dispatch(api.endpoints.getPlaces.initiate({ search: 'ab' }));
  await store.dispatch(api.endpoints.getPlaces.initiate({ search: ' abc ' }));

  expect(calls.map(call => call.params)).toEqual([
    { page: 1, limit: 20 },
    { search: 'abc', page: 1, limit: 20 },
  ]);
});

test('place items and event goings put their id in the path, not the query', async () => {
  const empty = { data: [], meta: { total: 3, page: 1, limit: 20, pages_count: 1 } };
  const calls = serve({
    '/places/12/items': empty,
    '/events/7/goings': empty,
    '/places/12/place-sections': [{ id: 1, name: 'Rooms' }],
  });
  makeStore();

  await store.dispatch(api.endpoints.getPlaceItems.initiate({ placeId: 12, section_id: 1 }));
  const goings = await store.dispatch(api.endpoints.getEventGoings.initiate({ eventId: 7 }));
  const sections = await store.dispatch(api.endpoints.getPlaceSections.initiate(12));

  expect(calls.slice(0, 2).map(call => [call.url, call.params])).toEqual([
    ['/places/12/items', { section_id: 1, page: 1, limit: 20 }],
    ['/events/7/goings', { page: 1, limit: 20 }],
  ]);
  expect(goings.data.pages[0].meta.total).toBe(3);
  expect(sections.data).toEqual([{ id: 1, name: 'Rooms' }]);
});

test('the Events tab asks for one place', async () => {
  const calls = serve({ '/events': { data: [], meta: { total: 0, page: 1, limit: 20, pages_count: 0 } } });
  makeStore();

  await store.dispatch(api.endpoints.getEvents.initiate({ place_id: 12 }));

  expect(calls[0].params).toEqual({ place_id: 12, page: 1, limit: 20 });
});
