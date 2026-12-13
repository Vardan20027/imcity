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
  favoriteCard,
  followBody,
  followKeys,
  followRows,
  goingEvent,
  goingIds,
  mapInvitation,
  pendingInvitations,
} from '../src/state/api/actions';
import { useFollow } from '../src/state/api/useActions';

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

// Made-up rows (see fixtures/guessed/README.md).
const event = require('./fixtures/guessed/event-detail.json');
const place = require('./fixtures/guessed/place-detail.json');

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

describe('requests', () => {
  test('going, follow and invitation answers hit the exact paths and bodies', async () => {
    const calls = serve({
      'post /events/7/going': {},
      'post /follows': {},
      'post /events/invitations/3/accept': {},
      'post /events/invitations/4/reject': {},
    });
    makeStore();

    await store.dispatch(api.endpoints.toggleGoing.initiate(7));
    await store.dispatch(api.endpoints.toggleFollow.initiate({ entityType: 'place', entityId: '12' }));
    await store.dispatch(api.endpoints.acceptInvitation.initiate(3));
    await store.dispatch(api.endpoints.rejectInvitation.initiate(4));

    expect(calls.map(call => [call.method, call.url, call.data ? JSON.parse(call.data) : undefined])).toEqual([
      ['post', '/events/7/going', undefined],
      ['post', '/follows', { entity_type: 'place', entity_id: 12 }],
      ['post', '/events/invitations/3/accept', undefined],
      ['post', '/events/invitations/4/reject', undefined],
    ]);
    expect(show_toast).not.toHaveBeenCalled();
  });

  test('a review goes up as multipart with the guessed fields', async () => {
    const realFormData = global.FormData;
    global.FormData = jest.requireActual('react-native/Libraries/Network/FormData').default;
    try {
      const calls = serve({ 'post /reviews': {} });
      makeStore();

      await store.dispatch(
        api.endpoints.createReview.initiate({
          entityType: 'place',
          entityId: 12,
          emotionIds: [1, 3],
          text: '  Great  ',
          isPublic: false,
          image: { uri: 'file:///a.jpg', type: 'image/jpeg', fileName: 'a.jpg' },
        }),
      );

      const parts = calls[0].data.getParts().map(part => [part.fieldName, part.string ?? part.uri]);
      expect(parts).toEqual([
        ['entity_type', 'place'],
        ['entity_id', '12'],
        ['emotion_ids', '1'],
        ['emotion_ids', '3'],
        ['text', 'Great'],
        ['is_public', 'false'],
        ['images', 'file:///a.jpg'],
      ]);
      expect(calls[0].headers['Content-Type']).toMatch(/multipart\/form-data/);
    } finally {
      global.FormData = realFormData;
    }
  });
});

describe('what refetches', () => {
  const page = { data: [], meta: { total: 0, page: 1, limit: 20, pages_count: 0 } };

  test('a going toggle refetches my goings and that event, not every events page', async () => {
    const calls = serve({
      'get /events/goings': [],
      'get /events': page,
      'get /events/7/goings': page,
      'get /events/7/detail': { id: 7 },
      'post /events/7/going': {},
    });
    makeStore();
    const subscriptions = [
      store.dispatch(api.endpoints.getMyGoings.initiate()),
      store.dispatch(api.endpoints.getEvents.initiate({})),
      store.dispatch(api.endpoints.getEventGoings.initiate({ eventId: 7 })),
      store.dispatch(api.endpoints.getEvent.initiate(7)),
    ];
    await Promise.all(subscriptions);
    calls.length = 0;

    await store.dispatch(api.endpoints.toggleGoing.initiate(7));
    await flush();

    expect(calls.map(call => call.url).sort()).toEqual(
      ['/events/7/detail', '/events/7/going', '/events/7/goings', '/events/goings'].sort(),
    );
    subscriptions.forEach(sub => sub.unsubscribe());
  });

  test('a failed toggle refetches nothing', async () => {
    const calls = serve({ 'get /follows': [], 'post /follows': 400 });
    makeStore();
    const sub = store.dispatch(api.endpoints.getFollows.initiate());
    await sub;
    calls.length = 0;

    const result = await store.dispatch(api.endpoints.toggleFollow.initiate({ entityType: 'place', entityId: 1 }));
    await flush();

    expect(result.error).toMatchObject({ status: 400 });
    expect(calls.map(call => call.url)).toEqual(['/follows']);
    sub.unsubscribe();
  });
});

describe('the heart (useFollow)', () => {
  const Probe = ({ onState }) => {
    onState(useFollow('place', 12));
    return null;
  };
  let renderer;
  afterEach(async () => {
    await ReactTestRenderer.act(async () => renderer?.unmount());
    await flush();
  });
  const mount = async () => {
    let state;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <Provider store={store}>
          <Probe onState={value => (state = value)} />
        </Provider>,
      );
    });
    return () => state;
  };

  test('goes back on failure, and logs only status and message', async () => {
    serve({ 'get /follows': [], 'post /follows': 400 });
    makeStore();
    const current = await mount();
    expect(current().on).toBe(false);

    await ReactTestRenderer.act(async () => {
      await current().toggle();
    });

    expect(current().on).toBe(false);
    expect(console.log).toHaveBeenCalledWith('follow: 400 Bad');
  });

  test('takes the new state from the refetched list, and ignores a second tap in flight', async () => {
    let followed = false;
    const calls = serve({
      'get /follows': () => (followed ? [{ entity_type: 'place', entity_id: 12 }] : []),
      'post /follows': () => {
        followed = !followed;
        return {};
      },
    });
    makeStore();
    const current = await mount();

    await ReactTestRenderer.act(async () => {
      const first = current().toggle();
      current().toggle();
      await first;
    });
    await ReactTestRenderer.act(flush);

    expect(calls.filter(call => call.method === 'post')).toHaveLength(1);
    expect(current().on).toBe(true);
  });
});

test('a tap after the toggle answered, but before the list refetched, is ignored', async () => {
  let followed = false;
  let release;
  const calls = serve({
    'get /follows': () =>
      followed
        ? new Promise(resolve => {
            release = () => resolve([{ entity_type: 'place', entity_id: 12 }]);
          })
        : [],
    'post /follows': () => {
      followed = !followed;
      return {};
    },
  });
  makeStore();
  let state;
  const Probe = () => {
    state = useFollow('place', 12);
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

  await ReactTestRenderer.act(async () => {
    await state.toggle();
  });
  await ReactTestRenderer.act(flush);
  // The toggle answered; the refetch is still out.
  await ReactTestRenderer.act(async () => {
    await state.toggle();
  });
  expect(calls.filter(call => call.method === 'post')).toHaveLength(1);
  expect(state.on).toBe(true);

  await ReactTestRenderer.act(async () => {
    release();
    await flush();
  });
  expect(state.on).toBe(true);
  await ReactTestRenderer.act(async () => renderer.unmount());
});

describe('rows', () => {
  test('follows grouped as { places, events } are typed by their array', () => {
    const rows = followRows({ data: { places: [{ id: 12 }], events: [{ id: 7, place_id: 12 }] } });
    expect([...followKeys(rows)]).toEqual(['place-12', 'event-7']);
    expect(followRows([{ id: 1 }])).toEqual([{ id: 1 }]);
    expect(followRows({ data: [{ id: 1 }] })).toEqual([{ id: 1 }]);
    expect(followRows({ total: 0 })).toEqual([]);
  });

  test('a bare event row is an event, not a follow of its place', () => {
    expect([...followKeys([{ id: 7, place_id: 12, start_date: '2026-12-15' }])]).toEqual(['event-7']);
  });

  test('follows: nested records, typed ids and bare ids', () => {
    const rows = [
      { id: 1, place: place },
      { id: 2, entity_type: 'Event', entity_id: 7 },
      { id: 3, event_id: 9 },
      { id: 4, followable_type: 'App\\\\Place', followable_id: 5 },
      { id: 5 },
    ];

    expect([...followKeys(rows)]).toEqual(['place-12', 'event-7', 'event-9', 'place-5']);
    expect(favoriteCard(rows[0])).toMatchObject({
      id: 'place-12',
      apiId: 12,
      type: 'place',
      title: 'Արմենիա հյուրանոց',
      location: 'Երևան, Աբովյան 14',
    });
    expect(favoriteCard(rows[1])).toMatchObject({ id: 'event-7', title: '' });
    expect(favoriteCard(rows[4])).toBeNull();
  });

  test('goings: a link row gives its event id, never its own', () => {
    expect(goingEvent({ id: 99, event_id: 7 })).toMatchObject({ id: 7 });
    expect(goingEvent({ id: 1, event }, 'en')).toMatchObject({ id: 7, name: 'Rock night' });
    expect(goingEvent(event)).toMatchObject({ id: 7 });
    expect([...goingIds([{ id: 99, event_id: 7 }, { event: { id: 8 } }, { id: 9 }])]).toEqual([7, 8, 9]);
  });

  test('invitations: the inviter, the event, and only pending ones', () => {
    const rows = [
      { id: 3, status: 'pending', event, inviter: { first_name: 'Ani', last_name: 'H', avatar: 'u/a.png' }, created_at: '2026-12-10T10:00:00' },
      { id: 4, status: 'accepted', event_id: 8 },
      { id: 5, sender: { username: 'aram' } },
    ].map(row => mapInvitation(row, 'en'));

    expect(rows[0]).toMatchObject({
      id: 3,
      eventId: 7,
      eventName: 'Rock night',
      name: 'Ani H',
      avatar: { uri: 'https://api.imcity.am/u/a.png' },
    });
    expect(rows[2]).toMatchObject({ id: 5, name: 'aram', eventId: null });
    expect(pendingInvitations(rows).map(row => row.id)).toEqual([3, 5]);
  });

  test('the follow body is the one guess', () => {
    expect(followBody('event', '7')).toEqual({ entity_type: 'event', entity_id: 7 });
  });
});
