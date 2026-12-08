// The backend's error body is { statusCode, message, error }. On validation
// errors `message` is an object keyed by field, e.g.
// { "refresh_token": "Token should not be empty" }; NestJS can also send an
// array of strings. These helpers turn any of those into one shape:
// { status, message, fields }.

const textOf = value => {
  if (value == null) return '';
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join(' ');
  if (typeof value === 'object') return Object.values(value).map(textOf).filter(Boolean).join(' ');
  return String(value);
};

const isNormalized = error =>
  Boolean(error && typeof error === 'object' && 'fields' in error && 'message' in error);

export const normalizeError = error => {
  if (isNormalized(error)) return error;
  const response = error?.response;
  const body = response?.data;
  const raw = body && typeof body === 'object' ? body.message : undefined;
  const fields =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, textOf(value)]))
      : {};
  let status = response?.status;
  if (status == null) status = error?.code === 'ECONNABORTED' ? 'TIMEOUT' : 'FETCH_ERROR';
  const message =
    textOf(raw) ||
    (typeof body === 'string' ? body : '') ||
    textOf(body?.error) ||
    error?.message ||
    'Request failed';
  return { status, message, fields };
};

// Field-keyed messages for a form, e.g. { email: 'email must be an email' }.
export const fieldErrors = error => normalizeError(error).fields;
