import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { AxiosError } from 'axios';
import HttpClient from '../src/services/HttpClient';
import { api } from '../src/state/api';
import { SessionSync } from '../src/navigation/SessionGate';
import { updateProfile } from '../src/screens/app/profile/data';

jest.mock('../src/services/api/auth/token', () => ({}));
jest.mock('../src/services/api/auth', () => ({
  getAuthToken: jest.fn(),
  refreshToken: jest.fn(),
  signOut: jest.fn(),
  isSessionExpired: () => false,
}));
jest.mock('../src/utils/dispatch/dispatch', () => jest.fn());
jest.mock('../src/state/data', () => ({
  dataAPIRequest: jest.fn(),
  dataAPISuccess: jest.fn(),
  dataAPIFailure: jest.fn(),
}));
jest.mock('../src/state/snackbars', () => ({ show_toast: jest.fn() }));
jest.mock('../src/assets/deviceInfo', () => ({ deviceInfo: { ios: true } }));
jest.mock('react-native-device-info', () => {
  const getUniqueId = jest.fn(() => Promise.resolve('device'));
  return { __esModule: true, default: { getVersion: () => '1.0.0', getUniqueId }, getUniqueId };
});
jest.mock('../src/components/loadState', () => ({ BlockingNotice: () => null }));

// The app language, as useLanguage and currentLanguage report it.
let mockLanguage = 'hy';
jest.mock('../src/services/language', () => ({ currentLanguage: () => mockLanguage }));
jest.mock('../src/locales/useT', () => ({ useLanguage: () => mockLanguage }));

const mockProfile = {};
jest.mock('../src/screens/app/profile/data', () => ({
  getProfile: () => mockProfile,
  updateProfile: jest.fn(patch => Object.assign(mockProfile, patch)),
}));

global.IS_REACT_ACT_ENVIRONMENT = true;

let localeReply;
let calls;
beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mockProfile).forEach(key => delete mockProfile[key]);
  mockLanguage = 'hy';
  localeReply = 200;
  calls = [];
  HttpClient.defaults.adapter = config => {
    calls.push(config);
    const status = config.url === '/users/update-profile' ? localeReply : 200;
    const data = config.url === '/users/current-user' ? { id: 4, first_name: 'Ani' } : {};
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) {
      return Promise.reject(new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response));
    }
    return Promise.resolve(response);
  };
});

let store;
let tree;
afterEach(async () => {
  await act(async () => tree?.unmount());
  store?.dispatch(api.util.resetApiState());
});

const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 0)));

const mount = async () => {
  store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: getDefault => getDefault().concat(api.middleware),
    enhancers: getDefault => getDefault({ autoBatch: false }),
  });
  await act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={store}>
        <SessionSync />
      </Provider>,
    );
  });
  await settle();
};

const rerender = async () => {
  await act(async () => {
    tree.update(
      <Provider store={store}>
        <SessionSync />
      </Provider>,
    );
  });
  await settle();
};

const localeSends = () =>
  calls.filter(call => call.url === '/users/update-profile').map(call => JSON.parse(call.data));

test('sends the app language as the locale once, and remembers it', async () => {
  mockLanguage = 'en';
  await mount();

  expect(localeSends()).toEqual([{ locale: 'en' }]);
  expect(updateProfile).toHaveBeenCalledWith({ locale: 'en' });
  // The current-user reply still reaches the store.
  expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({ id: 4, name: 'Ani' }));

  await rerender();
  expect(localeSends()).toHaveLength(1);
});

test('sends nothing when the server already has the app language', async () => {
  mockProfile.locale = 'hy';
  await mount();
  expect(localeSends()).toEqual([]);
});

test('a failed send is not remembered, and a language change sends again', async () => {
  localeReply = 500;
  await mount();
  expect(localeSends()).toEqual([{ locale: 'hy' }]);
  expect(updateProfile).not.toHaveBeenCalledWith({ locale: 'hy' });

  localeReply = 200;
  mockLanguage = 'ru';
  await rerender();
  expect(localeSends()).toEqual([{ locale: 'hy' }, { locale: 'ru' }]);
  expect(mockProfile.locale).toBe('ru');
});
