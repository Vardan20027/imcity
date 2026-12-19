import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Image, TextInput, ScrollView } from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { LOGO_OPTIONS } from '../../../utils/pickImage';
import MIcon from '../../../components/svgs';
import { ICON_NAMES } from '../../../components/svgs/icon_names';
import { normalize } from '../../../assets/deviceInfo/normalize';
import { EMOTIONS } from '../../../constants/emotions/data';
import { ROUT_NAMES } from '../../../constants/rout';
import { useCreatedBusiness } from '../business/register/store';
import CalendarModal from '../../../components/calendar/calendarModal';
import { signOut } from '../../../services/api/auth';
import { useGoogleSession } from '../../../services/firebase/googleAccount';
import {
  BUSINESSES,
  CITIES,
  FAQS,
  GENDERS,
  LANGUAGES,
  NOTIFICATION_TOGGLES,
  THREAD,
  updateProfile,
  useProfile,
} from './data';
import {
  BellIcon,
  ChevronRight,
  EyeIcon,
  GlobeIcon,
  HelpIcon,
  ImageAddIcon,
  LinkIcon,
  LockIcon,
  LogoutIcon,
  MailIcon,
  PencilIcon,
  PhoneIcon,
  PinIcon,
  RadioMark,
  ShieldIcon,
  SparkleIcon,
  StoreIcon,
  TrashIcon,
  WarnCircleIcon,
  CameraIcon,
  CheckCircleIcon,
} from './icons';
import {
  BottomSheet,
  CenterCard,
  Field,
  PageHeader,
  PrimaryButton,
  Screen,
  SearchField,
  SettingRow,
  SuccessModal,
  ToggleRow,
  SaveError,
} from './parts';
import { P } from './routes';
import { ChatComposer, VoiceBubble } from './voice';
import { useContainer } from './hook';
import { formatBirthday, parseBirthday } from '../../../utils/birthday';
import { currentLanguage, setLanguage } from '../../../services/language';
import { useT } from '../../../locales/useT';
import { toPhrase } from '../../../locales/catalog';
import { pickCities } from '../../../constants/cities';
import { useGetCitiesQuery, useGetEmotionsQuery } from '../../../state/api';
import { mapCurrentUser, nameOf } from '../../../state/reads/shape';
import styles from './styles';

// Only UpdateProfileDto fields: the backend rejects the whole request on any
// unknown field. It has no username, birthday or gender yet, so those stay local.
const profilePayload = ({ name, cityId }) => {
  const [firstName, ...lastNames] = name.trim().split(/\s+/);
  const lastName = lastNames.join(' ');
  return {
    first_name: firstName,
    ...(lastName ? { last_name: lastName } : {}),
    ...(Number.isInteger(cityId) ? { city_id: cityId } : {}),
  };
};

// The city lists as { id, name }: the server's cities, whose ids are what a
// save sends, or, until those load, the built-in names with no id (a city
// without an id can't be saved).
const cityOptions = remoteCities =>
  remoteCities?.length
    ? pickCities(remoteCities).map(item => ({
        id: Number.isInteger(item?.id) ? item.id : null,
        name: toPhrase(nameOf(item)),
      }))
    : pickCities(CITIES).map(name => ({ id: null, name: toPhrase(name) }));

// The edit screen keeps the city as a name; the backend wants its numeric id.
const cityIdOf = (remoteCities, city) =>
  cityOptions(remoteCities).find(item => item.name === toPhrase(city))?.id;

const cardLook = (on, backgroundColor) => [
  styles.emotionCard,
  on && styles.emotionCardOn,
  on && { backgroundColor },
];

const labelLook = (on, color) => [styles.emotionCardLabel, on && { color }];

const formatDate = date => {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.${date.getFullYear()}`;
};

export const SettingsScreen = ({ navigation }) => {
  const t = useT();
  const user = useProfile();
  // An owner is someone with a place on the server (user.placeId, which
  // survives a restart) or one just created on this device.
  const created = useCreatedBusiness() || user.placeId != null;
  const [businessOpen, setBusinessOpen] = useState(false);

  return (
    <Screen scroll>
      <PageHeader title="Կարգավորումներ" onBack={() => navigation.goBack()} />
      <TouchableOpacity
        style={styles.profileEdit}
        activeOpacity={0.8}
        onPress={() => navigation.navigate(P.EDIT)}
      >
        {user.avatar ? (
          <Image source={user.avatar} style={styles.profileEditAvatar} />
        ) : (
          <View style={styles.profileEditAvatar} />
        )}
        <View style={styles.profileEditText}>
          <Text style={styles.profileEditName}>{user.name}</Text>
          <Text style={styles.profileEditHandle}>{user.handle}</Text>
        </View>
        <PencilIcon />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.businessRow}
        activeOpacity={0.8}
        onPress={() => {
          if (created) {
            setBusinessOpen(true);
            return;
          }
          navigation.navigate(ROUT_NAMES.BUSINESS_REGISTER);
        }}
      >
        <View style={styles.businessLeft}>
          <StoreIcon />
          <Text style={styles.businessLabel}>{t('Ստեղծել բիզնես էջ')}</Text>
        </View>
        <ChevronRight />
      </TouchableOpacity>
      <View style={styles.settingsList}>
        <SettingRow
          icon={<PinIcon />}
          label="Քաղաք"
          onPress={() => navigation.navigate(P.CITY)}
        />
        <SettingRow
          icon={<GlobeIcon />}
          label="Լեզու"
          onPress={() => navigation.navigate(P.LANGUAGE)}
        />
        <SettingRow
          icon={<SparkleIcon size={22} color="#3C3C3C" />}
          label="Էմոցիաներ"
          onPress={() => navigation.navigate(P.EMOTIONS)}
        />
        <SettingRow
          icon={<BellIcon />}
          label="Ծանուցումներ"
          onPress={() => navigation.navigate(P.NOTIFICATIONS)}
        />
        <SettingRow
          icon={<ShieldIcon />}
          label="Անվտանգություն"
          onPress={() => navigation.navigate(P.SECURITY)}
        />
        <SettingRow
          icon={<HelpIcon />}
          label="Օգնություն"
          onPress={() => navigation.navigate(P.HELP)}
        />
      </View>
      <View style={styles.settingsDivider} />
      <View style={styles.logoutRow}>
        <SettingRow
          icon={<LogoutIcon />}
          label="Դուրս գալ"
          danger
          onPress={signOut}
        />
      </View>
      <BottomSheet
        visible={businessOpen}
        onClose={() => setBusinessOpen(false)}
        style={styles.accountSheet}
      >
        {BUSINESSES.map(item => (
          <TouchableOpacity
            key={item.id}
            style={styles.accountRow}
            activeOpacity={0.7}
            onPress={() => {
              setBusinessOpen(false);
              if (item.id === 'business' && created) {
                navigation.navigate(ROUT_NAMES.BUSINESS_INFO);
              }
            }}
          >
            {item.id === 'business' ? <StoreIcon /> : <PencilIcon />}
            <Text style={styles.accountLabel}>{item.name}</Text>
          </TouchableOpacity>
        ))}
      </BottomSheet>
    </Screen>
  );
};

export const EditProfileScreen = ({ navigation }) => {
  const t = useT();
  const { handleUpdateProfile, handleUpdateProfileImage } = useContainer();
  const user = useProfile();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(user.name);
  const [handle, setHandle] = useState(user.handle);
  const [birthday, setBirthday] = useState(user.birthday);
  const [gender, setGender] = useState(user.gender);
  const [city, setCity] = useState(user.city);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [genderOpen, setGenderOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [error, setError] = useState(null);
  const { data: remoteCities } = useGetCitiesQuery();
  const cities = cityOptions(remoteCities).filter(item =>
    t(item.name).toLowerCase().includes(cityQuery.trim().toLowerCase()),
  );

  // Handle, birthday and gender aren't in UpdateProfileDto yet: they're kept on
  // the device once the server has taken the name (and the city, if changed).
  const saveProfile = async () => {
    if (saving) return;
    const cityChanged = toPhrase(city) !== toPhrase(user.city);
    const cityId = cityChanged ? cityIdOf(remoteCities, city) : undefined;
    if (cityChanged && !Number.isInteger(cityId)) {
      setError({});
      return;
    }
    setSaving(true);
    setError(null);
    const result = await handleUpdateProfile(profilePayload({ name, cityId }));
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    updateProfile({
      name: name.trim(),
      handle: handle.trim(),
      birthday,
      gender,
      city,
      ...(cityChanged ? { cityId } : {}),
    });
    navigation.goBack();
  };

  const uploadPhoto = launch => {
    setPhotoOpen(false);
    setTimeout(async () => {
      try {
        const picked = await launch({ mediaType: 'photo', selectionLimit: 1, ...LOGO_OPTIONS });
        const asset = picked.assets?.[0];
        if (!asset?.uri) return;
        setError(null);
        const result = await handleUpdateProfileImage({
          uri: asset.uri,
          type: asset.type,
          fileName: asset.fileName,
        });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        // The server's copy outlives the picker's temporary file; the local
        // file stands in when the reply doesn't name the new image.
        const saved = mapCurrentUser(result.data).avatar;
        updateProfile({ avatar: saved || { uri: asset.uri } });
      } catch (pickerError) {
        console.error('Failed to update profile image:', pickerError);
      }
    }, 350);
  };

  return (
    <Screen
      scroll
      footer={
        <View style={styles.footerBtn}>
          <SaveError error={error} />
          <PrimaryButton
            label="Պահպանել"
            disabled={!name.trim() || !handle.trim() || saving}
            onPress={saveProfile}
          />
        </View>
      }
    >
      <PageHeader title="Խմբագրել" onBack={() => navigation.goBack()} />
      <View style={styles.headerLine} />
      <View style={styles.form}>
        <TouchableOpacity style={styles.editAvatarWrap} onPress={() => setPhotoOpen(true)}>
          {user.avatar ? (
            <Image source={user.avatar} style={styles.editAvatar} />
          ) : (
            <View style={styles.editAvatar} />
          )}
          <View style={styles.cameraBadge}>
            <CameraIcon />
          </View>
        </TouchableOpacity>
        <Field label="Անուն, ազգանուն" value={name} onChangeText={setName} />
        <Field label="Օգտագործողի անուն" value={handle} onChangeText={setHandle} />
        <Field
          label="Ծննդյան ամսաթիվ"
          value={formatBirthday(birthday)}
          onPress={() => setCalendar(true)}
          icon={<MIcon name={ICON_NAMES.CALENDAR} width={normalize(18)} height={normalize(18)} />}
        />
        <Field label="Սեռ" value={t(gender)} onPress={() => setGenderOpen(true)} icon={<ChevronRight />} />
        <Field label="Քաղաք" value={t(city)} onPress={() => setCityOpen(true)} icon={<ChevronRight />} />
      </View>
      <CenterCard visible={photoOpen} onClose={() => setPhotoOpen(false)}>
        <TouchableOpacity style={styles.optionRow} onPress={() => uploadPhoto(launchCamera)}>
          <Text style={styles.optionText}>{t('Լուսանկարել')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.optionRow} onPress={() => uploadPhoto(launchImageLibrary)}>
          <Text style={styles.optionText}>{t('Ընտրել պատկերասրահից')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.optionRow}
          onPress={() => {
            updateProfile({ avatar: null });
            setPhotoOpen(false);
          }}
        >
          <Text style={[styles.optionText, styles.danger]}>{t('Ջնջել լուսանկարը')}</Text>
        </TouchableOpacity>
      </CenterCard>
      <BottomSheet visible={genderOpen} onClose={() => setGenderOpen(false)}>
        {GENDERS.map(item => (
          <TouchableOpacity
            key={item}
            style={styles.optionRow}
            onPress={() => {
              setGender(item);
              setGenderOpen(false);
            }}
          >
            <Text style={styles.optionText}>{t(item)}</Text>
            <RadioMark selected={gender === item} />
          </TouchableOpacity>
        ))}
      </BottomSheet>
      <BottomSheet visible={cityOpen} onClose={() => setCityOpen(false)}>
        <SearchField
          value={cityQuery}
          onChangeText={setCityQuery}
          style={styles.searchFlush}
        />
        <ScrollView
          style={styles.sheetList}
          keyboardShouldPersistTaps="handled"
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          {cities.map(item => (
            <TouchableOpacity
              key={item.name}
              style={styles.optionRow}
              onPress={() => {
                setCity(item.name);
                setCityOpen(false);
              }}
            >
              <Text style={styles.optionText}>{t(item.name)}</Text>
              {toPhrase(city) === item.name ? (
                <MIcon name={ICON_NAMES.CHECKMARK} width={normalize(18)} height={normalize(18)} />
              ) : null}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </BottomSheet>
      <CalendarModal
        visible={calendar}
        initialDate={parseBirthday(birthday)}
        onClose={() => setCalendar(false)}
        onConfirm={date => {
          setBirthday(formatDate(date));
          setCalendar(false);
        }}
      />
    </Screen>
  );
};

export const CityScreen = ({ navigation }) => {
  const t = useT();
  const user = useProfile();
  const { handleUpdateProfile } = useContainer();
  const [query, setQuery] = useState('');
  const [error, setError] = useState(null);
  const { data: remoteCities } = useGetCitiesQuery();
  const cities = cityOptions(remoteCities).filter(item =>
    t(item.name).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = toPhrase(user.city);
  // The last city the server accepted, to fall back to when a save fails.
  const confirmed = useRef({ city: user.city, cityId: user.cityId });
  const latest = useRef(0);

  // The tick moves at once; if the server refuses, it goes back to the last
  // city the server took. Only the latest tap's reply decides what shows.
  const choose = async item => {
    if (item.name === selected) return;
    if (item.id == null) {
      setError({});
      return;
    }
    const request = ++latest.current;
    setError(null);
    updateProfile({ city: item.name, cityId: item.id });
    const result = await handleUpdateProfile({ city_id: item.id });
    if (result.ok) confirmed.current = { city: item.name, cityId: item.id };
    if (request !== latest.current || result.ok) return;
    updateProfile(confirmed.current);
    setError(result.error);
  };

  return (
    <Screen scroll>
      <PageHeader title="Քաղաք" onBack={() => navigation.goBack()} />
      <SearchField value={query} onChangeText={setQuery} />
      <SaveError error={error} style={styles.errorTextInset} />
      <View style={styles.blockTop}>
        {cities.map(item => (
          <TouchableOpacity
            key={item.name}
            style={styles.selectRow}
            onPress={() => choose(item)}
          >
            <Text style={styles.selectLabel}>{t(item.name)}</Text>
            {selected === item.name ? (
              <MIcon name={ICON_NAMES.CHECKMARK} width={normalize(18)} height={normalize(18)} />
            ) : (
              <View style={styles.checkSpacer} />
            )}
          </TouchableOpacity>
        ))}
      </View>
    </Screen>
  );
};

export const LanguageScreen = ({ navigation }) => {
  const [selected, setSelected] = useState(currentLanguage());
  return (
    <Screen scroll>
      <PageHeader title="Լեզու" onBack={() => navigation.goBack()} />
      <View style={styles.blockTopLg}>
        {LANGUAGES.map(item => (
          <TouchableOpacity
            key={item.id}
            style={styles.selectRow}
            onPress={() => {
              setSelected(item.id);
              setLanguage(item.id);
            }}
          >
            <Text style={styles.selectLabel}>{item.label}</Text>
            <RadioMark selected={selected === item.id} />
          </TouchableOpacity>
        ))}
      </View>
    </Screen>
  );
};

export const EmotionsScreen = ({ navigation }) => {
  const t = useT();
  const user = useProfile();
  const { handleUpdateProfile } = useContainer();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const { data: remoteEmotions } = useGetEmotionsQuery();
  const emotions = remoteEmotions?.length
    ? remoteEmotions.map((item, index) => {
        const style = EMOTIONS[index % EMOTIONS.length];
        return {
          ...style,
          id: item?.id ?? style.id,
          title: nameOf(item) || style.title,
        };
      })
    : EMOTIONS;
  const [selected, setSelected] = useState(() => {
    const saved = (user.emotions || []).map(item => item.id);
    return new Set(saved);
  });
  // The saved choice can hold ids this list doesn't show (picked from another
  // list at sign-up). They don't count toward the 3 and are never sent.
  const chosen = emotions.filter(item => selected.has(item.id));
  const listed = new Set(emotions.map(item => item.id));
  const toggle = id => {
    setSelected(prev => {
      const next = new Set([...prev].filter(key => listed.has(key)));
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 3) {
        next.add(id);
      }
      return next;
    });
  };
  // Only the server's emotions have ids it knows; the built-in set shown
  // while those load can't be saved.
  const saveEmotions = async () => {
    if (saving) return;
    const ids = chosen.map(item => item.id);
    if (!remoteEmotions?.length || !ids.length || !ids.every(Number.isInteger)) {
      setError({});
      return;
    }
    setSaving(true);
    setError(null);
    const result = await handleUpdateProfile({ emotion_ids: ids });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    updateProfile({ emotions: chosen });
    navigation.goBack();
  };
  return (
    <Screen
      scroll
      footer={
        <View style={styles.footerBtn}>
          <SaveError error={error} />
          <PrimaryButton
            label="Պահպանել"
            disabled={chosen.length === 0 || saving}
            onPress={saveEmotions}
          />
        </View>
      }
    >
      <PageHeader title="Էմոցիաներ" onBack={() => navigation.goBack()} />
      <View style={styles.form}>
        <Text style={styles.hint}>{t('Ընտրեք մինչև 3 էմոցիա, որոնք ցանկանում եք զգալ')}</Text>
        <View style={styles.emotionGrid}>
          {emotions.map(item => {
            const on = selected.has(item.id);
            return (
              <TouchableOpacity
                key={item.id}
                style={cardLook(on, item.backgroundColor)}
                onPress={() => toggle(item.id)}
                activeOpacity={0.8}
              >
                <MIcon
                  name={item.icon}
                  width={normalize(22)}
                  height={normalize(22)}
                  color={on ? item.color : '#7B7B7B'}
                />
                <Text style={labelLook(on, item.color)}>
                  {t(item.title).replace('\n', '')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </Screen>
  );
};

export const NotificationsSettingsScreen = ({ navigation }) => {
  const [values, setValues] = useState(() =>
    Object.fromEntries(NOTIFICATION_TOGGLES.map(item => [item.id, true])),
  );
  return (
    <Screen scroll>
      <PageHeader title="Ծանուցումներ" onBack={() => navigation.goBack()} />
      <View style={styles.form}>
        {NOTIFICATION_TOGGLES.map(item => (
          <ToggleRow
            key={item.id}
            label={item.label}
            value={values[item.id]}
            onValueChange={next => setValues(prev => ({ ...prev, [item.id]: next }))}
          />
        ))}
      </View>
    </Screen>
  );
};

export const SecurityScreen = ({ navigation }) => (
  <Screen scroll>
    <PageHeader title="Անվտանգություն" onBack={() => navigation.goBack()} />
    <View style={styles.headerLine} />
    <View style={styles.settingsList}>
      <SettingRow
        icon={<LockIcon />}
        label="Փոխել գաղտնաբառը"
        onPress={() => navigation.navigate(P.PASSWORD)}
      />
      <SettingRow
        icon={<ShieldIcon />}
        label="Երկքայլ հաստատում"
        onPress={() => navigation.navigate(P.TWO_FA)}
      />
      <SettingRow
        icon={<LinkIcon />}
        label="Կցված հաշիվներ"
        onPress={() => navigation.navigate(P.LINKED)}
      />
      <View style={styles.divider} />
      <SettingRow
        icon={<TrashIcon color="#171717" />}
        label="Ջնջել հաշիվը"
        onPress={() => navigation.navigate(P.DELETE)}
      />
    </View>
  </Screen>
);

const Rule = ({ ok, label }) => {
  const t = useT();
  return (
    <View style={styles.ruleRow}>
      <MIcon
        name={ICON_NAMES.CHECKMARK}
        width={normalize(16)}
        height={normalize(16)}
        color={ok ? '#12B900' : '#C8C8C8'}
      />
      <Text style={[styles.ruleText, ok && styles.ruleTextOn]}>{t(label)}</Text>
    </View>
  );
};

// A Google account has no password of its own: it signs in through Google.
const GoogleNoPassword = ({ title, navigation }) => {
  const t = useT();
  return (
    <Screen scroll>
      <PageHeader title={title} onBack={() => navigation.goBack()} />
      <View style={styles.form}>
        <Text style={styles.bodyText}>
          {t('Դուք մուտք եք գործել Google-ով, և ձեր հաշիվը գաղտնաբառ չունի: Գաղտնաբառը փոխվում է Google հաշվի կարգավորումներում:')}
        </Text>
      </View>
    </Screen>
  );
};

export const ChangePasswordScreen = ({ navigation }) =>
  useGoogleSession() ? (
    <GoogleNoPassword title="Փոխել գաղտնաբառը" navigation={navigation} />
  ) : (
    <ChangePasswordForm navigation={navigation} />
  );

const ChangePasswordForm = ({ navigation }) => {
  const t = useT();
  const { handleChangePassword } = useContainer();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const lengthOk = next.length >= 8;
  const caseOk = /[a-z]/.test(next) && /[A-Z]/.test(next);
  const symbolOk = /[0-9]/.test(next) || /[^A-Za-z0-9]/.test(next);
  const ready = current.length > 0 && lengthOk && caseOk && symbolOk && next === repeat;
  const savePassword = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    // ChangePasswordDto lists no fields in the spec: these names are a guess.
    const result = await handleChangePassword({
      current_password: current,
      password: next,
      password_confirmation: repeat,
    });
    setSaving(false);
    if (result.ok) setDone(true);
    else setError(result.error);
  };
  const eye = (
    <TouchableOpacity onPress={() => setShow(value => !value)}>
      <EyeIcon off={!show} />
    </TouchableOpacity>
  );
  return (
    <Screen scroll>
      <PageHeader title="Փոխել գաղտնաբառը" onBack={() => navigation.goBack()} />
      <View style={styles.form}>
        <Field label="Ընթացիկ գաղտնաբառ" value={current} onChangeText={setCurrent} secure={!show} right={eye} />
        <Field label="Նոր գաղտնաբառ" value={next} onChangeText={setNext} secure={!show} right={eye} />
        <Field label="Կրկնել գաղտնաբառը" value={repeat} onChangeText={setRepeat} secure={!show} right={eye} />
        <Text style={styles.rulesTitle}>{t('Պահանջներ գաղտնաբառի համար')}</Text>
        <Rule ok={lengthOk} label="Առնվազն 8 նիշ" />
        <Rule ok={caseOk} label="Պետք է լինի և փոքրատառ և մեծատառ" />
        <Rule ok={symbolOk} label="Պետք է լինի թիվ կամ հստակ նշան" />
        <SaveError error={error} style={styles.errorTextTop} />
        <PrimaryButton
          label="Պահպանել"
          disabled={!ready || saving}
          style={styles.buttonSpace}
          onPress={savePassword}
        />
      </View>
      <SuccessModal
        visible={done}
        title="Գաղտնաբառը փոխվեց"
        message="Ձեր գաղտնաբառը հաջողությամբ թարմացվեց"
        onClose={() => {
          setDone(false);
          navigation.goBack();
        }}
      />
    </Screen>
  );
};

export const TwoFactorScreen = ({ navigation }) => {
  const t = useT();
  const [enabled, setEnabled] = useState(false);
  return (
    <Screen scroll>
      <PageHeader title="Երկքայլ հաստատում" onBack={() => navigation.goBack()} />
      <View style={styles.headerLine} />
      <View style={styles.form}>
        <ToggleRow
          label="Երկքայլ հաստատում"
          value={enabled}
          onValueChange={value => {
            setEnabled(value);
            if (value) {
              navigation.navigate(P.METHOD);
            }
          }}
        />
        <Text style={[styles.bodyText, styles.blockTopLg]}>
          {t('Միացրեք 2FA-ն ձեր հաշվի ապահովության համար: Սա կպահանջի հաստատման կոդ մուտք գործելիս:')}
        </Text>
      </View>
    </Screen>
  );
};

export const ConfirmMethodScreen = ({ navigation }) => {
  const t = useT();
  const [method, setMethod] = useState('sms');
  const [done, setDone] = useState(false);
  const options = [
    { id: 'sms', title: 'SMS', sub: 'Կոդը կուղարկվի հեռախոսահամարին' },
    { id: 'email', title: 'Էլ. հասցե', sub: 'Կոդը կուղարկվի էլ. հասցեին' },
  ];
  return (
    <Screen
      scroll
      footer={
        <View style={styles.footerBtn}>
          <PrimaryButton label="Շարունակել" onPress={() => setDone(true)} />
        </View>
      }
    >
      <PageHeader title="Ընտրել հաստատման տարբերակ" onBack={() => navigation.goBack()} />
      <View style={styles.headerLine} />
      <View style={styles.form}>
        <Text style={styles.bodyText}>{t('Ընտրեք, թե ինչպես եք ցանկանում ստանալ հաստատման կոդը:')}</Text>
        <View style={styles.blockTopLg}>
          {options.map(item => {
            const on = method === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.methodCard, on && styles.methodCardOn]}
                onPress={() => setMethod(item.id)}
              >
                <RadioMark selected={on} />
                <View>
                  <Text style={styles.methodTitle}>{t(item.title)}</Text>
                  <Text style={styles.methodSub}>{t(item.sub)}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      <SuccessModal
        visible={done}
        title="Կոդն ուղարկվել է"
        message="Հաստատման կոդը ուղարկված է ընտրված եղանակով"
        onClose={() => {
          setDone(false);
          navigation.goBack();
        }}
      />
    </Screen>
  );
};

// Google says whether this session came from it; there is no way to link
// or unlink an account yet, so the row only states it. The app has no Apple
// sign-in, so there is no Apple row.
export const LinkedAccountsScreen = ({ navigation }) => {
  const user = useProfile();
  const google = useGoogleSession();
  return (
    <Screen scroll>
      <PageHeader title="Կցված հաշիվներ" onBack={() => navigation.goBack()} />
      <View style={styles.settingsList}>
        <SettingRow
          icon={<MailIcon />}
          label={user.email}
          onPress={() => navigation.navigate(P.EMAIL)}
        />
        <SettingRow
          icon={<PhoneIcon />}
          label={user.phone || 'Հեռախոսահամար'}
          onPress={() => navigation.navigate(P.PHONE)}
        />
        <SettingRow
          icon={<MIcon name={ICON_NAMES.SOCIAL.GOOGLE} width={normalize(22)} height={normalize(22)} />}
          label="Google"
          status={google ? 'Կցված է' : 'Կցված չէ'}
        />
      </View>
    </Screen>
  );
};

export const ChangeEmailScreen = ({ navigation }) => {
  const user = useProfile();
  const [email, setEmail] = useState(user.email);
  const [done, setDone] = useState(false);
  const valid = /\S+@\S+\.\S+/.test(email);
  return (
    <Screen
      scroll
      footer={
        <View style={styles.footerBtn}>
          <PrimaryButton label="Պահպանել" disabled={!valid} onPress={() => setDone(true)} />
        </View>
      }
    >
      <PageHeader title="Փոխել էլ. հասցե" onBack={() => navigation.goBack()} />
      <View style={styles.headerLine} />
      <View style={styles.form}>
        <Field label="Էլ. հասցե" value={email} onChangeText={setEmail} />
      </View>
      <SuccessModal
        visible={done}
        title="Էլ. հասցեն փոխվեց"
        message="Նոր հասցեն պահպանված է"
        onClose={() => {
          updateProfile({ email: email.trim() });
          setDone(false);
          navigation.goBack();
        }}
      />
    </Screen>
  );
};

export const ChangePhoneScreen = ({ navigation }) => {
  const user = useProfile();
  const [phone, setPhone] = useState(user.phone);
  return (
    <Screen
      scroll
      footer={
        <View style={styles.footerBtn}>
          <PrimaryButton
            label="Շարունակել"
            disabled={phone.trim().length < 8}
            onPress={() => navigation.navigate(P.PHONE_CODE, { phone: phone.trim() })}
          />
        </View>
      }
    >
      <PageHeader title="Փոխել հեռախոսահամարը" onBack={() => navigation.goBack()} />
      <View style={styles.headerLine} />
      <View style={styles.form}>
        <Field label="Հեռախոսահամար" value={phone} onChangeText={setPhone} />
      </View>
    </Screen>
  );
};

export const PhoneCodeScreen = ({ navigation, route }) => {
  const t = useT();
  const [digits, setDigits] = useState(['', '', '', '']);
  const [done, setDone] = useState(false);
  const refs = useRef([]);
  const ready = digits.every(Boolean);
  const setDigit = (index, value) => {
    const char = value.replace(/\D/g, '').slice(-1);
    setDigits(prev => {
      const next = [...prev];
      next[index] = char;
      return next;
    });
    if (char && refs.current[index + 1]) {
      refs.current[index + 1].focus();
    }
  };
  return (
    <Screen
      scroll
      footer={
        <View style={styles.footerBtn}>
          <PrimaryButton label="Հաստատել" disabled={!ready} onPress={() => setDone(true)} />
        </View>
      }
    >
      <PageHeader title="Փոխել հեռախոսահամարը" onBack={() => navigation.goBack()} />
      <View style={styles.headerLine} />
      <View style={styles.form}>
        <Text style={styles.bodyText}>{t('Մուտքագրեք հաստատման կոդը')}</Text>
        <View style={[styles.otpRow, styles.blockTopLg]}>
          {digits.map((digit, index) => (
            <TextInput
              key={`d-${index}`}
              ref={node => {
                refs.current[index] = node;
              }}
              value={digit}
              onChangeText={value => setDigit(index, value)}
              keyboardType="number-pad"
              maxLength={1}
              style={styles.otpBox}
            />
          ))}
        </View>
      </View>
      <SuccessModal
        visible={done}
        title="Հեռախոսահամարը փոխվեց"
        message="Նոր համարը հաստատված է"
        onClose={() => {
          if (route.params?.phone) {
            updateProfile({ phone: route.params.phone });
          }
          setDone(false);
          navigation.pop(2);
        }}
      />
    </Screen>
  );
};

export const DeleteAccountScreen = ({ navigation }) => {
  const t = useT();
  // A Google account has no password to confirm with.
  const google = useGoogleSession();
  return (
  <Screen
    scroll
    footer={
      <View style={styles.footerBtn}>
        <PrimaryButton
          label="Շարունակել"
          onPress={() => navigation.navigate(google ? P.DELETE_FINAL : P.DELETE_PASSWORD)}
        />
      </View>
    }
  >
    <PageHeader title="Ջնջել հաշիվը" onBack={() => navigation.goBack()} />
    <View style={styles.centerBlock}>
      <WarnCircleIcon />
      <Text style={styles.centerTitle}>{t('Դուք պատրաստվում եք ջնջել ձեր հաշիվը')}</Text>
      <Text style={styles.centerBody}>
        {t('30 օրվա ընթացքում ակտիվության բացակայության դեպքում ձեր հաշիվը կջնջվի մշտապես')}
      </Text>
    </View>
  </Screen>
  );
};

export const DeletePasswordScreen = ({ navigation }) => {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  return (
    <Screen
      scroll
      footer={
        <View style={styles.footerBtn}>
          <PrimaryButton
            label="Հաստատել"
            disabled={!password}
            onPress={() => navigation.navigate(P.DELETE_FINAL)}
          />
        </View>
      }
    >
      <PageHeader title="Հաստատել գործողությունը" onBack={() => navigation.goBack()} />
      <View style={styles.form}>
        <Text style={[styles.bodyText, styles.spacedBottom]}>
          Մուտքագրեք ձեր գաղտնաբառը, որպեսզի հաստատեք հաշվի ջնջումը
        </Text>
        <Field
          value={password}
          onChangeText={setPassword}
          secure={!show}
          right={
            <TouchableOpacity onPress={() => setShow(value => !value)}>
              <EyeIcon off={!show} />
            </TouchableOpacity>
          }
        />
      </View>
    </Screen>
  );
};

export const DeleteFinalScreen = ({ navigation }) => {
  const t = useT();
  return (
  <Screen
    scroll
    footer={
      <View style={styles.footerBtn}>
        <PrimaryButton label="Ջնջել հաշիվը" onPress={() => navigation.navigate(P.DELETE_DONE)} />
      </View>
    }
  >
    <PageHeader title="Վերջին հաստատում" onBack={() => navigation.goBack()} />
    <View style={styles.headerLine} />
    <View style={styles.form}>
      <Text style={styles.bodyText}>
        {t('Վստահ եք, որ ցանկանում եք ջնջել հաշիվը? Ձեր տվյալները հնարավոր չի լինի վերականգնել:')}
      </Text>
    </View>
  </Screen>
  );
};

export const DeleteDoneScreen = ({ navigation }) => {
  const t = useT();
  return (
  <Screen
    scroll
    footer={
      <View style={styles.footerBtn}>
        <PrimaryButton label="Լավ" onPress={() => navigation.popToTop()} />
      </View>
    }
  >
      <PageHeader title="Վերջին հաստատում" onBack={() => navigation.popToTop()} />
      <View style={styles.headerLine} />
      <View style={styles.centerBlock}>
        <CheckCircleIcon />
        <Text style={styles.centerTitle}>{t('Ձեր հաշիվը հաջողությամբ ջնջվեց')}</Text>
      </View>
    </Screen>
  );
};

const HELP = [
  {
    key: 'faq',
    title: 'Հաճախ տրվող հարցեր',
    sub: 'Գտեք պատասխաններ տարածված հարցերի',
    route: P.FAQ,
  },
  {
    key: 'report',
    title: 'Հայտնել խնդրի մասին',
    sub: 'Նկարագրեք խնդիրը և ուղարկեք մեզ',
    route: P.REPORT,
  },
  {
    key: 'chat',
    title: 'Կապ մեզ հետ',
    sub: 'Գրեք աջակցման թիմին',
    route: P.SUPPORT,
  },
];

export const HelpScreen = ({ navigation }) => {
  const t = useT();
  return (
  <Screen scroll>
    <PageHeader title="Օգնություն" onBack={() => navigation.goBack()} />
    <View style={styles.headerLine} />
    <View style={[styles.form, styles.blockTopLg]}>
      {HELP.map(item => (
        <TouchableOpacity
          key={item.key}
          style={styles.helpCard}
          onPress={() => navigation.navigate(item.route)}
        >
          <View style={styles.helpText}>
            <Text style={styles.helpTitle}>{t(item.title)}</Text>
            <Text style={styles.helpSub}>{t(item.sub)}</Text>
          </View>
          <ChevronRight />
        </TouchableOpacity>
      ))}
    </View>
  </Screen>
  );
};

export const FaqScreen = ({ navigation }) => {
  const t = useT();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const items = FAQS.filter(item => t(item).toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Screen scroll>
      <PageHeader title="Հաճախ տրվող հարցեր" onBack={() => navigation.goBack()} />
      <SearchField value={query} onChangeText={setQuery} />
      <View style={styles.form}>
        {items.map(item => (
          <View key={item}>
            <TouchableOpacity style={styles.faqRow} onPress={() => setOpen(open === item ? null : item)}>
              <Text style={styles.faqQ}>{t(item)}</Text>
              <ChevronRight />
            </TouchableOpacity>
            {open === item ? (
              <Text style={styles.faqA}>
                {t('Բացեք համապատասխան բաժինը կարգավորումներից և հետևեք էկրանի քայլերին։ Եթե հարցը մնա, գրեք աջակցմանը։')}
              </Text>
            ) : null}
          </View>
        ))}
        <TouchableOpacity style={styles.helpCard} onPress={() => navigation.navigate(P.SUPPORT)}>
          <View style={styles.helpText}>
            <Text style={styles.helpTitle}>{t('Չգտա՞ք պատասխանը')}</Text>
            <Text style={styles.helpSub}>{t('Գրեք մեզ')}</Text>
          </View>
          <ChevronRight />
        </TouchableOpacity>
      </View>
    </Screen>
  );
};

export const ReportScreen = ({ navigation }) => {
  const t = useT();
  const [text, setText] = useState('');
  const [images, setImages] = useState([]);
  const [done, setDone] = useState(false);
  return (
    <Screen
      scroll
      footer={
        <View style={styles.footerBtn}>
          <PrimaryButton label="Ուղարկել" disabled={!text.trim()} onPress={() => setDone(true)} />
        </View>
      }
    >
      <PageHeader title="Հայտնել խնդրի մասին" onBack={() => navigation.goBack()} />
      <View style={styles.headerLine} />
      <View style={styles.form}>
        <Text style={styles.bodyText}>{t('Ներկայացրեք խնդիրը և մենք կփորձենք շտկել այն')}</Text>
        <Text style={[styles.fieldLabel, styles.blockTopLg]}>{t('Նկարագրեք խնդիրը')}</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          style={styles.textArea}
        />
        <TouchableOpacity
          style={styles.addImage}
          onPress={() => setImages(list => [...list, list.length])}
        >
          <ImageAddIcon />
          <Text style={styles.addImageText}>{t('Ավելացնել նկար')}</Text>
        </TouchableOpacity>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imageRow}>
          {images.map(id => (
            <View key={id} style={[styles.imageSlot, styles.slotGap]} />
          ))}
        </ScrollView>
      </View>
      <SuccessModal
        visible={done}
        title="Հաղորդումը ուղարկվեց"
        message="Շնորհակալություն, մենք կդիտարկենք խնդիրը"
        onClose={() => {
          setDone(false);
          navigation.goBack();
        }}
      />
    </Screen>
  );
};

export const SupportChatScreen = ({ navigation }) => {
  const [text, setText] = useState('');
  const [messages, setMessages] = useState(THREAD.filter(item => item.type !== 'image'));
  const send = () => {
    const value = text.trim();
    if (!value) {
      return;
    }
    setMessages(list => [...list, { id: `s-${Date.now()}`, type: 'out', text: value }]);
    setText('');
  };
  return (
    <Screen
      footer={
        <ChatComposer value={text} onChangeText={setText} onSend={send} />
      }
    >
      <PageHeader title="Կապ մեզ հետ" onBack={() => navigation.goBack()} />
      <View style={styles.headerLine} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        {messages.map(item => {
          if (item.type === 'date') {
            return (
              <Text key={item.id} style={styles.dateLabel}>
                {item.text}
              </Text>
            );
          }
          if (item.type === 'voice') {
            return (
              <VoiceBubble
                key={item.id}
                id={item.id}
                mine={item.mine}
                duration={item.duration}
                uri={item.uri}
                bars={item.bars}
              />
            );
          }
          const mine = item.type === 'out';
          return (
            <View key={item.id} style={[styles.bubbleWrap, mine ? styles.bubbleOut : styles.bubbleIn]}>
              <Text style={mine ? styles.bubbleTextOut : styles.bubbleTextIn}>{item.text}</Text>
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
};
