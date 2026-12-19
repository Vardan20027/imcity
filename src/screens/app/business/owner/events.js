import React, { useMemo, useRef, useState } from 'react';
import { View, Text, Image, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MIcon from '../../../../components/svgs';
import { normalize } from '../../../../assets/deviceInfo/normalize';
import { EMOTIONS } from '../../../../constants/emotions/data';
import { CONTACTS } from '../../profile/data';
import { PageHeader, PrimaryButton, BottomSheet, SheetAction, SaveError } from '../../profile/parts';
import { PencilIcon, ShareIcon, TrashIcon } from '../../profile/icons';
import { PinIcon } from '../icons';
import { GALLERY, cycleAsset } from '../register/data';
import { RegField } from '../register/parts';
import { saveOwnerEvents, useOwnerEvents } from './store';
import styles from './styles';
import { useLanguage, useT } from '../../../../locales/useT';
import CalendarModal from '../../../../components/calendar/calendarModal';
import LoadState, { loadProps } from '../../../../components/loadState';
import { TimeSheet } from '../register/parts';
import { useEmotionChoices } from '../share';
import { usePlaceEvents } from '../tabs';
import {
  useCreateEventMutation,
  useDeleteEventMutation,
  useGetEventGoingsInfiniteQuery,
  useUpdateEventMutation,
} from '../../../../state/api';
import { countdown, formatDay, formatPrice, formatTime, mapEvent } from '../../../../state/api/content';
import { eventDates, eventMissing } from '../../../../state/api/owner';
import { nearEnd, usePagedList } from '../../../../state/api/paging';
import { personOf } from '../../../../state/api/social';
import { logActionError, useRequest } from '../../../../state/api/useActions';
import { imageSource } from '../../../../state/reads/shape';
import pickImage from '../../../../utils/pickImage';


const NAMES = [
  'Անի Հովհաննիսյան',
  'Ալեքս Բարսեղյան',
  'Լիլիթ Գևորգյան',
  'Մարիամ Պետրոսյան',
  'Արամ Սարգսյան',
  'Նարե Ավետիսյան',
  'Տիգրան Հակոբյան',
];

const emotionStyle = (on, color) => [
  styles.emotion,
  on && { backgroundColor: color, borderColor: color },
];

const LocalEventPane = ({ navigation }) => {
  const t = useT();
  const events = useOwnerEvents();
  return (
    <View>
      <TouchableOpacity
        style={styles.addBtn}
        onPress={() => navigation.navigate('OwnerEventForm')}
      >
        <Text style={styles.addBtnText}>{t('Ավելացնել միջոցառում')}</Text>
      </TouchableOpacity>
      {events.map(item => (
        <TouchableOpacity
          key={item.id}
          style={styles.card}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('OwnerEventDetail', { id: item.id })}
        >
          {item.cover ? <Image source={item.cover} style={styles.cover} /> : <View style={styles.cover} />}
          <View style={styles.cardBody}>
            <Text style={styles.title}>{item.name}</Text>
            <Text style={styles.meta}>
              {[item.date, item.time, item.countdown].filter(Boolean).join(' · ')}
            </Text>
            <Text style={styles.price}>{item.price}</Text>
          </View>
        </TouchableOpacity>
      ))}
      {!events.length ? <Text style={styles.hint}>{t('Միջոցառումներ դեռ չկան')}</Text> : null}
    </View>
  );
};

const LocalEventForm = ({ navigation, route }) => {
  const t = useT();
  const events = useOwnerEvents();
  const current = events.find(item => item.id === route.params?.id);
  const [cover, setCover] = useState(current?.cover || null);
  const [name, setName] = useState(current?.name || '');
  const [date, setDate] = useState(current?.date || '');
  const [time, setTime] = useState(current?.time || '');
  const [price, setPrice] = useState(current?.price || '');
  const [location, setLocation] = useState(current?.location || '');
  const [description, setDescription] = useState(current?.description || '');
  const [picked, setPicked] = useState(() => new Set(current?.emotions || []));

  const toggle = id => {
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 3) {
        next.add(id);
      }
      return next;
    });
  };

  const save = () => {
    const next = {
      id: current?.id || `event-${Date.now()}`,
      name: name.trim(),
      date,
      time,
      price,
      location,
      description,
      cover,
      countdown: current?.countdown || '',
      past: current?.past || false,
      joined: current?.joined || '0',
      emotions: [...picked],
    };
    const list = current
      ? events.map(item => (item.id === current.id ? next : item))
      : [next, ...events];
    saveOwnerEvents(list);
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader
        title={current ? 'Խմբագրել' : 'Ավելացնել միջոցառում'}
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.hero} onPress={() => setCover(cycleAsset(cover, GALLERY))}>
          {cover ? <Image source={cover} style={styles.heroFill} /> : <Text style={styles.plus}>+</Text>}
        </TouchableOpacity>
        <View style={styles.block}>
          <Text style={styles.label}>{t('Էմոցիա')}</Text>
          <View style={styles.emotions}>
            {EMOTIONS.map(item => {
              const on = picked.has(item.id);
              return (
                <TouchableOpacity key={item.id} style={emotionStyle(on, item.backgroundColor)} onPress={() => toggle(item.id)}>
                  <MIcon
                    name={item.icon}
                    width={normalize(20)}
                    height={normalize(20)}
                    color={on ? item.color : '#7B7B7B'}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
          <RegField label="Անվանում" value={name} onChangeText={setName} />
          <RegField label="Ամսաթիվ" value={date} onChangeText={setDate} />
          <RegField label="Ժամ" value={time} onChangeText={setTime} />
          <RegField label="Գին" value={price} onChangeText={setPrice} />
          <TouchableOpacity style={styles.map} onPress={() => setLocation('Երևան')}>
            <PinIcon />
            <Text style={styles.hint}>{location || t('Նշեք վայրը')}</Text>
          </TouchableOpacity>
          <Text style={styles.label}>{t('Նկարագրություն')}</Text>
          <View style={styles.area}>
            <TextInput
              value={description}
              onChangeText={setDescription}
              multiline
              style={styles.areaInput}
            />
          </View>
          <PrimaryButton label="Պահպանել" disabled={!name.trim()} onPress={save} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const LocalEventDetail = ({ navigation, route }) => {
  const t = useT();
  const events = useOwnerEvents();
  const event = events.find(item => item.id === route.params?.id);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  if (!event) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <PageHeader title="Միջոցառում" onBack={() => navigation.goBack()} />
      </SafeAreaView>
    );
  }
  const remove = () => {
    saveOwnerEvents(events.filter(item => item.id !== event.id));
    navigation.goBack();
  };
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader
        title={event.name}
        onBack={() => navigation.goBack()}
        right={
          <TouchableOpacity onPress={() => setMenu(true)}>
            <Text style={styles.title}>•••</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView>
        {event.cover ? <Image source={event.cover} style={styles.hero} /> : <View style={styles.hero} />}
        <View style={styles.block}>
          <View style={styles.pills}>
            {event.date ? (
              <View style={styles.pill}>
                <Text style={styles.pillText}>{event.date} {event.time}</Text>
              </View>
            ) : null}
            {event.countdown ? (
              <View style={styles.pill}>
                <Text style={styles.pillText}>{event.countdown}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.body}>{event.description}</Text>
          {event.location ? (
            <View style={styles.row}>
              <PinIcon />
              <Text style={styles.meta}>{event.location}</Text>
            </View>
          ) : null}
          <Text style={styles.price}>{event.price}</Text>
          <TouchableOpacity onPress={() => navigation.navigate('OwnerParticipants', { count: event.joined })}>
            <Text style={styles.label}>{t('Մասնակիցներ')} {event.joined}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      <BottomSheet visible={menu} onClose={() => setMenu(false)}>
        <SheetAction
          icon={<PencilIcon />}
          label="Խմբագրել"
          onPress={() => {
            setMenu(false);
            navigation.navigate('OwnerEventForm', { id: event.id });
          }}
        />
        <SheetAction
          icon={<ShareIcon />}
          label="Վիճակագրություն"
          onPress={() => {
            setMenu(false);
            navigation.navigate('OwnerEventStats', { id: event.id });
          }}
        />
        <SheetAction
          icon={<TrashIcon />}
          label="Ջնջել"
          danger
          onPress={() => {
            setMenu(false);
            setConfirm(true);
          }}
        />
      </BottomSheet>
      <BottomSheet visible={confirm} onClose={() => setConfirm(false)}>
        <Text style={styles.sheetText}>{t('Ջնջե՞լ իրադարձությունը: Այս գործողությունը հնարավոր չի լինի հետարկել:')}</Text>
        <View style={styles.gap} />
        <PrimaryButton label="Ջնջել" onPress={remove} />
      </BottomSheet>
    </SafeAreaView>
  );
};

const LocalEventStats = ({ navigation, route }) => {
  const t = useT();
  const events = useOwnerEvents();
  const event = events.find(item => item.id === route.params?.id);
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title="Միջոցառման վիճակագրություն" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.pad}>
        {event?.cover ? <Image source={event.cover} style={styles.cover} /> : <View style={styles.cover} />}
        <View style={styles.statLine}>
          <Text style={styles.label}>{t('Մասնակիցներ')}</Text>
          <Text style={styles.value}>{event?.joined || '0'}</Text>
        </View>
        <View style={styles.statLine}>
          <Text style={styles.label}>{t('Էմոցիաներ')}</Text>
          <Text style={styles.value}>{event?.emotions?.length || 0}</Text>
        </View>
        <View style={styles.statLine}>
          <Text style={styles.label}>{t('Գին')}</Text>
          <Text style={styles.value}>{event?.price || '—'}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const LocalParticipants = ({ navigation, route }) => {
  const t = useT();
  const count = route.params?.count || '0';
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title="Մասնակիցներ" onBack={() => navigation.goBack()} />
      <Text style={[styles.hint, styles.pad]}>{count} {t('մասնակից')}</Text>
      <ScrollView contentContainerStyle={styles.pad}>
        {NAMES.map((name, index) => (
          <View key={name} style={styles.statLine}>
            <Image source={CONTACTS[index % CONTACTS.length].avatar} style={styles.avatar} />
            <Text style={styles.personName}>{name}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};


// ---- A server place's events (Phase 5) ----
// The pane lists the place's events from /events?place_id=; the form sends
// POST or PUT /events (multipart, state/api/owner.js); the detail deletes
// with DELETE /events/{id}; participants are /events/{id}/goings. Every
// write is silent and shows its error under its button.

const cardOf = (event, lang) => ({
  id: event.id,
  apiId: event.id,
  name: event.name,
  date: formatDay(event.start, lang),
  time: formatTime(event.start),
  countdown: countdown(event.start, lang),
  price: formatPrice(event.price),
  location: event.address,
  description: event.description,
  cover: event.image,
  event,
});

const ServerEventPane = ({ navigation, placeId }) => {
  const t = useT();
  const lang = useLanguage();
  const list = usePlaceEvents(placeId, true);
  const events = useMemo(
    () => list.items.map(item => mapEvent(item, lang)).filter(Boolean).map(event => cardOf(event, lang)),
    [list.items, lang],
  );
  const state = loadProps(list);
  return (
    <View>
      <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('OwnerEventForm', { placeId })}>
        <Text style={styles.addBtnText}>{t('Ավելացնել միջոցառում')}</Text>
      </TouchableOpacity>
      {events.map(item => (
        <TouchableOpacity
          key={item.id}
          style={styles.card}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('OwnerEventDetail', { apiId: item.apiId, placeId, card: item })}
        >
          {item.cover ? <Image source={item.cover} style={styles.cover} /> : <View style={styles.cover} />}
          <View style={styles.cardBody}>
            <Text style={styles.title}>{item.name}</Text>
            <Text style={styles.meta}>{[item.date, item.time, item.countdown].filter(Boolean).join(' · ')}</Text>
            {item.price ? <Text style={styles.price}>{item.price}</Text> : null}
          </View>
        </TouchableOpacity>
      ))}
      {!events.length && (state.loading || state.error) ? <LoadState {...state} /> : null}
      {!events.length && !state.loading && !state.error ? (
        <Text style={styles.hint}>{t('Միջոցառումներ դեռ չկան')}</Text>
      ) : null}
    </View>
  );
};

const clockOf = value => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const ServerEventForm = ({ navigation, route }) => {
  const t = useT();
  const lang = useLanguage();
  const { placeId } = route.params;
  const current = route.params.card?.event || null;
  const choices = useEmotionChoices();
  const [cover, setCover] = useState(current?.image || null);
  const [name, setName] = useState(current?.name || '');
  const [day, setDay] = useState(current?.start ? new Date(current.start) : null);
  const [start, setStart] = useState(clockOf(current?.start) || '19:00');
  const [end, setEnd] = useState(clockOf(current?.end) || '22:00');
  const [price, setPrice] = useState(current?.price == null ? '' : String(current.price));
  const [address, setAddress] = useState(current?.address || '');
  const [description, setDescription] = useState(current?.description || '');
  const [picked, setPicked] = useState(() => new Set(current?.emotionIds || []));
  const [calendar, setCalendar] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [createEvent] = useCreateEventMutation();
  const [updateEvent] = useUpdateEventMutation();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const toggle = id => {
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 3) next.add(id);
      return next;
    });
  };

  const draft = {
    name,
    description,
    placeId,
    address,
    price,
    cover,
    emotionIds: choices.ready ? [...picked] : [],
    ...eventDates(day, start, end),
  };
  const ready = !eventMissing(draft).length;

  const save = async () => {
    if (lock.current || !ready) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      if (current) await updateEvent({ id: current.id, ...draft }).unwrap();
      else await createEvent(draft).unwrap();
      navigation.goBack();
    } catch (saveError) {
      logActionError(current ? 'event update' : 'event create', saveError);
      setError(saveError);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title={current ? 'Խմբագրել' : 'Ավելացնել միջոցառում'} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        <TouchableOpacity
          style={styles.hero}
          onPress={async () => {
            try {
              const picture = await pickImage();
              if (picture) setCover(picture);
            } catch (pickError) {
              logActionError('event cover pick', pickError);
            }
          }}
        >
          {cover ? <Image source={imageSource(cover)} style={styles.heroFill} /> : <Text style={styles.plus}>+</Text>}
        </TouchableOpacity>
        <View style={styles.block}>
          {/* emotion_ids go only on create: the update DTO has none. */}
          {current ? null : (
            <>
              <Text style={styles.label}>{t('Էմոցիա')}</Text>
              <View style={styles.emotions}>
                {choices.list.map(item => {
                  const on = picked.has(item.id);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={emotionStyle(on, item.backgroundColor)}
                      onPress={() => toggle(item.id)}
                      disabled={!choices.ready}
                    >
                      <MIcon name={item.icon} width={normalize(20)} height={normalize(20)} color={on ? item.color : '#7B7B7B'} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}
          <RegField label="Անվանում" value={name} onChangeText={setName} />
          <RegField
            label="Ամսաթիվ"
            value={day ? formatDay(day.toISOString(), lang) : ''}
            placeholder="Ընտրել"
            onPress={() => setCalendar(true)}
          />
          <RegField label="Ժամ" value={`${start} - ${end}`} onPress={() => setTimeOpen(true)} />
          <RegField label="Գին" value={price} onChangeText={setPrice} keyboardType="numeric" />
          <RegField label="Հասցե" value={address} onChangeText={setAddress} />
          <Text style={styles.label}>{t('Նկարագրություն')}</Text>
          <View style={styles.area}>
            <TextInput value={description} onChangeText={setDescription} multiline style={styles.areaInput} />
          </View>
          <SaveError error={error} />
          <PrimaryButton label={t('Պահպանել')} disabled={!ready || busy} onPress={save} />
        </View>
      </ScrollView>
      <CalendarModal
        visible={calendar}
        initialDate={day || undefined}
        onClose={() => setCalendar(false)}
        onConfirm={date => {
          setDay(date);
          setCalendar(false);
        }}
      />
      <TimeSheet
        visible={timeOpen}
        start={start}
        end={end}
        onClose={() => setTimeOpen(false)}
        onConfirm={(from, to) => {
          setStart(from);
          setEnd(to);
          setTimeOpen(false);
        }}
      />
    </SafeAreaView>
  );
};

const useGoingTotal = eventId => {
  const goings = useGetEventGoingsInfiniteQuery({ eventId }, { skip: !eventId });
  const total = goings.data?.pages?.[0]?.meta?.total;
  return total == null ? null : total;
};

const ServerEventDetail = ({ navigation, route }) => {
  const t = useT();
  const { apiId, placeId, card } = route.params;
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [deleteEvent] = useDeleteEventMutation();
  const remove = useRequest(deleteEvent, 'event delete');
  const going = useGoingTotal(apiId);
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader
        title={card?.name || 'Միջոցառում'}
        onBack={() => navigation.goBack()}
        right={
          <TouchableOpacity onPress={() => setMenu(true)}>
            <Text style={styles.title}>•••</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView>
        {card?.cover ? <Image source={card.cover} style={styles.hero} /> : <View style={styles.hero} />}
        <View style={styles.block}>
          <View style={styles.pills}>
            {card?.date ? (
              <View style={styles.pill}>
                <Text style={styles.pillText}>{[card.date, card.time].filter(Boolean).join(' ')}</Text>
              </View>
            ) : null}
            {card?.countdown ? (
              <View style={styles.pill}>
                <Text style={styles.pillText}>{card.countdown}</Text>
              </View>
            ) : null}
          </View>
          {card?.description ? <Text style={styles.body}>{card.description}</Text> : null}
          {card?.location ? (
            <View style={styles.row}>
              <PinIcon />
              <Text style={styles.meta}>{card.location}</Text>
            </View>
          ) : null}
          {card?.price ? <Text style={styles.price}>{card.price}</Text> : null}
          <TouchableOpacity onPress={() => navigation.navigate('OwnerParticipants', { eventId: apiId })}>
            <Text style={styles.label}>{[t('Մասնակիցներ'), going].filter(value => value != null).join(' ')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      <BottomSheet visible={menu} onClose={() => setMenu(false)}>
        <SheetAction
          icon={<PencilIcon />}
          label="Խմբագրել"
          onPress={() => {
            setMenu(false);
            navigation.navigate('OwnerEventForm', { placeId, card });
          }}
        />
        <SheetAction
          icon={<TrashIcon />}
          label="Ջնջել"
          danger
          onPress={() => {
            setMenu(false);
            setConfirm(true);
          }}
        />
      </BottomSheet>
      <BottomSheet visible={confirm} onClose={() => setConfirm(false)}>
        <Text style={styles.sheetText}>{t('Ջնջե՞լ իրադարձությունը: Այս գործողությունը հնարավոր չի լինի հետարկել:')}</Text>
        <View style={styles.gap} />
        <SaveError error={remove.error} />
        <PrimaryButton
          label="Ջնջել"
          disabled={remove.busy}
          onPress={async () => {
            if (await remove.run(apiId)) {
              setConfirm(false);
              navigation.goBack();
            }
          }}
        />
      </BottomSheet>
    </SafeAreaView>
  );
};

// Who is going, from /events/{id}/goings: each row's user (or the row).
const ServerParticipants = ({ navigation, route }) => {
  const t = useT();
  const { eventId } = route.params;
  const list = usePagedList(useGetEventGoingsInfiniteQuery, { eventId }, {});
  const people = useMemo(
    () => list.items.map(row => personOf(row?.user && typeof row.user === 'object' ? row.user : row)).filter(Boolean),
    [list.items],
  );
  const total = list.data?.pages?.[0]?.meta?.total;
  const state = loadProps(list);
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title="Մասնակիցներ" onBack={() => navigation.goBack()} />
      {total != null ? <Text style={[styles.hint, styles.pad]}>{total} {t('մասնակից')}</Text> : null}
      <ScrollView
        contentContainerStyle={styles.pad}
        onScroll={event => nearEnd(event) && list.loadMore()}
        scrollEventThrottle={200}
      >
        {people.map(person => (
          <View key={person.apiId} style={styles.statLine}>
            {person.avatar ? <Image source={person.avatar} style={styles.avatar} /> : <View style={styles.avatar} />}
            <Text style={styles.personName}>{person.name}</Text>
          </View>
        ))}
        {!people.length ? <LoadState {...state} emptyTitle="Մասնակիցներ դեռ չկան" /> : null}
      </ScrollView>
    </SafeAreaView>
  );
};

export const EventPane = ({ navigation, placeId }) =>
  placeId ? <ServerEventPane navigation={navigation} placeId={placeId} /> : <LocalEventPane navigation={navigation} />;

export const EventFormScreen = props =>
  props.route.params?.placeId ? <ServerEventForm {...props} /> : <LocalEventForm {...props} />;

export const EventDetailScreen = props =>
  props.route.params?.apiId ? <ServerEventDetail {...props} /> : <LocalEventDetail {...props} />;

// Stats for a server event aren't in the API: only the sample has them.
export const EventStatsScreen = props => <LocalEventStats {...props} />;

export const ParticipantsScreen = props =>
  props.route.params?.eventId ? <ServerParticipants {...props} /> : <LocalParticipants {...props} />;
