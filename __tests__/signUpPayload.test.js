import { signUpPayload } from '../src/screens/auth/login/signUpPayload';

jest.mock('../src/services/language', () => ({ currentLanguage: () => 'ru' }));

test('sign-up sends the app language as locale, and only SignUpDto fields', () => {
  expect(
    signUpPayload({ email: 'ani@example.com', password: 'Secret12', firstName: 'Ani', lastName: 'Test' }),
  ).toEqual({
    email: 'ani@example.com',
    password: 'Secret12',
    first_name: 'Ani',
    last_name: 'Test',
    locale: 'ru',
  });
});
