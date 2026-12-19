// The write controls changed for docs/MOBILE_ISSUES.md, checked by
// rendering them with their hooks stubbed (nothing reaches the server):
// the attraction heart (#8) and Home's Join chip on an ended event (#4).
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text, TouchableOpacity } from 'react-native';
import * as api from '../src/state/api';
import { useFollow, useGoing } from '../src/state/api/useActions';

jest.mock('@react-navigation/native', () => ({
  useRoute: jest.fn(() => ({ params: { id: '96' } })),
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
jest.mock('../src/components/notificationBell', () => () => null);
jest.mock('../src/screens/app/business/inviteSheet', () => () => null);
jest.mock('../src/screens/app/profile/data', () => ({ useProfile: () => ({}) }));
jest.mock('../src/screens/app/home/icons', () =>
  new Proxy({}, { get: (target, key) => (key === '__esModule' ? false : () => null) }),
);
jest.mock('../src/screens/app/services/parts', () => ({
  EmotionButton: () => null,
  EmotionFilters: () => null,
  EmotionMarks: () => null,
  PageHeader: () => null,
  SearchField: () => null,
  ShareButton: () => null,
  matchesEmotions: () => true,
  useEmotionFilter: () => ({ selectedIds: new Set(), toggle: () => {} }),
}));
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));
jest.mock('../src/state/api/useActions', () => ({ useFollow: jest.fn(), useGoing: jest.fn() }));
jest.mock('../src/state/api', () => ({
  emotionParam: () => undefined,
  searchParam: () => undefined,
  useGetCitiesQuery: () => ({}),
  useGetEmotionCountsQuery: () => ({}),
  useGetPlaceQuery: jest.fn(),
  useGetPlacesInfiniteQuery: jest.fn(() => ({ currentData: undefined })),
  useGetReviewsQuery: jest.fn(),
}));

const reviews = require('./fixtures/real/place-reviews.json').reviews;

const render = async element => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer;
};
const texts = renderer =>
  renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));

describe('the attraction heart (#8) and memories (#9)', () => {
  const { AttractionDetailScreen } = require('../src/screens/app/services/attractions');

  beforeEach(() => {
    api.useGetPlaceQuery.mockReturnValue({
      isSuccess: true,
      currentData: { id: 96, name: 'Պատկերասրահ Վերնիսաժ', emotions: [] },
    });
    api.useGetReviewsQuery.mockReturnValue({ currentData: reviews });
  });

  test('follows the place on the server', async () => {
    const toggle = jest.fn();
    useFollow.mockReturnValue({ on: false, toggle });
    const renderer = await render(<AttractionDetailScreen />);
    expect(useFollow).toHaveBeenCalledWith('place', 96);
    const heart = renderer.root.findAllByProps({ testID: 'attraction-heart' })[0];
    expect(heart.props.accessibilityState).toEqual({ selected: false });
    await ReactTestRenderer.act(async () => heart.props.onPress());
    expect(toggle).toHaveBeenCalledTimes(1);
  });

  test('shows as saved when the place is followed', async () => {
    useFollow.mockReturnValue({ on: true, toggle: jest.fn() });
    const renderer = await render(<AttractionDetailScreen />);
    const heart = renderer.root.findAllByProps({ testID: 'attraction-heart' })[0];
    expect(heart.props.accessibilityState).toEqual({ selected: true });
  });

  test("the memories are the place's reviews with photos", async () => {
    useFollow.mockReturnValue({ on: false, toggle: jest.fn() });
    const renderer = await render(<AttractionDetailScreen />);
    expect(api.useGetReviewsQuery).toHaveBeenCalledWith(
      { entityId: '96', entityType: 'place' },
      { skip: false },
    );
    const withPhotos = reviews.filter(row => row.images.length);
    const memories = renderer.root.findAll(
      node => typeof node.type === 'string' && node.props.testID === 'attraction-memory',
    );
    expect(memories).toHaveLength(withPhotos.length);
    const name = `${withPhotos[0].user.first_name} ${withPhotos[0].user.last_name}`;
    expect(texts(renderer)).toContain(name);
  });
});

describe("Home's Join chip on an ended event (#4)", () => {
  const { ActionsRow } = require('../src/screens/app/home');
  const card = ended => ({
    id: 'event-7',
    apiId: 7,
    type: 'event',
    emotions: [],
    actionLabel: 'Միանում եմ',
    count: '3',
    ended,
  });
  const chip = renderer =>
    renderer.root
      .findAllByType(TouchableOpacity)
      .find(node => node.findAllByType(Text).some(text => text.props.children === 'Միանում եմ'));

  test('an upcoming event can be joined', async () => {
    const toggle = jest.fn();
    useGoing.mockReturnValue({ on: false, toggle });
    const renderer = await render(<ActionsRow item={card(false)} />);
    expect(texts(renderer)).toContain('Միանում եմ');
    await ReactTestRenderer.act(async () => chip(renderer).props.onPress());
    expect(toggle).toHaveBeenCalledTimes(1);
  });

  test('an ended event says so and has no button', async () => {
    useGoing.mockReturnValue({ on: false, toggle: jest.fn() });
    const renderer = await render(<ActionsRow item={card(true)} />);
    expect(texts(renderer)).toContain('Ավարտված է');
    expect(texts(renderer)).not.toContain('Միանում եմ');
    expect(chip(renderer)).toBeUndefined();
  });

  test('someone going to an ended event can still leave it', async () => {
    const toggle = jest.fn();
    useGoing.mockReturnValue({ on: true, toggle });
    const renderer = await render(<ActionsRow item={card(true)} />);
    await ReactTestRenderer.act(async () => chip(renderer).props.onPress());
    expect(toggle).toHaveBeenCalledTimes(1);
  });
});
