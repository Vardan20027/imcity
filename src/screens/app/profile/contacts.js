import React, { useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlockIcon, DotsIcon, PlusBoxIcon, TrashIcon } from './icons';
import {
  BottomSheet,
  EmptyList,
  PageHeader,
  SaveError,
  SearchField,
  SegmentTabs,
  SheetAction,
  SuccessModal,
} from './parts';
import { useProfile } from './data';
import { P } from './routes';
import styles from './styles';
import { useT } from '../../../locales/useT';
import LoadState, { loadProps } from '../../../components/loadState';
import {
  useAcceptContactMutation,
  useGetContactsQuery,
  useGetIncomingRequestsQuery,
  useGetSentRequestsQuery,
  useGetUsersQuery,
  useRejectContactMutation,
  useRemoveContactMutation,
  useSendContactRequestMutation,
} from '../../../state/api';
import { mapContacts, suggestions } from '../../../state/api/social';
import { useRequest } from '../../../state/api/useActions';

const Avatar = ({ source }) =>
  source ? <Image source={source} style={styles.personAvatar} /> : <View style={styles.personAvatar} />;

const matches = (q, person) => !q || person.name.toLowerCase().includes(q);

// An incoming request. Not in the Figma file: the screen has no place for
// them, so they sit above the contacts with the invite card's buttons.
const RequestRow = ({ item, onOpen }) => {
  const t = useT();
  const [acceptTrigger] = useAcceptContactMutation();
  const [rejectTrigger] = useRejectContactMutation();
  const lock = useRef(false);
  const accept = useRequest(acceptTrigger, 'contact accept', lock);
  const reject = useRequest(rejectTrigger, 'contact reject', lock);
  // No row id: nothing to answer with.
  const busy = accept.busy || reject.busy || item.rowId == null;
  return (
    <View style={[styles.requestRow, busy && styles.inviteCardBusy]}>
      <TouchableOpacity style={styles.personRowTight} activeOpacity={0.75} onPress={onOpen}>
        <Avatar source={item.user.avatar} />
        <View style={styles.personBody}>
          <Text style={styles.personName}>{item.user.name}</Text>
          <View style={styles.inviteActions}>
            <TouchableOpacity
              style={styles.acceptBtn}
              disabled={busy}
              onPress={() => accept.run(item.rowId)}
            >
              <Text style={styles.acceptText}>{t('Ընդունել')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.rejectBtn}
              disabled={busy}
              onPress={() => reject.run(item.rowId)}
            >
              <Text style={styles.rejectText}>{t('Մերժել')}</Text>
            </TouchableOpacity>
          </View>
          <SaveError error={accept.error || reject.error} />
        </View>
      </TouchableOpacity>
    </View>
  );
};

// A suggested person: the plus sends a contact request; once sent (as
// /contacts/sent says, or this row's own success, in case those rows can't
// be read) the row reads "Ուղարկված է" instead.
const SuggestedRow = ({ item, onOpen, onSent }) => {
  const t = useT();
  const [trigger] = useSendContactRequestMutation();
  const request = useRequest(trigger, 'contact request');
  const [asked, setAsked] = useState(false);
  const send = async () => {
    if (await request.run(item.user.apiId)) {
      setAsked(true);
      onSent();
    }
  };
  return (
    <TouchableOpacity
      style={[styles.personRow, request.busy && styles.inviteCardBusy]}
      activeOpacity={0.75}
      onPress={onOpen}
    >
      <Avatar source={item.user.avatar} />
      <View style={styles.personBody}>
        <Text style={styles.personName}>{item.user.name}</Text>
        {item.user.handle ? <Text style={styles.personSub}>{item.user.handle}</Text> : null}
        <SaveError error={request.error} />
      </View>
      {item.sent || asked ? (
        <Text style={styles.personSub}>{t('Ուղարկված է')}</Text>
      ) : (
        <TouchableOpacity
          disabled={request.busy}
          onPress={send}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={t('Ավելացնել')}
        >
          <PlusBoxIcon />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

const ContactsScreen = ({ navigation }) => {
  const t = useT();
  const me = useProfile();
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState(null);
  const [sent, setSent] = useState(false);

  const contactsQuery = useGetContactsQuery();
  const pendingQuery = useGetIncomingRequestsQuery();
  const sentQuery = useGetSentRequestsQuery();
  const usersQuery = useGetUsersQuery(undefined, { skip: tab !== 'suggested' });
  const [removeTrigger] = useRemoveContactMutation();
  const remove = useRequest(removeTrigger, 'contact remove');

  const contacts = useMemo(() => mapContacts(contactsQuery.currentData, me.id), [contactsQuery.currentData, me.id]);
  const pending = useMemo(() => mapContacts(pendingQuery.currentData, me.id), [pendingQuery.currentData, me.id]);
  const asked = useMemo(() => mapContacts(sentQuery.currentData, me.id), [sentQuery.currentData, me.id]);
  const suggested = useMemo(
    () => suggestions(usersQuery.currentData, { myId: me.id, contacts, pending, sent: asked }),
    [usersQuery.currentData, me.id, contacts, pending, asked],
  );

  const q = query.trim().toLowerCase();
  const all = contacts.filter(item => matches(q, item.user));
  const requests = pending.filter(item => matches(q, item.user));
  const people = suggested.filter(item => matches(q, item.user));

  const open = (item, relation) =>
    navigation.navigate(P.FRIEND, { user: item.user, contactRowId: item.rowId, relation });

  const contactsState = loadProps(contactsQuery);
  const usersState = loadProps(usersQuery);
  const listState = tab === 'all' ? contactsState : usersState;
  const loadedEmpty = tab === 'all' ? !all.length && !requests.length : !people.length;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader
        title={contacts.length ? `${t('Կոնտակտներ')} (${contacts.length})` : 'Կոնտակտներ'}
        onBack={() => navigation.goBack()}
      />
      <SearchField value={query} onChangeText={setQuery} />
      <SegmentTabs
        tabs={[
          { key: 'all', label: 'Բոլորը' },
          { key: 'suggested', label: 'Առաջարկվող' },
        ]}
        active={tab}
        onChange={setTab}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      >
        {loadedEmpty && (listState.loading || listState.error) ? <LoadState {...listState} /> : null}
        {tab === 'all' && loadedEmpty && !listState.loading && !listState.error ? (
          <EmptyList
            title={q ? 'Ոչինչ չի գտնվել' : 'Կոնտակտներ դեռ չկան'}
            text={q ? null : 'Ավելացրեք ընկերներին, և նրանք կհայտնվեն այստեղ'}
          />
        ) : null}
        {tab === 'suggested' && loadedEmpty && !listState.loading && !listState.error ? (
          <EmptyList title={q ? 'Ոչինչ չի գտնվել' : 'Առաջարկներ դեռ չկան'} />
        ) : null}

        {tab === 'all' && requests.length ? (
          <>
            <Text style={styles.listHeading}>{t('Հարցումներ')}</Text>
            {requests.map(item => (
              <RequestRow key={`request-${item.rowId ?? item.userId}`} item={item} onOpen={() => open(item, 'pending')} />
            ))}
            {all.length ? <Text style={styles.listHeading}>{t('Կոնտակտներ')}</Text> : null}
          </>
        ) : null}

        {tab === 'all'
          ? all.map(item => (
              <TouchableOpacity
                key={`contact-${item.rowId ?? item.userId}`}
                style={styles.personRow}
                activeOpacity={0.75}
                onPress={() => open(item, 'contact')}
              >
                <Avatar source={item.user.avatar} />
                <View style={styles.personBody}>
                  <Text style={styles.personName}>{item.user.name}</Text>
                </View>
                <TouchableOpacity
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() => setMenu(item)}
                  accessibilityRole="button"
                >
                  <DotsIcon />
                </TouchableOpacity>
              </TouchableOpacity>
            ))
          : people.map(item => (
              <SuggestedRow
                key={`user-${item.user.apiId}`}
                item={item}
                onOpen={() => open(item, item.sent ? 'sent' : 'none')}
                onSent={() => setSent(true)}
              />
            ))}
      </ScrollView>
      <BottomSheet visible={!!menu} onClose={() => setMenu(null)}>
        {/* No block endpoint: the action only closes the sheet, as before. */}
        <SheetAction icon={<BlockIcon />} label="Բլոկավորել" onPress={() => setMenu(null)} />
        <SheetAction
          icon={<TrashIcon />}
          label="Ջնջել"
          danger
          onPress={async () => {
            if (remove.busy || !menu || menu.rowId == null) return;
            if (await remove.run(menu.rowId)) setMenu(null);
          }}
        />
        <SaveError error={remove.error} />
      </BottomSheet>
      <SuccessModal
        visible={sent}
        title="Հրավերն ուղարկվել է"
        message="Կստանաք ծանուցում, երբ հրավերն ընդունվի"
        onClose={() => setSent(false)}
      />
    </SafeAreaView>
  );
};

export default ContactsScreen;
