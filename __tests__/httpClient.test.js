import { AxiosError } from 'axios';
import HttpClient from '../src/services/HttpClient';
import { getAuthToken, refreshToken, signOut } from '../src/services/api/auth';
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
jest.mock('../src/services/language', () => ({ currentLanguage: () => 'ru' }));
jest.mock('../src/assets/deviceInfo', () => ({ deviceInfo: { ios: true } }));
jest.mock('react-native-device-info', () => ({ getUniqueId: jest.fn(() => Promise.resolve('device')) }));

// Answers each request with the next status in the list.
const serve = statuses => {
  const calls = [];
  HttpClient.defaults.adapter = config => {
    calls.push(config);
    const status = statuses[calls.length - 1];
    const response = { data: { status }, status, statusText: '', headers: {}, config };
    if (status >= 400) {
      return Promise.reject(new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response));
    }
    return Promise.resolve(response);
  };
  return calls;
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

test('sends the app language as Accept-Language', async () => {
  getAuthToken.mockResolvedValue(null);
  const calls = serve([200]);

  await HttpClient.get('/cities');

  expect(calls[0].headers['Accept-Language']).toBe('ru');
  expect(calls[0].headers['X-localization']).toBeUndefined();
});

test('a 403 on an authenticated request refreshes once and replays with the new token', async () => {
  getAuthToken.mockResolvedValueOnce('old').mockResolvedValueOnce('new');
  refreshToken.mockResolvedValue('new');
  const calls = serve([403, 200]);

  const response = await HttpClient.get('/users/current-user');

  expect(response.status).toBe(200);
  expect(refreshToken).toHaveBeenCalledTimes(1);
  expect(calls).toHaveLength(2);
  expect(calls[0].headers.Authorization).toBe('Bearer old');
  expect(calls[1].headers.Authorization).toBe('Bearer new');
  expect(signOut).not.toHaveBeenCalled();
});

test('a 403 on a request sent without a token does not refresh', async () => {
  getAuthToken.mockResolvedValue(null);
  serve([403]);

  const error = await HttpClient.post('/users/sign-in', {}).catch(e => e);

  expect(error.response.status).toBe(403);
  expect(refreshToken).not.toHaveBeenCalled();
  expect(signOut).not.toHaveBeenCalled();
});

test('signs out when the server rejects the refresh token', async () => {
  getAuthToken.mockResolvedValue('old');
  refreshToken.mockRejectedValue({ response: { status: 401 } });
  serve([403]);

  const error = await HttpClient.get('/users/current-user').catch(e => e);

  expect(error.response.status).toBe(403);
  expect(signOut).toHaveBeenCalledTimes(1);
});

test('stays signed in when the refresh fails on the network', async () => {
  getAuthToken.mockResolvedValue('old');
  refreshToken.mockRejectedValue(new Error('Network Error'));
  serve([403]);

  await HttpClient.get('/users/current-user').catch(() => {});

  expect(signOut).not.toHaveBeenCalled();
});

test('a replay that is still 403 is not refreshed again', async () => {
  getAuthToken.mockResolvedValue('token');
  refreshToken.mockResolvedValue('token');
  const calls = serve([403, 403]);

  const error = await HttpClient.get('/places/admin').catch(e => e);

  expect(error.response.status).toBe(403);
  expect(calls).toHaveLength(2);
  expect(refreshToken).toHaveBeenCalledTimes(1);
});

test('a failed request shows the error toast', async () => {
  getAuthToken.mockResolvedValue(null);
  serve([500]);

  await HttpClient.get('/cities').catch(() => {});

  expect(show_toast).toHaveBeenCalledTimes(1);
});

test('a failed silent request leaves the error to the screen', async () => {
  getAuthToken.mockResolvedValue(null);
  serve([500]);

  await HttpClient.get('/cities', { silent: true }).catch(() => {});

  expect(show_toast).not.toHaveBeenCalled();
});
