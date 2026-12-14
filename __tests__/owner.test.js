import React, { useState } from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text } from 'react-native';
import * as api from '../src/state/api';
import { RegContext } from '../src/screens/app/business/register/context';
import { INITIAL_DRAFT, REG } from '../src/screens/app/business/register/data';
import { BasicsScreen, PreviewScreen } from '../src/screens/app/business/register/screens';
import {
  eventDates,
  eventForm,
  placeForm,
  placeMissing,
  websiteUrl,
  workingTimesBody,
} from '../src/state/api/owner';
import { DAYS } from '../src/screens/app/business/register/data';
import { normalizeError } from '../src/state/api/errors';
import { saveErrorText } from '../src/screens/app/profile/parts';

// The business owner's writes (Phase 5): exact multipart parts, and the
// registration sending once, resuming after a failure, and never showing
// success on a failure. No reply has been seen (every write needs a token).
jest.mock('@react-navigation/native', () => ({ CommonActions: { reset: jest.fn() } }));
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
jest.mock('../src/screens/app/profile/icons', () =>
  new Proxy({}, { get: (target, key) => (key === '__esModule' ? false : () => null) }),
);
jest.mock('../src/screens/app/business/icons', () =>
  new Proxy({}, { get: (target, key) => (key === '__esModule' ? false : () => null) }),
);
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));
jest.mock('../src/screens/app/profile/data', () => ({ useProfile: () => ({ id: 1, cityId: 3 }) }));
jest.mock('../src/screens/app/business/register/store', () => ({ saveCreatedBusiness: jest.fn() }));
jest.mock('../src/state/api', () => ({
  useCreatePlaceMutation: jest.fn(),
  useSavePlaceHoursMutation: jest.fn(),
  useUploadPlaceGalleryMutation: jest.fn(),
  useGetCategoriesQuery: jest.fn(() => ({ data: [] })),
  useGetCitiesQuery: jest.fn(() => ({ data: [] })),
}));

const RealFormData = global.FormData;
beforeAll(() => {
  global.FormData = jest.requireActual('react-native/Libraries/Network/FormData').default;
});
afterAll(() => {
  global.FormData = RealFormData;
});

const parts = form => form.getParts().map(part => [part.fieldName, part.string ?? part.uri]);

const draft = {
  ...INITIAL_DRAFT,
  name: ' Lux ',
  description: 'Rooms',
  categoryId: 4,
  cityId: 3,
  phone: ' +37499 ',
  website: 'lux.am',
  emails: ['', 'a@b.am', 'c@d.am'],
  cover: { uri: 'file:///cover.jpg' },
  logo: { uri: 'file:///logo.jpg' },
  schedules: [{ days: ['Երկուշաբթի', 'Կիրակի'], start: '10:00', end: '20:00' }],
  photos: [{ uri: 'file:///p1.jpg' }, { id: 9, uri: 'https://x/p2.jpg' }, { uri: 'file:///p3.jpg' }],
};

describe('bodies', () => {
  test('a place create sends only the spec fields, names in all three languages', () => {
    const name = JSON.stringify({ name: 'Lux', description: 'Rooms' });
    expect(parts(placeForm(draft))).toEqual([
      ['en', name],
      ['hy', name],
      ['ru', name],
      ['city_id', '3'],
      ['category_id', '4'],
      ['phone_number', '+37499'],
      ['email', 'a@b.am'],
      ['social_links', JSON.stringify([{ platform: 'website', url: 'https://lux.am' }])],
      ['image', 'file:///cover.jpg'],
      ['logo', 'file:///logo.jpg'],
    ]);
  });

  test('an edit leaves out a cover and logo already on the server', () => {
    const keys = parts(placeForm({ ...draft, cover: { id: 1, uri: 'https://x/c.jpg' }, logo: null }, { partial: true })).map(
      ([key]) => key,
    );
    expect(keys).not.toContain('image');
    expect(keys).not.toContain('logo');
  });

  test('a create is blocked until name, city, category and cover are set', () => {
    expect(placeMissing(INITIAL_DRAFT)).toEqual(['name', 'city', 'category', 'cover']);
    expect(placeMissing(draft)).toEqual([]);
  });

  test('a website gets a scheme; working hours go one row per day, Monday = 0', () => {
    expect(websiteUrl('http://a.am')).toBe('http://a.am');
    expect(websiteUrl(' a.am ')).toBe('https://a.am');
    expect(workingTimesBody(draft.schedules, DAYS)).toEqual({
      working_times: [
        { day_of_week: 0, open_time: '10:00', close_time: '20:00' },
        { day_of_week: 6, open_time: '10:00', close_time: '20:00' },
      ],
    });
    // The form's untouched row (00:00 - 00:00, no days) sends nothing.
    expect(workingTimesBody(INITIAL_DRAFT.schedules, DAYS).working_times).toEqual([]);
  });

  test('an event: dates from a day and hours, emotions only on create', () => {
    const day = new Date(2026, 11, 20);
    const dates = eventDates(day, '22:00', '02:00');
    expect(new Date(dates.endDate) - new Date(dates.startDate)).toBe(4 * 3600 * 1000);
    const event = { name: 'Gig', placeId: 12, price: '15,000', emotionIds: [2], cover: { uri: 'file:///e.jpg' }, ...dates };
    const created = parts(eventForm(event)).map(([key]) => key);
    expect(created).toEqual(['en', 'hy', 'ru', 'place_id', 'start_date', 'end_date', 'price', 'emotion_ids', 'image']);
    expect(parts(eventForm(event)).find(([key]) => key === 'price')[1]).toBe('15000');
    expect(parts(eventForm(event, { partial: true })).map(([key]) => key)).not.toContain('emotion_ids');
  });
});

test("a proxy's HTML error page is never the message; 413 says the photo is too large", () => {
  const html = '<html><head><title>413 Request Entity Too Large</title></head></html>';
  const error = normalizeError({ response: { status: 413, data: html }, message: 'Request failed with status code 413' });
  expect(error.message).not.toMatch(/</);
  expect(saveErrorText(error, text => text)).toBe('Լուսանկարը չափազանց մեծ է');
});

describe('registration', () => {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  let create;
  let hours;
  let gallery;
  let latest;

  const Harness = () => {
    const [state, setState] = useState(draft);
    latest = state;
    const update = patch => setState(current => ({ ...current, ...patch }));
    return (
      <RegContext.Provider value={{ draft: state, update }}>
        <PreviewScreen navigation={navigation} />
      </RegContext.Provider>
    );
  };

  const pressNext = async renderer => {
    const label = renderer.root.findAllByType(Text).find(node => node.props.children === 'Հաջորդը');
    let target = label;
    while (!target.props.onPress) target = target.parent;
    await ReactTestRenderer.act(async () => {
      await target.props.onPress();
    });
  };

  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    navigation.navigate.mockClear();
    create = jest.fn(() => ({ unwrap: () => Promise.resolve({ data: { id: 77 } }) }));
    hours = jest.fn(() => ({ unwrap: () => Promise.resolve({}) }));
    gallery = jest.fn(() => ({ unwrap: () => Promise.resolve([]) }));
    api.useCreatePlaceMutation.mockReturnValue([create]);
    api.useSavePlaceHoursMutation.mockReturnValue([hours]);
    api.useUploadPlaceGalleryMutation.mockReturnValue([gallery]);
  });

  test('creates once, then hours and new photos, then shows success', async () => {
    let renderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<Harness />);
    });
    await Promise.all([pressNext(renderer), pressNext(renderer)]);
    expect(create).toHaveBeenCalledTimes(1);
    expect(hours).toHaveBeenCalledWith({ id: 77, body: workingTimesBody(draft.schedules, DAYS) });
    expect(gallery.mock.calls).toEqual([
      [{ placeId: 77, files: [draft.photos[0]] }],
      [{ placeId: 77, files: [draft.photos[2]] }],
    ]);
    expect(navigation.navigate).toHaveBeenCalledWith(REG.SUCCESS);
  });

  test('photos go one per request; a retry after a failed photo sends only the rest', async () => {
    gallery
      .mockReturnValueOnce({ unwrap: () => Promise.resolve([]) })
      .mockReturnValueOnce({ unwrap: () => Promise.reject({ status: 413, message: '', fields: {} }) });
    let renderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<Harness />);
    });
    await pressNext(renderer);
    const shown = renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));
    expect(shown).toContain('Լուսանկարը չափազանց մեծ է');
    expect(latest.galleryDone).toBe(1);

    await pressNext(renderer);
    expect(create).toHaveBeenCalledTimes(1);
    expect(gallery.mock.calls.map(([arg]) => arg.files[0].uri)).toEqual([
      'file:///p1.jpg',
      'file:///p3.jpg',
      'file:///p3.jpg',
    ]);
    expect(navigation.navigate).toHaveBeenCalledWith(REG.SUCCESS);
  });

  test('a failed step shows its error, no success; a retry never creates the place again', async () => {
    hours.mockReturnValueOnce({ unwrap: () => Promise.reject({ status: 400, message: 'hours wrong', fields: {} }) });
    let renderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<Harness />);
    });
    await pressNext(renderer);
    const shown = renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));
    expect(shown).toContain('hours wrong');
    expect(navigation.navigate).not.toHaveBeenCalled();
    expect(latest.placeId).toBe(77);

    await pressNext(renderer);
    expect(create).toHaveBeenCalledTimes(1);
    expect(hours).toHaveBeenCalledTimes(2);
    expect(navigation.navigate).toHaveBeenCalledWith(REG.SUCCESS);
  });

  test('a refused create shows the server message and stays on the preview', async () => {
    create.mockReturnValue({ unwrap: () => Promise.reject({ status: 400, message: 'category_id must be a number', fields: {} }) });
    let renderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<Harness />);
    });
    await pressNext(renderer);
    const shown = renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));
    expect(shown).toContain('category_id must be a number');
    expect(hours).not.toHaveBeenCalled();
    expect(navigation.navigate).not.toHaveBeenCalled();
    expect(latest.placeId).toBeNull();
  });
});

describe('sub-category (Phase 6)', () => {
  const CATEGORIES = [
    { id: 4, name: 'Hotels', subCategories: [{ id: 41, name: 'Hostels' }, { id: 42, name: 'Resorts' }] },
    { id: 5, name: 'Taxi', subCategories: [] },
  ];
  let latest;
  const Harness = ({ start }) => {
    const [state, setState] = useState(start);
    latest = state;
    const update = patch => setState(current => ({ ...current, ...patch }));
    return (
      <RegContext.Provider value={{ draft: state, update }}>
        <BasicsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />
      </RegContext.Provider>
    );
  };
  const labels = renderer =>
    renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));
  const sheets = renderer =>
    renderer.root.findAll(node => node.props.onSelect && node.props.items && node.props.onClose);
  const render = async start => {
    let renderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<Harness start={start} />);
    });
    return renderer;
  };

  beforeEach(() => api.useGetCategoriesQuery.mockReturnValue({ data: CATEGORIES }));

  test("shows only for a category with sub-categories, and sends the chosen one's id", async () => {
    const renderer = await render({ ...INITIAL_DRAFT, categoryId: 5, category: 'Taxi' });
    expect(labels(renderer)).not.toContain('Ենթակատեգորիա');

    const category = sheets(renderer)[0];
    await ReactTestRenderer.act(async () => category.props.onSelect(CATEGORIES[0]));
    expect(labels(renderer)).toContain('Ենթակատեգորիա');

    const sub = sheets(renderer).find(node => node.props.items === CATEGORIES[0].subCategories);
    await ReactTestRenderer.act(async () => sub.props.onSelect({ id: 42, name: 'Resorts' }));
    expect(latest).toMatchObject({ subCategoryId: 42, subCategory: 'Resorts' });
    expect(parts(placeForm({ ...draft, ...latest, cityId: 3 }))).toContainEqual(['sub_category_id', '42']);
  });

  test('another category clears the sub-category; the same one keeps it', async () => {
    const renderer = await render({
      ...INITIAL_DRAFT,
      categoryId: 4,
      category: 'Hotels',
      subCategoryId: 41,
      subCategory: 'Hostels',
    });
    const category = () => sheets(renderer)[0];
    await ReactTestRenderer.act(async () => category().props.onSelect(CATEGORIES[0]));
    expect(latest.subCategoryId).toBe(41);
    await ReactTestRenderer.act(async () => category().props.onSelect(CATEGORIES[1]));
    expect(latest).toMatchObject({ categoryId: 5, subCategoryId: null, subCategory: '' });
  });
});
