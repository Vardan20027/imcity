/* global Buffer */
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

const base64url = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const JWT = [
  base64url({ alg: 'RS256' }),
  base64url({
    iss: 'https://securetoken.google.com/imcity-33b0a',
    aud: 'imcity-33b0a',
    email: 'ani@example.com',
  }),
  'signature',
].join('.');

// Answers /users/google-sign-in by the token it was sent.
let answers;
let sent;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'info').mockImplementation(() => {});
  sent = [];
  HttpClient.defaults.adapter = config => {
    const { token } = JSON.parse(config.data);
    sent.push([config.url, JSON.parse(config.data)]);
    const status = answers[token] ?? 400;
    const data = status === 201 ? SESSION : { statusCode: status, message: 'Invalid google token' };
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) {
      return Promise.reject(new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response));
    }
    return Promise.resolve(response);
  };
});

afterEach(() => jest.restoreAllMocks());

test('the Firebase token goes first, and the session is stored', async () => {
  answers = { firebase: 201 };
  const reply = await signInWithGoogle({ firebaseIdToken: 'firebase', googleIdToken: 'google' });

  expect(sent).toEqual([['/users/google-sign-in', { token: 'firebase' }]]);
  expect(reply).toEqual(SESSION);
  expect(storeAuthToken).toHaveBeenCalledWith('access');
});

test('a refused Firebase token is followed by the Google token', async () => {
  answers = { firebase: 400, google: 201 };
  const reply = await signInWithGoogle({ firebaseIdToken: 'firebase', googleIdToken: 'google' });

  expect(sent.map(([, body]) => body)).toEqual([{ token: 'firebase' }, { token: 'google' }]);
  expect(reply).toEqual(SESSION);
  expect(show_toast).not.toHaveBeenCalled();
});

test('the Google access token is the last one tried', async () => {
  answers = { firebase: 400, google: 400, access: 201 };
  const reply = await signInWithGoogle({
    firebaseIdToken: 'firebase',
    googleIdToken: 'google',
    googleAccessToken: 'access',
  });

  expect(sent.map(([, body]) => body)).toEqual([
    { token: 'firebase' },
    { token: 'google' },
    { token: 'access' },
  ]);
  expect(reply).toEqual(SESSION);
});

test('the dev log names who issued a token, never the token', async () => {
  answers = { [JWT]: 201 };
  await signInWithGoogle({ firebaseIdToken: JWT });

  const logged = JSON.stringify(console.info.mock.calls);
  expect(console.info).toHaveBeenCalledWith('google-sign-in: sending the Firebase ID token', {
    iss: 'https://securetoken.google.com/imcity-33b0a',
    aud: 'imcity-33b0a',
    azp: undefined,
  });
  expect(logged).not.toContain(JWT);
  expect(logged).not.toContain('ani@example.com');
});

test('a server error is not retried with the other token', async () => {
  answers = { firebase: 500, google: 201 };
  await expect(
    signInWithGoogle({ firebaseIdToken: 'firebase', googleIdToken: 'google' }),
  ).rejects.toMatchObject({ status: 500 });
  expect(sent).toHaveLength(1);
});

test('both refused rejects with the server message', async () => {
  answers = {};
  await expect(
    signInWithGoogle({ firebaseIdToken: 'firebase', googleIdToken: 'google' }),
  ).rejects.toEqual({
    status: 400,
    data: { statusCode: 400, message: 'Invalid google token' },
    message: 'Invalid google token',
  });
  expect(sent).toHaveLength(2);
  expect(show_toast).not.toHaveBeenCalled();
});

test('without a Firebase token only the Google token is sent', async () => {
  answers = { google: 201 };
  await signInWithGoogle({ firebaseIdToken: null, googleIdToken: 'google' });
  expect(sent).toEqual([['/users/google-sign-in', { token: 'google' }]]);
});
