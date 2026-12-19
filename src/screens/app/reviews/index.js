import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  ScrollView,
  Share,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PageHeader } from '../profile/parts';
import { useProfile } from '../profile/data';
import { EmotionButton, EmotionMarks, SearchField, ShareButton } from '../services/parts';
import { PinIcon } from '../business/icons';
import LoadState, { loadProps } from '../../../components/loadState';
import { ROUT_NAMES } from '../../../constants/rout';
import { useGetReviewsQuery } from '../../../state/api';
import { useT } from '../../../locales/useT';
import { findReactors, reactors } from './data';
import styles from './styles';

// A person's page, opened over this screen (the same screen as the Profile
// tab's friend page). Who they are to the user isn't known here, so the page
// offers no "add" (relation 'unknown'); the user's own row opens nothing.
const openPerson = (navigation, user, myId) => {
  if (!user || (myId != null && String(user.apiId) === String(myId))) return;
  navigation.navigate(ROUT_NAMES.PERSON, { user, relation: 'unknown' });
};

const Avatar = ({ source, size }) => {
  const box = { width: size, height: size, borderRadius: size / 2 };
  return source ? (
    <Image source={source} style={[styles.avatar, box]} />
  ) : (
    <View style={[styles.avatar, box]} />
  );
};

// "Էմոցիաներ · N մարդ": everyone who left a review on a place or an event.
// Params: { entityId, entityType ('place' | 'event') }.
export const ReactorsScreen = ({ navigation, route }) => {
  const t = useT();
  const me = useProfile();
  const { entityId, entityType = 'place' } = route.params || {};
  const query = useGetReviewsQuery({ entityId, entityType, limit: 100 }, { skip: entityId == null });
  const people = useMemo(() => reactors(query.currentData), [query.currentData]);
  const [search, setSearch] = useState('');
  const shown = findReactors(people, search);

  const title = (
    <View style={styles.titleBlock}>
      <Text style={styles.title}>{t('Էմոցիաներ')}</Text>
      {people.length ? (
        <Text style={styles.subtitle}>{`${people.length} ${t('մարդ')}`}</Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title={title} onBack={() => navigation.goBack()} />
      <SearchField value={search} onChangeText={setSearch} style={styles.search} />
      {shown.length ? (
        <FlatList
          data={shown}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID="reactor-row"
              style={styles.row}
              activeOpacity={0.8}
              disabled={!item.user}
              onPress={() => openPerson(navigation, item.user, me.id)}
            >
              <Avatar source={item.avatar} size={48} />
              <View style={styles.rowText}>
                <Text style={styles.rowName} numberOfLines={1}>
                  {item.name}
                </Text>
                <EmotionMarks ids={item.emotionIds} size={14} />
              </View>
            </TouchableOpacity>
          )}
        />
      ) : (
        <LoadState
          {...loadProps(query)}
          emptyTitle={search.trim() ? 'Արդյունք չկա' : 'Դեռ էմոցիաներ չկան'}
        />
      )}
    </SafeAreaView>
  );
};

// A memory post (Figma "Nkarner details-user"): one review shown as a post.
// Params: { memory (mapReview), place: { name, logo, location } }.
export const MemoryPostScreen = ({ navigation, route }) => {
  const t = useT();
  const me = useProfile();
  const { width } = useWindowDimensions();
  const memory = route.params?.memory || {};
  const place = route.params?.place || {};
  const photos = memory.photos?.length ? memory.photos : [memory.image].filter(Boolean);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState(0);
  const cut = lines > 2;

  const share = () =>
    Share.share({ message: [place.name, memory.text, place.location].filter(Boolean).join('\n') }).catch(
      () => {},
    );

  const header = (
    <View style={styles.postHeader}>
      {place.logo ? <Image source={place.logo} style={styles.postLogo} /> : null}
      <Text style={styles.title} numberOfLines={1}>
        {place.name || t('Հիշողություն')}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title={header} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.postBody}>
        {photos.length ? (
          <View>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={event =>
                setPage(Math.round(event.nativeEvent.contentOffset.x / width))
              }
            >
              {photos.map((photo, index) => (
                <Image
                  key={photo.uri || index}
                  testID="memory-photo"
                  source={photo}
                  style={[styles.photo, { width }]}
                  resizeMode="cover"
                />
              ))}
            </ScrollView>
            {photos.length > 1 ? (
              <View style={styles.dots}>
                {photos.map((photo, index) => (
                  <View key={photo.uri || index} style={[styles.dot, index === page && styles.dotOn]} />
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.actions}>
          <EmotionMarks ids={memory.emotionIds || []} size={22} />
          <View style={styles.actionsRight}>
            <TouchableOpacity testID="memory-share" onPress={share} hitSlop={8}>
              <ShareButton />
            </TouchableOpacity>
            <EmotionButton count={memory.likes ? String(memory.likes) : undefined} />
          </View>
        </View>

        <TouchableOpacity
          style={styles.author}
          activeOpacity={0.8}
          disabled={!memory.user}
          onPress={() => openPerson(navigation, memory.user, me.id)}
        >
          <Avatar source={memory.avatar} size={28} />
          <Text style={styles.authorName}>{memory.name}</Text>
        </TouchableOpacity>

        {memory.text ? (
          <View style={styles.textBlock}>
            <Text
              style={styles.text}
              numberOfLines={cut && !open ? 2 : undefined}
              onTextLayout={event => {
                if (!lines) setLines(event.nativeEvent.lines.length);
              }}
            >
              {memory.text}
            </Text>
            {cut ? (
              <TouchableOpacity onPress={() => setOpen(value => !value)} hitSlop={8}>
                <Text style={styles.more}>{open ? t('փակել') : t('ավելին')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {place.location ? (
          <View style={styles.location}>
            <PinIcon />
            <Text style={styles.locationText}>{t(place.location)}</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};
