// The profile store's copy on the device: what a cold start reads back.
const mockStorage = new Map();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(key => Promise.resolve(mockStorage.has(key) ? mockStorage.get(key) : null)),
  setItem: jest.fn((key, value) => {
    mockStorage.set(key, value);
    return Promise.resolve();
  }),
  removeItem: jest.fn(key => {
    mockStorage.delete(key);
    return Promise.resolve();
  }),
}));

// A fresh module per test: the store and the signed-in flag are module state.
let store;
let session;
beforeEach(() => {
  mockStorage.clear();
  jest.resetModules();
  session = require('../src/services/api/auth/session');
  store = require('../src/screens/app/profile/data');
});

const saved = () => {
  const raw = mockStorage.get('profile');
  return raw ? JSON.parse(raw) : undefined;
};

test('nothing is written while signed out', async () => {
  store.updateProfile({ name: 'Ani Test' });
  await store.profileStorageSettled();
  expect(saved()).toBeUndefined();
});

test('signing in saves the profile, and a cold start reads it back', async () => {
  store.replaceProfile({ id: 4, name: 'Ani Test', email: 'ani@example.com' });
  session.setAuthenticated(true);
  store.updateProfile({ city: 'Գյումրի', cityId: 2, locale: 'en', score: 30 });
  await store.profileStorageSettled();

  expect(saved()).toMatchObject({ id: 4, name: 'Ani Test', city: 'Գյումրի', cityId: 2, locale: 'en' });
  // Counters come from the server each time; only the listed fields are kept.
  expect(saved()).not.toHaveProperty('score');

  jest.resetModules();
  const fresh = require('../src/screens/app/profile/data');
  await fresh.loadSavedProfile();
  expect(fresh.getProfile()).toMatchObject({ id: 4, name: 'Ani Test', cityId: 2, locale: 'en' });
  expect(fresh.getProfile().score).toBe(fresh.EMPTY_PROFILE.score);
});

test('only { uri } avatars are kept', async () => {
  session.setAuthenticated(true);
  store.updateProfile({ avatar: 17 });
  await store.profileStorageSettled();
  expect(saved().avatar).toBeNull();

  store.updateProfile({ avatar: { uri: 'https://example.com/a.jpg', width: 10 } });
  await store.profileStorageSettled();
  expect(saved().avatar).toEqual({ uri: 'https://example.com/a.jpg' });
});

test('signing out empties the store and the saved copy', async () => {
  session.setAuthenticated(true);
  store.updateProfile({ name: 'Ani Test', locale: 'ru' });
  session.setAuthenticated(false);
  await store.profileStorageSettled();

  expect(mockStorage.has('profile')).toBe(false);
  expect(store.getProfile()).toEqual(store.EMPTY_PROFILE);
});

test('an unreadable copy leaves the profile empty', async () => {
  mockStorage.set('profile', '{not json');
  await store.loadSavedProfile();
  expect(store.getProfile()).toEqual(store.EMPTY_PROFILE);
});
