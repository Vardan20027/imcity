import HttpClient from '../../services/HttpClient';
import { normalizeError } from './errors';

// RTK Query base query on top of the app's axios client, so every request
// still gets the token, Accept-Language, the device id and the 403 token
// refresh from the HttpClient interceptors.
//
// Reads are `silent`: the screen shows its own error state, so HttpClient
// skips its global error toast. Pass `silent: false` to keep the toast.
export const axiosBaseQuery =
  (client = HttpClient) =>
  async args => {
    const { url, method = 'get', params, data, headers, silent = true } =
      typeof args === 'string' ? { url: args } : args;
    try {
      const response = await client.request({ url, method, params, data, headers, silent });
      return { data: response.data };
    } catch (error) {
      return { error: normalizeError(error) };
    }
  };
