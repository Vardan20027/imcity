import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import ForgotPasswordScreen from '../src/screens/auth/password/forgot';
import ResetPasswordScreen from '../src/screens/auth/password/reset';
import { postUser } from '../src/state/user/operations/postUser';

// The forgot-password flow (Phase 6): the emailed code is checked with
// POST /users/verify-forgot-password-code before the new password is asked
// for, and each failure shows under the button. The bodies are exactly what
// the server's validation asked for when probed signed out: it refuses any
// other field.
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('../src/state/user/operations/postUser', () => ({ postUser: jest.fn() }));
jest.mock('../src/assets/deviceInfo', () => ({
  deviceInfo: { ios: true, deviceWidth: 390, deviceHeight: 844, hasNotch: false },
}));
jest.mock('../src/components/layout/AuthLayout', () => ({ children }) => children);
jest.mock('../src/components/onboarding/header', () => () => null);
jest.mock('../src/components/button', () => {
  const { Text: T } = require('react-native');
  return ({ label, onPress, disabled }) => (
    <T testID={`button-${label}`} onPress={onPress} disabled={disabled}>
      {label}
    </T>
  );
});
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));

const texts = renderer =>
  renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));
const byId = (renderer, id) => renderer.root.findByProps({ testID: id });
const type = (renderer, id, value) =>
  ReactTestRenderer.act(async () => byId(renderer, id).props.onChangeText(value));
const press = (renderer, label) =>
  ReactTestRenderer.act(async () => byId(renderer, `button-${label}`).props.onPress());
const refused = (status, message) => {
  const error = new Error('Request failed');
  error.response = { status, data: { statusCode: status, message } };
  return error;
};

const renderReset = async params => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ResetPasswordScreen navigation={{ goBack: jest.fn() }} route={{ params: params }} />,
    );
  });
  return renderer;
};

beforeEach(() => {
  postUser.mockReset();
  mockNavigate.mockReset();
});

test('the code is checked first, then the password is set with the token the check returned', async () => {
  postUser.mockResolvedValueOnce({ token: 'after-check' }).mockResolvedValueOnce({});
  const renderer = await renderReset({ email: 'a@b.am', token: 'from-forgot' });
  expect(renderer.root.findAllByProps({ testID: 'reset-password' })).toHaveLength(0);

  await type(renderer, 'reset-code', '12a3456');
  await press(renderer, 'Շարունակել');

  expect(postUser).toHaveBeenLastCalledWith('/users/verify-forgot-password-code', {
    code: '123456',
    token: 'from-forgot',
  });

  await type(renderer, 'reset-password', 'secret123');
  await type(renderer, 'reset-repeat', 'secret123');
  await press(renderer, 'Պահպանել');

  expect(postUser).toHaveBeenLastCalledWith('/users/reset-password', {
    password: 'secret123',
    token: 'after-check',
  });
  expect(mockNavigate).toHaveBeenCalledWith('Login');
});

test("a wrong code shows the server's message under the button and stays on the code", async () => {
  postUser.mockRejectedValueOnce(refused(400, 'Invalid code'));
  const renderer = await renderReset({ email: 'a@b.am', token: 't' });

  await type(renderer, 'reset-code', '000000');
  await press(renderer, 'Շարունակել');

  expect(texts(renderer)).toContain('Invalid code');
  expect(renderer.root.findAllByType(TextInput)).toHaveLength(1);
  expect(postUser.mock.calls[0][1]).toEqual({ code: '000000', token: 't' });

  await type(renderer, 'reset-code', '00000');
  expect(texts(renderer)).not.toContain('Invalid code');
});

test('a failed reset shows the generic line and does not leave the screen', async () => {
  postUser.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('Network Error'));
  const renderer = await renderReset({ email: 'a@b.am', token: 't' });
  await type(renderer, 'reset-code', '123456');
  await press(renderer, 'Շարունակել');
  await type(renderer, 'reset-password', 'secret123');
  await type(renderer, 'reset-repeat', 'secret123');
  await press(renderer, 'Պահպանել');

  expect(texts(renderer)).toContain('Չհաջողվեց պահպանել');
  // The check's reply had no new token: the forgot step's is used.
  expect(postUser).toHaveBeenLastCalledWith('/users/reset-password', { password: 'secret123', token: 't' });
  expect(mockNavigate).not.toHaveBeenCalled();
});

test('forgot password: a refused email shows under the button and nothing navigates', async () => {
  postUser.mockRejectedValueOnce(refused(404, 'User not found'));
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ForgotPasswordScreen navigation={{ goBack: jest.fn() }} route={{ params: {} }} />,
    );
  });
  await ReactTestRenderer.act(async () =>
    renderer.root.findByType(TextInput).props.onChangeText('a@b.am'),
  );
  await press(renderer, 'Շարունակել');

  expect(postUser).toHaveBeenCalledWith('/users/forgot-password', { email: 'a@b.am' });
  expect(texts(renderer)).toContain('User not found');
  expect(mockNavigate).not.toHaveBeenCalled();
});
