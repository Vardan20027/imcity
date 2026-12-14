import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { AxiosError } from 'axios';
import HttpClient from '../src/services/HttpClient';
import { api } from '../src/state/api';
import { getAuthToken } from '../src/services/api/auth';
import { show_toast } from '../src/state/snackbars';
import {
  contactAnswerBody,
  contactRequestBody,
  inviteBody,
  mapContact,
  mapContacts,
  mapNotification,
  mapUnreadCount,
  suggestions,
} from '../src/state/api/social';
import { useRequest } from '../src/state/api/useActions';

jest.mock('../src/services/api/auth/token', () => ({}));
jest.mock('../src/services/api/auth', () => ({
  getAuthToken: jest.fn(),
  refreshToken: jest.fn(),
  signOut: jest.fn(),
  isSessionExpired: jest.requireActual('../src/services/api/auth/refreshToken').isSessionExpired,
}));
jest.mock('../src/utils/dispatch/dispatch', () => jest.fn());
jest.mock('../src/state/data', () => ({
  dataAPIRequest: jest.fn(),
  dataAPISuccess: jest.fn(),
  dataAPIFailure: jest.fn(),
}));
jest.mock('../src/state/snackbars', () => ({ show_toast: jest.fn() }));
jest.mock('../src/services/language', () => ({ currentLanguage: () => 'hy' }));
jest.mock('../src/assets/deviceInfo', () => ({ deviceInfo: { ios: true } }));
jest.mock('react-native-device-info', () => ({ getUniqueId: jest.fn(() => Promise.resolve('device')) }));

// Answers by "METHOD path"; a number answers with that error status. A
// function gets the request config.
const serve = routes => {
  const calls = [];
  HttpClient.defaults.adapter = async config => {
    calls.push(config);
    const answer = routes[`${config.method} ${config.url}`];
    const value = await (typeof answer === 'function' ? answer(config) : answer);
    const status = typeof value === 'number' ? value : 200;
    const response = { data: typeof value === 'number' ? { message: 'Bad' } : value, status, statusText: '', headers: {}, config };
    if (status >= 400) {
      return Promise.reject(new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response));
    }
    return Promise.resolve(response);
  };
  return calls;
};

let store;
const makeStore = () => {
  store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: getDefault => getDefault().concat(api.middleware),
    enhancers: getDefault => getDefault({ autoBatch: false }),
  });
  return store;
};
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

afterEach(() => store?.dispatch(api.util.resetApiState()));
beforeEach(() => {
  jest.clearAllMocks();
  getAuthToken.mockResolvedValue(null);
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

// Social (Phase 4): paths, guessed bodies, refetches and row readers. No
// reply has been seen; rows below are made up.

test('contact, invite and notification requests hit the exact paths and bodies', async () => {
  const calls = serve({
    'post /contacts/request': {},
    'post /contacts/accept': {},
    'post /contacts/reject': {},
    'delete /contacts/5': {},
    'post /events/7/invite': {},
    'patch /notifications/3/read': {},
    'post /notifications/read-all': {},
  });
  makeStore();
  const e = api.endpoints;
  await store.dispatch(e.sendContactRequest.initiate(42)).unwrap();
  await store.dispatch(e.acceptContact.initiate(5)).unwrap();
  await store.dispatch(e.rejectContact.initiate(6)).unwrap();
  await store.dispatch(e.removeContact.initiate(5)).unwrap();
  await store.dispatch(e.inviteToEvent.initiate({ eventId: 7, userId: 42 })).unwrap();
  await store.dispatch(e.markNotificationRead.initiate(3)).unwrap();
  await store.dispatch(e.markAllNotificationsRead.initiate()).unwrap();

  expect(calls.map(call => `${call.method} ${call.url} ${call.data ?? ''}`)).toEqual([
    'post /contacts/request {"user_id":42}',
    'post /contacts/accept {"contact_id":5}',
    'post /contacts/reject {"contact_id":6}',
    'delete /contacts/5 ',
    'post /events/7/invite {"user_id":42}',
    'patch /notifications/3/read ',
    'post /notifications/read-all ',
  ]);
  expect(show_toast).not.toHaveBeenCalled();
});

test('the guessed bodies are one function each', () => {
  expect(contactRequestBody('42')).toEqual({ user_id: 42 });
  expect(contactAnswerBody('5')).toEqual({ contact_id: 5 });
  expect(inviteBody(9)).toEqual({ user_id: 9 });
});

test('accepting a request refetches contacts, requests and notifications, not sent', async () => {
  serve({
    'get /contacts': [],
    'get /contacts/pending': [{ id: 5, sender: { id: 42, first_name: 'Ani' } }],
    'get /contacts/sent': [],
    'get /notifications/unread-count': 1,
    'post /contacts/accept': {},
  });
  makeStore();
  const e = api.endpoints;
  const subs = [
    store.dispatch(e.getContacts.initiate()),
    store.dispatch(e.getIncomingRequests.initiate()),
    store.dispatch(e.getSentRequests.initiate()),
    store.dispatch(e.getUnreadCount.initiate()),
  ];
  await Promise.all(subs);
  const calls = serve({
    'get /contacts': [],
    'get /contacts/pending': [],
    'get /contacts/sent': [],
    'get /notifications/unread-count': 0,
    'post /contacts/accept': {},
  });
  await store.dispatch(e.acceptContact.initiate(5)).unwrap();
  await flush();
  await flush();
  expect(calls.map(call => `${call.method} ${call.url}`).sort()).toEqual([
    'get /contacts',
    'get /contacts/pending',
    'get /notifications/unread-count',
    'post /contacts/accept',
  ]);
  subs.forEach(sub => sub.unsubscribe());
});

test('a failed request refetches nothing and keeps its error for the screen', async () => {
  serve({ 'get /contacts': [], 'post /contacts/request': 400 });
  makeStore();
  const sub = store.dispatch(api.endpoints.getContacts.initiate());
  await sub;
  const calls = serve({ 'get /contacts': [], 'post /contacts/request': 400 });

  let state;
  const Probe = () => {
    const [trigger] = api.endpoints.sendContactRequest.useMutation();
    state = useRequest(trigger, 'contact request');
    return null;
  };
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <Provider store={store}>
        <Probe />
      </Provider>,
    );
  });
  let ok;
  await ReactTestRenderer.act(async () => {
    ok = await state.run(42);
    await flush();
  });
  expect(ok).toBe(false);
  expect(state.error).toMatchObject({ status: 400, message: 'Bad' });
  expect(calls.map(call => call.url)).toEqual(['/contacts/request']);
  expect(console.log).toHaveBeenCalledWith('contact request: 400 Bad');
  expect(show_toast).not.toHaveBeenCalled();
  sub.unsubscribe();
  await ReactTestRenderer.act(async () => renderer.unmount());
});

describe('rows', () => {
  test('unread count: a number, { count } or nothing', () => {
    expect(mapUnreadCount(3)).toBe(3);
    expect(mapUnreadCount({ count: '4' })).toBe(4);
    expect(mapUnreadCount({ data: { count: 2 } })).toBe(2);
    expect(mapUnreadCount({ unread_count: 0 })).toBe(0);
    expect(mapUnreadCount(undefined)).toBe(0);
    expect(mapUnreadCount({ foo: 'x' })).toBe(0);
  });

  test('a contact row keeps its own id apart from the other person', () => {
    const me = 1;
    const row = { id: 5, sender: { id: 1, first_name: 'Me' }, receiver: { id: 42, first_name: 'Ani', last_name: 'B' } };
    expect(mapContact(row, me)).toMatchObject({ rowId: 5, userId: 42, user: { name: 'Ani B', apiId: 42 } });
  });

  test('a bare user row is the person, with its id as both ids', () => {
    expect(mapContact({ id: 42, first_name: 'Ani' }, 1)).toMatchObject({ rowId: 42, userId: 42 });
  });

  test('unreadable rows are dropped and their keys logged', () => {
    expect(mapContacts([{ id: 5, status: 'pending' }, { id: 42, username: 'ani' }], 1)).toHaveLength(1);
    expect(console.log).toHaveBeenCalledWith('contacts: 1 row(s) not understood, keys: id, status');
  });

  test('suggestions leave out me, contacts and incoming requests, and mark the ones asked', () => {
    const users = [
      { id: 1, first_name: 'Me' },
      { id: 2, first_name: 'Contact' },
      { id: 3, first_name: 'Asks me' },
      { id: 4, first_name: 'Asked' },
      { id: 5, first_name: 'New' },
    ];
    const result = suggestions(users, {
      myId: 1,
      contacts: [{ userId: 2 }],
      pending: [{ userId: 3 }],
      sent: [{ userId: 4 }],
    });
    expect(result.map(item => [item.user.apiId, item.sent])).toEqual([
      [4, true],
      [5, false],
    ]);
  });

  test('a notification is an invitation only when it carries an invitation id', () => {
    expect(
      mapNotification({ id: 1, type: 'event_invitation', data: { invitation_id: 9, event_id: 7 }, title: 'Ani' }),
    ).toMatchObject({ id: 1, invitationId: 9, eventId: 7, title: 'Ani', read: false });
    expect(mapNotification({ id: 2, type: 'contact_accepted', message: 'Accepted', is_read: true })).toMatchObject({
      invitationId: null,
      body: 'Accepted',
      read: true,
    });
    expect(mapNotification({ id: 3, kind: 'unknown' })).toMatchObject({ id: 3, title: '', body: '' });
    expect(mapNotification({ title: 'no id' })).toBeNull();
  });
});
