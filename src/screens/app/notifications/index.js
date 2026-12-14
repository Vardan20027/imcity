import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, Image, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import styles from './styles';
import MIcon from '../../../components/svgs';
import { ICON_NAMES } from '../../../components/svgs/icon_names';
import AlertsIcon from '../../../components/svgs/alerts';
import { normalize } from '../../../assets/deviceInfo/normalize';
import { useLanguage, useT } from '../../../locales/useT';
import { ROUT_NAMES } from '../../../constants/rout';
import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
} from '../../../state/api';
import { mapNotifications } from '../../../state/api/social';
import { formatDay, formatTime } from '../../../state/api/content';
import { logActionError, useInviteAnswer } from '../../../state/api/useActions';
import LoadState, { loadProps } from '../../../components/loadState';
import { SaveError } from '../profile/parts';

// Rows from /notifications (state/api/social.js: mapNotification). Types
// aren't documented, so a row is an invitation (Accept and Decline) only
// when an invitation id can be read from it; anything else is a plain row
// with its title, text and time. Rows that name an event open it.
const when = (value, lang) => [formatDay(value, lang), formatTime(value)].filter(Boolean).join(', ');

const Avatar = ({ source, style }) =>
  source ? <Image source={source} style={style} /> : <View style={[style, styles.avatarEmpty]} />;

const InviteCard = ({ item, lang }) => {
  const t = useT();
  const { accept, reject, busy, error, answered } = useInviteAnswer(item.invitationId);
  return (
    <View style={[styles.inviteRow, busy && styles.rowBusy]}>
      <View style={styles.inviteBody}>
        <View style={styles.inviteHeader}>
          <Avatar source={item.avatar} style={styles.inviteAvatar} />
          {item.title ? <Text style={styles.name}>{item.title}</Text> : null}
        </View>
        <View style={styles.inviteCopy}>
          <Text style={styles.inviteLine}>{item.body || t('Ձեզ հրավիրել է միջոցառման')}</Text>
        </View>
        {answered ? null : (
          <View style={styles.actions}>
            <TouchableOpacity style={styles.accept} activeOpacity={0.85} onPress={accept} disabled={busy}>
              <Text style={styles.acceptLabel}>{t('Ընդունել')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.decline} activeOpacity={0.85} onPress={reject} disabled={busy}>
              <Text style={styles.declineLabel}>{t('Մերժել')}</Text>
            </TouchableOpacity>
          </View>
        )}
        <SaveError error={error} />
        {item.sentAt ? <Text style={styles.time}>{when(item.sentAt, lang)}</Text> : null}
      </View>
    </View>
  );
};

const PlainRow = ({ item, lang, onOpen }) => (
  <TouchableOpacity
    style={[styles.userRow, !item.read && styles.rowUnread]}
    activeOpacity={0.8}
    disabled={!onOpen}
    onPress={onOpen}
  >
    <Avatar source={item.avatar} style={styles.userAvatar} />
    <View style={styles.userBody}>
      {item.title ? <Text style={styles.name}>{item.title}</Text> : null}
      {item.body ? <Text style={styles.userLine}>{item.body}</Text> : null}
      {item.sentAt ? <Text style={styles.time}>{when(item.sentAt, lang)}</Text> : null}
    </View>
  </TouchableOpacity>
);

const NotificationsScreen = ({ navigation }) => {
  const t = useT();
  const lang = useLanguage();
  const query = useGetNotificationsQuery();
  const items = useMemo(() => mapNotifications(query.currentData), [query.currentData]);
  const state = loadProps(query);
  const [markAllRead] = useMarkAllNotificationsReadMutation();
  // Assumption (not in the design): opening the list reads everything in it,
  // once per visit, so the bell badge clears. The rows keep their unread
  // look until the next visit.
  const marked = useRef(false);
  const hasUnread = items.some(item => !item.read);
  useEffect(() => {
    if (marked.current || !hasUnread) return;
    marked.current = true;
    markAllRead()
      .unwrap()
      .catch(error => logActionError('notifications read-all', error));
  }, [hasUnread, markAllRead]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <MIcon
          name={ICON_NAMES.ARROWS.BACK}
          width={normalize(20)}
          height={normalize(20)}
          onPress={() => navigation.goBack()}
          style={styles.back}
          activeOpacity={0.7}
        />
        <Text style={styles.title}>{t('Ծանուցումներ')}</Text>
      </View>
      {items.length === 0 && (state.loading || state.error) ? (
        <LoadState {...state} />
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <AlertsIcon />
          <View style={styles.emptyCopy}>
            <Text style={styles.emptyTitle}>{t('Առայժմ ծանուցումներ չկան')}</Text>
            <Text style={styles.emptyText}>
              {t('Երբ նոր ծանուցումներ ստանաք, դրանք կհայտնվեն այստեղ')}
            </Text>
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {items.map((item, index) => (
            <View key={item.id}>
              {item.invitationId != null ? (
                <InviteCard item={item} lang={lang} />
              ) : (
                <PlainRow
                  item={item}
                  lang={lang}
                  onOpen={
                    item.eventId != null
                      ? () => navigation.navigate(ROUT_NAMES.EVENT, { id: item.eventId })
                      : undefined
                  }
                />
              )}
              {index < items.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

export default NotificationsScreen;
