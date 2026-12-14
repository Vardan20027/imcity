import React, { useState } from 'react';
import {
  BellOffIcon,
  BlockIcon,
  ShareIcon,
  TrashIcon,
} from './icons';
import ProfileBody from './profileBody';
import { SheetAction, SuccessModal, BottomSheet, SaveError } from './parts';
import { useRemoveContactMutation, useSendContactRequestMutation } from '../../../state/api';
import { useRequest } from '../../../state/api/useActions';

// Someone else's profile. A server person (user.apiId, opened from
// contacts) can be asked to connect or removed; `relation` says which,
// from the list they were opened from. There's no user-by-id endpoint, so
// the page shows only what that list row carried. A sample person (no
// apiId) keeps the old local-only behaviour.
const FriendScreen = ({ navigation, route }) => {
  const user = route.params?.user;
  const contactRowId = route.params?.contactRowId;
  const [relation, setRelation] = useState(route.params?.relation || 'none');
  const [menu, setMenu] = useState(false);
  const [sent, setSent] = useState(false);
  const [muted, setMuted] = useState(false);
  const [sendTrigger] = useSendContactRequestMutation();
  const [removeTrigger] = useRemoveContactMutation();
  const request = useRequest(sendTrigger, 'contact request');
  const remove = useRequest(removeTrigger, 'contact remove');

  if (!user) {
    return null;
  }
  const isServer = user.apiId != null;

  const add = async () => {
    if (!isServer) {
      setSent(true);
      return;
    }
    if (await request.run(user.apiId)) {
      setRelation('sent');
      setSent(true);
    }
  };

  // The add pill only for someone who isn't a contact and wasn't asked yet.
  const canAdd = !isServer || relation === 'none';

  return (
    <>
      <ProfileBody
        user={user}
        navigation={navigation}
        onMenu={() => setMenu(true)}
        onAdd={canAdd ? add : undefined}
        addError={<SaveError error={request.error} />}
        added={
          <>
            <SuccessModal
              visible={sent}
              title="Հրավերն ուղարկվել է"
              message={`Կստանաք ծանուցում, երբ ${user.name}ը ընդունի ձեր հրավերը`}
              onClose={() => setSent(false)}
            />
          </>
        }
      />
      <BottomSheet visible={menu} onClose={() => setMenu(false)}>
        <SheetAction icon={<ShareIcon />} label="Կիսվել" onPress={() => setMenu(false)} />
        {/* No mute or block endpoints: these stay on the device, as before. */}
        <SheetAction
          icon={<BellOffIcon />}
          label={muted ? 'Միացնել ծանուցումները' : 'Անջատել ծանուցումները'}
          onPress={() => {
            setMuted(v => !v);
            setMenu(false);
          }}
        />
        <SheetAction icon={<BlockIcon />} label="Բլոկավորել" onPress={() => setMenu(false)} />
        <SheetAction
          icon={<TrashIcon />}
          label="Ջնջել"
          danger
          onPress={async () => {
            if (!isServer || relation !== 'contact' || contactRowId == null) {
              setMenu(false);
              return;
            }
            if (remove.busy) return;
            if (await remove.run(contactRowId)) {
              setMenu(false);
              navigation.goBack();
            }
          }}
        />
        <SaveError error={remove.error} />
      </BottomSheet>
    </>
  );
};

export default FriendScreen;
