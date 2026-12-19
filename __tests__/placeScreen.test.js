import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import * as api from '../src/state/api';
import BusinessScreen from '../src/screens/app/business';

// The place page's states for a server id, with its reads stubbed. The
// samples must never show for a real place.
jest.mock('@react-navigation/native', () => ({
  useRoute: jest.fn(),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../src/assets/deviceInfo', () => ({
  deviceInfo: { ios: true, deviceWidth: 390, deviceHeight: 844, hasNotch: false },
}));
jest.mock('../src/components/heroGlow', () => () => null);
jest.mock('../src/components/svgs', () => () => null);
jest.mock('../src/screens/app/business/icons', () =>
  new Proxy({}, { get: (target, key) => (key === '__esModule' ? false : () => null) }),
);
jest.mock('../src/screens/app/home/icons', () =>
  new Proxy({}, { get: (target, key) => (key === '__esModule' ? false : () => null) }),
);
jest.mock('../src/screens/app/profile/icons', () => ({ SparkleIcon: () => null }));
jest.mock('../src/components/button', () => () => null);
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));
jest.mock('../src/state/api', () => ({
  useGetPlaceQuery: jest.fn(),
  useGetCategoriesQuery: jest.fn(() => ({ data: [] })),
  useGetEmotionsQuery: jest.fn(() => ({ data: [{ id: 2, icon: 'flame' }] })),
  useGetEmotionCountsQuery: jest.fn(() => ({ data: { 2: 5 } })),
  useGetPlaceGalleryQuery: jest.fn(() => ({ currentData: [], isSuccess: true })),
  useGetEventsInfiniteQuery: jest.fn(() => ({ currentData: undefined })),
  useGetPlaceItemsInfiniteQuery: jest.fn(() => ({ currentData: undefined })),
  useGetPlaceSectionsQuery: jest.fn(() => ({ currentData: [] })),
  useGetFollowsQuery: jest.fn(() => ({ data: [], isFetching: false })),
  useToggleFollowMutation: jest.fn(() => [jest.fn()]),
}));

const { useRoute } = require('@react-navigation/native');
const place = require('./fixtures/guessed/place-detail.json');

const texts = renderer =>
  renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));

const render = async (navigation = { navigate: jest.fn(), goBack: jest.fn() }) => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<BusinessScreen navigation={navigation} />);
  });
  return renderer;
};

beforeEach(() => useRoute.mockReturnValue({ params: { id: 12, name: 'From the list' } }));

test('loading shows the name from the list and no samples', async () => {
  api.useGetPlaceQuery.mockReturnValue({ isFetching: true, currentData: undefined });

  const shown = texts(await render());

  expect(shown).toContain('From the list');
  expect(shown.join(' ')).not.toMatch(/Արմենիա հյուրանոց|2,500|1500/);
});

test('an empty detail reply says "not found"', async () => {
  api.useGetPlaceQuery.mockReturnValue({ isSuccess: true, currentData: '' });

  expect(texts(await render())).toContain('Չի գտնվել');
});

test('a 404 says "not found", not "couldn\'t load"', async () => {
  api.useGetPlaceQuery.mockReturnValue({
    isError: true,
    error: { status: 404, message: 'Place not found' },
    currentData: undefined,
  });

  const shown = texts(await render());
  expect(shown).toContain('Չի գտնվել');
  expect(shown).not.toContain('Չհաջողվեց բեռնել');
});

test('a place shows its own data, its emotion totals and an empty gallery', async () => {
  api.useGetPlaceQuery.mockReturnValue({ isSuccess: true, currentData: place });

  const shown = texts(await render());

  expect(shown).toEqual(expect.arrayContaining(['Արմենիա հյուրանոց', 'Հյուրանոցներ', '5', 'Առայժմ տվյալներ չկան']));
  expect(shown.join(' ')).not.toMatch(/2,500|1500|720|Շաբաթական/);
});

test('the emotion totals open the count for each emotion', async () => {
  api.useGetPlaceQuery.mockReturnValue({ isSuccess: true, currentData: place });
  const renderer = await render();
  expect(texts(renderer)).not.toContain('Էմոցիաներ');

  await ReactTestRenderer.act(async () => {
    renderer.root.findByProps({ testID: 'place-emotion-totals' }).props.onPress();
  });

  // The sheet's title and the server's count for emotion 2.
  const shown = texts(renderer);
  expect(shown).toContain('Էմոցիաներ');
  expect(shown.filter(text => text === '5')).toHaveLength(2);
});

test('the breakdown sheet links to everyone who left an emotion', async () => {
  api.useGetPlaceQuery.mockReturnValue({ isSuccess: true, currentData: place });
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  const renderer = await render(navigation);
  await ReactTestRenderer.act(async () => {
    renderer.root.findByProps({ testID: 'place-emotion-totals' }).props.onPress();
  });
  expect(texts(renderer)).toContain('Տեսնել բոլորին');
  await ReactTestRenderer.act(async () => {
    renderer.root.findAllByProps({ testID: 'emotions-see-all' })[0].props.onPress();
  });
  expect(navigation.navigate).toHaveBeenCalledWith('ReactorsScreen', { entityId: 12, entityType: 'place' });
});

test('a gallery photo opens the full-screen viewer at that photo', async () => {
  api.useGetPlaceQuery.mockReturnValue({ isSuccess: true, currentData: place });
  api.useGetPlaceGalleryQuery.mockReturnValue({
    isSuccess: true,
    currentData: [
      { id: 1, url: 'https://example.invalid/a.jpg' },
      { id: 2, url: 'https://example.invalid/b.jpg' },
    ],
  });
  const renderer = await render();
  const { Modal } = require('react-native');
  expect(renderer.root.findByType(Modal).props.visible).toBe(false);

  await ReactTestRenderer.act(async () => {
    renderer.root.findByProps({ testID: 'gallery-photo-1' }).props.onPress();
  });
  expect(renderer.root.findByType(Modal).props.visible).toBe(true);
  expect(texts(renderer)).toContain('2 / 2');

  await ReactTestRenderer.act(async () => {
    renderer.root.findByProps({ testID: 'photo-viewer-close' }).props.onPress();
  });
  expect(renderer.root.findByType(Modal).props.visible).toBe(false);
});
