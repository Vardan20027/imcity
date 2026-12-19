import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import * as api from '../src/state/api';
import { setAuthenticated } from '../src/services/api/auth';
import AddFriend from '../src/screens/auth/addFriend';

// The last onboarding step: real people from /users/list (minus the user
// themself), a plus that sends a contact request, and Continue into the app.
// Rows are made up: no /users/list reply with people in it has been seen.
jest.mock('../src/assets/deviceInfo', () => ({
  deviceInfo: { ios: true, deviceWidth: 390, deviceHeight: 844, hasNotch: false },
}));
jest.mock('../src/components/layout/AuthLayout', () => ({ children }) => children);
jest.mock('../src/components/svgs', () => () => null);
jest.mock('../src/components/searchBar', () => () => null);
jest.mock('../src/components/button', () => {
  const { Text: T } = require('react-native');
  return ({ label, onPress }) => <T onPress={onPress}>{label}</T>;
});
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));
jest.mock('../src/services/api/auth', () => ({ setAuthenticated: jest.fn() }));
jest.mock('../src/state/api', () => ({
  useGetCurrentUserQuery: jest.fn(),
  useGetSentRequestsQuery: jest.fn(),
  useGetUsersQuery: jest.fn(),
  useSendContactRequestMutation: jest.fn(),
}));

const loaded = currentData => ({ currentData, data: currentData, isSuccess: true, isFetching: false });
const texts = renderer =>
  renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));

const render = async () => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AddFriend navigation={{ goBack: jest.fn() }} />);
  });
  return renderer;
};

let request;
beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  setAuthenticated.mockReset();
  request = jest.fn(() => ({ unwrap: () => Promise.resolve({}) }));
  api.useSendContactRequestMutation.mockReturnValue([request]);
  api.useGetCurrentUserQuery.mockReturnValue(loaded({ id: 1, first_name: 'Me' }));
  api.useGetSentRequestsQuery.mockReturnValue(loaded([{ id: 70, receiver: { id: 44, first_name: 'Asked' } }]));
  api.useGetUsersQuery.mockReturnValue(
    loaded([
      { id: 1, first_name: 'Me' },
      { id: 42, first_name: 'Ani' },
      { id: 44, first_name: 'Asked' },
    ]),
  );
});

test('lists other people, and marks those already asked', async () => {
  const renderer = await render();
  const shown = texts(renderer);
  expect(shown).toContain('Ani');
  expect(shown).not.toContain('Me');
  expect(shown).toContain('Ուղարկված է');
  expect(renderer.root.findAllByProps({ testID: 'add-friend-44' })).toHaveLength(0);
});

test('the plus sends a contact request with the person id', async () => {
  const renderer = await render();
  await ReactTestRenderer.act(async () => {
    await renderer.root.findByProps({ testID: 'add-friend-42' }).props.onPress();
  });
  expect(request).toHaveBeenCalledWith(42);
  expect(renderer.root.findAllByProps({ testID: 'add-friend-42' })).toHaveLength(0);
});

test('a failed request shows under the button, and Continue still opens the app', async () => {
  request.mockReturnValueOnce({ unwrap: () => Promise.reject({ status: 500 }) });
  const renderer = await render();
  await ReactTestRenderer.act(async () => {
    await renderer.root.findByProps({ testID: 'add-friend-42' }).props.onPress();
  });
  expect(texts(renderer)).toContain('Չհաջողվեց ուղարկել');
  await ReactTestRenderer.act(async () => {
    renderer.root.findAllByType(Text).find(n => n.props.children === 'Շարունակել').props.onPress();
  });
  expect(setAuthenticated).toHaveBeenCalledWith(true);
});
