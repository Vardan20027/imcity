// A Google sign-in for an account with no city goes through onboarding
// (city, emotions, personal information, Add friends); an account with one,
// or whose city can't be told, opens the app. current-user replies are
// made up: none has been seen.
const mockNavigate = jest.fn();
let mockCurrentUser;

jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('../src/services/firebase/googleAccount', () => ({
  signInToGoogle: jest.fn(() => Promise.resolve({ email: 'new@example.invalid', name: 'New Person' })),
  signOutOfGoogle: jest.fn(() => Promise.resolve()),
}));
jest.mock('../src/state/user/operations/googleSignIn', () => ({
  signInWithGoogle: jest.fn(() => Promise.resolve({ access_token: 'x' })),
}));
jest.mock('../src/services/api/auth', () => ({
  setAuthenticated: jest.fn(),
  clearAuthToken: jest.fn(() => Promise.resolve()),
  clearRefreshToken: jest.fn(() => Promise.resolve()),
}));
jest.mock('../src/state/user/operations/userSignIn', () => ({ userSignIn: jest.fn() }));
jest.mock('../src/state/user/operations/userSignUp', () => ({ userSignUp: jest.fn() }));
jest.mock('../src/screens/auth/login/signUpPayload', () => ({ signUpPayload: jest.fn() }));
jest.mock('../src/screens/app/profile/data', () => ({ replaceProfile: jest.fn() }));
jest.mock('../src/state/api', () => ({
  api: { endpoints: { getCurrentUser: { initiate: jest.fn(() => 'current-user') } } },
}));
jest.mock('../src/utils/dispatch/dispatch', () => () => ({
  unwrap: () => (mockCurrentUser instanceof Error ? Promise.reject(mockCurrentUser) : Promise.resolve(mockCurrentUser)),
  unsubscribe: () => {},
}));

const { setAuthenticated } = require('../src/services/api/auth');
const { getRegistration } = require('../src/screens/auth/draft');
const { useContainer, lacksCity } = require('../src/screens/auth/login/hook');

beforeEach(() => {
  mockNavigate.mockReset();
  setAuthenticated.mockReset();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

test('no city on the account: onboarding starts at the city step, with the Google name and email', async () => {
  mockCurrentUser = { id: 7, first_name: 'New', last_name: 'Person', city: null };
  const result = await useContainer().handleGoogleSignIn();
  expect(result).toEqual({ ok: true });
  expect(mockNavigate).toHaveBeenCalledWith('ChooseCity');
  expect(setAuthenticated).not.toHaveBeenCalled();
  expect(getRegistration()).toEqual(
    expect.objectContaining({ email: 'new@example.invalid', name: 'New Person', city: null, emotions: [] }),
  );
});

test('an account with a city opens the app', async () => {
  mockCurrentUser = { user: { id: 7, first_name: 'Old', city: { id: 1, name: 'Yerevan' } } };
  await useContainer().handleGoogleSignIn();
  expect(setAuthenticated).toHaveBeenCalledWith(true);
  expect(mockNavigate).not.toHaveBeenCalled();
});

test('a current-user that fails or says nothing about a city opens the app', async () => {
  mockCurrentUser = new Error('offline');
  await useContainer().handleGoogleSignIn();
  mockCurrentUser = { id: 7, first_name: 'Old' };
  await useContainer().handleGoogleSignIn();
  expect(setAuthenticated).toHaveBeenCalledTimes(2);
  expect(mockNavigate).not.toHaveBeenCalled();
});

test('lacksCity counts only an explicit empty city', () => {
  expect(lacksCity({ city_id: null })).toBe(true);
  expect(lacksCity({ city: null, city_id: 3 })).toBe(false);
  expect(lacksCity({})).toBe(false);
  expect(lacksCity(null)).toBe(false);
});

test('an email sign-in leaves Firebase first, so it never reads as a Google session', async () => {
  const { signOutOfGoogle } = require('../src/services/firebase/googleAccount');
  signOutOfGoogle.mockClear();
  mockCurrentUser = { access_token: 'x', email_verified: true, user: { id: 8 } };
  const result = await useContainer().handleLoginAction({ email: 'a@example.invalid', password: 'Secret123' });
  expect(result).toEqual({ ok: true });
  expect(signOutOfGoogle).toHaveBeenCalledTimes(1);
  expect(setAuthenticated).toHaveBeenCalledWith(true);
});
