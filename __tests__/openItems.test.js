// docs/MOBILE_ISSUES.md 21–24 and the category counts: what the app could
// fix without the backend, checked with reads and write hooks stubbed.
import { mapsUrl } from '../src/screens/app/map/mapsUrl';
import { myMemories } from '../src/screens/app/profile/memories';

const reviews = require('./fixtures/real/place-reviews.json').reviews;

describe('the map (#23)', () => {
  test("opens the phone's maps app at the address", () => {
    expect(mapsUrl('Abovyan 22, Yerevan', 'ios')).toBe('maps:?q=Abovyan%2022%2C%20Yerevan');
    expect(mapsUrl('Աբովյան 22', 'android')).toBe(`geo:0,0?q=${encodeURIComponent('Աբովյան 22')}`);
  });
});

describe('profile memories from /reviews/my (#24)', () => {
  test('the reviews with a photo, in the shape MemoryGrid reads', () => {
    const rows = reviews.map(row => ({ ...row, place: { name: 'Սրճարան', city_name: 'Երևան' } }));
    const memories = myMemories(rows);
    const withPhotos = reviews.filter(row => row.images.length);
    expect(memories).toHaveLength(withPhotos.length);
    expect(memories[0]).toMatchObject({
      id: `review-${withPhotos[0].id}`,
      place: 'Սրճարան',
      city: 'Երևան',
      description: withPhotos[0].text,
    });
    expect(memories[0].image.uri).toBeTruthy();
    expect(Array.isArray(memories[0].emotionIds)).toBe(true);
  });
  test('a real memory opens the memory post; a sample one the older page', () => {
    const { openMemory } = require('../src/screens/app/profile/memories');
    const navigation = { navigate: jest.fn() };
    const own = { name: 'Me', avatar: { uri: 'me.jpg' } };
    const rows = reviews.map(row => ({ ...row, user: undefined, place: { name: 'Սրճարան', city_name: 'Երևան' } }));
    const [memory] = myMemories(rows);
    openMemory(navigation, memory, own);
    expect(navigation.navigate).toHaveBeenLastCalledWith('MemoryPost', {
      memory: expect.objectContaining({ id: memory.review.id, name: 'Me', avatar: own.avatar }),
      place: { name: 'Սրճարան', location: 'Երևան' },
    });
    expect(navigation.navigate.mock.calls[0][1].memory.photos.length).toBeGreaterThan(0);
    openMemory(navigation, { id: 'm1', image: 1 }, own);
    expect(navigation.navigate).toHaveBeenLastCalledWith('MemoryDetail', { memory: { id: 'm1', image: 1 }, user: own });
  });
  test('no place name: blank, not made up; no rows: none', () => {
    expect(myMemories(reviews)[0].place).toBe('');
    expect(myMemories(undefined)).toEqual([]);
    expect(myMemories({ reviews })).toEqual([]);
  });
});

// --- Screens -------------------------------------------------------------

const React = require('react');
const ReactTestRenderer = require('react-test-renderer');
const { Text, TextInput } = require('react-native');

jest.mock('../src/services/firebase/googleAccount', () => ({ useGoogleSession: jest.fn(() => false) }));
jest.mock('../src/screens/app/business/mapPick', () => ({ confirmMapPick: jest.fn() }));
jest.mock('react-native-maps', () => {
  const { View } = require('react-native');
  const MapView = props => <View {...props} />;
  const Marker = props => <View {...props} />;
  return { __esModule: true, default: MapView, Marker };
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../src/components/svgs', () => () => null);
jest.mock('../src/assets/deviceInfo', () => ({
  deviceInfo: { ios: true, deviceWidth: 390, deviceHeight: 844, hasNotch: false },
}));
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));
jest.mock('react-native-image-picker', () => ({ launchCamera: jest.fn(), launchImageLibrary: jest.fn() }));
jest.mock('../src/components/calendar/calendarModal', () => () => null);
jest.mock('../src/screens/app/profile/voice', () => ({ ChatComposer: () => null, VoiceBubble: () => null }));
jest.mock('../src/screens/app/profile/hook', () => ({ useContainer: () => ({ handleChangePassword: jest.fn() }) }));
jest.mock('../src/services/api/auth', () => ({ signOut: jest.fn() }));
jest.mock('../src/services/language', () => ({ currentLanguage: () => 'hy', setLanguage: jest.fn() }));
jest.mock('../src/screens/app/business/register/store', () => ({ useCreatedBusiness: () => null }));
jest.mock('../src/state/api', () => ({ useGetCitiesQuery: () => ({}), useGetEmotionsQuery: () => ({}) }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const render = async element => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer;
};
const texts = renderer =>
  renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));
const navigation = () => ({ navigate: jest.fn(), goBack: jest.fn(), pop: jest.fn() });

describe('settings on a Google account (#21, #22)', () => {
  const { useGoogleSession } = require('../src/services/firebase/googleAccount');
  const settings = require('../src/screens/app/profile/settings');
  const notice = 'Դուք մուտք եք գործել Google-ով, և ձեր հաշիվը գաղտնաբառ չունի: Գաղտնաբառը փոխվում է Google հաշվի կարգավորումներում:';

  test('Change password explains instead of asking for a password', async () => {
    useGoogleSession.mockReturnValue(true);
    const renderer = await render(<settings.ChangePasswordScreen navigation={navigation()} />);
    expect(texts(renderer)).toContain(notice);
    expect(renderer.root.findAllByType(TextInput)).toHaveLength(0);
  });

  test('an email account still gets the form', async () => {
    useGoogleSession.mockReturnValue(false);
    const renderer = await render(<settings.ChangePasswordScreen navigation={navigation()} />);
    expect(texts(renderer)).not.toContain(notice);
    expect(renderer.root.findAllByType(TextInput).length).toBe(3);
  });

  test('Delete account skips the password step on Google', async () => {
    useGoogleSession.mockReturnValue(true);
    const nav = navigation();
    const renderer = await render(<settings.DeleteAccountScreen navigation={nav} />);
    const button = renderer.root.findAll(node => node.props.label === 'Շարունակել' && node.props.onPress)[0];
    await ReactTestRenderer.act(async () => button.props.onPress());
    const { P } = require('../src/screens/app/profile/routes');
    expect(nav.navigate).toHaveBeenCalledWith(P.DELETE_FINAL);
    expect(nav.navigate).not.toHaveBeenCalledWith(P.DELETE_PASSWORD);
  });

  test.each([
    [true, 'Կցված է'],
    [false, 'Կցված չէ'],
  ])('Linked accounts: Google %s → %s, no Apple row', async (google, status) => {
    useGoogleSession.mockReturnValue(google);
    const renderer = await render(<settings.LinkedAccountsScreen navigation={navigation()} />);
    expect(texts(renderer)).toContain(status);
    expect(texts(renderer)).not.toContain('Apple');
  });
});

describe('the map screen (#23)', () => {
  const MapScreen = require('../src/screens/app/map').default;
  const { confirmMapPick } = require('../src/screens/app/business/mapPick');

  test('no made-up address from the centre tab', async () => {
    const renderer = await render(<MapScreen navigation={navigation()} route={{}} />);
    expect(texts(renderer).join(' ')).not.toContain('Աբովյան');
  });

  test('the picker saves only what was typed', async () => {
    const nav = navigation();
    const renderer = await render(<MapScreen navigation={nav} route={{ params: { picker: true } }} />);
    expect(renderer.root.findAllByProps({ testID: 'map-go' })).toHaveLength(0);
    const input = renderer.root.findAllByType(TextInput)[0];
    await ReactTestRenderer.act(async () => input.props.onChangeText('  Թումանյան 5 '));
    const go = renderer.root.findAllByProps({ testID: 'map-go' })[0];
    await ReactTestRenderer.act(async () => go.props.onPress());
    expect(confirmMapPick).toHaveBeenCalledWith({ address: 'Թումանյան 5', latitude: undefined, longitude: undefined });
    expect(nav.goBack).toHaveBeenCalled();
  });

  test('the picker: tapping the map drops the pin, sent with the address', async () => {
    confirmMapPick.mockClear();
    const renderer = await render(<MapScreen navigation={navigation()} route={{ params: { picker: true } }} />);
    const map = renderer.root.findAllByProps({ testID: 'map-view' })[0];
    expect(renderer.root.findAllByProps({ testID: 'map-marker' })).toHaveLength(0);
    await ReactTestRenderer.act(async () =>
      map.props.onPress({ nativeEvent: { coordinate: { latitude: 40.18, longitude: 44.51 } } }),
    );
    expect(renderer.root.findAllByProps({ testID: 'map-marker' }).length).toBeGreaterThan(0);
    await ReactTestRenderer.act(async () =>
      renderer.root.findAllByType(TextInput)[0].props.onChangeText('Աբովյան 1'),
    );
    await ReactTestRenderer.act(async () => renderer.root.findAllByProps({ testID: 'map-go' })[0].props.onPress());
    expect(confirmMapPick).toHaveBeenCalledWith({ address: 'Աբովյան 1', latitude: 40.18, longitude: 44.51 });
  });

  test('a place with coordinates gets a marker there', async () => {
    const renderer = await render(
      <MapScreen navigation={navigation()} route={{ params: { address: 'Abovyan 94', latitude: '40.1838', longitude: '44.4936' } }} />,
    );
    const marker = renderer.root.findAllByProps({ testID: 'map-marker' })[0];
    expect(marker.props.coordinate).toEqual({ latitude: 40.1838, longitude: 44.4936 });
    expect(marker.props.draggable).toBe(false);
  });

  test('an address alone centres on its city, with no marker', async () => {
    const renderer = await render(
      <MapScreen navigation={navigation()} route={{ params: { address: 'Near Hotel Armenia, Վանաձոր' } }} />,
    );
    expect(renderer.root.findAllByProps({ testID: 'map-marker' })).toHaveLength(0);
    const map = renderer.root.findAllByProps({ testID: 'map-view' })[0];
    expect(map.props.initialRegion.latitude).toBeCloseTo(40.8128);
  });
});

describe('map targets', () => {
  const { mapTarget } = require('../src/screens/app/map/region');
  test('coordinates, then the city in the address, then the profile city, then Armenia', () => {
    expect(mapTarget({ latitude: 40.1, longitude: 44.5 }).marker).toEqual({ latitude: 40.1, longitude: 44.5 });
    expect(mapTarget({ latitude: 0, longitude: 0, address: 'x, Գյումրի' }).region.latitude).toBeCloseTo(40.7894);
    expect(mapTarget({ city: 'Կապան' }).region.latitude).toBeCloseTo(39.2075);
    expect(mapTarget({}).marker).toBeNull();
    expect(mapTarget({}).region.latitudeDelta).toBeGreaterThan(1);
  });
  test('the maps app opens at the point when there is one', () => {
    expect(mapsUrl('Abovyan', 'ios', { latitude: 40.1, longitude: 44.5 })).toBe('maps:?ll=40.1,44.5&q=Abovyan');
    expect(mapsUrl('Abovyan', 'android', { latitude: 40.1, longitude: 44.5 })).toBe('geo:40.1,44.5?q=40.1,44.5(Abovyan)');
  });
});

describe('the profile tab (#24)', () => {
  const reviewRows = require('./fixtures/real/place-reviews.json').reviews;

  const renderProfile = async ({ storeContacts = 0, contacts = [], reviewsData = [] }) => {
    jest.resetModules();
    jest.doMock('../src/state/api', () => ({
      useGetCurrentUserQuery: () => ({}),
      useGetContactsQuery: () => ({ currentData: contacts }),
      useGetMyReviewsQuery: () => ({ currentData: reviewsData }),
    }));
    jest.doMock('../src/screens/app/profile/data', () => ({
      useProfile: () => ({ name: 'A', contacts: storeContacts, memories: [] }),
    }));
    jest.doMock('../src/screens/app/profile/profileBody', () => props => {
      const { Text: T } = require('react-native');
      return <T>{JSON.stringify({ contacts: props.user.contacts, memories: props.user.memories.length })}</T>;
    });
    jest.doMock('@react-navigation/native-stack', () => ({
      createNativeStackNavigator: () => ({ Navigator: ({ children }) => children, Screen: () => null }),
    }));
    const Profile = require('../src/screens/app/profile').default;
    const { ProfileHome } = require('../src/screens/app/profile');
    expect(Profile).toBeDefined();
    const ReactLocal = require('react');
    const TR = require('react-test-renderer');
    const { Text: T } = require('react-native');
    let renderer;
    await TR.act(async () => {
      renderer = TR.create(ReactLocal.createElement(ProfileHome, { navigation: navigation() }));
    });
    return JSON.parse(renderer.root.findAllByType(T)[0].props.children);
  };

  test('counts accepted contacts and shows reviews with photos', async () => {
    const shown = await renderProfile({ contacts: [{}, {}, {}], reviewsData: reviewRows });
    expect(shown).toEqual({ contacts: 3, memories: reviewRows.filter(row => row.images.length).length });
  });

  test("a count from current-user wins; no reviews, no memories", async () => {
    const shown = await renderProfile({ storeContacts: 9, contacts: [{}], reviewsData: [] });
    expect(shown).toEqual({ contacts: 9, memories: 0 });
  });
});

describe('memory cards show their own emotions (#24)', () => {
  test('a real memory passes its emotion ids; a sample keeps the old marks', async () => {
    jest.resetModules();
    const { MemoryGrid } = require('../src/screens/app/profile/parts');
    const ReactLocal = require('react');
    const TR = require('react-test-renderer');
    let renderer;
    await TR.act(async () => {
      renderer = TR.create(
        ReactLocal.createElement(MemoryGrid, {
          items: [
            { id: 'review-1', emotionIds: [2, 5], place: 'Ա', city: 'Բ' },
            { id: 'sample', place: 'Գ', city: 'Դ' },
          ],
        }),
      );
    });
    const withIds = renderer.root.findAll(node => Array.isArray(node.props.ids));
    expect(withIds.map(node => node.props.ids)).toContainEqual([2, 5]);
    expect(withIds.every(node => node.props.ids.length === 2)).toBe(true);
  });
});
