import React, { useMemo } from 'react';
import { View, Text, Image, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { normalize } from '../../../assets/deviceInfo/normalize';
import {
  FavoriteIcon,
  FireIcon,
  HeartFillIcon,
  JoinIcon,
  LeafIcon,
  LocationIcon,
  PeopleIcon,
} from '../home/icons';
import { ROUT_NAMES } from '../../../constants/rout';
import { useGetMyGoingsQuery } from '../../../state/api';
import { goingEvent } from '../../../state/api/actions';
import { eventCard } from '../../../state/api/feed';
import { useFollow, useGoing } from '../../../state/api/useActions';
import LoadState, { loadProps } from '../../../components/loadState';
import { useLanguage, useT } from '../../../locales/useT';
import { EmptyList, PageHeader } from './parts';
import styles from './styles';

const EventCard = ({ item, onOpen }) => {
  const t = useT();
  const follow = useFollow('event', item.apiId);
  const going = useGoing(item.apiId);
  return (
    <TouchableOpacity style={styles.eventCard} activeOpacity={0.9} onPress={onOpen}>
      <View style={styles.eventHead}>
        <View style={styles.eventAuthor}>
          {item.logo ? <Image source={item.logo} style={styles.eventLogo} /> : null}
          <Text style={styles.eventAuthorName}>{item.author}</Text>
        </View>
      </View>
      <View style={styles.eventMedia}>
        {item.media ? <Image source={item.media} style={styles.eventMediaImage} /> : null}
        {item.date || item.countdown ? (
          <View style={styles.pills}>
            {item.date ? (
              <View style={styles.pill}>
                <Text style={styles.pillLabel}>{item.date}</Text>
                <Text style={styles.pillLabel}>{item.time}</Text>
              </View>
            ) : null}
            {item.countdown ? (
              <View style={styles.pill}>
                <Text style={styles.pillLabel}>{item.countdown}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
        <TouchableOpacity
          style={styles.likeSlot}
          onPress={follow.toggle}
          accessibilityRole="button"
          accessibilityState={{ selected: follow.on }}
        >
          {follow.on ? <HeartFillIcon /> : <FavoriteIcon />}
        </TouchableOpacity>
      </View>
      <View style={styles.eventBody}>
        <View style={styles.eventActions}>
          <View style={styles.emotionRow}>
            <LeafIcon width={normalize(20)} height={normalize(20)} />
            <FireIcon width={normalize(20)} height={normalize(20)} />
            <HeartFillIcon width={normalize(20)} height={normalize(18)} />
          </View>
          <View style={styles.eventRight}>
            <PeopleIcon />
            {/* Tapping leaves the event; it stays listed until the list refetches. */}
            <TouchableOpacity
              style={[styles.joinChip, going.on && styles.joinChipActive]}
              activeOpacity={0.8}
              onPress={going.toggle}
              accessibilityRole="button"
              accessibilityState={{ selected: going.on }}
            >
              <JoinIcon dark width={normalize(14)} height={normalize(14)} />
              <Text style={styles.joinText}>{t('Միանում եմ')}</Text>
              {item.count ? <Text style={styles.joinText}>{item.count}</Text> : null}
            </TouchableOpacity>
          </View>
        </View>
        {item.description ? (
          <Text style={styles.eventDesc} numberOfLines={3}>
            {item.description}
          </Text>
        ) : null}
        {item.location ? (
          <View style={styles.cityRow}>
            <LocationIcon />
            <Text style={styles.eventAuthorName}>{item.location}</Text>
          </View>
        ) : null}
        {item.price ? <Text style={styles.price}>{item.price}</Text> : null}
      </View>
    </TouchableOpacity>
  );
};

// The events the user is going to (GET /events/goings).
const EventsScreen = ({ navigation }) => {
  const lang = useLanguage();
  const goings = useGetMyGoingsQuery();
  const items = useMemo(
    () =>
      (goings.currentData || [])
        .map(row => goingEvent(row, lang))
        .filter(Boolean)
        .map(event => eventCard(event, lang)),
    [goings.currentData, lang],
  );
  const state = loadProps(goings);
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title="Միանում եմ" onBack={() => navigation.goBack()} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {items.length ? (
          items.map(item => (
            <EventCard
              key={item.id}
              item={item}
              onOpen={() => navigation.navigate(ROUT_NAMES.EVENT, { id: item.apiId })}
            />
          ))
        ) : state.loading || state.error ? (
          <LoadState {...state} />
        ) : (
          <EmptyList
            title="Միջոցառումներ դեռ չկան"
            text="Միացեք միջոցառումներին, և դրանք կհայտնվեն այստեղ"
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default EventsScreen;
