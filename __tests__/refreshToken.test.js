import axios from 'axios';
import {
  getRefreshToken,
  storeAuthToken,
  storeRefreshToken,
} from '../src/services/api/auth/token';
import { isSessionExpired, refreshToken } from '../src/services/api/auth/refreshToken';

jest.mock('axios', () => ({ post: jest.fn() }));
jest.mock('../src/services/api/auth/token', () => ({
  getRefreshToken: jest.fn(),
  storeAuthToken: jest.fn(),
  storeRefreshToken: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test('posts the stored refresh token to /users/refresh-token and stores the new pair', async () => {
  getRefreshToken.mockResolvedValue('old-refresh');
  axios.post.mockResolvedValue({ data: { access_token: 'new-access', refresh_token: 'new-refresh' } });

  await expect(refreshToken()).resolves.toBe('new-access');

  expect(axios.post).toHaveBeenCalledWith(
    '/users/refresh-token',
    { refresh_token: 'old-refresh' },
    expect.objectContaining({ baseURL: 'https://api.imcity.am/' }),
  );
  expect(storeAuthToken).toHaveBeenCalledWith('new-access');
  expect(storeRefreshToken).toHaveBeenCalledWith('new-refresh');
});

test('accepts a reply wrapped in data', async () => {
  getRefreshToken.mockResolvedValue('old-refresh');
  axios.post.mockResolvedValue({ data: { data: { access_token: 'wrapped' } } });

  await expect(refreshToken()).resolves.toBe('wrapped');
  expect(storeRefreshToken).not.toHaveBeenCalled();
});

test('requests that fail together share one refresh call', async () => {
  getRefreshToken.mockResolvedValue('old-refresh');
  axios.post.mockResolvedValue({ data: { access_token: 'shared' } });

  const results = await Promise.all([refreshToken(), refreshToken(), refreshToken()]);

  expect(results).toEqual(['shared', 'shared', 'shared']);
  expect(axios.post).toHaveBeenCalledTimes(1);
});

test('without a stored refresh token the session counts as expired', async () => {
  getRefreshToken.mockResolvedValue(null);

  const error = await refreshToken().catch(e => e);

  expect(axios.post).not.toHaveBeenCalled();
  expect(isSessionExpired(error)).toBe(true);
});

test('only server rejections of the refresh end the session', () => {
  expect(isSessionExpired({ response: { status: 401 } })).toBe(true);
  expect(isSessionExpired({ response: { status: 403 } })).toBe(true);
  expect(isSessionExpired({ response: { status: 500 } })).toBe(false);
  expect(isSessionExpired(new Error('Network Error'))).toBe(false);
});
