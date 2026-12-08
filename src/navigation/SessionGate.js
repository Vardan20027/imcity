import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';
import { useGetCurrentUserQuery, useGetMobileStatusQuery } from '../state/api';
import { mobileGate } from '../state/api/mappers';
import { mapCurrentUser } from '../state/reads/shape';
import { updateProfile } from '../screens/app/profile/data';
import { BlockingNotice } from '../components/loadState';

// Keeps the profile store in step with /users/current-user while signed in.
// Screens that want fresh data (the profile tab) refetch the same cache entry;
// this is the one place that copies it into the store. It merges, so fields
// the server doesn't send keep what sign-up put there.
export const SessionSync = () => {
  const { data } = useGetCurrentUserQuery();
  useEffect(() => {
    if (data === undefined) return;
    const patch = mapCurrentUser(data);
    if (Object.keys(patch).length) updateProfile(patch);
  }, [data]);
  return null;
};

const APP_VERSION = DeviceInfo.getVersion();

// 'maintenance' | 'update' | null from /mobile. Doesn't hold up start-up:
// until the reply comes, and when it fails, the app runs as usual.
export const useMobileGate = () => {
  const query = useGetMobileStatusQuery();
  const gate = mobileGate(query.data, { platform: Platform.OS, version: APP_VERSION });
  return { gate, retry: query.refetch, checking: query.isFetching };
};

export const GateScreen = ({ gate, retry, checking }) =>
  gate === 'update' ? (
    <BlockingNotice
      title="Թարմացրեք հավելվածը"
      text="Այս տարբերակն այլևս չի աջակցվում: Տեղադրեք վերջին տարբերակը"
    />
  ) : (
    <BlockingNotice
      title="Ծառայությունը ժամանակավորապես անհասանելի է"
      text="Փորձեք մի փոքր ուշ"
      actionLabel="Կրկին փորձել"
      onAction={retry}
      busy={checking}
    />
  );
