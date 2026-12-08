import axios from 'axios';
import { baseUrl } from '../../../constants/url';
import { refreshTokenEndpoint } from './endpoint';
import { getRefreshToken, storeAuthToken, storeRefreshToken } from './token';

// Sign-in returns the token pair at the top level; accept a `data` wrapper too,
// since the refresh reply shape is not in the Swagger spec.
const tokensOf = body => (body?.access_token ? body : body?.data);

const requestNewTokens = async () => {
  const refresh_token = await getRefreshToken();
  if (!refresh_token) {
    const error = new Error('No refresh token stored');
    error.noRefreshToken = true;
    throw error;
  }

  // Plain axios, not HttpClient, so a failed refresh never re-enters the interceptor.
  const { data } = await axios.post(
    refreshTokenEndpoint.url,
    { refresh_token },
    {
      baseURL: baseUrl,
      timeout: 20000,
      headers: { 'Content-Type': 'application/json' },
    },
  );

  const tokens = tokensOf(data);
  if (!tokens?.access_token) {
    throw new Error('Refresh response has no access_token');
  }
  await storeAuthToken(tokens.access_token);
  if (tokens.refresh_token) {
    await storeRefreshToken(tokens.refresh_token);
  }
  return tokens.access_token;
};

// Requests that fail together share one refresh, so a rotated refresh token
// is never sent twice.
let pending = null;

const refreshToken = () => {
  if (!pending) {
    pending = requestNewTokens().finally(() => {
      pending = null;
    });
  }
  return pending;
};

// True when the session cannot be renewed and the user has to sign in again.
const isSessionExpired = error =>
  Boolean(error?.noRefreshToken) || [400, 401, 403].includes(error?.response?.status);

export { refreshToken, isSessionExpired };
