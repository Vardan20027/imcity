import React, { useMemo, useState } from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import styles from './styles';
import AuthLayout from '../../../components/layout/AuthLayout';
import SearchBar from '../../../components/searchBar';
import MIcon from '../../../components/svgs';
import { ICON_NAMES } from '../../../components/svgs/icon_names';
import Button from '../../../components/button';
import LoadState, { loadProps } from '../../../components/loadState';
import ErrorLine from '../password/errorLine';
import { useT } from '../../../locales/useT';
import { setAuthenticated } from '../../../services/api/auth';
import {
  useGetCurrentUserQuery,
  useGetSentRequestsQuery,
  useGetUsersQuery,
  useSendContactRequestMutation,
} from '../../../state/api';
import { mapContacts, suggestions } from '../../../state/api/social';
import { mapCurrentUser } from '../../../state/reads/shape';
import { useRequest } from '../../../state/api/useActions';

// One person: the plus sends a contact request, then the row says it went.
const PersonRow = ({ item, asked, busy, onAdd }) => {
  const t = useT();
  return (
    <View style={styles.friend_container}>
      <View style={styles.friend_info_container}>
        {item.user.avatar ? (
          <Image source={item.user.avatar} style={styles.image} />
        ) : (
          <View style={[styles.image, styles.imageEmpty]} />
        )}
        <View style={styles.person_text}>
          <Text style={styles.name}>{item.user.name}</Text>
          {item.user.handle ? <Text style={styles.handle}>{item.user.handle}</Text> : null}
        </View>
      </View>
      {asked ? (
        <Text style={styles.handle}>{t('Ուղարկված է')}</Text>
      ) : (
        <TouchableOpacity
          style={[styles.plus_container, busy && styles.plus_busy]}
          disabled={busy}
          onPress={onAdd}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={`${t('Ավելացնել')} ${item.user.name}`}
          testID={`add-friend-${item.user.apiId}`}
        >
          <MIcon name={ICON_NAMES.PLUS} />
        </TouchableOpacity>
      )}
    </View>
  );
};

// The last onboarding step (after personal information): people to send
// contact requests to, then on to the app. Skipping is fine: Continue never
// waits on a request.
const AddFriend = ({ navigation }) => {
  const t = useT();
  const [search, setSearch] = useState('');
  const [asked, setAsked] = useState(() => new Set());
  const [pendingId, setPendingId] = useState(null);

  const me = useGetCurrentUserQuery();
  const myId = mapCurrentUser(me.currentData).id;
  const usersQuery = useGetUsersQuery();
  const sentQuery = useGetSentRequestsQuery();
  const [trigger] = useSendContactRequestMutation();
  const request = useRequest(trigger, 'contact request');

  const people = useMemo(
    () =>
      suggestions(usersQuery.currentData, {
        myId,
        sent: mapContacts(sentQuery.currentData, myId),
      }),
    [usersQuery.currentData, sentQuery.currentData, myId],
  );
  const q = search.trim().toLowerCase();
  const shown = people.filter(item => !q || item.user.name.toLowerCase().includes(q));

  const add = async item => {
    setPendingId(item.user.apiId);
    if (await request.run(item.user.apiId)) {
      setAsked(current => new Set(current).add(String(item.user.apiId)));
    }
    setPendingId(null);
  };

  const listState = loadProps(usersQuery);
  return (
    <AuthLayout showLogo={false}>
      <View style={styles.container}>
        <View style={styles.topRow}>
          <MIcon
            name={ICON_NAMES.ARROWS.BACK}
            onPress={() => navigation.goBack()}
            style={styles.back}
          />
          <Text style={styles.title}>{t('Կոնտակտներ')}</Text>
        </View>
        <SearchBar value={search} onChange={text => setSearch(text)} />
        {shown.length ? (
          shown.map(item => (
            <PersonRow
              key={String(item.user.apiId)}
              item={item}
              asked={item.sent || asked.has(String(item.user.apiId))}
              busy={pendingId === item.user.apiId}
              onAdd={() => add(item)}
            />
          ))
        ) : (
          <LoadState
            {...listState}
            emptyTitle={q ? 'Ոչինչ չի գտնվել' : 'Առաջարկներ դեռ չկան'}
          />
        )}
      </View>

      <Button
        label="Շարունակել"
        onPress={() => setAuthenticated(true)}
        style={styles.button}
        testID="add-friend-continue"
      />
      <ErrorLine error={request.error} />
    </AuthLayout>
  );
};

export default AddFriend;
