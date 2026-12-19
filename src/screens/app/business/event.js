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
  hasEnded,
  isMissing,
  mapEvent,
} from '../../../state/api/content';
import { imageSource, mapGalleryPhoto, numericId } from '../../../state/reads/shape';
import PhotoViewer from '../../../components/photoViewer';
import { EmotionMarks } from '../services/parts';
import LoadState, { loadProps } from '../../../components/loadState';
import { useGoing } from '../../../state/api/useActions';
import { InviteIcon, JoinIcon, MoreIcon } from '../home/icons';
import { MediaOverlays } from '../home';
import homeStyles from '../home/styles';
import { ClockIcon, PhoneIcon, PinIcon, WebIcon } from './icons';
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
    const photos = (gallery || []).map(mapGalleryPhoto).filter(Boolean);
    const count = event.goingCount ?? going;
    // The end: its time alone when it falls on the start's day.
    const sameDay = event.end && formatDay(event.end, lang) === formatDay(event.start, lang);
    return {
      id: `event-${event.id}`,
      apiId: event.id,
      placeId: event.placeId,
      placeName: event.place?.name || '',
      type: 'event',
      author: event.name,
      logo: event.place?.logo || event.place?.image || null,
      media: event.image || (photos[0] ? imageSource(photos[0]) : null),
      photos,
      date: formatDay(event.start, lang),
      time: formatTime(event.start),
      endsOn: !event.end
        ? ''
        : sameDay
          ? formatTime(event.end)
          : `${formatDay(event.end, lang)}, ${formatTime(event.end)}`,
      countdown: countdown(event.start, lang),
      ended: hasEnded(event),
      emotions: event.emotionIds,
      category: event.category,
      details: event.description || event.about,
      location: [event.address, event.city].filter(Boolean).join(', '),
      latitude: event.latitude,
      longitude: event.longitude,
      phone: event.phone,
      website: event.place?.website,
      price: formatPrice(event.price),
      count: count == null ? '' : String(count),
      reactors: [],
    };
  }, [detail.currentData, gallery, going, lang]);
  const missing =
    (detail.isSuccess && isMissing(detail.currentData)) || detail.error?.status === 404;
  return { post, detail, missing };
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
          // A 404 is an answer ("not found"), not a failure to retry.
          error={loadProps(remote.detail).error && !remote.missing}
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
  // The text shows in full first, to count its lines; past six it is cut,
  // with "more" to open it.
  const [lines, setLines] = useState(0);
  const cut = lines > 6;
  const [inviting, setInviting] = useState(false);
  const [photo, setPhoto] = useState(null);
  const reactors = post.reactors || [];
  const going = useGoing(sample ? null : post.apiId ?? null);
  // An ended event can't be joined; someone already going can still leave.
  const closed = !sample && post.ended && !going.on;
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
    post.category ? { key: 'category', icon: null, text: t(post.category) } : null,
    post.endsOn ? { key: 'end', icon: <ClockIcon />, text: `${t('Ավարտ')} · ${post.endsOn}` } : null,
    post.location
      ? {
          key: 'location',
          icon: <PinIcon />,
          text: t(post.location),
          bold: true,
          onPress: () =>
            navigation.navigate(ROUT_NAMES.MAP, {
              address: post.location,
              latitude: post.latitude,
              longitude: post.longitude,
            }),
        }
      : null,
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
          {/* The emotions open "Who reacted" for a server event. */}
          <TouchableOpacity
            testID="event-emotions"
            activeOpacity={0.7}
            disabled={sample || post.apiId == null}
            onPress={() =>
              navigation.navigate(ROUT_NAMES.REACTORS, { entityId: post.apiId, entityType: 'event' })
            }
          >
            <EmotionMarks
              ids={sample ? undefined : post.emotions || []}
              size={24}
              style={styles.eventEmotions}
            />
          </TouchableOpacity>
          <View style={styles.eventActionsRight}>
            <TouchableOpacity
              activeOpacity={0.7}
              delayPressIn={0}
              hitSlop={HIT_SLOP}
              onPress={sample || post.apiId == null || post.ended ? share : () => setInviting(true)}
              accessibilityRole="button"
              accessibilityLabel={t('Հրավիրել ընկերներին')}
            >
              <InviteIcon />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.countChip, going.on && styles.countChipActive]}
              activeOpacity={0.8}
              disabled={sample || closed}
              onPress={going.toggle}
              accessibilityRole="button"
              accessibilityState={{ selected: going.on, disabled: sample || closed }}
            >
              <JoinIcon dark />
              <Text style={styles.countLabel}>
                {t(closed ? 'Ավարտված է' : post.actionLabel || 'Միանում եմ')}
              </Text>
              <View style={styles.countDivider} />
              <Text style={styles.countValue}>{sample ? post.count || '2640' : post.count}</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.eventBody}>
          {description ? (
            <View>
              <Text
                style={homeStyles.description}
                numberOfLines={cut && !open ? 6 : undefined}
                onTextLayout={event => {
                  if (!lines) setLines(event.nativeEvent.lines.length);
                }}
              >
                {t(description)}
              </Text>
              {cut ? (
                <TouchableOpacity onPress={() => setOpen(value => !value)}>
                  <Text style={styles.more}>{open ? t('փակել') : t('ավելին')}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
          {rows.map(row => (
            <TouchableOpacity
              key={row.key}
              testID={`event-row-${row.key}`}
              style={styles.eventInfoRow}
              disabled={!row.onPress}
              onPress={row.onPress}
              activeOpacity={0.7}
            >
              <View style={styles.eventInfoIcon}>{row.icon}</View>
              <Text style={[styles.eventInfoText, row.bold && styles.eventInfoTextBold]}>
                {row.text}
              </Text>
            </TouchableOpacity>
          ))}
          {post.price ? <Text style={styles.price}>{post.price}</Text> : null}
        </View>
        {post.photos?.length > 1 ? (
          <View style={styles.gallery}>
            {post.photos.map((item, index) => (
              <TouchableOpacity
                key={item.id || index}
                style={styles.galleryItem}
                activeOpacity={0.85}
                onPress={() => setPhoto(index)}
                accessibilityRole="imagebutton"
              >
                <Image source={imageSource(item)} style={styles.galleryImage} fadeDuration={0} />
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </ScrollView>
      {post.photos?.length > 1 ? (
        <PhotoViewer photos={post.photos} index={photo} onClose={() => setPhoto(null)} />
      ) : null}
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
