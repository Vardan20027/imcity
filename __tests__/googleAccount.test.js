// The Google + Firebase step of Google sign-in, with both SDKs mocked
// (Firebase is the native @react-native-firebase).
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
jest.mock('@react-native-firebase/auth', () => ({
  GoogleAuthProvider: { credential: idToken => ({ providerId: 'google.com', idToken }) },
  getAuth: jest.fn(() => ({ name: 'auth', currentUser: mockFirebase.currentUser })),
  onAuthStateChanged: jest.fn(() => () => {}),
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

test('gives the Firebase ID token for the chosen account', async () => {
  mockGoogle.signIn.mockResolvedValue(signedIn('google-id'));
  mockFirebase.signInWithCredential.mockResolvedValue({
    user: { getIdToken: () => Promise.resolve('firebase-id') },
  });

  await expect(signInToGoogle()).resolves.toEqual({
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

test('a Firebase failure gives a null Firebase token', async () => {
  mockGoogle.signIn.mockResolvedValue(signedIn('google-id'));
  mockFirebase.signInWithCredential.mockRejectedValue(
    Object.assign(new Error('nope'), { code: 'auth/network-request-failed' }),
  );

  await expect(signInToGoogle()).resolves.toMatchObject({
    firebaseIdToken: null,
  });
});

test('a Google failure is thrown', async () => {
  mockGoogle.signIn.mockRejectedValue(Object.assign(new Error('bad client'), { code: '-4' }));
  await expect(signInToGoogle()).rejects.toThrow('bad client');
});

test('signing out of the app signs out of Google and Firebase', async () => {
  mockFirebase.currentUser = { uid: 'firebase-user' };
  setAuthenticated(true);
  setAuthenticated(false);
  await Promise.resolve();
  expect(mockGoogle.signOut).toHaveBeenCalledTimes(1);
  expect(mockFirebase.signOut).toHaveBeenCalledWith(expect.objectContaining({ name: 'auth' }));
});

// The client ids in config.js must be the ones in the native config files.
test('the Google client ids match GoogleService-Info.plist and google-services.json', () => {
  const fs = require('fs');
  const path = require('path');
  const root = path.join(__dirname, '..');
  const plist = fs.readFileSync(path.join(root, 'ios/imcity/GoogleService-Info.plist'), 'utf8');
  const plistValue = key => plist.match(new RegExp(`<key>${key}</key>\\s*<string>([^<]+)</string>`))[1];
  const json = JSON.parse(fs.readFileSync(path.join(root, 'android/app/google-services.json'), 'utf8'));
  const android = json.client.find(item => item.client_info.android_client_info.package_name === 'com.imcity');
  const web = android.oauth_client.find(item => item.client_type === 3);

  expect(googleClientIds.iosClientId).toBe(plistValue('CLIENT_ID'));
  expect(googleClientIds.webClientId).toBe(web.client_id);
  expect(plistValue('BUNDLE_ID')).toBe('org.reactjs.native.example.imcity');
  const infoPlist = fs.readFileSync(path.join(root, 'ios/imcity/Info.plist'), 'utf8');
  expect(infoPlist).toContain(plistValue('REVERSED_CLIENT_ID'));
});

describe('isGoogleSession', () => {
  const { isGoogleSession } = require('../src/services/firebase/googleAccount');
  afterEach(() => {
    mockFirebase.currentUser = undefined;
  });
  test('a Firebase user from Google', () => {
    mockFirebase.currentUser = { providerData: [{ providerId: 'google.com' }] };
    expect(isGoogleSession()).toBe(true);
  });
  test('no Firebase user (an email sign-in)', () => {
    mockFirebase.currentUser = null;
    expect(isGoogleSession()).toBe(false);
  });
});
