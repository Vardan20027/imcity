import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MIcon from '../../../components/svgs';
import { ICON_NAMES } from '../../../components/svgs/icon_names';
import { normalize } from '../../../assets/deviceInfo/normalize';
import { ROUT_NAMES } from '../../../constants/rout';
import {
  useAcceptInvitationMutation,
  useGetInvitationsQuery,
  useRejectInvitationMutation,
} from '../../../state/api';
import { mapInvitation, pendingInvitations } from '../../../state/api/actions';
import { formatDay } from '../../../state/api/content';
import { logActionError } from '../../../state/api/useActions';
import LoadState, { loadProps } from '../../../components/loadState';
import { useLanguage, useT } from '../../../locales/useT';
import { EmptyList, PageHeader, SaveError, SearchField, SegmentTabs } from './parts';
import { P } from './routes';
import styles from './styles';

// One invitation: accept or decline it on the server. Once answered the card
// hides itself, whether or not the refetched list still holds it (a reply
// with no `status` would); a failure shows under the buttons.
const InviteCard = ({ item, onOpen }) => {
  const t = useT();
  const lang = useLanguage();
  const [accept] = useAcceptInvitationMutation();
  const [reject] = useRejectInvitationMutation();
  const [busy, setBusy] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [error, setError] = useState(null);
  const answer = async (kind, send) => {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      await send(item.id).unwrap();
      setAnswered(true);
    } catch (answerError) {
      logActionError(`invitation ${kind}`, answerError);
      setError(answerError);
      setBusy(null);
    }
  };
  if (answered) return null;
  return (
    <View style={[styles.inviteCard, busy && styles.inviteCardBusy]}>
      <TouchableOpacity activeOpacity={0.85} onPress={onOpen} disabled={item.eventId == null}>
        {item.cover ? (
          <Image source={item.cover} style={styles.inviteCover} />
        ) : (
          <View style={styles.inviteCover} />
        )}
      </TouchableOpacity>
      <View style={styles.inviteBody}>
        {item.name ? (
          <View style={styles.inviteTop}>
            {item.avatar ? <Image source={item.avatar} style={styles.inviteAvatar} /> : null}
            <Text style={styles.inviteName}>{item.name}</Text>
          </View>
        ) : null}
        <Text style={styles.inviteText}>
          {t('Ձեզ հրավիրել է միջոցառման')}
          {item.eventName ? `\n«${item.eventName}»` : ''}
        </Text>
        <View style={styles.inviteActions}>
          <TouchableOpacity
            style={styles.acceptBtn}
            disabled={Boolean(busy)}
            onPress={() => answer('accept', accept)}
          >
            <Text style={styles.acceptText}>{t('Ընդունել')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.rejectBtn}
            disabled={Boolean(busy)}
            onPress={() => answer('reject', reject)}
          >
            <Text style={styles.rejectText}>{t('Մերժել')}</Text>
          </TouchableOpacity>
        </View>
        <SaveError error={error} />
        {item.sentAt ? <Text style={styles.inviteTime}>{formatDay(item.sentAt, lang)}</Text> : null}
      </View>
    </View>
  );
};

const MessagesScreen = ({ navigation }) => {
  const lang = useLanguage();
  const [tab, setTab] = useState('letters');
  const [query, setQuery] = useState('');
  const invitations = useGetInvitationsQuery();
  const invites = useMemo(
    () =>
      pendingInvitations(
        (invitations.currentData || []).map(row => mapInvitation(row, lang)).filter(Boolean),
      ),
    [invitations.currentData, lang],
  );
  const inviteState = loadProps(invitations);
  const q = query.trim().toLowerCase();
  const chats = [].filter(item => !q || item.user.name.toLowerCase().includes(q));
  const visibleInvites = invites.filter(
    item => !q || `${item.name} ${item.eventName}`.toLowerCase().includes(q),
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title="Նամակներ" onBack={() => navigation.goBack()} />
      <SearchField value={query} onChangeText={setQuery} />
      <SegmentTabs
        tabs={[
          { key: 'letters', label: 'Նամակներ' },
          { key: 'invites', label: 'Հրավերներ', badge: visibleInvites.length || null },
        ]}
        active={tab}
        onChange={setTab}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      >
        {tab === 'letters' && !chats.length ? (
          <EmptyList
            title={q ? 'Ոչինչ չի գտնվել' : 'Նամակներ դեռ չկան'}
            text={q ? null : 'Սկսեք զրույց ընկերների հետ, և այն կհայտնվի այստեղ'}
          />
        ) : null}
        {tab === 'invites' && !invites.length && (inviteState.loading || inviteState.error) ? (
          <LoadState {...inviteState} />
        ) : tab === 'invites' && !visibleInvites.length ? (
          <EmptyList
            title={q ? 'Ոչինչ չի գտնվել' : 'Հրավերներ դեռ չկան'}
            text={q ? null : 'Ընկերների հրավերները կհայտնվեն այստեղ'}
          />
        ) : null}
        {tab === 'letters'
          ? chats.map(item => (
              <TouchableOpacity
                key={item.id}
                style={styles.chatRow}
                activeOpacity={0.75}
                onPress={() => navigation.navigate(P.CHAT, { user: item.user })}
              >
                <View style={styles.chatAvatarWrap}>
                  <Image source={item.avatar} style={styles.chatAvatar} />
                  <View style={styles.chatEmotion}>
                    <MIcon
                      name={ICON_NAMES.EMOTIONS.FUN}
                      width={normalize(14)}
                      height={normalize(14)}
                      color="#FFCC00"
                    />
                  </View>
                </View>
                <View style={styles.chatBody}>
                  <Text style={styles.chatName}>{item.user.name}</Text>
                  <Text style={styles.chatPreview}>{item.preview}</Text>
                </View>
                <View style={styles.chatMeta}>
                  <Text style={styles.chatTime}>{item.time}</Text>
                  <View style={styles.unread}>
                    <Text style={styles.unreadText}>{item.unread}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          : visibleInvites.map(item => (
              <InviteCard
                key={item.id}
                item={item}
                onOpen={() => navigation.navigate(ROUT_NAMES.EVENT, { id: item.eventId })}
              />
            ))}
      </ScrollView>
    </SafeAreaView>
  );
};

export default MessagesScreen;
