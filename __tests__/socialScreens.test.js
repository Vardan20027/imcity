import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import * as api from '../src/state/api';
import ContactsScreen from '../src/screens/app/profile/contacts';
import NotificationsScreen from '../src/screens/app/notifications';
import InviteSheet from '../src/screens/app/business/inviteSheet';

// The social screens with rows in them (Phase 4), their reads stubbed with
// made-up rows: which id each button sends, and what shows. No reply has
// been seen from the server.
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../src/assets/deviceInfo', () => ({
  deviceInfo: { ios: true, deviceWidth: 390, deviceHeight: 844, hasNotch: false },
}));
jest.mock('../src/components/svgs', () => () => null);
jest.mock('../src/components/svgs/alerts', () => () => null);
jest.mock('../src/components/button', () => () => null);
jest.mock('../src/screens/app/profile/icons', () =>
  new Proxy({}, { get: (target, key) => (key === '__esModule' ? false : () => null) }),
);
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));
jest.mock('../src/screens/app/profile/data', () => ({ useProfile: () => ({ id: 1 }) }));
jest.mock('../src/state/api', () => ({
  useGetContactsQuery: jest.fn(),
  useGetIncomingRequestsQuery: jest.fn(),
  useGetSentRequestsQuery: jest.fn(),
  useGetUsersQuery: jest.fn(),
  useGetNotificationsQuery: jest.fn(),
  useMarkAllNotificationsReadMutation: jest.fn(),
  useAcceptContactMutation: jest.fn(),
  useRejectContactMutation: jest.fn(),
  useRemoveContactMutation: jest.fn(),
  useSendContactRequestMutation: jest.fn(),
  useInviteToEventMutation: jest.fn(),
  useAcceptInvitationMutation: jest.fn(),
  useRejectInvitationMutation: jest.fn(),
  useGetFollowsQuery: jest.fn(),
  useToggleFollowMutation: jest.fn(),
  useGetMyGoingsQuery: jest.fn(),
  useToggleGoingMutation: jest.fn(),
}));

const loaded = currentData => ({ currentData, data: currentData, isSuccess: true, isFetching: false });
const ok = () => jest.fn(() => ({ unwrap: () => Promise.resolve({}) }));

const texts = renderer =>
  renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));

// Presses the nearest pressable around the text (the n-th match).
const press = async (renderer, label, n = 0) => {
  const node = renderer.root.findAllByType(Text).filter(item => [].concat(item.props.children).join('') === label)[n];
  if (!node) throw new Error(`no "${label}"`);
  let target = node;
  while (target && !target.props.onPress) target = target.parent;
  await ReactTestRenderer.act(async () => {
    await target.props.onPress();
  });
};

const render = async element => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer;
};

let triggers;
beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  triggers = {
    accept: ok(),
    reject: ok(),
    remove: ok(),
    request: ok(),
    invite: ok(),
    readAll: ok(),
    acceptInvitation: ok(),
    rejectInvitation: ok(),
  };
  api.useAcceptContactMutation.mockReturnValue([triggers.accept]);
  api.useRejectContactMutation.mockReturnValue([triggers.reject]);
  api.useRemoveContactMutation.mockReturnValue([triggers.remove]);
  api.useSendContactRequestMutation.mockReturnValue([triggers.request]);
  api.useInviteToEventMutation.mockReturnValue([triggers.invite]);
  api.useMarkAllNotificationsReadMutation.mockReturnValue([triggers.readAll]);
  api.useAcceptInvitationMutation.mockReturnValue([triggers.acceptInvitation]);
  api.useRejectInvitationMutation.mockReturnValue([triggers.rejectInvitation]);

  api.useGetContactsQuery.mockReturnValue(
    loaded([{ id: 50, sender: { id: 1, first_name: 'Me' }, receiver: { id: 42, first_name: 'Ani' } }]),
  );
  api.useGetIncomingRequestsQuery.mockReturnValue(
    loaded([{ id: 60, sender: { id: 43, first_name: 'Aram' }, receiver: { id: 1, first_name: 'Me' } }]),
  );
  api.useGetSentRequestsQuery.mockReturnValue(loaded([{ id: 70, receiver: { id: 44, first_name: 'Asked' } }]));
  api.useGetUsersQuery.mockReturnValue(
    loaded([
      { id: 1, first_name: 'Me' },
      { id: 42, first_name: 'Ani' },
      { id: 43, first_name: 'Aram' },
      { id: 44, first_name: 'Asked' },
      { id: 45, first_name: 'Narek' },
    ]),
  );
});

describe('contacts', () => {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };

  test('a request answers with its own row id; a contact is removed by its row id', async () => {
    const renderer = await render(<ContactsScreen navigation={navigation} />);
    const shown = texts(renderer);
    expect(shown).toEqual(expect.arrayContaining(['Հարցումներ', 'Aram', 'Ani']));

    await press(renderer, 'Ընդունել');
    expect(triggers.accept).toHaveBeenCalledWith(60);

    // The row's menu, then Delete.
    const dots = renderer.root.findAll(
      node => node.props.accessibilityRole === 'button' && typeof node.props.onPress === 'function' && !node.props.children?.props?.children,
    );
    await ReactTestRenderer.act(async () => dots[dots.length - 1].props.onPress());
    await press(renderer, 'Ջնջել');
    expect(triggers.remove).toHaveBeenCalledWith(50);
  });

  test('suggestions leave out me, contacts and requests; the plus sends the user id', async () => {
    const renderer = await render(<ContactsScreen navigation={navigation} />);
    await press(renderer, 'Առաջարկվող');
    const shown = texts(renderer);
    expect(shown).toEqual(expect.arrayContaining(['Asked', 'Ուղարկված է', 'Narek']));
    expect(shown).not.toContain('Me');
    expect(shown).not.toContain('Aram');

    const plus = renderer.root.findAll(
      node => typeof node.type !== 'string' && node.props.accessibilityLabel === 'Ավելացնել' && node.props.onPress,
    );
    // One button (TouchableOpacity renders as nested components).
    expect(new Set(plus.map(node => node.props.onPress)).size).toBe(1);
    await ReactTestRenderer.act(async () => plus[0].props.onPress());
    expect(triggers.request).toHaveBeenCalledWith(45);
    // Sent stays shown even before /contacts/sent refetches.
    expect(texts(renderer).filter(text => text === 'Ուղարկված է')).toHaveLength(2);
  });
});

test('the invite sheet sends one request per person, with the event and user ids', async () => {
  const renderer = await render(<InviteSheet visible eventId={7} onClose={jest.fn()} onShare={jest.fn()} />);
  await press(renderer, 'Հրավիրել');
  expect(triggers.invite).toHaveBeenCalledWith({ eventId: 7, userId: 42 });
  expect(texts(renderer)).toContain('Հրավիրված է');
});

describe('notifications', () => {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };

  test('an unknown type still shows; Accept only with an invitation id; read-all once', async () => {
    api.useGetNotificationsQuery.mockReturnValue(
      loaded([
        { id: 1, type: 'event_invitation', title: 'Ani', data: { invitation_id: 9, event_id: 7 } },
        { id: 2, type: 'contact_invite', title: 'Aram', data: { id: 60 } },
        { id: 3, type: 'something_new', title: 'Hello', body: 'New thing', is_read: true },
      ]),
    );
    const renderer = await render(<NotificationsScreen navigation={navigation} />);
    const shown = texts(renderer);
    expect(shown).toEqual(expect.arrayContaining(['Ani', 'Aram', 'Hello', 'New thing']));
    expect(shown.filter(text => text === 'Ընդունել')).toHaveLength(1);

    await press(renderer, 'Ընդունել');
    expect(triggers.acceptInvitation).toHaveBeenCalledWith(9);

    await ReactTestRenderer.act(async () => renderer.update(<NotificationsScreen navigation={navigation} />));
    expect(triggers.readAll).toHaveBeenCalledTimes(1);
  });

  test('nothing unread: read-all is not sent', async () => {
    api.useGetNotificationsQuery.mockReturnValue(loaded([{ id: 3, title: 'Hello', is_read: true }]));
    await render(<NotificationsScreen navigation={navigation} />);
    expect(triggers.readAll).not.toHaveBeenCalled();
  });
});
