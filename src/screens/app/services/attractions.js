import React, { useMemo, useState } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { FavoriteIcon, LocationIcon } from '../home/icons';
import { ROUT_NAMES } from '../../../constants/rout';
import {
  EmotionButton,
  EmotionFilters,
  EmotionMarks,
  PageHeader,
  SearchField,
  ShareButton,
  useEmotionFilter,
} from './parts';
import { searchParam, useGetPlaceQuery, useGetPlacesInfiniteQuery } from '../../../state/api';
import { USE_MOCKS } from '../../../state/api/mocks';
import { nearEnd, useDebounced, usePagedList } from '../../../state/api/paging';
import { nameOf, numericId, recordOf, remoteImage } from '../../../state/reads/shape';
import LoadState, { loadProps } from '../../../components/loadState';
import { ATTRACTIONS, MEMORIES } from './data';
import styles from './styles';

const toAttraction = item => ({
  id: item?.id,
  title: nameOf(item),
  image: remoteImage(item?.image || item?.cover || item?.photo),
  description: item?.description || item?.about || '',
  full: item?.description || item?.about || '',
  location: item?.location || item?.address || item?.city?.name || '',
});

const AttractionCard = ({ item, onPress, expanded }) => {
  const [saved, setSaved] = useState(false);
  return (
    <TouchableOpacity activeOpacity={0.92} onPress={onPress} disabled={!onPress}>
      <View style={styles.attractionImage}>
        {item.image ? (
          <Image source={item.image} style={styles.attractionImageFill} resizeMode="cover" />
        ) : null}
        {/* Figma: the heart is on the detail view (4457:43397), not the list (4457:43229). */}
        {expanded ? (
          <TouchableOpacity
            style={[styles.favorite, saved && styles.chipPressed]}
            activeOpacity={0.8}
            onPress={() => setSaved(v => !v)}
          >
            <FavoriteIcon />
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={styles.actionRow}>
        <EmotionMarks size={22} />
        <View style={styles.actionRight}>
          <ShareButton />
          <EmotionButton count={item.emotions} />
        </View>
      </View>
      <Text style={styles.placeTitle}>{item.title}</Text>
      <View style={styles.descRow}>
        <Text style={styles.desc} numberOfLines={expanded ? undefined : 2}>
          {expanded ? item.full : item.description}
        </Text>
        <Text style={styles.more}>more</Text>
      </View>
      {expanded ? (
        <View style={styles.locationRow}>
          <LocationIcon />
          <Text style={styles.locationText}>{item.location}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

export const AttractionsScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const categoryId = route.params?.categoryId;
  const [query, setQuery] = useState('');
  const search = searchParam(useDebounced(query));
  const { selectedIds, toggle } = useEmotionFilter();
  // Attractions are the places of the attractions category; the services
  // screen passes its id once /categories has answered.
  const places = usePagedList(
    useGetPlacesInfiniteQuery,
    { category_id: categoryId, search },
    { skip: !categoryId },
  );
  const fromApi = useMemo(
    () => places.items.map(toAttraction).filter(item => item.title),
    [places.items],
  );
  const items = useMemo(() => {
    if (fromApi.length || !USE_MOCKS) return fromApi;
    const needle = query.trim().toLowerCase();
    if (!needle) return ATTRACTIONS;
    return ATTRACTIONS.filter(item =>
      `${item.title} ${item.description}`.toLowerCase().includes(needle),
    );
  }, [fromApi, query]);
  const state = loadProps(places);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title="Տեսարժան վայրեր" onBack={() => navigation.goBack()} />
      <SearchField value={query} onChangeText={setQuery} />
      <EmotionFilters selectedIds={selectedIds} onToggle={toggle} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.attractionList}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={200}
        onScroll={event => nearEnd(event) && places.loadMore()}
      >
        {items.map(item => (
          <AttractionCard
            key={item.id}
            item={item}
            onPress={() => navigation.navigate('AttractionDetail', { id: item.id })}
          />
        ))}
        {items.length ? null : (
          <LoadState {...state} emptyTitle="Առայժմ տվյալներ չկան" style={styles.listState} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export const AttractionDetailScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  // A numeric id is a real place: load it. Other ids are the samples'.
  const placeId = route.params?.place ? null : numericId(route.params?.id);
  const remote = useGetPlaceQuery(placeId, { skip: !placeId });
  const sample = ATTRACTIONS.find(a => a.id === route.params?.id) || ATTRACTIONS[0];
  // The reply's shape isn't confirmed yet: unwrap it as the business page does.
  const record = recordOf(remote.currentData);
  let item = route.params?.place;
  if (!item && placeId && record) item = toAttraction(record);
  if (!item && !placeId) item = sample;
  if (!item?.title) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <PageHeader title="Տեսարժան վայրեր" onBack={() => navigation.goBack()} />
        <LoadState {...loadProps(remote)} emptyTitle="Առայժմ տվյալներ չկան" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <PageHeader title="Տեսարժան վայրեր" onBack={() => navigation.goBack()} />
        <View style={styles.attractionList}>
          <AttractionCard item={item} expanded />
        </View>
        <View style={styles.memoryGrid}>
          {MEMORIES.map(memory => (
            <View key={memory.id} style={styles.memoryCard}>
              <Image source={memory.image} style={styles.memoryImage} resizeMode="cover" />
              <View style={styles.memoryMeta}>
                <Image source={memory.avatar} style={styles.memoryAvatar} />
                <View>
                  <EmotionMarks size={10} />
                  <Text style={styles.memoryName} numberOfLines={1}>
                    {memory.name}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

// Sample copy for the sample places. A real place's page loads its own text
// from /places/{id}; blank values keep the business page's samples out of it.
const SAMPLE_COPY = {
  description:
    'Բացահայտեք բարձրակարգ խոհանոցը մեզ հետ: Վայելեք յուրահատուկ համեր և հարմարավետ միջավայր',
  location: 'Երևան, Աբովյան 14',
};
const BLANK_COPY = { description: '', caption: '', location: '', phone: '', website: '', hours: '' };

export const openBusiness = (navigation, item) => {
  const name = item.name || '';
  navigation.navigate(ROUT_NAMES.BUSINESS, {
    id: item.id,
    name,
    handle: name ? `@${name.toLowerCase()}` : '',
    logo: item.logo,
    ...(numericId(item.id) ? BLANK_COPY : SAMPLE_COPY),
    initialTab: 'gallery',
  });
};
