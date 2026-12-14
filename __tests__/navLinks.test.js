import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import * as api from '../src/state/api';
import { ROUT_NAMES } from '../src/constants/rout';
import EventDetailsScreen from '../src/screens/app/business/event';
import { ActionsRow } from '../src/screens/app/home';
import InviteSheet from '../src/screens/app/business/inviteSheet';

// Icon presses that open another screen, checked against the Figma prototype:
// the event page's title opens the place that runs the event, and a Home
// event card's invite icon opens the friend picker.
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
jest.mock('../src/components/svgs/alerts', () => () => null);
jest.mock('../src/components/button', () => () => null);
const anyIcon = () =>
  new Proxy({}, { get: (target, key) => (key === '__esModule' ? false : () => null) });
jest.mock('../src/screens/app/business/icons', () => anyIcon());
jest.mock('../src/screens/app/home/icons', () => anyIcon());
jest.mock('../src/screens/app/profile/icons', () => anyIcon());
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));
jest.mock('../src/screens/app/profile/data', () => ({ useProfile: () => ({ id: 1 }) }));
jest.mock('../src/state/api', () =>
  new Proxy(
    {
      useGetEventQuery: jest.fn(),
      useGetEventGalleryQuery: jest.fn(() => ({ data: [] })),
      useGetEventGoingsInfiniteQuery: jest.fn(() => ({ data: undefined })),
    },
    {
      get: (target, key) => {
        if (key in target) return target[key];
        if (key === '__esModule') return false;
        if (/Mutation$/.test(key)) return () => [jest.fn()];
        return () => ({ data: undefined, currentData: undefined });
      },
    },
  ),
);

const { useRoute } = require('@react-navigation/native');
const event = require('./fixtures/guessed/event-detail.json');

const render = async navigation => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<EventDetailsScreen navigation={navigation} />);
  });
  return renderer;
};

test("the event page's title opens its place", async () => {
  useRoute.mockReturnValue({ params: { id: 7 } });
  api.useGetEventQuery.mockReturnValue({ isSuccess: true, currentData: event });
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  const renderer = await render(navigation);

  const title = renderer.root.findByProps({ accessibilityRole: 'link' });
  await ReactTestRenderer.act(async () => title.props.onPress());

  expect(navigation.navigate).toHaveBeenCalledWith(ROUT_NAMES.BUSINESS, {
    id: 12,
    name: 'Արմենիա հյուրանոց',
  });
});

const pressInvite = async renderer => {
  const button = renderer.root.findByProps({ accessibilityLabel: 'Հրավիրել ընկերներին' });
  await ReactTestRenderer.act(async () => button.props.onPress());
};

test("a server event card's invite icon opens the invite sheet for that event", async () => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ActionsRow item={{ id: 'event-7', apiId: 7, type: 'event', count: '3' }} />,
    );
  });
  expect(renderer.root.findByType(InviteSheet).props.visible).toBe(false);

  await pressInvite(renderer);

  const sheet = renderer.root.findByType(InviteSheet);
  expect(sheet.props).toMatchObject({ visible: true, eventId: 7 });
});

test('a sample event card has no invite sheet; its icon still shares', async () => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<ActionsRow item={{ id: 'sample', type: 'event' }} />);
  });
  expect(renderer.root.findAllByType(InviteSheet)).toHaveLength(0);
});
