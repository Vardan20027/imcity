import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { CommonActions } from '@react-navigation/native';
import { ClockIcon, PhoneIcon, WebIcon } from '../icons';
import { CloseIcon, MailIcon } from '../../profile/icons';
import MIcon from '../../../../components/svgs';
import { ICON_NAMES } from '../../../../components/svgs/icon_names';
import { normalize } from '../../../../assets/deviceInfo/normalize';
import { ROUT_NAMES } from '../../../../constants/rout';
import pickImage, { LOGO_OPTIONS } from '../../../../utils/pickImage';
import { saveCreatedBusiness } from './store';
import { useReg } from './context';
import {
  BENEFITS,
  DAYS,
  REG,
  emptySchedule,
  formatClock,
  formatHours,
  withHandle,
} from './data';
import {
  BenefitIcon,
  CenterCamera,
  CategorySheet,
  DayMenu,
  DaySelect,
  LogoPicker,
  RegField,
  RegHeader,
  RegScreen,
  RoundButton,
  TimeSheet,
} from './parts';
import styles from './styles';
import { imageSource } from '../../../../state/reads/shape';
import {
  useCreatePlaceMutation,
  useGetCategoriesQuery,
  useGetCitiesQuery,
  useSavePlaceHoursMutation,
  useUploadPlaceGalleryMutation,
} from '../../../../state/api';
import { createdId, isNewFile, workingTimesBody } from '../../../../state/api/owner';
import { logActionError } from '../../../../state/api/useActions';
import { SaveError } from '../../profile/parts';
import { useProfile } from '../../profile/data';
import { useT } from '../../../../locales/useT';


const patchList = (list, index, next) => list.map((item, itemIndex) => (itemIndex === index ? next : item));

export const IntroScreen = ({ navigation }) => {
  const t = useT();
  return (
    <RegScreen
      header={<RegHeader title="Ստեղծել բիզնես էջ" onBack={() => navigation.goBack()} />}
      label="Սկսել"
      onPress={() => navigation.navigate(REG.BASICS)}
    >
      <View style={styles.art} />
      <View style={styles.benefits}>
        {BENEFITS.map(item => (
          <View key={item.id} style={styles.benefit}>
            <View style={styles.benefitIcon}>
              <BenefitIcon id={item.id} />
            </View>
            <Text style={styles.benefitText}>{t(item.text)}</Text>
          </View>
        ))}
      </View>
    </RegScreen>
  );
};

export const BasicsScreen = ({ navigation }) => {
  const t = useT();
  const { draft, update } = useReg();
  const me = useProfile();
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const { data: categories } = useGetCategoriesQuery();
  // The chosen category's sub-categories (from /categories); the field
  // shows only when it has some, and choosing one is optional.
  const subCategories =
    (categories || []).find(item => String(item.id) === String(draft.categoryId))?.subCategories || [];
  const { data: cities } = useGetCitiesQuery();
  // The city defaults to the owner's own.
  const cityId = draft.cityId ?? me.cityId ?? null;
  const city = draft.city || (cities || []).find(item => String(item.id) === String(cityId))?.name || '';
  const ready = draft.name.trim().length > 0 && draft.categoryId != null && cityId != null;

  return (
    <RegScreen
      step={1}
      onBack={() => navigation.goBack()}
      disabled={!ready}
      onPress={() => {
        if (draft.cityId == null) update({ cityId, city });
        navigation.navigate(REG.CONTACT);
      }}
    >
      <Text style={styles.title}>{t('Հիմնական տեղեկություններ')}</Text>
      <LogoPicker
        source={imageSource(draft.logo)}
        onPress={async () => {
          try {
            const logo = await pickImage(LOGO_OPTIONS);
            if (logo) update({ logo });
          } catch (error) {
            logActionError('logo pick', error);
          }
        }}
      />
      <RegField
        label="Բիզնեսի անուն"
        value={draft.name}
        onChangeText={name => update({ name })}
        placeholder="Անվանում"
        autoCapitalize="words"
      />
      <RegField
        label="Կատեգորիա"
        value={t(draft.category)}
        placeholder="Ընտրել"
        onPress={() => setCategoryOpen(true)}
        right={
          <MIcon name={ICON_NAMES.ARROWS.DOWN} width={normalize(16)} height={normalize(16)} />
        }
      />
      {subCategories.length ? (
        <RegField
          label="Ենթակատեգորիա"
          value={t(draft.subCategory)}
          placeholder="Ընտրել"
          onPress={() => setSubOpen(true)}
          right={
            <MIcon name={ICON_NAMES.ARROWS.DOWN} width={normalize(16)} height={normalize(16)} />
          }
        />
      ) : null}
      <RegField
        label="Քաղաք"
        value={t(city)}
        placeholder="Ընտրել"
        onPress={() => setCityOpen(true)}
        right={
          <MIcon name={ICON_NAMES.ARROWS.DOWN} width={normalize(16)} height={normalize(16)} />
        }
      />
      <RegField
        label="Նկարագրություն"
        value={draft.description}
        onChangeText={description => update({ description })}
        placeholder="Հանգիստ վայր, համեղ ուտեստներ"
      />
      <CategorySheet
        visible={categoryOpen}
        items={categories || []}
        value={draft.categoryId}
        onClose={() => setCategoryOpen(false)}
        onSelect={item => {
          // Another category's sub-category no longer fits.
          const keep = item.id === draft.categoryId;
          update({
            category: item.name,
            categoryId: item.id,
            ...(keep ? {} : { subCategory: '', subCategoryId: null }),
          });
          setCategoryOpen(false);
        }}
      />
      <CategorySheet
        visible={subOpen}
        items={subCategories}
        value={draft.subCategoryId}
        onClose={() => setSubOpen(false)}
        onSelect={item => {
          // Tapping the chosen one again clears it.
          const same = item.id === draft.subCategoryId;
          update({ subCategory: same ? '' : item.name, subCategoryId: same ? null : item.id });
          setSubOpen(false);
        }}
      />
      <CategorySheet
        visible={cityOpen}
        items={(cities || []).map(item => ({ id: item.id, name: t(item.name) }))}
        value={cityId}
        onClose={() => setCityOpen(false)}
        onSelect={item => {
          update({ city: item.name, cityId: item.id });
          setCityOpen(false);
        }}
      />
    </RegScreen>
  );
};

export const ContactScreen = ({ navigation }) => {
  const t = useT();
  const { draft, update } = useReg();
  const [openDays, setOpenDays] = useState(null);
  const [openTime, setOpenTime] = useState(null);
  const ready = draft.phone.trim().length > 0;

  const setEmails = emails => update({ emails });
  const setSchedules = schedules => update({ schedules });

  const updateSchedule = (index, next) => {
    setSchedules(patchList(draft.schedules, index, { ...draft.schedules[index], ...next }));
  };

  return (
    <RegScreen
      step={2}
      onBack={() => navigation.goBack()}
      disabled={!ready}
      onPress={() => navigation.navigate(REG.PHOTOS)}
    >
      <Text style={styles.title}>{t('Կապ և աշխատաժամեր')}</Text>
      <RegField
        label="Հեռախոսահամար"
        value={draft.phone}
        onChangeText={phone => update({ phone })}
        placeholder="+374"
        keyboardType="phone-pad"
      />
      <RegField
        label="Վեբկայք"
        value={draft.website}
        onChangeText={website => update({ website })}
        placeholder="www.example.com"
        keyboardType="url"
      />
      {draft.emails.map((email, index) => (
        <RegField
          key={`email-${index}`}
          label={index === 0 ? 'Էլ. հասցե' : 'Նոր էլ. հասցե'}
          value={email}
          onChangeText={value => setEmails(patchList(draft.emails, index, value))}
          placeholder="email@gmail.com"
          keyboardType="email-address"
          right={
            index === draft.emails.length - 1 ? (
              <RoundButton label="+" onPress={() => setEmails([...draft.emails, ''])} />
            ) : (
              <RoundButton
                label="-"
                onPress={() => setEmails(draft.emails.filter((_, itemIndex) => itemIndex !== index))}
              />
            )
          }
        />
      ))}
      <Text style={styles.hoursHead}>{t('Աշխատաժամեր')}</Text>
      {draft.schedules.map((row, index) => (
        <View key={`hours-${index}`} style={styles.hourRow}>
          <View style={styles.hourLine}>
            <DaySelect
              days={row.days}
              onToggle={() => setOpenDays(openDays === index ? null : index)}
            />
            <TouchableOpacity
              style={styles.timeChip}
              onPress={() => {
                setOpenDays(null);
                setOpenTime(index);
              }}
            >
              <Text style={styles.timeText}>
                {`${formatClock(row.start)} - ${formatClock(row.end)}`}
              </Text>
            </TouchableOpacity>
            <RoundButton
              label="+"
              onPress={() => setSchedules([...draft.schedules, emptySchedule()])}
            />
            <RoundButton
              label="-"
              onPress={() => {
                if (draft.schedules.length === 1) {
                  setSchedules([emptySchedule()]);
                  return;
                }
                setSchedules(draft.schedules.filter((_, itemIndex) => itemIndex !== index));
              }}
            />
          </View>
          {openDays === index ? (
            <DayMenu days={row.days} onChange={days => updateSchedule(index, { days })} />
          ) : null}
        </View>
      ))}
      <TimeSheet
        visible={openTime !== null}
        start={openTime === null ? '10:00' : draft.schedules[openTime].start}
        end={openTime === null ? '20:00' : draft.schedules[openTime].end}
        onClose={() => setOpenTime(null)}
        onConfirm={(start, end) => {
          updateSchedule(openTime, { start, end });
          setOpenTime(null);
        }}
      />
    </RegScreen>
  );
};

const PhotoTile = ({ source, onPress, onRemove, add }) => {
  const t = useT();
  const Shell = onPress ? TouchableOpacity : View;
  const pressable = onPress ? { activeOpacity: 0.85, onPress } : null;
  return (
    <Shell style={styles.tile} {...pressable}>
      {source ? <Image source={source} style={styles.tileImage} /> : null}
      {add ? (
        <>
          <CenterCamera />
          <Text style={styles.addLabel}>{t('Ավելացնել')}</Text>
        </>
      ) : null}
      {onRemove ? (
        <TouchableOpacity style={styles.remove} onPress={onRemove}>
          <CloseIcon color="#FFFFFF" size={12} />
        </TouchableOpacity>
      ) : null}
    </Shell>
  );
};

export const PhotosScreen = ({ navigation }) => {
  const t = useT();
  const { draft, update } = useReg();

  const pickPhoto = pickImage;

  const addPhoto = async () => {
    try {
      const file = await pickPhoto();
      if (file) update({ photos: [...draft.photos, file] });
    } catch (error) {
      logActionError('photo pick', error);
    }
  };

  return (
    <RegScreen
      step={3}
      onBack={() => navigation.goBack()}
      disabled={!draft.cover?.uri}
      onPress={() => navigation.navigate(REG.PREVIEW)}
    >
      <Text style={styles.title}>{t('Գլխավոր լուսանկար կամ տեսանյութ')}</Text>
      <TouchableOpacity
        style={styles.cover}
        activeOpacity={0.85}
        onPress={async () => {
          try {
            const file = await pickPhoto();
            if (file) update({ cover: file });
          } catch (error) {
            logActionError('cover pick', error);
          }
        }}
      >
        {draft.cover ? <Image source={imageSource(draft.cover)} style={styles.coverImage} /> : <CenterCamera />}
      </TouchableOpacity>
      <Text style={styles.blockTitle}>{t('Լուսանկարներ')}</Text>
      <View style={styles.grid}>
        <PhotoTile add onPress={addPhoto} />
        {draft.photos.map((image, index) => (
          <PhotoTile
            key={`${index}`}
            source={imageSource(image)}
            onRemove={() => update({ photos: draft.photos.filter((_, itemIndex) => itemIndex !== index) })}
          />
        ))}
      </View>
    </RegScreen>
  );
};

const InfoLine = ({ icon, text }) =>
  text ? (
    <View style={styles.infoLine}>
      {icon}
      <Text style={styles.infoText}>{text}</Text>
    </View>
  ) : null;

// The local copy of the business for the owner pages (useBusinessPage).
const localBusiness = (draft, id) => ({
  id,
  placeId: id,
  name: draft.name.trim(),
  handle: withHandle(draft.handle, draft.name),
  logo: draft.logo,
  category: draft.category,
  description: (draft.description || '').trim() || draft.category,
  caption: draft.category,
  phone: draft.phone.trim(),
  website: draft.website.trim(),
  hours: formatHours(draft.schedules),
  emails: draft.emails.map(item => item.trim()).filter(Boolean),
  cover: draft.cover,
  photos: draft.photos,
  schedules: draft.schedules,
  location: '',
});

// Creates the place, then its hours and photos. Each step that went
// through is kept in the draft, so a retry after a later step failed
// carries on from there and never creates the place twice. A second tap
// while it runs is ignored.
const useCreateBusiness = () => {
  const { draft, update } = useReg();
  const [createPlace] = useCreatePlaceMutation();
  const [saveHours] = useSavePlaceHoursMutation();
  const [uploadGallery] = useUploadPlaceGalleryMutation();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async () => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError(null);
    let step = 'place create';
    try {
      let id = draft.placeId;
      if (id == null) {
        const created = await createPlace(draft).unwrap();
        id = createdId(created);
        if (id == null) {
          // Created, but the reply names no id: the later steps can't run.
          if (__DEV__) console.log(`place create: no id in reply, keys: ${Object.keys(created || {}).join(', ')}`);
          id = false;
        }
        update({ placeId: id });
      }
      if (id && !draft.hoursSaved) {
        step = 'place hours';
        const body = workingTimesBody(draft.schedules, DAYS);
        if (body.working_times.length) await saveHours({ id, body }).unwrap();
        update({ hoursSaved: true });
      }
      if (id) {
        // One photo per request: the server refuses a request over 1 MB.
        // `galleryDone` counts those already sent, so a retry skips them.
        step = 'place gallery';
        const files = draft.photos.filter(isNewFile);
        for (let done = draft.galleryDone || 0; done < files.length; done += 1) {
          await uploadGallery({ placeId: id, files: [files[done]] }).unwrap();
          update({ galleryDone: done + 1 });
        }
      }
      saveCreatedBusiness(localBusiness(draft, id || null));
      return true;
    } catch (submitError) {
      logActionError(step, submitError);
      setError(submitError);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return { submit, busy, error };
};

export const PreviewScreen = ({ navigation }) => {
  const t = useT();
  const { draft } = useReg();
  const { submit, busy, error } = useCreateBusiness();
  const handle = withHandle(draft.handle, draft.name);
  const hours = formatHours(draft.schedules);
  const emails = draft.emails.map(item => item.trim()).filter(Boolean).join('\n');

  return (
    // Sends from here: the success screen only shows once the place exists.
    <RegScreen
      step={4}
      onBack={() => navigation.goBack()}
      disabled={busy}
      error={<SaveError error={error} />}
      onPress={async () => {
        if (await submit()) navigation.navigate(REG.SUCCESS);
      }}
    >
      <Text style={styles.title}>{t('Նախադիտում')}</Text>
      <View style={styles.previewLogo}>
        {draft.logo ? <Image source={imageSource(draft.logo)} style={styles.logoImage} /> : <Text style={styles.logoWord}>Logo</Text>}
      </View>
      <Text style={styles.previewName}>{draft.name}</Text>
      {handle ? <Text style={styles.previewHandle}>{handle}</Text> : null}
      {draft.category ? <Text style={styles.previewCategory}>{t(draft.category)}</Text> : null}
        {draft.cover ? (
        <View style={styles.previewCover}>
          <Image source={imageSource(draft.cover)} style={styles.coverImage} />
        </View>
      ) : null}
      <View style={styles.infoList}>
        <InfoLine icon={<PhoneIcon />} text={draft.phone.trim()} />
        <InfoLine icon={<WebIcon />} text={draft.website.trim()} />
        <InfoLine icon={<MailIcon />} text={emails} />
        <InfoLine icon={<ClockIcon />} text={hours} />
      </View>
      {draft.photos.length ? (
        <View style={[styles.grid, styles.previewGrid]}>
          {draft.photos.map((image, index) => (
            <View key={`${index}`} style={styles.tile}>
              <Image source={imageSource(image)} style={styles.tileImage} />
            </View>
          ))}
        </View>
      ) : null}
    </RegScreen>
  );
};

const SuccessMark = () => (
  <View style={styles.successMark}>
    <Text style={styles.successCheck}>✓</Text>
  </View>
);

export const SuccessScreen = ({ navigation }) => {
  const t = useT();
  // The place was created on the Preview step; this only opens its page.
  const finish = () => {
    const root = navigation.getParent();
    if (!root) {
      navigation.navigate(ROUT_NAMES.BUSINESS_INFO);
      return;
    }
    root.dispatch(state => {
      const routes = state.routes.filter(route => route.name !== ROUT_NAMES.BUSINESS_REGISTER);
      const next = [...routes, { name: ROUT_NAMES.BUSINESS_INFO }];
      return CommonActions.reset({
        ...state,
        routes: next,
        index: next.length - 1,
      });
    });
  };

  return (
    <RegScreen
      header={<RegHeader title="" onBack={() => navigation.goBack()} />}
      label="Բացել էջը"
      onPress={finish}
      scroll={false}
    >
      <View style={styles.successBody}>
        <SuccessMark />
        <Text style={styles.successTitle}>{t('Բիզնես էջը հաջողությամբ ստեղծվեց')}</Text>
        <Text style={styles.successCopy}>{t('Ձեր էջն այժմ ակտիվ է և տեսանելի հավելվածում')}</Text>
      </View>
    </RegScreen>
  );
};
