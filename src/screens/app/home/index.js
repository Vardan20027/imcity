import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  ScrollView,
  FlatList,
  Image,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { normalize } from '../../../assets/deviceInfo/normalize';
import MIcon from '../../../components/svgs';
import { ICON_NAMES } from '../../../components/svgs/icon_names';
import { EMOTIONS } from '../../../constants/emotions/data';
import { ROUT_NAMES } from '../../../constants/rout';
import {
  emotionParam,
  searchParam,
  useGetEmotionCountsQuery,
  useGetEventsInfiniteQuery,
  useGetPlacesInfiniteQuery,
} from '../../../state/api';
import { USE_MOCKS } from '../../../state/api/mocks';
import { useDebounced, usePagedList } from '../../../state/api/paging';
import { composeFeed, filterFeed, nextList } from '../../../state/api/feed';
import LoadState, { loadProps } from '../../../components/loadState';
import NotificationBell from '../../../components/notificationBell';
import { setCity, useCity, useCityOptions } from '../../../state/city';
import styles from './styles';
import { useProfile } from '../profile/data';
import { useLanguage, useT } from '../../../locales/useT';
import { toggleFavorite, useFavorites } from '../favorites/store';
import { useFollow, useGoing } from '../../../state/api/useActions';
import InviteSheet from '../business/inviteSheet';
import {
  FavoriteIcon,
  HeartFillIcon,
  InviteIcon,
  JoinIcon,
  LandmarkIcon,
  LeafIcon,
  LocationIcon,
  MoreIcon,
  ShareIcon,
} from './icons';
import { EmotionMarks } from '../services/parts';

const CHIP_ICON_BOX = 16;
const CHIP_ICON_NATIVE = {
  [ICON_NAMES.EMOTIONS.CALM]: [19, 19],
  [ICON_NAMES.EMOTIONS.DRIVE]: [12, 18],
  [ICON_NAMES.EMOTIONS.ROMANCE]: [19, 18],
  [ICON_NAMES.EMOTIONS.FUN]: [16, 18],
  [ICON_NAMES.EMOTIONS.DISCOVERY]: [13, 18],
  [ICON_NAMES.EMOTIONS.WORKING]: [17, 15],
  [ICON_NAMES.EMOTIONS.INSPIRATION]: [16, 16],
};

const chipIconSize = icon => {
  const [w, h] = CHIP_ICON_NATIVE[icon] || [16, 16];
  const scale = CHIP_ICON_BOX / Math.max(w, h);
  return {
    width: normalize(w * scale),
    height: normalize(h * scale),
  };
};

const hexToRgba = (hex, alpha) => {
  const n = hex.replace('#', '');
  return `rgba(${parseInt(n.slice(0, 2), 16)},${parseInt(n.slice(2, 4), 16)},${parseInt(
    n.slice(4, 6),
    16,
  )},${alpha})`;
};

const CHIPS = EMOTIONS.map(c => ({
  ...c,
  label: c.title,
  selectedBg: hexToRgba(c.color, 0.15),
  iconSize: chipIconSize(c.icon),
}));

const LIKE_POS = {
  event: { top: normalize(35), right: normalize(40) },
  business: { top: normalize(32), right: normalize(32) },
  memory: { top: normalize(33), right: normalize(40) },
  attraction: { top: normalize(33), right: normalize(35) },
};

const REACTIONS_BOX = {
  event: {
    position: 'absolute',
    right: normalize(16),
    bottom: normalize(16),
    width: normalize(95),
    height: normalize(87),
  },
  business: {
    position: 'absolute',
    right: normalize(16),
    bottom: normalize(16),
    width: normalize(98),
    height: normalize(107),
  },
  memory: {
    position: 'absolute',
    right: normalize(16),
    bottom: normalize(24),
    width: normalize(98),
    height: normalize(107),
  },
  attraction: {
    position: 'absolute',
    right: normalize(16),
    bottom: normalize(24),
    width: normalize(98),
    height: normalize(102),
  },
};

const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

const FEED = [
  {
    id: 'event-1',
    type: 'event',
    emotions: [2, 4],
    author: 'Scorpions',
    logo: require('../../../assets/images/home/scorpions-logo.png'),
    media: require('../../../assets/images/home/concert.png'),
    date: 'Մայիս 25',
    time: '19:00',
    countdown: '2 օրից',
    description:
      'Scorpions-ը գալիս է Երևան: Լեգենդար Scorpions ռոք խումբը պատրաստվում է ...',
    details:
      'Scorpions-ը գալիս է Երևան: Լեգենդար Scorpions ռոք խումբը պատրաստվում է ներկայացնել իր հայտնի հիթերը կենդանի կատարմամբ:',
    location: 'Event Hub',
    locationBold: true,
    phone: '+37477543321',
    website: 'www.armenia.hotel',
    price: '35 $',
    actionLabel: 'Միանում եմ',
    count: '2640',
    reactors: [
      {
        id: 'r1',
        image: require('../../../assets/images/home/avatar-5.png'),
        left: 0,
        top: 30,
      },
      {
        id: 'r2',
        image: require('../../../assets/images/home/avatar-1.png'),
        left: 37,
        top: 0,
        highlighted: true,
        badge: 'hand',
      },
      {
        id: 'r3',
        image: require('../../../assets/images/home/avatar-3.png'),
        left: 55,
        top: 47,
        badge: 'hand',
      },
    ],
  },
  {
    id: 'business-1',
    type: 'business',
    emotions: [1, 3],
    author: 'Armenia hotel',
    logo: require('../../../assets/images/home/hotel-logo.png'),
    media: require('../../../assets/images/home/hotel.png'),
    description:
      'Բացահայտեք բարձրակարգ խոհանոցը մեզ հետ: Վայելեք յուրահատուկ համեր և...',
    details:
      'Բացահայտեք բարձրակարգ խոհանոցը մեզ հետ: Վայելեք յուրահատուկ համեր և հարմարավետ միջավայր',
    location: 'Երևան, Աբովյան 14',
    actionLabel: 'Էմոցիա',
    count: '2640',
    showShare: true,
    reactors: [
      {
        id: 'r1',
        image: require('../../../assets/images/home/avatar-5.png'),
        left: 0,
        top: 47,
      },
      {
        id: 'r2',
        image: require('../../../assets/images/home/avatar-2.png'),
        left: 44,
        top: 0,
        highlighted: true,
        badge: 'heart',
      },
      {
        id: 'r3',
        image: require('../../../assets/images/home/avatar-4.png'),
        left: 58,
        top: 67,
        badge: 'hand',
      },
    ],
  },
  {
    id: 'memory-1',
    type: 'memory',
    emotions: [7],
    author: 'Armenia hotel',
    logo: require('../../../assets/images/home/memory-logo.png'),
    media: require('../../../assets/images/home/memory.png'),
    memoryAuthor: 'Անի Եսայան',
    memoryAvatar: require('../../../assets/images/home/avatar-ani.png'),
    description:
      'Հիանալի տեղ ընկերների հետ ժամանակ անցկացնելու համար․գեղեցիկ տեսար... ',
    details:
      'Հիանալի տեղ ընկերների հետ ժամանակ անցկացնելու համար։ Գեղեցիկ տեսարան և ջերմ մթնոլորտ։',
    location: 'Երևան, Աբովյան 14',
    actionLabel: 'Էմոցիա',
    count: '2640',
    showShare: true,
    reactors: [
      {
        id: 'r1',
        image: require('../../../assets/images/home/avatar-5.png'),
        left: 0,
        top: 47,
      },
      {
        id: 'r2',
        image: require('../../../assets/images/home/avatar-2.png'),
        left: 44,
        top: 0,
        highlighted: true,
        badge: 'heart',
      },
      {
        id: 'r3',
        image: require('../../../assets/images/home/avatar-4.png'),
        left: 58,
        top: 67,
        badge: 'hand',
      },
    ],
  },
  {
    id: 'attraction-1',
    emotions: [5],
    type: 'attraction',
    author: 'Խուստուփ լեռ',
    media: require('../../../assets/images/home/attraction.png'),
    description: 'Խուստուփ-Կատարա լեռնաշղթայի ամենա-բարձր գագաթը...',
    details: 'Խուստուփ-Կատարա լեռնաշղթայի ամենաբարձր գագաթը:',
    actionLabel: 'Էմոցիա',
    count: '2640',
    reactors: [
      {
        id: 'r1',
        image: require('../../../assets/images/home/avatar-5.png'),
        left: 0,
        top: 42,
      },
      {
        id: 'r2',
        image: require('../../../assets/images/home/avatar-2.png'),
        left: 47,
        top: 0,
        highlighted: true,
        badge: 'heart',
      },
      {
        id: 'r3',
        image: require('../../../assets/images/home/avatar-4.png'),
        left: 58,
        top: 62,
        badge: 'hand',
      },
    ],
  },
];

function HomeHeader({ city, onToggleCity, onNotifications }) {
  const t = useT();
  return (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.citySelector}
        activeOpacity={0.8}
        delayPressIn={0}
        onPress={onToggleCity}
      >
        <MIcon
          name={ICON_NAMES.APP_LOGO}
          width={normalize(32)}
          height={normalize(32)}
        />
        <Text style={styles.cityName}>{t(city)}</Text>
        <MIcon
          name={ICON_NAMES.ARROWS.DOWN}
          width={normalize(16)}
          height={normalize(16)}
        />
      </TouchableOpacity>
      <NotificationBell onPress={onNotifications} />
    </View>
  );
}

function HomeSearchBar({ value, onChangeText }) {
  const t = useT();
  return (
    <View style={styles.searchBox}>
      <MIcon
        name={ICON_NAMES.SEARCH}
        width={normalize(20)}
        height={normalize(20)}
        color="#B2B2B2"
      />
      <TextInput
        style={styles.searchInput}
        value={value}
        onChangeText={onChangeText}
        returnKeyType="search"
        // Figma 3796:44042 shows an empty field with the icon only.
        accessibilityLabel={t('Որոնել')}
      />
    </View>
  );
}

const EmotionChip = memo(({ chip, selected, onToggle }) => {
  const t = useT();
  return (
  <Pressable
    onPress={() => onToggle(chip.id)}
    unstable_pressDelay={0}
    style={({ pressed }) => [
      styles.chip,
      selected ? { backgroundColor: chip.selectedBg } : styles.chipIdle,
      pressed && styles.chipPressed,
    ]}
  >
    <View style={styles.chipIcon}>
      <MIcon
        name={chip.icon}
        width={chip.iconSize.width}
        height={chip.iconSize.height}
        color={selected ? chip.color : '#7B7B7B'}
      />
    </View>
    <Text
      style={[
        styles.chipLabel,
        selected ? { color: chip.color } : styles.chipLabelIdle,
      ]}
    >
      {t(chip.label)}
    </Text>
  </Pressable>
  );
});

const Categories = memo(({ selectedIds, onToggle }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    keyboardShouldPersistTaps="handled"
    directionalLockEnabled
    // Its content's height only: a ScrollView grows by default, and with a
    // short feed (empty, or few results) it took half the free space.
    style={styles.chips}
    contentContainerStyle={styles.chipsContent}
  >
    {CHIPS.map(chip => (
      <EmotionChip
        key={chip.id}
        chip={chip}
        selected={selectedIds.has(chip.id)}
        onToggle={onToggle}
      />
    ))}
  </ScrollView>
));

const ReactorBadge = ({ type }) => (
  <View style={styles.reactorBadge}>
    {type === 'heart' ? (
      <HeartFillIcon width={normalize(11)} height={normalize(10)} />
    ) : (
      <JoinIcon width={normalize(13)} height={normalize(13)} />
    )}
  </View>
);

const Reactions = ({ reactors }) => (
  <View style={styles.reactions} pointerEvents="none">
    {reactors.map(r => (
      <View
        key={r.id}
        style={[
          styles.reactorWrap,
          {
            left: normalize(r.left),
            top: normalize(r.top),
          },
        ]}
      >
        <View style={[styles.reactor, r.highlighted && styles.reactorHighlight]}>
          <Image source={r.image} style={styles.reactorImage} />
        </View>
        {r.badge ? <ReactorBadge type={r.badge} /> : null}
      </View>
    ))}
  </View>
);

// A server card's entity for the follow toggle; sample cards have none.
const entityOf = item =>
  item.apiId == null ? {} : { type: item.type === 'event' ? 'event' : 'place', id: item.apiId };

export function MediaOverlays({ item, showPills }) {
  const t = useT();
  const favorites = useFavorites();
  const entity = entityOf(item);
  // Server cards follow on the server; sample cards keep the device list.
  const follow = useFollow(entity.type, entity.id ?? null);
  const liked = entity.id != null ? follow.on : favorites.some(row => row.id === item.id);
  const onHeart = entity.id != null ? follow.toggle : () => toggleFavorite(item);

  return (
    <>
      {showPills && (item.date || item.countdown) ? (
        <View style={styles.pillsRow}>
          {item.date ? (
            <View style={styles.pill}>
              <Text style={styles.pillText}>{t(item.date)}</Text>
              {item.time ? (
                <>
                  <View style={styles.pillDivider} />
                  <Text style={styles.pillText}>{item.time}</Text>
                </>
              ) : null}
            </View>
          ) : null}
          {item.countdown ? (
            <View style={styles.pill}>
              <Text style={styles.pillText}>{t(item.countdown)}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <TouchableOpacity
        style={[styles.likeBtn, LIKE_POS[item.type]]}
        activeOpacity={0.8}
        delayPressIn={0}
        onPress={onHeart}
        accessibilityRole="button"
        accessibilityState={{ selected: liked }}
      >
        {liked ? <HeartFillIcon /> : <FavoriteIcon />}
      </TouchableOpacity>

      {/* No play or volume buttons: the server sends photos only, no video. */}
      {item.reactors?.length ? (
        <View style={REACTIONS_BOX[item.type]} pointerEvents="none">
          <Reactions reactors={item.reactors} />
        </View>
      ) : null}
    </>
  );
}

const CountChip = ({ variant, label, count, onPress, active }) => {
  const t = useT();
  const isJoin = variant === 'join';
  const Box = onPress ? TouchableOpacity : View;
  return (
    <Box
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={onPress ? { selected: Boolean(active) } : undefined}
      style={[
        styles.countChip,
        isJoin ? styles.countChipJoin : styles.countChipEmotion,
        active && styles.countChipActive,
      ]}
    >
      <View style={styles.countChipInner}>
        <View style={styles.countChipLeft}>
          {isJoin ? (
            <JoinIcon dark />
          ) : (
            <LeafIcon width={normalize(16)} height={normalize(16)} />
          )}
          <Text
            style={[
              styles.countChipLabel,
              !isJoin && styles.countChipLabelEmotion,
            ]}
          >
            {t(label)}
          </Text>
          {count !== '' && count != null ? <View style={styles.countChipDivider} /> : null}
        </View>
        <Text
          style={[
            styles.countChipValue,
            !isJoin && styles.countChipValueEmotion,
          ]}
        >
          {count}
        </Text>
      </View>
    </Box>
  );
};

const sharePost = item => {
  Share.share({
    message: [item.author, item.details || item.description, item.location, item.price]
      .filter(Boolean)
      .join('\n'),
  }).catch(() => {});
};

// A server place's emotion total for its card (all emotions together).
// Events show the number going instead.
const useCardCount = item => {
  const skip = !item.apiId || item.type === 'event';
  const { data } = useGetEmotionCountsQuery(
    { entityId: item.apiId, entityType: 'place' },
    { skip },
  );
  if (!item.apiId || item.type === 'event') return item.count;
  if (!data) return '';
  return String(Object.values(data).reduce((sum, value) => sum + value, 0));
};

export const ActionsRow = ({ item }) => {
  const t = useT();
  const isEvent = item.type === 'event';
  const count = useCardCount(item);
  // Joining a server event; sample cards have no id and skip it.
  const going = useGoing(isEvent ? item.apiId ?? null : null);
  const [inviting, setInviting] = useState(false);
  const share = () => sharePost(item);
  // As in Figma, the invite icon opens the friend picker. Sample cards have
  // no server event to invite to, so they keep the share sheet.
  const canInvite = isEvent && item.apiId != null && !item.ended;
  // An ended event can't be joined; someone already going can still leave.
  const closed = isEvent && item.ended && !going.on;
  return (
    <View style={styles.actionsRow}>
      <EmotionMarks
        ids={item.apiId != null ? item.emotions || [] : undefined}
        size={24}
        style={styles.emotionIcons}
      />
      <View
        style={[styles.actionsRight, !isEvent && styles.actionsRightShare]}
      >
        {isEvent ? (
          <TouchableOpacity
            activeOpacity={0.7}
            delayPressIn={0}
            hitSlop={HIT_SLOP}
            onPress={canInvite ? () => setInviting(true) : share}
            accessibilityRole="button"
            accessibilityLabel={t('Հրավիրել ընկերներին')}
          >
            <InviteIcon />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            activeOpacity={0.7}
            delayPressIn={0}
            hitSlop={HIT_SLOP}
            onPress={share}
          >
            <ShareIcon />
          </TouchableOpacity>
        )}
        <CountChip
          variant={isEvent ? 'join' : 'emotion'}
          label={closed ? 'Ավարտված է' : item.actionLabel}
          count={count}
          onPress={isEvent && item.apiId != null && !closed ? going.toggle : undefined}
          active={going.on}
        />
      </View>
      {canInvite ? (
        <InviteSheet
          visible={inviting}
          eventId={item.apiId}
          onClose={() => setInviting(false)}
          onShare={share}
        />
      ) : null}
    </View>
  );
};

const PostCard = memo(({ item }) => {
  const t = useT();
  const navigation = useNavigation();
  const [open, setOpen] = useState(false);
  const openPoster = () => {
    if (item.apiId) {
      if (item.type === 'event') {
        navigation.navigate(ROUT_NAMES.EVENT, { id: item.apiId });
      } else {
        navigation.navigate(ROUT_NAMES.BUSINESS, {
          id: item.apiId,
          name: item.author,
          categorySlug: item.categorySlug,
          initialTab: 'gallery',
        });
      }
      return;
    }
    if (item.type === 'event') {
      navigation.navigate(ROUT_NAMES.EVENT, { post: item });
      return;
    }
    navigation.navigate(ROUT_NAMES.BUSINESS, {
      name: item.author === 'Armenia hotel' ? 'Արմենիա հյուրանոց' : item.author,
      handle: `@${String(item.author).toLowerCase()}`,
      logo: item.logo,
      description: item.details || item.description,
      location: item.location,
      initialTab: 'gallery',
    });
  };

  return (
  <View style={styles.card}>
    <View style={styles.cardHeader}>
      <View style={styles.authorRow}>
        {item.type === 'attraction' ? (
          <View style={styles.landmarkBadge}>
            <LandmarkIcon />
          </View>
        ) : (
          <TouchableOpacity
            activeOpacity={0.8}
            delayPressIn={0}
            onPress={openPoster}
          >
            {item.logo ? (
              <Image source={item.logo} style={styles.authorAvatar} />
            ) : (
              // List replies carry no logo: the name's first letter instead.
              <View style={[styles.authorAvatar, styles.authorAvatarEmpty]}>
                <Text style={styles.authorInitial}>
                  {String(item.author || '').trim().charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        )}
        {item.type === 'attraction' ? (
          <Text style={styles.authorName}>{t(item.author)}</Text>
        ) : (
          // The name opens the event or place too, not only the avatar.
          <TouchableOpacity activeOpacity={0.8} delayPressIn={0} onPress={openPoster} style={styles.authorNameTap}>
            <Text style={styles.authorName}>{t(item.author)}</Text>
          </TouchableOpacity>
        )}
      </View>
      <TouchableOpacity
        activeOpacity={0.8}
        delayPressIn={0}
        hitSlop={HIT_SLOP}
        onPress={() =>
          Share.share({ message: [item.author, item.description].filter(Boolean).join('\n') }).catch(() => {})
        }
      >
        <MoreIcon />
      </TouchableOpacity>
    </View>

    <TouchableOpacity activeOpacity={0.9} onPress={openPoster} style={styles.media}>
      {item.media ? (
        <Image
          source={item.media}
          style={styles.mediaFill}
          resizeMode="cover"
          fadeDuration={0}
        />
      ) : null}
      <MediaOverlays item={item} showPills={item.type === 'event'} />
    </TouchableOpacity>

    {item.type !== 'attraction' ? <ActionsRow item={item} /> : null}

    <View style={styles.cardBody}>
      {item.type === 'memory' ? (
        <View style={styles.memoryAuthor}>
          <Image source={item.memoryAvatar} style={styles.memoryAuthorAvatar} />
          <Text style={styles.memoryAuthorName}>{item.memoryAuthor}</Text>
        </View>
      ) : null}

      {item.description || item.details ? (
      <View>
        <Text
          numberOfLines={open ? undefined : 2}
          style={[
            styles.description,
            item.type === 'memory' && styles.descriptionMuted,
            item.type === 'attraction' && styles.descriptionTight,
            item.type === 'business' && styles.descriptionTight,
          ]}
        >
          {t(open && item.details ? item.details : item.description)}
        </Text>
        {item.details ? (
          <TouchableOpacity onPress={() => setOpen(value => !value)}>
            <Text style={styles.more}>{open ? t('փակել') : t('ավելին')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      ) : null}

      {item.location ? (
        <TouchableOpacity onPress={() => navigation.navigate(ROUT_NAMES.MAP, { address: item.location })}>
          <View style={styles.locationRow}>
            <LocationIcon />
            <Text
              style={[
                styles.locationText,
                item.locationBold && styles.locationTextBold,
              ]}
            >
              {t(item.location)}
            </Text>
          </View>
          {item.price ? <Text style={styles.price}>{item.price}</Text> : null}
        </TouchableOpacity>
      ) : item.price ? (
        // The event list sends a price but no address.
        <Text style={styles.price}>{item.price}</Text>
      ) : null}
    </View>
  </View>
  );
});

const PostSeparator = () => <View style={styles.postSeparator} />;

const renderPost = ({ item }) => <PostCard item={item} />;

const HomeScreen = ({ navigation }) => {
  const t = useT();
  const user = useProfile();
  // One city for Home and Services (state/city.js); it filters both lists.
  const city = useCity();
  const cityOptions = useCityOptions();
  const [cityOpen, setCityOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState(
    () => new Set((user.emotions || []).map(item => item.id)),
  );
  useEffect(() => {
    if (!user.emotions?.length) return;
    setSelectedIds(current => (current.size ? current : new Set(user.emotions.map(item => item.id))));
  }, [user.emotions]);
  const lang = useLanguage();
  // The feed is the server's events, then its places (there is no feed
  // endpoint). The search, the city and the emotion chips go to the server
  // for both lists.
  const search = searchParam(useDebounced(query));
  const filters = { search, city_id: city.id, emotion_ids: emotionParam(selectedIds) };
  const events = usePagedList(useGetEventsInfiniteQuery, filters, { skip: USE_MOCKS });
  const places = usePagedList(useGetPlacesInfiniteQuery, filters, { skip: USE_MOCKS });
  const loadMore = () =>
    nextList({ search, events }) === 'events' ? events.loadMore() : places.loadMore();
  const remoteFeed = useMemo(
    () => composeFeed({ search, events, places, lang }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events.items, events.hasNextPage, events.isLoading, events.isError, places.items, search, lang],
  );
  const needle = query.trim().toLowerCase();
  const feed = filterFeed(USE_MOCKS ? FEED : remoteFeed, {
    emotionIds: selectedIds,
    needle: USE_MOCKS ? needle : '',
  });
  // An error or the first load shows in place of the feed; an empty answer
  // says there's nothing yet, or no results once something was searched.
  const state = USE_MOCKS
    ? {}
    : {
        loading: loadProps(places).loading || loadProps(events).loading,
        error: loadProps(places).error || loadProps(events).error,
        onRetry: () => {
          places.refetch();
          events.refetch();
        },
      };
  // The chips can filter out every loaded card while more pages exist; the
  // empty list would never reach its end, so ask for the next page here.
  const filteredOut = !USE_MOCKS && remoteFeed.length > 0 && feed.length === 0;
  const morePages = Boolean(events.hasNextPage || places.hasNextPage);
  const fetching = events.isFetching || places.isFetching;
  useEffect(() => {
    if (filteredOut && morePages && !fetching) loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredOut, morePages, fetching]);
  const emptyTitle =
    search || (USE_MOCKS && needle) || city.id != null || selectedIds.size || remoteFeed.length
      ? 'Արդյունք չկա'
      : 'Առայժմ տվյալներ չկան';

  const toggleEmotion = useCallback(id => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const onToggleCity = useCallback(() => {
    setCityOpen(v => !v);
  }, []);

  const onNotifications = useCallback(() => {
    navigation.navigate(ROUT_NAMES.NOTIFICATIONS);
  }, [navigation]);

  const closeCityMenu = useCallback(() => {
    setCityOpen(false);
  }, []);

  const selectCity = useCallback(option => {
    setCity(option);
    setCityOpen(false);
  }, []);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <HomeHeader
        city={city.name}
        onToggleCity={onToggleCity}
        onNotifications={onNotifications}
      />
      <HomeSearchBar value={query} onChangeText={setQuery} />
      <Categories selectedIds={selectedIds} onToggle={toggleEmotion} />
      <FlatList
        data={feed}
        ListEmptyComponent={<LoadState {...state} emptyTitle={emptyTitle} style={styles.feedState} />}
        onEndReached={USE_MOCKS ? undefined : loadMore}
        onEndReachedThreshold={1.5}
        keyExtractor={p => p.id}
        renderItem={renderPost}
        ItemSeparatorComponent={PostSeparator}
        contentContainerStyle={styles.feedContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={5}
        updateCellsBatchingPeriod={50}
      />
      {cityOpen ? (
        <>
          <Pressable
            style={styles.cityMenuBackdrop}
            onPress={closeCityMenu}
          />
          <View style={styles.cityMenu}>
            {cityOptions.map(option => (
              <TouchableOpacity
                key={option.name}
                delayPressIn={0}
                style={[
                  styles.cityOption,
                  option.name === city.name && styles.cityOptionSelected,
                ]}
                onPress={() => selectCity(option)}
              >
                <Text style={styles.cityOptionText}>{t(option.name)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      ) : null}
    </SafeAreaView>
  );
};

export default HomeScreen;
