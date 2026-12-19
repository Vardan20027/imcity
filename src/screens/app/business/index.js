import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute } from '@react-navigation/native';
import { ROUT_NAMES } from '../../../constants/rout';
import styles from './styles';
import MIcon from '../../../components/svgs';
import { ICON_NAMES } from '../../../components/svgs/icon_names';
import {
  FavoriteIcon,
  FireIcon,
  HeartFillIcon,
  InviteIcon,
  JoinIcon,
  LeafIcon,
  MoreIcon,
  PeopleIcon,
  PlayIcon,
} from '../home/icons';
import {
  TabSparkIcon,
  TabStoreIcon,
  TabCalendarIcon,
  TabBulletsIcon,
  SparkleIcon,
  ChatIcon,
  HeartOutlineIcon,
  PinIcon,
  PhoneIcon,
  WebIcon,
  ClockIcon,
  WarnIcon,
  EyeIcon,
  CommentIcon,
} from './icons';
import { normalize } from '../../../assets/deviceInfo/normalize';
import {
  useGetEmotionCountsQuery,
  useGetCategoriesQuery,
  useGetEmotionsQuery,
  useGetPlaceQuery,
} from '../../../state/api';
import { countsByIcon, isMissing, mapPlace, todayBreaks, todayHours } from '../../../state/api/content';
import { nearEnd } from '../../../state/api/paging';
import { imageSource, numericId } from '../../../state/reads/shape';
import LoadState, { loadProps } from '../../../components/loadState';
import { useFollow } from '../../../state/api/useActions';
import { useLanguage, useT } from '../../../locales/useT';
import {
  PlaceEvents,
  PlaceGallery,
  PlaceInfo,
  PlaceList,
  usePlaceEvents,
  usePlaceItems,
} from './tabs';
import HeroGlow from '../../../components/heroGlow';
import { EmotionSheet } from '../profile/parts';
import { EMOTIONS } from '../../../constants/emotions/data';
import { SparkleIcon as SparkleMark } from '../profile/icons';

const TABS = [
  { id: 'gallery', Icon: TabSparkIcon },
  { id: 'info', Icon: TabStoreIcon },
  { id: 'event', Icon: TabCalendarIcon },
  { id: 'list', Icon: TabBulletsIcon },
];

const GALLERY = [
  { image: require('../../../assets/images/home/concert.png'), avatar: require('../../../assets/images/home/avatar-1.png') },
  { image: require('../../../assets/images/home/hotel.png'), avatar: require('../../../assets/images/home/avatar-2.png') },
  { image: require('../../../assets/images/home/memory.png'), avatar: require('../../../assets/images/home/avatar-3.png') },
  { image: require('../../../assets/images/home/attraction.png'), avatar: require('../../../assets/images/home/avatar-4.png') },
  { image: require('../../../assets/images/home/hotel.png'), avatar: require('../../../assets/images/home/avatar-5.png') },
  { image: require('../../../assets/images/home/concert.png') },
  { image: require('../../../assets/images/home/memory.png'), avatar: require('../../../assets/images/home/avatar-ani.png') },
  { image: require('../../../assets/images/home/attraction.png') },
  { image: require('../../../assets/images/home/hotel.png') },
];

const BUNGALOWS = [
  require('../../../assets/images/home/attraction.png'),
  require('../../../assets/images/home/hotel.png'),
  require('../../../assets/images/home/memory.png'),
  require('../../../assets/images/home/attraction.png'),
  require('../../../assets/images/home/hotel.png'),
  require('../../../assets/images/home/concert.png'),
];

const REACTORS = [
  { id: '1', image: require('../../../assets/images/home/avatar-5.png'), left: 0, top: 28 },
  { id: '2', image: require('../../../assets/images/home/avatar-1.png'), left: 32, top: 0 },
  { id: '3', image: require('../../../assets/images/home/avatar-3.png'), left: 50, top: 40 },
];

const LISTINGS = [
  {
    id: 'lux',
    title: 'LUX',
    image: require('../../../assets/images/home/memory.png'),
    description:
      'Նախատեսված է երկուսի համար, ունի էլեկտրական WIFI, սառնարան, 120 սմ լայնությամբ երկտեղանոց մահճակալ և պատշգամբ',
    price: '48 $',
    views: '15,862',
    comments: '27',
  },
];

const DEFAULTS = {
  name: 'Արմենիա հյուրանոց',
  handle: '@armenia hotel',
  logo: require('../../../assets/images/home/hotel-logo.png'),
  coins: '2,500',
  weekly: [0.35, 0.6, 0.3, 0.75, 0.45, 0.65, 0.35],
  caption: 'Էներգիաներով լիցքավորված',
  description:
    'Բացահայտեք բարձրակարգ խոհանոցը մեզ հետ: Վայելեք յուրահատուկ համեր և հարմարավետ միջավայր',
  location: 'Event Hub',
  phone: '+37477543321',
  website: 'www.armenia.hotel',
  hours: '09:00 - 23:00',
};

const pick = (params, key, fallback) =>
  Object.prototype.hasOwnProperty.call(params, key) ? params[key] : fallback;

// A place from the server: its page shows only the server's data. Without an
// id (the sample feed, in mock mode) it shows the design's sample content.
const BusinessScreen = ({ navigation }) => {
  const route = useRoute();
  const placeId = numericId(route.params?.id);
  return placeId ? (
    <PlaceScreen navigation={navigation} placeId={placeId} params={route.params} />
  ) : (
    <SampleBusinessScreen navigation={navigation} />
  );
};

const Header = ({ navigation, title, handle, onShare }) => (
  <View style={styles.header}>
    <TouchableOpacity
      style={[styles.headerSide, styles.headerLeft]}
      delayPressIn={0}
      onPress={() => navigation.goBack()}
    >
      <MIcon name={ICON_NAMES.ARROWS.BACK} width={normalize(24)} height={normalize(24)} />
    </TouchableOpacity>
    <View style={styles.headerTitles}>
      <Text style={styles.headerTitle}>{title}</Text>
      {handle ? <Text style={styles.headerHandle}>{handle}</Text> : null}
    </View>
    <TouchableOpacity style={[styles.headerSide, styles.headerRight]} onPress={onShare}>
      <MoreIcon />
    </TouchableOpacity>
  </View>
);

const Tabs = ({ tab, onChange }) => (
  <View style={styles.tabs}>
    {TABS.map(item => (
      <TouchableOpacity
        key={item.id}
        delayPressIn={0}
        style={styles.tabBtn}
        onPress={() => onChange(item.id)}
      >
        <item.Icon active={tab === item.id} />
        {tab === item.id ? <View style={styles.tabLine} /> : null}
      </TouchableOpacity>
    ))}
  </View>
);

const PlaceScreen = ({ navigation, placeId, params }) => {
  const t = useT();
  const lang = useLanguage();
  const [tab, setTab] = useState(params.initialTab || 'gallery');
  const detail = useGetPlaceQuery(placeId);
  const place = useMemo(() => mapPlace(detail.currentData, lang), [detail.currentData, lang]);
  const missing =
    (detail.isSuccess && isMissing(detail.currentData)) || detail.error?.status === 404;
  const { data: emotions } = useGetEmotionsQuery();
  // Place detail sends category_id only; the name comes from /categories.
  const { data: categories } = useGetCategoriesQuery();
  const categoryName = useMemo(() => {
    // By id (owner copy) or by the slug the list card passed.
    const slug = place?.subCategorySlug || place?.categorySlug || params.categorySlug;
    const list = categories || [];
    const subs = list.flatMap(item => item.subCategories);
    const byId =
      (place?.subCategoryId != null && subs.find(item => item.id === place.subCategoryId)) ||
      list.find(item => item.id === place?.categoryId);
    const found = byId || (slug ? [...subs, ...list].find(item => item.slug === slug) : null);
    return found?.name || place?.category || '';
  }, [categories, place, params.categorySlug]);
  const { data: counts } = useGetEmotionCountsQuery({ entityId: placeId, entityType: 'place' });
  const totals = countsByIcon(counts, emotions);
  // Today's hours, with the lunch break (if any) on a second line.
  const breaks = todayBreaks(place?.workingTimes);
  const hoursText = [
    t(todayHours(place?.workingTimes)),
    breaks ? `${t('Ընդմիջում')} ${breaks}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  const [breakdown, setBreakdown] = useState(false);
  // Each server emotion with its count, for the breakdown sheet. The app's
  // icons are matched by position, as on the share-emotions screen.
  const bars = (emotions || []).map((item, index) => ({
    ...EMOTIONS[index % EMOTIONS.length],
    id: item.id,
    value: Number(counts?.[item.id]) || 0,
  }));
  const follow = useFollow('place', placeId);
  // Loaded once their tab is first opened, then kept.
  const [opened, setOpened] = useState(() => new Set([tab]));
  const events = usePlaceEvents(placeId, opened.has('event'));
  const items = usePlaceItems(placeId, opened.has('list'));
  const changeTab = next => {
    setTab(next);
    setOpened(current => (current.has(next) ? current : new Set(current).add(next)));
  };
  const onScroll = event => {
    if (!nearEnd(event)) return;
    if (tab === 'event') events.loadMore();
    if (tab === 'list') items.loadMore();
  };
  // The name from the list card shows while the page loads.
  const name = place?.name || params.name || '';
  const share = () =>
    Share.share({ message: [name, place?.website].filter(Boolean).join('\n') }).catch(() => {});

  if (!place) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <Header navigation={navigation} title={name} onShare={share} />
        <LoadState
          {...loadProps(detail)}
          // A 404 is an answer ("not found"), not a failure to retry.
          error={loadProps(detail).error && !missing}
          emptyTitle={missing ? 'Չի գտնվել' : undefined}
          style={styles.tabState}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Header navigation={navigation} title={name} handle={t(categoryName)} onShare={share} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        scrollEventThrottle={200}
        onScroll={onScroll}
      >
        <View style={styles.hero}>
          <View style={styles.heroStage}>
            <HeroGlow />
            {/* No score or weekly activity on the server: the coin pill and
                the weekly card stay out (backend question 4). */}
            <TouchableOpacity
              style={styles.heartBtn}
              activeOpacity={0.8}
              onPress={follow.toggle}
              accessibilityRole="button"
              accessibilityState={{ selected: follow.on }}
            >
              {follow.on ? <HeartFillIcon /> : <HeartOutlineIcon />}
            </TouchableOpacity>
            <View style={styles.logoWrap}>
              {place.logo ? (
                <Image source={place.logo} style={styles.logo} />
              ) : (
                <View style={[styles.logo, styles.logoEmpty]} />
              )}
            </View>
            <View style={styles.chatBtn}>
              <ChatIcon dark />
            </View>
          </View>
        </View>

        {/* As in Figma, the totals open the count for each emotion. */}
        <TouchableOpacity
          style={styles.stats}
          activeOpacity={0.8}
          onPress={() => setBreakdown(true)}
          accessibilityRole="button"
          testID="place-emotion-totals"
        >
          <View style={styles.stat}>
            <FireIcon />
            <Text style={styles.statValue}>{totals.flame ?? 0}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <LeafIcon />
            <Text style={styles.statValue}>{totals.leaf ?? 0}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <HeartFillIcon />
            <Text style={styles.statValue}>{totals.heart ?? 0}</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          delayPressIn={0}
          activeOpacity={0.85}
          style={[styles.energyBtn, tab !== 'gallery' ? styles.energyBtnActive : styles.energyBtnIdle]}
          onPress={() =>
            navigation.navigate(ROUT_NAMES.SHARE_EMOTIONS, {
              entityType: 'place',
              entityId: placeId,
              name,
              cover: place.image || place.logo,
              logo: place.logo,
              latitude: place.latitude,
              longitude: place.longitude,
            })
          }
        >
          <SparkleIcon />
          <Text
            style={[
              styles.energyLabel,
              tab !== 'gallery' ? styles.energyLabelActive : styles.energyLabelIdle,
            ]}
          >
            {t('Կիսվել էմոցիաներով')}
          </Text>
        </TouchableOpacity>

        <Tabs tab={tab} onChange={changeTab} />

        {tab === 'gallery' ? <PlaceGallery placeId={placeId} /> : null}
        {tab === 'info' ? <PlaceInfo place={place} hours={hoursText} /> : null}
        {tab === 'event' ? <PlaceEvents placeId={placeId} list={events} /> : null}
        {tab === 'list' ? <PlaceList placeId={placeId} list={items} /> : null}
      </ScrollView>
      <EmotionSheet
        visible={breakdown}
        emotions={bars}
        onClose={() => setBreakdown(false)}
        onSeeAll={
          placeId
            ? () => {
                setBreakdown(false);
                navigation.navigate(ROUT_NAMES.REACTORS, { entityId: placeId, entityType: 'place' });
              }
            : undefined
        }
      />
    </SafeAreaView>
  );
};

const SampleBusinessScreen = ({ navigation }) => {
  const t = useT();
  const route = useRoute();
  const params = route.params || {};
  const business = {
    ...DEFAULTS,
    name: pick(params, 'name', DEFAULTS.name) || DEFAULTS.name,
    handle: pick(params, 'handle', DEFAULTS.handle) || DEFAULTS.handle,
    logo: pick(params, 'logo', DEFAULTS.logo),
    description: pick(params, 'description', DEFAULTS.description),
    caption: pick(params, 'caption', DEFAULTS.caption),
    location: pick(params, 'location', DEFAULTS.location),
    phone: pick(params, 'phone', DEFAULTS.phone),
    website: pick(params, 'website', DEFAULTS.website),
    hours: pick(params, 'hours', DEFAULTS.hours),
  };
  const [tab, setTab] = useState(params.initialTab || 'gallery');
  const energiesOn = tab !== 'gallery';
  const shareEvent = () => {
    Share.share({
      message: [
        'Scorpions',
        t('Scorpions-ը գալիս է Երևան: Լեգենդար Scorpions ռոք խումբը պատրաստվում է ներկայացնել իր հայտնի հիթերը կենդանի կատարմամբ:'),
        'Event Hub',
        '35 $',
      ].join('\n'),
    }).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          style={[styles.headerSide, styles.headerLeft]}
          delayPressIn={0}
          onPress={() => navigation.goBack()}
        >
          <MIcon
            name={ICON_NAMES.ARROWS.BACK}
            width={normalize(24)}
            height={normalize(24)}
          />
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle}>{business.name}</Text>
          <Text style={styles.headerHandle}>{business.handle}</Text>
        </View>
        <TouchableOpacity
          style={[styles.headerSide, styles.headerRight]}
          onPress={() =>
            Share.share({ message: [business.name, business.website].filter(Boolean).join('\n') }).catch(() => {})
          }
        >
          <MoreIcon />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.hero}>
          <View style={styles.heroStage}>
            <HeroGlow />
            <View style={styles.coinPill}>
              <SparkleMark />
              <Text style={styles.coinText}>{business.coins}</Text>
            </View>
            <View style={styles.heartBtn}>
              <HeartOutlineIcon />
            </View>
            <View style={styles.logoWrap}>
              {business.logo ? (
                <Image source={business.logo} style={styles.logo} />
              ) : (
                <View style={[styles.logo, styles.logoEmpty]} />
              )}
            </View>
            <View style={styles.chatBtn}>
              <ChatIcon dark />
            </View>
          </View>
          <View style={styles.weeklyCard}>
            <Text style={styles.weeklyLabel}>{t('Շաբաթական ակտիվություն')}</Text>
            <View style={styles.weeklyBars}>
              {business.weekly.map((value, index) => (
                <View
                  key={index}
                  style={[styles.weeklyBar, { height: normalize(4 + value * 8) }]}
                />
              ))}
            </View>
          </View>
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <FireIcon />
            <Text style={styles.statValue}>1500</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <LeafIcon />
            <Text style={styles.statValue}>720</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <HeartFillIcon />
            <Text style={styles.statValue}>500</Text>
          </View>
        </View>

        <TouchableOpacity
          delayPressIn={0}
          activeOpacity={0.85}
          style={[
            styles.energyBtn,
            energiesOn ? styles.energyBtnActive : styles.energyBtnIdle,
          ]}
          onPress={() =>
            navigation.navigate(ROUT_NAMES.SHARE_EMOTIONS, {
              name: business.name,
              cover: business.logo,
            })
          }
        >
          <SparkleIcon />
          <Text
            style={[
              styles.energyLabel,
              energiesOn ? styles.energyLabelActive : styles.energyLabelIdle,
            ]}
          >
            {t('Կիսվել էմոցիաներով')}
          </Text>
        </TouchableOpacity>

        <View style={styles.tabs}>
          {TABS.map(item => (
            <TouchableOpacity
              key={item.id}
              delayPressIn={0}
              style={styles.tabBtn}
              onPress={() => setTab(item.id)}
            >
              <item.Icon active={tab === item.id} />
              {tab === item.id ? <View style={styles.tabLine} /> : null}
            </TouchableOpacity>
          ))}
        </View>

        {tab === 'gallery' ? (
          <View style={styles.gallery}>
            {GALLERY.map((item, index) => (
              <View key={item.id || index} style={styles.galleryItem}>
                <Image source={imageSource(item.image || item)} style={styles.galleryImage} fadeDuration={0} />
                {item.avatar ? (
                  <Image source={item.avatar} style={styles.galleryAvatar} />
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {tab === 'info' ? (
          <>
            <View style={styles.infoFeature}>
              <Image
                source={require('../../../assets/images/home/hotel.png')}
                style={styles.infoFeatureImage}
                resizeMode="cover"
                fadeDuration={0}
              />
              <View style={styles.playCenter} pointerEvents="none">
                <PlayIcon />
              </View>
            </View>
            <View style={styles.infoCopy}>
              <Text style={styles.infoText}>{t(business.description)}</Text>
            </View>
            <View style={styles.infoRows}>
              {[
                business.location ? { key: 'location', icon: <PinIcon />, text: business.location } : null,
                business.phone ? { key: 'phone', icon: <PhoneIcon />, text: business.phone } : null,
                business.website ? { key: 'web', icon: <WebIcon />, text: business.website } : null,
                business.hours ? { key: 'hours', icon: <ClockIcon />, text: business.hours } : null,
              ]
                .filter(Boolean)
                .map(row => (
                  <TouchableOpacity
                    key={row.key}
                    style={styles.infoRow}
                    disabled={row.key !== 'location'}
                    onPress={() => navigation.navigate(ROUT_NAMES.MAP, { address: row.text })}
                  >
                    {row.icon}
                    <Text style={styles.infoRowText}>{row.text}</Text>
                  </TouchableOpacity>
                ))}
            </View>
            <View style={styles.bungalows}>
              {BUNGALOWS.map((image, index) => (
                <View key={index} style={styles.bungalow}>
                  <Image source={image} style={styles.bungalowImage} fadeDuration={0} />
                </View>
              ))}
            </View>
          </>
        ) : null}

        {tab === 'event' ? (
          <>
            <View style={styles.eventHead}>
              <WarnIcon />
              <Text style={styles.eventName}>Scorpions</Text>
            </View>
            <View style={styles.eventMedia}>
              <Image
                source={require('../../../assets/images/home/concert.png')}
                style={styles.eventMediaFill}
                resizeMode="cover"
                fadeDuration={0}
              />
              <View style={styles.pillsRow}>
                <View style={styles.pill}>
                  <Text style={styles.pillText}>Մայիս 25</Text>
                  <Text style={styles.pillText}>19:00</Text>
                </View>
                <View style={styles.pill}>
                  <Text style={styles.pillText}>2 օրից</Text>
                </View>
              </View>
              <View style={styles.likeBtn}>
                <FavoriteIcon />
              </View>
              <View style={styles.playCenter} pointerEvents="none">
                <PlayIcon />
              </View>
              <View style={styles.reactions}>
                {REACTORS.map(r => (
                  <View
                    key={r.id}
                    style={[
                      styles.reactor,
                      { left: normalize(r.left), top: normalize(r.top) },
                    ]}
                  >
                    <Image source={r.image} style={styles.reactorImage} />
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.eventActions}>
              <View style={styles.eventEmotions}>
                <LeafIcon />
                <FireIcon />
                <HeartFillIcon />
              </View>
              <View style={styles.eventActionsRight}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  delayPressIn={0}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  onPress={shareEvent}
                >
                  <PeopleIcon />
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.7}
                  delayPressIn={0}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  onPress={shareEvent}
                >
                  <InviteIcon />
                </TouchableOpacity>
                <View style={styles.countChip}>
                  <JoinIcon dark />
                  <Text style={styles.countLabel}>Միանում եմ</Text>
                  <Text style={styles.countValue}>2640</Text>
                </View>
              </View>
            </View>
            <View style={styles.eventBody}>
              <Text style={styles.infoText}>
                {t('Scorpions-ը գալիս է Երևան: Լեգենդար Scorpions ռոք խումբը պատրաստվում է ներկայացնել իր հայտնի հիթերը կենդանի կատարմամբ:')}
              </Text>
              <View style={styles.infoRow}>
                <PinIcon />
                <Text style={styles.infoRowText}>Event Hub</Text>
              </View>
              <Text style={styles.price}>35 $</Text>
            </View>
          </>
        ) : null}

        {tab === 'list' ? (
          LISTINGS.map(item => (
            <View key={item.id} style={styles.listingCard}>
              <Image
                source={item.image}
                style={styles.listingImage}
                resizeMode="cover"
                fadeDuration={0}
              />
              <Text style={styles.listingTitle}>{item.title}</Text>
              <Text style={styles.listingText}>{item.description}</Text>
              <View style={styles.listingFooter}>
                <Text style={styles.price}>{item.price}</Text>
                <View style={styles.listingMeta}>
                  <View style={styles.listingMetaItem}>
                    <EyeIcon />
                    <Text style={styles.listingMetaText}>{item.views}</Text>
                  </View>
                  <View style={styles.listingMetaItem}>
                    <CommentIcon />
                    <Text style={styles.listingMetaText}>{item.comments}</Text>
                  </View>
                </View>
              </View>
            </View>
          ))
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

export default BusinessScreen;
