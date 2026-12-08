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
import { useApiList } from '../../../state/reads/useList';
import { getPlaces } from '../../../state/reads/operations';
import { nameOf, remoteImage } from '../../../state/reads/shape';
import { ATTRACTIONS, MEMORIES, matchesCategory } from './data';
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
  const [query, setQuery] = useState('');
  const { selectedIds, toggle } = useEmotionFilter();
  const remotePlaces = useApiList(getPlaces);
  const source = useMemo(() => {
    const fromApi = (remotePlaces || [])
      .filter(item => matchesCategory(item, 'attraction', 'տեսարժան'))
      .map(toAttraction)
      .filter(item => item.title);
    return fromApi.length ? fromApi : ATTRACTIONS;
  }, [remotePlaces]);
  const items = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return source;
    return source.filter(item =>
      `${item.title} ${item.description}`.toLowerCase().includes(needle),
    );
  }, [source, query]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title="Տեսարժան վայրեր" onBack={() => navigation.goBack()} />
      <SearchField value={query} onChangeText={setQuery} />
      <EmotionFilters selectedIds={selectedIds} onToggle={toggle} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.attractionList}
        keyboardShouldPersistTaps="handled"
      >
        {items.map(item => (
          <AttractionCard
            key={item.id}
            item={item}
            onPress={() => navigation.navigate('AttractionDetail', { id: item.id })}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

export const AttractionDetailScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const item =
    route.params?.place ||
    ATTRACTIONS.find(a => a.id === route.params?.id) ||
    ATTRACTIONS[0];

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

export const openBusiness = (navigation, item) => {
  navigation.navigate(ROUT_NAMES.BUSINESS, {
    id: item.id,
    name: item.name,
    handle: `@${item.name.toLowerCase()}`,
    logo: item.logo,
    description:
      'Բացահայտեք բարձրակարգ խոհանոցը մեզ հետ: Վայելեք յուրահատուկ համեր և հարմարավետ միջավայր',
    location: 'Երևան, Աբովյան 14',
    initialTab: 'gallery',
  });
};
