import React, { useMemo, useState } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { FavoriteIcon } from '../home/icons';
import {
  EmotionButton,
  EmotionFilters,
  EmotionMarks,
  PageHeader,
  SearchField,
  ServiceIcon,
  useEmotionFilter,
} from './parts';
import { openBusiness } from './attractions';
import { GRID_BY_KEY, HOTELS } from './data';
import { searchParam, useGetPlacesInfiniteQuery } from '../../../state/api';
import { USE_MOCKS } from '../../../state/api/mocks';
import { nearEnd, useDebounced, usePagedList } from '../../../state/api/paging';
import { nameOf, numericId, remoteImage } from '../../../state/reads/shape';
import { useFollow } from '../../../state/api/useActions';
import LoadState, { loadProps } from '../../../components/loadState';
import { useT } from '../../../locales/useT';
import styles from './styles';

const EMPTY_TITLE = 'Առայժմ տվյալներ չկան';

const PlaceCard = ({ item, onPress }) => {
  // Server places follow on the server; sample places (mock mode) only flip.
  const serverId = numericId(item.id);
  const follow = useFollow('place', serverId);
  const [sampleSaved, setSampleSaved] = useState(false);
  const saved = serverId ? follow.on : sampleSaved;
  const toggleSaved = serverId ? follow.toggle : () => setSampleSaved(v => !v);
  return (
    <TouchableOpacity style={styles.placeCard} activeOpacity={0.9} onPress={onPress}>
      <View style={styles.placeImage}>
        {item.image ? (
          <Image source={item.image} style={styles.attractionImageFill} resizeMode="cover" />
        ) : null}
        <TouchableOpacity
          style={[styles.favorite, saved && styles.chipPressed]}
          activeOpacity={0.8}
          onPress={toggleSaved}
          accessibilityRole="button"
          accessibilityState={{ selected: saved }}
        >
          <FavoriteIcon />
        </TouchableOpacity>
      </View>
      <View style={styles.placeMeta}>
        <EmotionMarks size={12} />
        <EmotionButton compact />
      </View>
      <View style={styles.placeAuthor}>
        {item.logo ? <Image source={item.logo} style={styles.placeLogo} /> : null}
        <Text style={styles.placeName} numberOfLines={1}>
          {item.name}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

export const PlaceGridScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const title = route.params?.title || 'Հյուրանոցներ';
  const key = route.params?.key;
  const categoryId = route.params?.categoryId;
  const subCategoryId = route.params?.subCategoryId;
  const [query, setQuery] = useState('');
  // Under 3 characters the server answers 400, so the list stays unfiltered.
  const search = searchParam(useDebounced(query));
  const { selectedIds, toggle } = useEmotionFilter();
  // The server filters by category and search. Lists opened without an id
  // (the sample shop and service lists) have nothing to ask it for.
  const places = usePagedList(
    useGetPlacesInfiniteQuery,
    { category_id: categoryId, sub_category_id: subCategoryId, search },
    { skip: !categoryId && !subCategoryId },
  );
  const fromApi = useMemo(
    () =>
      places.items
        .map(item => ({
          id: item?.id,
          name: nameOf(item),
          image: remoteImage(item?.image || item?.cover || item?.photo),
          logo: remoteImage(item?.logo),
        }))
        .filter(item => item.name),
    [places.items],
  );
  const items = useMemo(() => {
    if (fromApi.length || !USE_MOCKS) return fromApi;
    const needle = query.trim().toLowerCase();
    const sample = GRID_BY_KEY[key] || HOTELS;
    return needle ? sample.filter(item => item.name.toLowerCase().includes(needle)) : sample;
  }, [fromApi, key, query]);
  const state = loadProps(places);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title={title} onBack={() => navigation.goBack()} />
      <SearchField value={query} onChangeText={setQuery} />
      <EmotionFilters selectedIds={selectedIds} onToggle={toggle} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.placeGrid}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={200}
        onScroll={event => nearEnd(event) && places.loadMore()}
      >
        {items.map(item => (
          <PlaceCard
            key={item.id}
            item={item}
            onPress={() => openBusiness(navigation, item)}
          />
        ))}
        {items.length ? null : (
          <LoadState {...state} emptyTitle={EMPTY_TITLE} style={styles.listState} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export const CategoryListScreen = () => {
  const t = useT();
  const navigation = useNavigation();
  const route = useRoute();
  const title = route.params?.title || '';
  const source = route.params?.items;
  const [query, setQuery] = useState('');
  const items = useMemo(() => {
    const list = source || [];
    return list.filter(item =>
      item.title.toLowerCase().includes(query.trim().toLowerCase()),
    );
  }, [source, query]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title={title} bold onBack={() => navigation.goBack()} />
      <SearchField value={query} onChangeText={setQuery} style={styles.searchSpaced} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      >
        {items.map(item => (
          <TouchableOpacity
            key={item.id}
            style={styles.listItem}
            activeOpacity={0.7}
            onPress={() =>
              navigation.navigate('PlaceGrid', {
                title: item.title,
                key: 'hotels',
              })
            }
          >
            <ServiceIcon name={item.icon} size={20} />
            <Text style={styles.listLabel}>{t(item.title)}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};
