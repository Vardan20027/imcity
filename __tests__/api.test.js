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
