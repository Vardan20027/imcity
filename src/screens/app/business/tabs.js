// The place page's tabs for a real place (one with a server id). Each reads
// its own endpoint and shows its own loading, empty and error state; none
// falls back to the sample content in index.js.
import React, { useMemo, useState } from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ROUT_NAMES } from '../../../constants/rout';
import {
  useGetEventsInfiniteQuery,
  useGetPlaceGalleryQuery,
  useGetPlaceItemsInfiniteQuery,
  useGetPlaceSectionsQuery,
} from '../../../state/api';
import { usePagedList } from '../../../state/api/paging';
import {
  countdown,
  formatDay,
  formatPrice,
  formatTime,
  groupItems,
  mapEvent,
  mapItem,
  mapSection,
} from '../../../state/api/content';
import { imageSource, mapGalleryPhoto } from '../../../state/reads/shape';
import LoadState, { loadProps } from '../../../components/loadState';
import { useLanguage, useT } from '../../../locales/useT';
import { ClockIcon, PhoneIcon, PinIcon, WebIcon } from './icons';
import PhotoViewer from '../../../components/photoViewer';
import styles from './styles';

const EMPTY = 'Առայժմ տվյալներ չկան';

export const PlaceGallery = ({ placeId }) => {
  const query = useGetPlaceGalleryQuery(placeId);
  const shots = useMemo(
    () => (query.currentData || []).map(mapGalleryPhoto).filter(Boolean),
    [query.currentData],
  );
  const [open, setOpen] = useState(null);
  if (!shots.length) {
    return <LoadState {...loadProps(query)} emptyTitle={EMPTY} style={styles.tabState} />;
  }
  return (
    <View style={styles.gallery}>
      {shots.map((item, index) => (
        <TouchableOpacity
          key={item.id || index}
          style={styles.galleryItem}
          activeOpacity={0.85}
          onPress={() => setOpen(index)}
          accessibilityRole="imagebutton"
          testID={`gallery-photo-${index}`}
        >
          <Image source={imageSource(item)} style={styles.galleryImage} fadeDuration={0} />
        </TouchableOpacity>
      ))}
      <PhotoViewer photos={shots} index={open} onClose={() => setOpen(null)} />
    </View>
  );
};

export const PlaceInfo = ({ place, hours }) => {
  const t = useT();
  const navigation = useNavigation();
  const text = place.description || place.about;
  const rows = [
    place.address
      ? { key: 'location', icon: <PinIcon />, text: [place.address, place.city].filter(Boolean).join(', ') }
      : null,
    place.phone ? { key: 'phone', icon: <PhoneIcon />, text: place.phone } : null,
    place.website ? { key: 'web', icon: <WebIcon />, text: place.website } : null,
    hours ? { key: 'hours', icon: <ClockIcon />, text: hours } : null,
  ].filter(Boolean);
  if (!place.image && !text && !rows.length) {
    return <LoadState emptyTitle={EMPTY} style={styles.tabState} />;
  }
  return (
    <>
      {place.image ? (
        <View style={styles.infoFeature}>
          <Image source={place.image} style={styles.infoFeatureImage} resizeMode="cover" fadeDuration={0} />
        </View>
      ) : null}
      {text ? (
        <View style={styles.infoCopy}>
          <Text style={styles.infoText}>{text}</Text>
        </View>
      ) : null}
      <View style={styles.infoRows}>
        {rows.map(row => (
          <TouchableOpacity
            key={row.key}
            style={styles.infoRow}
            disabled={row.key !== 'location'}
            onPress={() =>
              navigation.navigate(ROUT_NAMES.MAP, {
                address: row.text,
                latitude: place.latitude,
                longitude: place.longitude,
              })
            }
          >
            {row.icon}
            <Text style={styles.infoRowText}>{t(row.text)}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </>
  );
};

const EventCard = ({ event, lang, onPress }) => {
  const day = formatDay(event.start, lang);
  const time = formatTime(event.start);
  const soon = countdown(event.start, lang);
  const price = formatPrice(event.price);
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
      <View style={styles.eventHead}>
        <Text style={styles.eventName}>{event.name}</Text>
      </View>
      <View style={styles.eventMedia}>
        {event.image ? (
          <Image source={event.image} style={styles.eventMediaFill} resizeMode="cover" fadeDuration={0} />
        ) : null}
        {day || soon ? (
          <View style={styles.pillsRow}>
            {day ? (
              <View style={styles.pill}>
                <Text style={styles.pillText}>{day}</Text>
                {time ? <Text style={styles.pillText}>{time}</Text> : null}
              </View>
            ) : null}
            {soon ? (
              <View style={styles.pill}>
                <Text style={styles.pillText}>{soon}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
      <View style={styles.eventBody}>
        {event.description ? (
          <Text style={styles.infoText} numberOfLines={3}>
            {event.description}
          </Text>
        ) : null}
        {event.address ? (
          <View style={styles.infoRow}>
            <PinIcon />
            <Text style={styles.infoRowText}>{event.address}</Text>
          </View>
        ) : null}
        {price ? <Text style={styles.price}>{price}</Text> : null}
      </View>
      <View style={styles.eventSpacer} />
    </TouchableOpacity>
  );
};

// The page's ScrollView owns the scroll, so the parent calls loadMore()
// (returned through `onList`) when it nears the end.
export const PlaceEvents = ({ placeId, list }) => {
  const lang = useLanguage();
  const navigation = useNavigation();
  const events = useMemo(
    () => list.items.map(item => mapEvent(item, lang)).filter(Boolean),
    [list.items, lang],
  );
  if (!events.length) {
    return <LoadState {...loadProps(list)} emptyTitle={EMPTY} style={styles.tabState} />;
  }
  return events.map(event => (
    <EventCard
      key={event.id}
      event={event}
      lang={lang}
      onPress={() => navigation.navigate(ROUT_NAMES.EVENT, { id: event.id, placeId })}
    />
  ));
};

export const usePlaceEvents = (placeId, active) =>
  usePagedList(useGetEventsInfiniteQuery, { place_id: placeId }, { skip: !placeId || !active });

export const usePlaceItems = (placeId, active) =>
  usePagedList(useGetPlaceItemsInfiniteQuery, { placeId }, { skip: !placeId || !active });

export const PlaceList = ({ placeId, list }) => {
  const t = useT();
  const lang = useLanguage();
  const sections = useGetPlaceSectionsQuery(placeId);
  const groups = useMemo(
    () =>
      groupItems(
        (sections.currentData || []).map(item => mapSection(item, lang)),
        list.items.map(item => mapItem(item, lang)),
      ),
    [sections.currentData, list.items, lang],
  );
  if (!groups.length) {
    // Items are what the tab shows; a failed sections read alone only loses
    // the headings, so it doesn't block the list.
    return <LoadState {...loadProps(list)} emptyTitle={EMPTY} style={styles.tabState} />;
  }
  return groups.map(group => (
    <View key={group.section?.id ?? 'rest'}>
      {group.section?.name ? <Text style={styles.sectionTitle}>{t(group.section.name)}</Text> : null}
      {group.items.map(item => {
        const price = formatPrice(item.price);
        return (
          <View key={item.id} style={styles.listingCard}>
            {item.image ? (
              <Image source={item.image} style={styles.listingImage} resizeMode="cover" fadeDuration={0} />
            ) : null}
            <Text style={styles.listingTitle}>{item.name}</Text>
            {item.description ? <Text style={styles.listingText}>{item.description}</Text> : null}
            {price ? (
              <View style={styles.listingFooter}>
                <Text style={styles.price}>{price}</Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  ));
};
