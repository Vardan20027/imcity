import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text, TouchableOpacity } from 'react-native';
import * as api from '../src/state/api';
import ShareEmotionsScreen from '../src/screens/app/business/share';

// The share-emotions screen for a server place, with its reads and the
// review request stubbed. Nothing can open it in the app yet (no places).
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }));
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
const render = async () => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ShareEmotionsScreen
        navigation={{ goBack: jest.fn() }}
        route={{ params: { entityType: 'place', entityId: 12, name: 'Hotel' } }}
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
