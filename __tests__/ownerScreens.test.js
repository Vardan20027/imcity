import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import * as api from '../src/state/api';
import { EventFormScreen } from '../src/screens/app/business/owner/events';
import { ListFormScreen, ListPane } from '../src/screens/app/business/owner/lists';
import { usePlaceItems } from '../src/screens/app/business/tabs';
import { eventForm, itemForm } from '../src/state/api/owner';

// The owner's server screens (Phase 5), rendered with made-up rows: what
// Save sends, the server's message on a refusal, and an unchanged remote
// image never sent back. No reply has been seen (every write needs a token).
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }));
jest.mock('react-native-svg', () => new Proxy({}, { get: () => () => null }));
jest.mock('../src/assets/deviceInfo', () => ({
  deviceInfo: { ios: true, deviceWidth: 390, deviceHeight: 844, hasNotch: false },
}));
jest.mock('../src/components/svgs', () => () => null);
jest.mock('../src/components/calendar/calendarModal', () => () => null);
jest.mock('../src/screens/app/profile/icons', () =>
  new Proxy({}, { get: (target, key) => (key === '__esModule' ? false : () => null) }),
);
jest.mock('../src/screens/app/business/icons', () =>
  new Proxy({}, { get: (target, key) => (key === '__esModule' ? false : () => null) }),
);
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));
jest.mock('../src/screens/app/profile/data', () => ({ CONTACTS: [], useProfile: () => ({ id: 1 }) }));
jest.mock('../src/screens/app/business/owner/store', () => ({
  useOwnerEvents: () => [],
  saveOwnerEvents: jest.fn(),
  useOwnerLists: () => [],
  saveOwnerLists: jest.fn(),
}));
jest.mock('../src/screens/app/business/share', () => ({
  useEmotionChoices: () => ({ ready: true, list: [] }),
}));
jest.mock('../src/screens/app/business/tabs', () => ({
  usePlaceEvents: jest.fn(),
  usePlaceItems: jest.fn(),
}));
jest.mock('../src/state/api', () => ({
  useCreateEventMutation: jest.fn(),
  useUpdateEventMutation: jest.fn(),
  useDeleteEventMutation: jest.fn(() => [jest.fn()]),
  useGetEventGoingsInfiniteQuery: jest.fn(() => ({ data: undefined })),
  useCreateItemMutation: jest.fn(),
  useUpdateItemMutation: jest.fn(),
  useDeleteItemMutation: jest.fn(() => [jest.fn()]),
  useGetPlaceSectionsQuery: jest.fn(() => ({ currentData: [] })),
  useCreateSectionMutation: jest.fn(() => [jest.fn()]),
  useDeleteSectionMutation: jest.fn(() => [jest.fn()]),
}));

const RealFormData = global.FormData;
beforeAll(() => {
  global.FormData = jest.requireActual('react-native/Libraries/Network/FormData').default;
});
afterAll(() => {
  global.FormData = RealFormData;
});

const remote = { uri: 'https://api.imcity.am/uploads/e.jpg' };
const event = {
  id: 42,
  name: 'Jazz',
  start: '2026-12-20T15:00:00.000Z',
  end: '2026-12-20T18:00:00.000Z',
  price: 1000,
  address: 'Abovyan 22',
  description: 'Live',
  image: remote,
};
const item = { id: 7, name: 'Tea', description: 'Green', price: 500, sectionId: 3, image: remote };

const navigation = { goBack: jest.fn(), navigate: jest.fn() };
const ok = () => ({ unwrap: () => Promise.resolve({}) });
const refused = message => ({ unwrap: () => Promise.reject({ status: 400, message, fields: {} }) });

const render = async element => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer;
};

const press = async (renderer, label) => {
  let target = renderer.root.findAllByType(Text).find(node => node.props.children === label);
  while (!target.props.onPress) target = target.parent;
  await ReactTestRenderer.act(async () => {
    await target.props.onPress();
  });
};

const shown = renderer => renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));
const fileParts = form => form.getParts().filter(part => part.uri).map(part => part.fieldName);

beforeEach(() => {
  navigation.goBack.mockClear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

describe('server event form', () => {
  let create;
  let update;
  beforeEach(() => {
    create = jest.fn(ok);
    update = jest.fn(ok);
    api.useCreateEventMutation.mockReturnValue([create]);
    api.useUpdateEventMutation.mockReturnValue([update]);
  });

  test('an edit sends the event id, its place and dates; the unchanged image stays out', async () => {
    const renderer = await render(
      <EventFormScreen navigation={navigation} route={{ params: { placeId: 5, card: { event } } }} />,
    );
    await press(renderer, 'Պահպանել');
    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
    const sent = update.mock.calls[0][0];
    expect(sent).toMatchObject({ id: 42, placeId: 5, name: 'Jazz', price: '1000', address: 'Abovyan 22' });
    expect(new Date(sent.startDate).getTime()).toBe(new Date(event.start).getTime());
    expect(new Date(sent.endDate).getTime()).toBe(new Date(event.end).getTime());
    expect(fileParts(eventForm(sent, { partial: true }))).toEqual([]);
    expect(navigation.goBack).toHaveBeenCalled();
  });

  test('a refused save shows the server message and stays', async () => {
    update.mockReturnValue(refused('start_date must be a date'));
    const renderer = await render(
      <EventFormScreen navigation={navigation} route={{ params: { placeId: 5, card: { event } } }} />,
    );
    await press(renderer, 'Պահպանել');
    expect(shown(renderer)).toContain('start_date must be a date');
    expect(navigation.goBack).not.toHaveBeenCalled();
  });
});

describe('server item form', () => {
  let create;
  let update;
  beforeEach(() => {
    create = jest.fn(ok);
    update = jest.fn(ok);
    api.useCreateItemMutation.mockReturnValue([create]);
    api.useUpdateItemMutation.mockReturnValue([update]);
  });

  test('an edit sends the item and place ids and keeps its section; the unchanged image stays out', async () => {
    const renderer = await render(<ListFormScreen navigation={navigation} route={{ params: { placeId: 5, item } }} />);
    await press(renderer, 'Պահպանել');
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ placeId: 5, itemId: 7, name: 'Tea', price: '500', sectionId: 3 }),
    );
    expect(fileParts(itemForm(update.mock.calls[0][0], { partial: true }))).toEqual([]);
    expect(navigation.goBack).toHaveBeenCalled();
  });

  test('a new item sends what was typed; a refusal shows its message', async () => {
    create.mockReturnValue(refused('price must be a number'));
    const renderer = await render(<ListFormScreen navigation={navigation} route={{ params: { placeId: 5 } }} />);
    const [nameInput] = renderer.root.findAllByType(TextInput);
    await ReactTestRenderer.act(async () => {
      nameInput.props.onChangeText('Coffee');
    });
    await press(renderer, 'Պահպանել');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ placeId: 5, name: 'Coffee', sectionId: null }));
    expect(shown(renderer)).toContain('price must be a number');
    expect(navigation.goBack).not.toHaveBeenCalled();
  });
});

// Phase 6: sections. Names are read from `name` (mapSection); no reply seen.
const SECTIONS = [
  { id: 3, name: 'Drinks' },
  { id: 4, name: 'Salads' },
];

describe('server sections', () => {
  beforeEach(() => {
    api.useGetPlaceSectionsQuery.mockReturnValue({ currentData: SECTIONS });
    api.useCreateItemMutation.mockReturnValue([jest.fn(ok)]);
    api.useUpdateItemMutation.mockReturnValue([jest.fn(ok)]);
  });

  test('the item form picks a section; picking it again leaves the item without one', async () => {
    const create = jest.fn(ok);
    api.useCreateItemMutation.mockReturnValue([create]);
    const renderer = await render(<ListFormScreen navigation={navigation} route={{ params: { placeId: 5 } }} />);
    const [nameInput] = renderer.root.findAllByType(TextInput);
    await ReactTestRenderer.act(async () => nameInput.props.onChangeText('Coffee'));
    const sheet = () =>
      renderer.root.findAll(node => node.props.onSelect && Array.isArray(node.props.items))[0];

    await ReactTestRenderer.act(async () => sheet().props.onSelect(SECTIONS[1]));
    expect(shown(renderer)).toContain('Salads');
    await press(renderer, 'Պահպանել');
    expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ sectionId: 4 }));

    await ReactTestRenderer.act(async () => sheet().props.onSelect(SECTIONS[1]));
    await press(renderer, 'Պահպանել');
    expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ sectionId: null }));
  });

  test('the pane groups items under their sections and adds a section by name', async () => {
    usePlaceItems.mockReturnValue({
      items: [
        { id: 1, name: 'Tea', section_id: 3, price: 500 },
        { id: 2, name: 'Bread', price: 100 },
      ],
      isSuccess: true,
    });
    const createSection = jest.fn(ok);
    api.useCreateSectionMutation.mockReturnValue([createSection]);
    const renderer = await render(<ListPane navigation={navigation} placeId={5} />);

    const texts = shown(renderer);
    // 'Drinks' twice: its chip and the heading over Tea; Salads has no items.
    expect(texts.filter(text => text === 'Drinks')).toHaveLength(2);
    expect(texts.filter(text => text === 'Salads')).toHaveLength(1);
    expect(texts.indexOf('Tea')).toBeLessThan(texts.indexOf('Bread'));

    await ReactTestRenderer.act(async () =>
      renderer.root.findByProps({ testID: 'section-add' }).props.onPress(),
    );
    const input = renderer.root.findAllByType(TextInput).find(node => node.props.placeholder === 'Օր.՝ Աղցաններ');
    await ReactTestRenderer.act(async () => input.props.onChangeText(' Soups '));
    // The sheet's button: the pane's own "Ավելացնել" (a new item) comes first.
    const labels = renderer.root.findAllByType(Text).filter(node => node.props.children === 'Ավելացնել');
    let target = labels[labels.length - 1];
    while (!target.props.onPress) target = target.parent;
    await ReactTestRenderer.act(async () => target.props.onPress());
    expect(createSection).toHaveBeenCalledWith({ placeId: 5, name: 'Soups' });
  });
});
