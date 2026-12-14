import React, { useMemo, useState } from 'react';
import { Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { BottomSheet, SaveError, SheetAction } from '../profile/parts';
import { ShareIcon } from '../profile/icons';
import { useProfile } from '../profile/data';
import profileStyles from '../profile/styles';
import styles from './styles';
import { useT } from '../../../locales/useT';
import LoadState, { loadProps } from '../../../components/loadState';
import { useGetContactsQuery, useInviteToEventMutation } from '../../../state/api';
import { mapContacts } from '../../../state/api/social';
import { useRequest } from '../../../state/api/useActions';

// One contact: invite them (POST /events/{id}/invite, one person per
// request). "Հրավիրված է" afterwards is local to this sheet: nothing lists
// who was already invited.
const ContactRow = ({ item, eventId }) => {
  const t = useT();
  const [trigger] = useInviteToEventMutation();
  const request = useRequest(trigger, 'event invite');
  const [done, setDone] = useState(false);
  const invite = async () => {
    if (await request.run({ eventId, userId: item.userId })) setDone(true);
  };
  return (
    <View style={[profileStyles.personRow, request.busy && profileStyles.inviteCardBusy]}>
      {item.user.avatar ? (
        <Image source={item.user.avatar} style={profileStyles.personAvatar} />
      ) : (
        <View style={profileStyles.personAvatar} />
      )}
      <View style={profileStyles.personBody}>
        <Text style={profileStyles.personName}>{item.user.name}</Text>
        <SaveError error={request.error} />
      </View>
      {done ? (
        <Text style={profileStyles.personSub}>{t('Հրավիրված է')}</Text>
      ) : (
        <TouchableOpacity style={profileStyles.acceptBtn} disabled={request.busy} onPress={invite}>
          <Text style={profileStyles.acceptText}>{t('Հրավիրել')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// Invite contacts to a server event, with the phone's share sheet kept as
// the last row. Not in the Figma file, which has only the invite icon: the
// sheet reuses the contacts rows and the invite card's button.
const InviteSheet = ({ visible, eventId, onClose, onShare }) => {
  const t = useT();
  const me = useProfile();
  const query = useGetContactsQuery(undefined, { skip: !visible });
  const contacts = useMemo(() => mapContacts(query.currentData, me.id), [query.currentData, me.id]);
  const state = loadProps(query);
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={styles.sheetTitle}>{t('Հրավիրել ընկերներին')}</Text>
      <ScrollView style={styles.inviteList} keyboardShouldPersistTaps="handled">
        {contacts.length ? (
          contacts.map(item => (
            <ContactRow key={`invite-${item.userId}`} item={item} eventId={eventId} />
          ))
        ) : (
          <LoadState {...state} emptyTitle="Կոնտակտներ դեռ չկան" />
        )}
      </ScrollView>
      <SheetAction
        icon={<ShareIcon />}
        label="Կիսվել"
        onPress={() => {
          onClose();
          onShare();
        }}
      />
    </BottomSheet>
  );
};

export default InviteSheet;
