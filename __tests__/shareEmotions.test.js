import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text, TouchableOpacity } from 'react-native';
import * as api from '../src/state/api';
import ShareEmotionsScreen from '../src/screens/app/business/share';

// The share-emotions screen for a server place, with its reads and the
// review request stubbed. Nothing can open it in the app yet (no places).
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }));
jest.mock('@react-native-community/geolocation', () => ({
  setRNConfiguration: jest.fn(),
  getCurrentPosition: jest.fn(),
}));
jest.mock('../src/assets/deviceInfo', () => ({
  deviceInfo: { ios: true, deviceWidth: 390, deviceHeight: 844, hasNotch: false },
}));
jest.mock('../src/components/svgs', () => () => null);
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));
jest.mock('../src/screens/app/profile/parts', () => {
  const { Text: RNText, TouchableOpacity: Touch } = require('react-native');
  const actual = jest.requireActual('../src/screens/app/profile/parts');
  return {
    PageHeader: () => null,
    ToggleRow: () => null,
    PrimaryButton: ({ label, onPress, disabled }) => (
      <Touch testID="send" onPress={onPress} disabled={disabled}>
        <RNText>{label}</RNText>
      </Touch>
    ),
    SuccessModal: ({ visible, title }) => (visible ? <RNText>{`modal:${title}`}</RNText> : null),
    SaveError: actual.SaveError,
  };
});
jest.mock('../src/screens/app/profile/styles', () => new Proxy({}, { get: () => ({}) }));
jest.mock('../src/state/api', () => ({
  useGetEmotionsQuery: jest.fn(),
  useCreateReviewMutation: jest.fn(),
}));

const emotions = require('./fixtures/emotions.hy.json');

const texts = renderer =>
  renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));

let send;
const render = async (extra = {}) => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ShareEmotionsScreen
        navigation={{ goBack: jest.fn() }}
        route={{ params: { entityType: 'place', entityId: 12, name: 'Hotel', ...extra } }}
      />,
    );
  });
  return renderer;
};

// Picks the first emotion, then presses send.
const pickAndSend = async renderer => {
  const touchables = renderer.root.findAllByType(TouchableOpacity);
  // The photo tile comes first, then the emotions.
  await ReactTestRenderer.act(async () => touchables[1].props.onPress());
  await ReactTestRenderer.act(async () => renderer.root.findByProps({ testID: 'send' }).props.onPress());
};

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  send = jest.fn();
  api.useCreateReviewMutation.mockReturnValue([send]);
  api.useGetEmotionsQuery.mockReturnValue({ data: emotions });
});

test('success sends the review and only then shows the modal', async () => {
  send.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  const renderer = await render();

  await pickAndSend(renderer);

  expect(send).toHaveBeenCalledWith({
    entityType: 'place',
    entityId: 12,
    emotionIds: [1],
    text: '',
    isPublic: true,
    image: null,
  });
  expect(texts(renderer)).toContain('modal:Հիանալի է');
});

test("a refused review shows the server's message and no modal", async () => {
  send.mockReturnValue({
    unwrap: () => Promise.reject({ status: 400, message: 'entity_id should not exist', fields: {} }),
  });
  const renderer = await render();

  await pickAndSend(renderer);

  const shown = texts(renderer);
  expect(shown).toContain('entity_id should not exist');
  expect(shown).not.toContain('modal:Հիանալի է');
});

test("nothing is sent before the server's emotions load", async () => {
  api.useGetEmotionsQuery.mockReturnValue({ data: undefined });
  const renderer = await render();

  await pickAndSend(renderer);

  expect(send).not.toHaveBeenCalled();
  expect(texts(renderer)).toContain('Չհաջողվեց պահպանել');
});

// --- "Are you here?" before the form (Figma "Որոշվում է ձեր գտնվելու վայրը").
describe('location check', () => {
  const Geolocation = require('@react-native-community/geolocation');
  const { Linking } = require('react-native');
  const { distanceMeters, isNear, hasPoint } = require('../src/services/location');
  const place = { latitude: 40.1811, longitude: 44.5136 };
  const fixAt = (latitude, longitude, accuracy = 20) =>
    Geolocation.getCurrentPosition.mockImplementation(success =>
      success({ coords: { latitude, longitude, accuracy } }),
    );
  const has = (renderer, testID) => renderer.root.findAllByProps({ testID }).length > 0;

  test('distance and "near"', () => {
    // About 1.1 km per 0.01° of latitude.
    expect(Math.round(distanceMeters(place, { latitude: 40.1911, longitude: 44.5136 }))).toBe(1112);
    expect(isNear(place, { latitude: 40.1831, longitude: 44.5136, accuracy: 10 })).toBe(true); // ~220 m
    expect(isNear(place, { latitude: 40.1911, longitude: 44.5136, accuracy: 10 })).toBe(false);
    // A rough fix gets its accuracy as slack, up to 500 m.
    expect(isNear(place, { latitude: 40.1871, longitude: 44.5136, accuracy: 400 })).toBe(true); // ~670 m
    expect(hasPoint({ latitude: 0, longitude: 0 })).toBe(false);
    expect(hasPoint({})).toBe(false);
  });

  test('at the place: the form shows', async () => {
    fixAt(40.1812, 44.5137);
    const renderer = await render(place);
    expect(texts(renderer)).toContain('Ի՞նչ զգացիք այստեղ');
    expect(Geolocation.setRNConfiguration).toHaveBeenCalledWith(
      expect.objectContaining({ authorizationLevel: 'whenInUse', enableBackgroundLocationUpdates: false }),
    );
  });

  test('while looking: the spinner and its text, no form', async () => {
    Geolocation.getCurrentPosition.mockImplementation(() => {});
    const renderer = await render(place);
    expect(has(renderer, 'presence-checking')).toBe(true);
    expect(texts(renderer)).toContain('Որոշվում է ձեր գտնվելու վայրը');
    expect(texts(renderer)).not.toContain('Ի՞նչ զգացիք այստեղ');
  });

  test('far away: no form; "Check location" looks again', async () => {
    fixAt(40.2811, 44.5136);
    const renderer = await render(place);
    expect(has(renderer, 'presence-far')).toBe(true);
    expect(texts(renderer)).toContain(
      'Դուք չեք կարող կիսվել էմոցիաներով, քանի դեռ ձեր գտնվելու վայրը հաստատված չէ:',
    );
    fixAt(40.1811, 44.5136);
    await ReactTestRenderer.act(async () =>
      renderer.root.findByProps({ testID: 'presence-retry' }).findByProps({ testID: 'send' }).props.onPress(),
    );
    expect(texts(renderer)).toContain('Ի՞նչ զգացիք այստեղ');
    // The first look may reuse a recent fix; "Check location" asks for a new one.
    const ages = Geolocation.getCurrentPosition.mock.calls.map(call => call[2].maximumAge);
    expect(ages[0]).toBe(60000);
    expect(ages[ages.length - 1]).toBe(0);
  });

  test('permission denied: says so, and the button opens Settings', async () => {
    Geolocation.getCurrentPosition.mockImplementation((success, fail) => fail({ code: 1 }));
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const renderer = await render(place);
    expect(has(renderer, 'presence-denied')).toBe(true);
    expect(texts(renderer)).toContain('Թույլատրեք տեղորոշումը կարգավորումներում');
    await ReactTestRenderer.act(async () =>
      renderer.root.findByProps({ testID: 'presence-retry' }).findByProps({ testID: 'send' }).props.onPress(),
    );
    expect(open).toHaveBeenCalled();
  });

  test('no coordinates: nothing to compare, the form shows without asking', async () => {
    Geolocation.getCurrentPosition.mockClear();
    const renderer = await render();
    expect(texts(renderer)).toContain('Ի՞նչ զգացիք այստեղ');
    expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
  });
});
