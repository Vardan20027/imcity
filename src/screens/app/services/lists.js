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
  matchesEmotions,
  useEmotionFilter,
} from './parts';
import { useCity } from '../../../state/city';
import { mapPlace } from '../../../state/api/content';
import { openBusiness } from './attractions';
import { GRID_BY_KEY, HOTELS, SERVICE_CATEGORIES, SHOPS } from './data';
import {
  emotionParam,
  searchParam,
  useGetCategoriesQuery,
  useGetPlacesInfiniteQuery,
  useGetSubCategoriesQuery,
} from '../../../state/api';
import { subCategoryRows } from './subCategories';
import { USE_MOCKS } from '../../../state/api/mocks';
import { nearEnd, useDebounced, useLoadPastFilter, usePagedList } from '../../../state/api/paging';
import { nameOf, numericId, remoteImage } from '../../../state/reads/shape';
import { useFollow } from '../../../state/api/useActions';
import LoadState, { loadProps } from '../../../components/loadState';
import { useT } from '../../../locales/useT';
import styles from './styles';

const EMPTY_TITLE = 'Առայժմ տվյալներ չկան';
// A search (or a filter) that finds nothing says so, as on Home.
export const NO_RESULTS = 'Արդյունք չկա';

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
        <EmotionMarks ids={serverId ? item.emotions || [] : undefined} size={12} />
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
  const city = useCity();
  // The server filters by category, city, search and emotion (the chips
  // also filter what has loaded, so a card never shows past its chip). Lists
  // opened without an id (mock mode's samples) have nothing to ask it for.
  const places = usePagedList(
    useGetPlacesInfiniteQuery,
    {
      category_id: categoryId,
      sub_category_id: subCategoryId,
      search,
      city_id: city.id,
      emotion_ids: emotionParam(selectedIds),
    },
    { skip: !categoryId && !subCategoryId },
  );
  const fromApi = useMemo(
    () =>
      places.items
        .map(item => {
          const place = mapPlace(item);
          return {
            id: item?.id,
            name: place?.name || nameOf(item),
            image: place?.image || remoteImage(item?.cover || item?.photo),
            logo: place?.logo || null,
            emotions: place?.emotionIds || [],
            categorySlug: item?.sub_category_slug || item?.category_slug || '',
          };
        })
        .filter(item => item.name),
    [places.items],
  );
  const items = useMemo(() => {
    if (fromApi.length || !USE_MOCKS) {
      return fromApi.filter(item => matchesEmotions(item.emotions, selectedIds));
    }
    const needle = query.trim().toLowerCase();
    const sample = GRID_BY_KEY[key] || HOTELS;
    return needle ? sample.filter(item => item.name.toLowerCase().includes(needle)) : sample;
  }, [fromApi, key, query, selectedIds]);
  const state = loadProps(places);
  const filtering = Boolean(search || selectedIds.size || city.id != null);
  useLoadPastFilter(places, fromApi.length, items.length);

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
          <LoadState
            {...state}
            emptyTitle={filtering ? NO_RESULTS : EMPTY_TITLE}
            style={styles.listState}
          />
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
  const categoryId = route.params?.categoryId;
  const icons = route.params?.icons;
  const sampleItems = route.params?.items;
  const categories = useGetCategoriesQuery(undefined, { skip: Boolean(sampleItems) });
  const { data: subCategories } = useGetSubCategoriesQuery(undefined, { skip: Boolean(sampleItems) });
  const [query, setQuery] = useState('');
  // The counts are for every city, so they show only then.
  const allCities = useCity().id == null;
  const source = useMemo(
    () =>
      sampleItems ||
      subCategoryRows({
        categories: categories.data,
        subCategories,
        categoryId,
        icons,
        samples: icons === 'svc' ? SERVICE_CATEGORIES : SHOPS,
        allCities,
      }),
    [sampleItems, categories.data, subCategories, categoryId, icons, allCities],
  );
  const needle = query.trim().toLowerCase();
  const items = source.filter(item => t(item.title).toLowerCase().includes(needle));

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
                subCategoryId: item.subCategoryId,
              })
            }
          >
            <ServiceIcon name={item.icon} size={20} />
            <Text style={styles.listLabel}>{t(item.title)}</Text>
            {item.count ? <Text style={styles.listCount}>{item.count}</Text> : null}
          </TouchableOpacity>
        ))}
        {items.length ? null : (
          <LoadState
            {...(sampleItems ? {} : loadProps(categories))}
            emptyTitle={needle ? NO_RESULTS : EMPTY_TITLE}
            style={styles.listState}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
};
