import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text, TouchableOpacity } from 'react-native';
import * as api from '../src/state/api';
import { useGoing } from '../src/state/api/useActions';
import EventDetailsScreen from '../src/screens/app/business/event';

// The event page's states for a server id, with its reads stubbed.
jest.mock('@react-navigation/native', () => ({
  useRoute: jest.fn(() => ({ params: { id: 7 } })),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../src/assets/deviceInfo', () => ({
  deviceInfo: { ios: true, deviceWidth: 390, deviceHeight: 844, hasNotch: false },
}));
jest.mock('../src/components/svgs', () => () => null);
jest.mock('../src/components/photoViewer', () => () => null);
jest.mock('../src/screens/app/business/inviteSheet', () => () => null);
jest.mock('../src/screens/app/home', () => ({ MediaOverlays: () => null }));
jest.mock('../src/screens/app/services/parts', () => ({ EmotionMarks: () => null }));
jest.mock('../src/screens/app/business/icons', () =>
  new Proxy({}, { get: (target, key) => (key === '__esModule' ? false : () => null) }),
);
jest.mock('../src/screens/app/home/icons', () =>
  new Proxy({}, { get: (target, key) => (key === '__esModule' ? false : () => null) }),
);
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));
jest.mock('../src/state/api/useActions', () => ({ useGoing: jest.fn() }));
jest.mock('../src/state/api', () => ({
  useGetEventQuery: jest.fn(),
  useGetEventGalleryQuery: jest.fn(() => ({ data: [] })),
  useGetEventGoingsInfiniteQuery: jest.fn(() => ({ data: undefined })),
}));

const texts = renderer =>
  renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));

const render = async (navigation = { navigate: jest.fn(), goBack: jest.fn() }) => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<EventDetailsScreen navigation={navigation} />);
  });
  return renderer;
};

// The Join chip: the button whose label is the join or "ended" text.
const joinChip = renderer =>
  renderer.root
    .findAllByType(TouchableOpacity)
    .find(node =>
      node.findAllByType(Text).some(text => /Միանում եմ|Ավարտված է/.test([].concat(text.props.children).join(''))),
    );

const event = (start, end) => ({
  id: 7,
  name: 'Գինու համտես',
  start_date: start,
  end_date: end,
  city_name: 'Վանաձոր',
  category_name: 'Համտես',
  address: 'Near Hotel Armenia',
  going_count: 3,
});

beforeEach(() => useGoing.mockReturnValue({ on: false, toggle: jest.fn() }));

test('a 404 says "not found", not "couldn\'t load"', async () => {
  api.useGetEventQuery.mockReturnValue({
    isError: true,
    error: { status: 404, message: 'Event not found' },
    currentData: undefined,
  });
  const shown = texts(await render());
  expect(shown).toContain('Չի գտնվել');
});

test('an empty reply says "not found"', async () => {
  api.useGetEventQuery.mockReturnValue({ isSuccess: true, currentData: '' });
  expect(texts(await render())).toContain('Չի գտնվել');
});

test('an upcoming event can be joined and shows its city and category', async () => {
  api.useGetEventQuery.mockReturnValue({
    isSuccess: true,
    currentData: event('2099-01-01T18:00:00Z', '2099-01-01T20:00:00Z'),
  });
  const renderer = await render();
  const shown = texts(renderer).join(' ');
  expect(shown).toMatch('Միանում եմ');
  expect(shown).toMatch('Near Hotel Armenia, Վանաձոր');
  expect(shown).toMatch('Համտես');
  expect(joinChip(renderer).props.disabled).toBe(false);
});

test('an ended event says so and cannot be joined', async () => {
  api.useGetEventQuery.mockReturnValue({
    isSuccess: true,
    currentData: event('2020-01-01T18:00:00Z', '2020-01-01T20:00:00Z'),
  });
  const renderer = await render();
  expect(texts(renderer)).toContain('Ավարտված է');
  expect(joinChip(renderer).props.disabled).toBe(true);
});

test('someone going to an ended event can still leave it', async () => {
  useGoing.mockReturnValue({ on: true, toggle: jest.fn() });
  api.useGetEventQuery.mockReturnValue({
    isSuccess: true,
    currentData: event('2020-01-01T18:00:00Z', '2020-01-01T20:00:00Z'),
  });
  const renderer = await render();
  expect(texts(renderer)).toContain('Միանում եմ');
  expect(joinChip(renderer).props.disabled).toBe(false);
});

test('the location opens the map at the event, with its coordinates', async () => {
  api.useGetEventQuery.mockReturnValue({
    isSuccess: true,
    currentData: { ...event('2099-01-01T18:00:00Z', '2099-01-01T20:00:00Z'), latitude: '40.8128', longitude: '44.4883' },
  });
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  const renderer = await render(navigation);
  const row = renderer.root.findAllByProps({ testID: 'event-row-location' })[0];
  await ReactTestRenderer.act(async () => row.props.onPress());
  const [route, params] = navigation.navigate.mock.calls[0];
  expect(route).toBe('MapScreen');
  expect(params).toEqual({ address: 'Near Hotel Armenia, Վանաձոր', latitude: 40.8128, longitude: 44.4883 });
});

test('the emotions open "Who reacted" for the event', async () => {
  api.useGetEventQuery.mockReturnValue({
    isSuccess: true,
    currentData: event('2099-01-01T18:00:00Z', '2099-01-01T20:00:00Z'),
  });
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  const renderer = await render(navigation);
  const marks = renderer.root.findAllByProps({ testID: 'event-emotions' })[0];
  await ReactTestRenderer.act(async () => marks.props.onPress());
  expect(navigation.navigate).toHaveBeenCalledWith('ReactorsScreen', { entityId: 7, entityType: 'event' });
});
