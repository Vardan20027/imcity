import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';
import {
  useGetCurrentUserQuery,
  useGetMobileStatusQuery,
  useUpdateProfileMutation,
} from '../state/api';
import { mobileGate } from '../state/api/mappers';
import { mapCurrentUser } from '../state/reads/shape';
import { getProfile, updateProfile } from '../screens/app/profile/data';
import { BlockingNotice } from '../components/loadState';
import { useLanguage } from '../locales/useT';
import { currentLanguage } from '../services/language';

// Keeps the profile store in step with /users/current-user while signed in.
// Screens that want fresh data (the profile tab) refetch the same cache entry;
// this is the one place that copies it into the store. It merges, so fields
// the server doesn't send keep what sign-up put there.
//
// It also keeps the account's locale (the language of the server's pushes and
// emails) equal to the app language: the language picked in the app wins. The
// store remembers the last locale the server accepted, so this sends once per
// sign-in and once per language change; a failed send is retried next time.
export const SessionSync = () => {
  const { data } = useGetCurrentUserQuery();
  const [saveProfile] = useUpdateProfileMutation();
  const language = useLanguage();

  useEffect(() => {
    if (data === undefined) return;
    const patch = mapCurrentUser(data);
    if (Object.keys(patch).length) updateProfile(patch);
  }, [data]);

  useEffect(() => {
    if (getProfile().locale === language) return;
    saveProfile({ locale: language })
      .unwrap()
      .then(() => {
        if (currentLanguage() === language) updateProfile({ locale: language });
      })
      .catch(() => {});
  }, [language, saveProfile]);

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
