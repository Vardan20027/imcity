import { fieldErrors, normalizeError } from '../src/state/api/errors';
import { axiosBaseQuery } from '../src/state/api/baseQuery';

// The tests pass their own client; the app's one needs native modules.
jest.mock('../src/services/HttpClient', () => ({}));

const reply = (status, data) => ({ response: { status, data }, message: 'Request failed' });

describe('normalizeError', () => {
  test('a validation error keyed by field', () => {
    const error = reply(400, {
      statusCode: 400,
      message: { email: 'email must be an email', password: ['too short', 'too weak'] },
      error: 'Bad Request',
    });
    expect(normalizeError(error)).toEqual({
      status: 400,
      message: 'email must be an email too short too weak',
      fields: { email: 'email must be an email', password: 'too short too weak' },
    });
    expect(fieldErrors(error)).toEqual({
      email: 'email must be an email',
      password: 'too short too weak',
    });
  });

  test('a NestJS list of messages', () => {
    const error = reply(400, { message: ['property city_id should not exist'] });
    expect(normalizeError(error)).toEqual({
      status: 400,
      message: 'property city_id should not exist',
      fields: {},
    });
  });

  test('a plain message', () => {
    expect(normalizeError(reply(404, { message: 'Not Found' }))).toMatchObject({
      status: 404,
      message: 'Not Found',
    });
  });

  test('no reply: timeout or network', () => {
    expect(normalizeError({ code: 'ECONNABORTED', message: 'timeout' }).status).toBe('TIMEOUT');
    expect(normalizeError({ message: 'Network Error' })).toEqual({
      status: 'FETCH_ERROR',
      message: 'Network Error',
      fields: {},
    });
  });

  test('an error already normalized passes through', () => {
    const normalized = { status: 400, message: 'x', fields: { a: 'b' } };
    expect(normalizeError(normalized)).toBe(normalized);
  });
});

describe('axiosBaseQuery', () => {
  test('returns the reply body and sends reads silently', async () => {
    const client = { request: jest.fn(() => Promise.resolve({ data: [1, 2] })) };
    const result = await axiosBaseQuery(client)({ url: '/cities', params: { page: 1 } });
    expect(result).toEqual({ data: [1, 2] });
    expect(client.request).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/cities', method: 'get', params: { page: 1 }, silent: true }),
    );
  });

  test('takes a bare url', async () => {
    const client = { request: jest.fn(() => Promise.resolve({ data: {} })) };
    await axiosBaseQuery(client)('/mobile');
    expect(client.request).toHaveBeenCalledWith(expect.objectContaining({ url: '/mobile' }));
  });

  test('returns a normalized error instead of throwing', async () => {
    const client = {
      request: jest.fn(() => Promise.reject(reply(400, { message: { search: 'too long' } }))),
    };
    const result = await axiosBaseQuery(client)('/places');
    expect(result).toEqual({
      error: { status: 400, message: 'too long', fields: { search: 'too long' } },
    });
  });
});
