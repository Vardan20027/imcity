import httpClient from '../../../services/HttpClient';
import { storeAuthToken, storeRefreshToken } from '../../../services/api/auth';

// Not logged: the bodies and replies carry passwords, codes and tokens.
export const postUser = async (url, payload, config) => {
  const response = await httpClient.post(url, payload, config);
  const data = response.data;

  if (data && typeof data === 'object') {
    if (data.access_token) {
      await storeAuthToken(data.access_token);
    }
    if (data.refresh_token) {
      await storeRefreshToken(data.refresh_token);
    }
  }

  return data;
};
