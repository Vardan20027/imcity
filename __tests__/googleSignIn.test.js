import { AxiosError } from 'axios';
import HttpClient from '../src/services/HttpClient';
import { signInWithGoogle } from '../src/state/user/operations/googleSignIn';
import { storeAuthToken } from '../src/services/api/auth';
import { show_toast } from '../src/state/snackbars';

jest.mock('../src/services/api/auth/token', () => ({}));
jest.mock('../src/services/api/auth', () => ({
  getAuthToken: jest.fn(),
  refreshToken: jest.fn(),
  signOut: jest.fn(),
  storeAuthToken: jest.fn(() => Promise.resolve()),
  storeRefreshToken: jest.fn(() => Promise.resolve()),
  isSessionExpired: () => false,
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

const SESSION = { access_token: 'access', refresh_token: 'refresh' };

// /users/firebase-sign-in, answered as the live server did when probed:
// 201 with a session for the good token, 401 INVALID_FIREBASE_TOKEN otherwise.
let sent;
let status;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'info').mockImplementation(() => {});
  sent = [];
  status = 201;
  HttpClient.defaults.adapter = config => {
    sent.push([config.url, JSON.parse(config.data)]);
    const data =
      status === 201
        ? SESSION
        : { statusCode: status, code: 'INVALID_FIREBASE_TOKEN', message: 'Invalid Firebase ID token' };
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) {
      return Promise.reject(new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response));
    }
    return Promise.resolve(response);
  };
});

afterEach(() => jest.restoreAllMocks());

test('the Firebase ID token is sent as { idToken }, and the session is stored', async () => {
  const reply = await signInWithGoogle({ firebaseIdToken: 'firebase-id' });

  expect(sent).toEqual([['/users/firebase-sign-in', { idToken: 'firebase-id' }]]);
  expect(reply).toEqual(SESSION);
  expect(storeAuthToken).toHaveBeenCalledWith('access');
});

test('a refused token rejects with the server reply, with no toast', async () => {
  status = 401;
  await expect(signInWithGoogle({ firebaseIdToken: 'firebase-id' })).rejects.toEqual({
    status: 401,
    data: { statusCode: 401, code: 'INVALID_FIREBASE_TOKEN', message: 'Invalid Firebase ID token' },
    message: 'Invalid Firebase ID token',
  });
  expect(show_toast).not.toHaveBeenCalled();
});

test('the dev log has the status and code, never the token', async () => {
  status = 401;
  await expect(signInWithGoogle({ firebaseIdToken: 'secret-firebase-id' })).rejects.toBeTruthy();
  const logged = JSON.stringify([console.info.mock.calls, console.log.mock.calls]);
  expect(console.info).toHaveBeenCalledWith('firebase-sign-in:', 401, 'INVALID_FIREBASE_TOKEN');
  expect(logged).not.toContain('secret-firebase-id');
});

test('without a Firebase token nothing is sent', async () => {
  await expect(signInWithGoogle({ firebaseIdToken: null })).rejects.toMatchObject({
    message: 'Firebase gave no ID token',
  });
  expect(sent).toHaveLength(0);
});
