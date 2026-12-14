import React, { useMemo, useState } from 'react';
import { Image, ScrollView, Share, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute } from '@react-navigation/native';
import { normalize } from '../../../assets/deviceInfo/normalize';
import MIcon from '../../../components/svgs';
import { ICON_NAMES } from '../../../components/svgs/icon_names';
import { useLanguage, useT } from '../../../locales/useT';
import {
  useGetEventGalleryQuery,
  useGetEventGoingsInfiniteQuery,
  useGetEventQuery,
} from '../../../state/api';
import {
  countdown,
  formatDay,
  formatPrice,
  formatTime,
  isMissing,
  mapEvent,
} from '../../../state/api/content';
import { mapGalleryPhoto, numericId } from '../../../state/reads/shape';
import LoadState, { loadProps } from '../../../components/loadState';
import { useGoing } from '../../../state/api/useActions';
import {
  FireIcon,
  HeartFillIcon,
  InviteIcon,
  JoinIcon,
  LeafIcon,
  MoreIcon,
} from '../home/icons';
import { MediaOverlays } from '../home';
import homeStyles from '../home/styles';
import { PhoneIcon, PinIcon, WebIcon } from './icons';
import styles from './styles';
import InviteSheet from './inviteSheet';
import { ROUT_NAMES } from '../../../constants/rout';

const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

// An event from the server, as the card fields this screen shows. The number
// going comes from /events/{id}/goings (its paged envelope is known) when the
// detail reply has no count.
const useEventPost = eventId => {
  const lang = useLanguage();
  const detail = useGetEventQuery(eventId, { skip: !eventId });
  const { data: gallery } = useGetEventGalleryQuery(eventId, { skip: !eventId });
  const goings = useGetEventGoingsInfiniteQuery({ eventId }, { skip: !eventId });
  const going = goings.data?.pages?.[0]?.meta?.total;
  const post = useMemo(() => {
    const event = mapEvent(detail.currentData, lang);
    if (!event) return null;
    const firstPhoto = (gallery || []).map(mapGalleryPhoto).find(Boolean);
    const count = event.goingCount ?? going;
    return {
      id: `event-${event.id}`,
      apiId: event.id,
      placeId: event.placeId,
      placeName: event.place?.name || '',
      type: 'event',
      author: event.name,
      logo: event.place?.logo || null,
      media: event.image || firstPhoto || null,
      date: formatDay(event.start, lang),
      time: formatTime(event.start),
      countdown: countdown(event.start, lang),
      details: event.description || event.about,
      location: event.address,
      phone: event.phone,
      website: event.place?.website,
      price: formatPrice(event.price),
      count: count == null ? '' : String(count),
      reactors: [],
    };
  }, [detail.currentData, gallery, going, lang]);
  return { post, detail, missing: detail.isSuccess && isMissing(detail.currentData) };
};

// Opened with { id } for a server event, or with { post } (a whole sample
// card) from the sample feed in mock mode.
const EventDetailsScreen = ({ navigation }) => {
  const params = useRoute().params || {};
  const eventId = numericId(params.id);
  const remote = useEventPost(eventId);
  if (!eventId) return <EventView navigation={navigation} post={params.post || {}} sample />;
  if (!remote.post) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={[styles.headerSide, styles.headerLeft]}
            delayPressIn={0}
            onPress={() => navigation.goBack()}
          >
            <MIcon name={ICON_NAMES.ARROWS.BACK} width={normalize(24)} height={normalize(24)} />
          </TouchableOpacity>
        </View>
        <LoadState
          {...loadProps(remote.detail)}
          emptyTitle={remote.missing ? 'Չի գտնվել' : undefined}
          style={styles.tabState}
        />
      </SafeAreaView>
    );
  }
  return <EventView navigation={navigation} post={remote.post} />;
};

const EventView = ({ navigation, post, sample }) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  const reactors = post.reactors || [];
  const going = useGoing(sample ? null : post.apiId ?? null);
  const description = sample
    ? post.details ||
      'Scorpions-ը գալիս է Երևան: Լեգենդար Scorpions ռոք խումբը պատրաստվում է ներկայացնել իր հայտնի հիթերը կենդանի կատարմամբ:'
    : post.details;
  const share = () => {
    Share.share({
      message: [post.author, description, post.date, post.time, post.location, post.price]
        .filter(Boolean)
        .join('\n'),
    }).catch(() => {});
  };

  const rows = [
    post.location ? { key: 'location', icon: <PinIcon />, text: t(post.location), bold: true } : null,
    post.phone ? { key: 'phone', icon: <PhoneIcon />, text: post.phone } : null,
    post.website ? { key: 'website', icon: <WebIcon />, text: post.website, bold: true } : null,
  ].filter(Boolean);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          style={[styles.headerSide, styles.headerLeft]}
          delayPressIn={0}
          onPress={() => navigation.goBack()}
        >
          <MIcon name={ICON_NAMES.ARROWS.BACK} width={normalize(24)} height={normalize(24)} />
        </TouchableOpacity>
        {/* As in Figma, the title opens the place that runs the event. */}
        <TouchableOpacity
          style={styles.eventHeaderTitle}
          activeOpacity={0.8}
          disabled={post.placeId == null}
          onPress={() =>
            navigation.navigate(ROUT_NAMES.BUSINESS, { id: post.placeId, name: post.placeName })
          }
          accessibilityRole={post.placeId == null ? undefined : 'link'}
        >
          {post.logo ? <Image source={post.logo} style={styles.eventHeaderLogo} /> : null}
          <Text style={styles.headerTitle}>{t(post.author || (sample ? 'Scorpions' : ''))}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.headerSide, styles.headerRight]} onPress={share}>
          <MoreIcon />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={homeStyles.media}>
          {post.media ? (
            <Image source={post.media} style={homeStyles.mediaFill} resizeMode="cover" />
          ) : null}
          <MediaOverlays item={{ ...post, type: 'event', reactors }} showPills={Boolean(post.date)} />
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
              hitSlop={HIT_SLOP}
              onPress={sample || post.apiId == null ? share : () => setInviting(true)}
              accessibilityRole="button"
              accessibilityLabel={t('Հրավիրել ընկերներին')}
            >
              <InviteIcon />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.countChip, going.on && styles.countChipActive]}
              activeOpacity={0.8}
              disabled={sample}
              onPress={going.toggle}
              accessibilityRole="button"
              accessibilityState={{ selected: going.on, disabled: sample }}
            >
              <JoinIcon dark />
              <Text style={styles.countLabel}>{t(post.actionLabel || 'Միանում եմ')}</Text>
              <View style={styles.countDivider} />
              <Text style={styles.countValue}>{sample ? post.count || '2640' : post.count}</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.eventBody}>
          {description ? (
            <View>
              <Text style={homeStyles.description} numberOfLines={open ? undefined : 6}>
                {t(description)}
              </Text>
              <TouchableOpacity onPress={() => setOpen(value => !value)}>
                <Text style={styles.more}>{open ? t('փակել') : t('more')}</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {rows.map(row => (
            <View key={row.key} style={styles.eventInfoRow}>
              <View style={styles.eventInfoIcon}>{row.icon}</View>
              <Text style={[styles.eventInfoText, row.bold && styles.eventInfoTextBold]}>
                {row.text}
              </Text>
            </View>
          ))}
          {post.price ? <Text style={styles.price}>{post.price}</Text> : null}
        </View>
      </ScrollView>
      {post.apiId != null && !sample ? (
        <InviteSheet
          visible={inviting}
          eventId={post.apiId}
          onClose={() => setInviting(false)}
          onShare={share}
        />
      ) : null}
    </SafeAreaView>
  );
};

export default EventDetailsScreen;
