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
  matchesEmotions,
  useEmotionFilter,
} from './parts';
import {
  emotionParam,
  searchParam,
  useGetPlaceQuery,
  useGetPlacesInfiniteQuery,
  useGetReviewsQuery,
} from '../../../state/api';
import { USE_MOCKS } from '../../../state/api/mocks';
import { nearEnd, useDebounced, useLoadPastFilter, usePagedList } from '../../../state/api/paging';
import { mapPlace, mapReview } from '../../../state/api/content';
import { useFollow } from '../../../state/api/useActions';
import { personOf } from '../../../state/api/social';
import { useCity } from '../../../state/city';
import { useT } from '../../../locales/useT';
import { nameOf, numericId, recordOf, remoteImage } from '../../../state/reads/shape';
import LoadState, { loadProps } from '../../../components/loadState';
import { ATTRACTIONS, MEMORIES } from './data';
import styles from './styles';

const toAttraction = item => {
  const place = mapPlace(item);
  return {
    id: item?.id,
    title: place?.name || nameOf(item),
    image: place?.image || remoteImage(item?.cover || item?.photo),
    description: place?.description || place?.about || '',
    location: [place?.address, place?.city].filter(Boolean).join(', ') || item?.location || '',
    logo: place?.logo || null,
    emotions: place?.emotionIds || [],
    // Everyone's emotions together, for the Emotion button.
    emotionCount: (Array.isArray(item?.emotions) ? item.emotions : []).reduce(
      (sum, row) => sum + (Number(row?.count) || 0),
      0,
    ),
  };
};

// The heart on the detail view: a real place follows on the server (it then
// shows in Favorites); a sample attraction (mock mode) only flips.
const useSaved = id => {
  const serverId = numericId(id);
  const follow = useFollow('place', serverId);
  const [sampleSaved, setSampleSaved] = useState(false);
  return serverId
    ? { on: follow.on, toggle: follow.toggle }
    : { on: sampleSaved, toggle: () => setSampleSaved(value => !value) };
};

const AttractionCard = ({ item, onPress, expanded, onEmotions }) => {
  const t = useT();
  const saved = useSaved(expanded ? item.id : null);
  // The text shows in full first, to count its lines; past two lines it is
  // cut, with "more" to open it. The detail view always shows all of it.
  const [lines, setLines] = useState(0);
  const [open, setOpen] = useState(false);
  const cut = !expanded && lines > 2;
  return (
    <TouchableOpacity activeOpacity={0.92} onPress={onPress} disabled={!onPress}>
      <View style={styles.attractionImage}>
        {item.image ? (
          <Image source={item.image} style={styles.attractionImageFill} resizeMode="cover" />
        ) : null}
        {/* Figma: the heart is on the detail view (4457:43397), not the list (4457:43229). */}
        {expanded ? (
          <TouchableOpacity
            style={[styles.favorite, saved.on && styles.chipPressed]}
            activeOpacity={0.8}
            onPress={saved.toggle}
            accessibilityRole="button"
            accessibilityState={{ selected: saved.on }}
            testID="attraction-heart"
          >
            <FavoriteIcon />
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={styles.actionRow}>
        {/* Sample attractions (mock mode) carry a count, not emotion rows. */}
        <EmotionMarks ids={Array.isArray(item.emotions) ? item.emotions : undefined} size={22} />
        <View style={styles.actionRight}>
          <ShareButton />
          <TouchableOpacity
            testID="attraction-emotions"
            disabled={!onEmotions}
            onPress={onEmotions}
            activeOpacity={0.8}
          >
            <EmotionButton
              count={item.emotionCount || (typeof item.emotions === 'number' ? item.emotions : undefined)}
            />
          </TouchableOpacity>
        </View>
      </View>
      <Text style={styles.placeTitle}>{item.title}</Text>
      {item.description ? (
        <View style={styles.descRow}>
          <Text
            style={styles.desc}
            numberOfLines={cut && !open ? 2 : undefined}
            onTextLayout={event => {
              if (!lines) setLines(event.nativeEvent.lines.length);
            }}
          >
            {expanded && item.full ? item.full : item.description}
          </Text>
          {cut ? (
            <TouchableOpacity
              onPress={() => setOpen(value => !value)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
            >
              <Text style={styles.more}>{open ? t('փակել') : t('ավելին')}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
      {expanded && item.location ? (
        <View style={styles.locationRow}>
          <LocationIcon />
          <Text style={styles.locationText}>{t(item.location)}</Text>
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
  const city = useCity();
  // Attractions are the places of the attractions category; the services
  // screen passes its id once /categories has answered. The server filters
  // by city, search and emotion (the chips also filter what has loaded).
  const places = usePagedList(
    useGetPlacesInfiniteQuery,
    { category_id: categoryId, search, city_id: city.id, emotion_ids: emotionParam(selectedIds) },
    { skip: !categoryId },
  );
  const fromApi = useMemo(
    () => places.items.map(toAttraction).filter(item => item.title),
    [places.items],
  );
  const items = useMemo(() => {
    if (fromApi.length || !USE_MOCKS) {
      return fromApi.filter(item => matchesEmotions(item.emotions, selectedIds));
    }
    const needle = query.trim().toLowerCase();
    if (!needle) return ATTRACTIONS;
    return ATTRACTIONS.filter(item =>
      `${item.title} ${item.description}`.toLowerCase().includes(needle),
    );
  }, [fromApi, query, selectedIds]);
  const state = loadProps(places);
  const filtering = Boolean(search || selectedIds.size || city.id != null);
  useLoadPastFilter(places, fromApi.length, items.length);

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
          <LoadState
            {...state}
            emptyTitle={filtering ? 'Արդյունք չկա' : 'Առայժմ տվյալներ չկան'}
            style={styles.listState}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

// A real place's memories: its public reviews that carry a photo. Sample
// attractions (mock mode) keep the sample memories.
const useMemories = placeId => {
  const reviews = useGetReviewsQuery({ entityId: placeId, entityType: 'place' }, { skip: !placeId });
  return useMemo(
    () =>
      placeId
        ? (reviews.currentData || [])
            .map(row => {
              const memory = mapReview(row);
              return memory && { ...memory, user: personOf(row.user) };
            })
            .filter(memory => memory?.image)
        : MEMORIES.map(memory => ({ ...memory, emotionIds: undefined })),
    [placeId, reviews.currentData],
  );
};

export const AttractionDetailScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  // A numeric id is a real place: load it. Other ids are the samples'.
  const placeId = route.params?.place ? null : numericId(route.params?.id);
  const remote = useGetPlaceQuery(placeId, { skip: !placeId });
  const memories = useMemories(placeId);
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
          <AttractionCard
            item={item}
            expanded
            onEmotions={
              placeId
                ? () => navigation.navigate(ROUT_NAMES.REACTORS, { entityId: placeId, entityType: 'place' })
                : undefined
            }
          />
        </View>
        <View style={styles.memoryGrid}>
          {memories.map(memory => (
            <TouchableOpacity
              key={memory.id}
              style={styles.memoryCard}
              testID="attraction-memory"
              activeOpacity={0.85}
              disabled={!placeId}
              onPress={() =>
                navigation.navigate(ROUT_NAMES.MEMORY_POST, {
                  memory,
                  place: { name: item.title, logo: item.logo, location: item.location },
                })
              }
            >
              <Image source={memory.image} style={styles.memoryImage} resizeMode="cover" />
              <View style={styles.memoryMeta}>
                {memory.avatar ? (
                  <Image source={memory.avatar} style={styles.memoryAvatar} />
                ) : (
                  <View style={styles.memoryAvatar} />
                )}
                <View style={styles.memoryText}>
                  <EmotionMarks ids={memory.emotionIds} size={10} />
                  <Text style={styles.memoryName} numberOfLines={1}>
                    {memory.name}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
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
    categorySlug: item.categorySlug,
    ...(numericId(item.id) ? BLANK_COPY : SAMPLE_COPY),
    initialTab: 'gallery',
  });
};
