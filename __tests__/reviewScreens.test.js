// "Who reacted" and the memory post, from real /reviews/{id}/place rows
// (fixtures/real/place-reviews.json). Reads only.
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import * as api from '../src/state/api';
import { findReactors, reactors } from '../src/screens/app/reviews/data';

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../src/assets/deviceInfo', () => ({
  deviceInfo: { ios: true, deviceWidth: 390, deviceHeight: 844, hasNotch: false },
}));
jest.mock('../src/components/svgs', () => () => null);
jest.mock('../src/locales/useT', () => ({ useT: () => text => text, useLanguage: () => 'hy' }));
jest.mock('../src/screens/app/profile/data', () => ({ useProfile: () => ({ id: 999 }) }));
jest.mock('../src/state/api', () => ({ useGetReviewsQuery: jest.fn() }));

const rows = require('./fixtures/real/place-reviews.json').reviews;

const render = async element => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer;
};
const texts = renderer =>
  renderer.root.findAllByType(Text).map(node => [].concat(node.props.children).join(''));
const nameOf = row => `${row.user.first_name} ${row.user.last_name}`;

describe('reactors', () => {
  test('one row per person, with all their emotions', () => {
    const [first] = rows;
    const again = { ...first, id: 1e6, emotions: [{ emotion_id: 1 }, { emotion_id: 6 }] };
    const people = reactors([first, again, ...rows.slice(1)]);
    expect(people).toHaveLength(new Set(rows.map(row => row.user.id)).size);
    const person = people[0];
    expect(person.name).toBe(nameOf(first));
    expect(person.user).toMatchObject({ apiId: first.user.id });
    const firstIds = first.emotions.map(item => item.emotion_id);
    expect(person.emotionIds).toEqual([...new Set([...firstIds, 1, 6])]);
  });
  test('search by name', () => {
    const people = reactors(rows);
    const name = nameOf(rows[0]);
    expect(findReactors(people, name.slice(0, 4).toUpperCase()).map(p => p.name)).toContain(name);
    expect(findReactors(people, 'zzzz')).toEqual([]);
    expect(findReactors(people, ' ')).toBe(people);
  });
});

describe('ReactorsScreen', () => {
  const { ReactorsScreen } = require('../src/screens/app/reviews');
  test('lists the people with a count, and opens a friend page', async () => {
    api.useGetReviewsQuery.mockReturnValue({ isSuccess: true, currentData: rows });
    const navigation = { navigate: jest.fn(), goBack: jest.fn() };
    const renderer = await render(
      <ReactorsScreen navigation={navigation} route={{ params: { entityId: 48, entityType: 'place' } }} />,
    );
    expect(api.useGetReviewsQuery).toHaveBeenCalledWith(
      { entityId: 48, entityType: 'place', limit: 100 },
      { skip: false },
    );
    const shown = texts(renderer);
    expect(shown).toContain(`${rows.length} մարդ`);
    expect(shown).toContain(nameOf(rows[0]));
    const row = renderer.root.findAll(node => node.props.testID === 'reactor-row' && node.props.onPress)[0];
    await ReactTestRenderer.act(async () => row.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith(
      'PersonScreen',
      expect.objectContaining({ relation: 'unknown', user: expect.objectContaining({ apiId: rows[0].user.id }) }),
    );
  });
  test('search with no match says so', async () => {
    api.useGetReviewsQuery.mockReturnValue({ isSuccess: true, currentData: rows });
    const renderer = await render(
      <ReactorsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} route={{ params: { entityId: 48 } }} />,
    );
    await ReactTestRenderer.act(async () => renderer.root.findByType(TextInput).props.onChangeText('zzzz'));
    expect(texts(renderer)).toContain('Արդյունք չկա');
  });
  test('no reviews yet', async () => {
    api.useGetReviewsQuery.mockReturnValue({ isSuccess: true, currentData: [] });
    const renderer = await render(
      <ReactorsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} route={{ params: { entityId: 3, entityType: 'event' } }} />,
    );
    expect(texts(renderer)).toContain('Դեռ էմոցիաներ չկան');
  });
});

describe('MemoryPostScreen', () => {
  const { MemoryPostScreen } = require('../src/screens/app/reviews');
  const { mapReview } = require('../src/state/api/content');
  test('shows the photos, author, text and place', async () => {
    const row = rows.find(item => item.images.length);
    const memory = mapReview(row);
    const renderer = await render(
      <MemoryPostScreen
        navigation={{ navigate: jest.fn(), goBack: jest.fn() }}
        route={{ params: { memory, place: { name: 'Սրճարան', location: 'Աբովյան 94, Երևան' } } }}
      />,
    );
    const photos = renderer.root.findAll(node => typeof node.type === 'string' && node.props.testID === 'memory-photo');
    expect(photos).toHaveLength(row.images.length);
    expect(photos[0].props.source).toEqual({ uri: row.images[0].original });
    const shown = texts(renderer);
    expect(shown).toEqual(expect.arrayContaining(['Սրճարան', nameOf(row), 'Աբովյան 94, Երևան']));
    if (row.text) expect(shown).toContain(row.text);
  });
});
