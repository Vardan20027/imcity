// The Google + Firebase step of Google sign-in, with both SDKs mocked.
const mockGoogle = {
  configure: jest.fn(),
  hasPlayServices: jest.fn(() => Promise.resolve(true)),
  signIn: jest.fn(),
  getTokens: jest.fn(() => Promise.resolve({ idToken: 'google-id', accessToken: 'google-access' })),
  signOut: jest.fn(() => Promise.resolve(null)),
};
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: mockGoogle,
  statusCodes: { SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED' },
  isErrorWithCode: error => Boolean(error && error.code),
  isSuccessResponse: response => response?.type === 'success',
}));

const mockFirebase = {
  signInWithCredential: jest.fn(),
  signOut: jest.fn(() => Promise.resolve()),
};
jest.mock('firebase/app', () => ({
  getApps: () => [],
  getApp: jest.fn(),
  initializeApp: jest.fn(() => ({ name: 'app' })),
}));
jest.mock('firebase/auth', () => ({
  GoogleAuthProvider: { credential: idToken => ({ providerId: 'google.com', idToken }) },
  inMemoryPersistence: 'memory',
  initializeAuth: jest.fn(() => ({ name: 'auth' })),
  signInWithCredential: (...args) => mockFirebase.signInWithCredential(...args),
  signOut: (...args) => mockFirebase.signOut(...args),
}));

const { signInToGoogle } = require('../src/services/firebase/googleAccount');
const { setAuthenticated } = require('../src/services/api/auth/session');
const { googleClientIds } = require('../src/services/firebase/config');

const signedIn = idToken => ({
  type: 'success',
  data: { idToken, user: { email: 'ani@example.com', name: 'Ani Test' } },
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

test('gives both tokens for the chosen account', async () => {
  mockGoogle.signIn.mockResolvedValue(signedIn('google-id'));
  mockFirebase.signInWithCredential.mockResolvedValue({
    user: { getIdToken: () => Promise.resolve('firebase-id') },
  });

  await expect(signInToGoogle()).resolves.toEqual({
    googleIdToken: 'google-id',
    googleAccessToken: 'google-access',
    firebaseIdToken: 'firebase-id',
    email: 'ani@example.com',
    name: 'Ani Test',
  });
  expect(mockGoogle.configure).toHaveBeenCalledWith(googleClientIds);
  expect(mockFirebase.signInWithCredential).toHaveBeenCalledWith(
    { name: 'auth' },
    { providerId: 'google.com', idToken: 'google-id' },
  );
});

test('closing the sheet gives null and asks nothing of Firebase', async () => {
  mockGoogle.signIn.mockResolvedValue({ type: 'cancelled', data: null });
  await expect(signInToGoogle()).resolves.toBeNull();

  mockGoogle.signIn.mockRejectedValue(Object.assign(new Error('cancelled'), { code: 'SIGN_IN_CANCELLED' }));
  await expect(signInToGoogle()).resolves.toBeNull();

  expect(mockFirebase.signInWithCredential).not.toHaveBeenCalled();
});

test('a Firebase failure still gives the Google token', async () => {
  mockGoogle.signIn.mockResolvedValue(signedIn('google-id'));
  mockFirebase.signInWithCredential.mockRejectedValue(
    Object.assign(new Error('nope'), { code: 'auth/network-request-failed' }),
  );

  await expect(signInToGoogle()).resolves.toMatchObject({
    googleIdToken: 'google-id',
    firebaseIdToken: null,
  });
});

test('no access token still gives the ID tokens', async () => {
  mockGoogle.signIn.mockResolvedValue(signedIn('google-id'));
  mockGoogle.getTokens.mockRejectedValueOnce(new Error('no tokens'));
  mockFirebase.signInWithCredential.mockResolvedValue({
    user: { getIdToken: () => Promise.resolve('firebase-id') },
  });

  await expect(signInToGoogle()).resolves.toMatchObject({
    googleIdToken: 'google-id',
    googleAccessToken: null,
    firebaseIdToken: 'firebase-id',
  });
});

test('a Google failure is thrown', async () => {
  mockGoogle.signIn.mockRejectedValue(Object.assign(new Error('bad client'), { code: '-4' }));
  await expect(signInToGoogle()).rejects.toThrow('bad client');
});

test('signing out of the app signs out of Google and Firebase', async () => {
  setAuthenticated(true);
  setAuthenticated(false);
  await Promise.resolve();
  expect(mockGoogle.signOut).toHaveBeenCalledTimes(1);
  expect(mockFirebase.signOut).toHaveBeenCalledWith({ name: 'auth' });
});
