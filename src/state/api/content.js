// Mappers for places, events, place sections and items.
//
// Unlike mappers.js, none of these has been checked against a real reply: the
// server has no places or events yet, and the spec gives no response schemas.
// They read the field names of the create DTOs (CreatePlaceMultipartDto,
// CreateEventMultipartDto), which are the most likely names in a reply, and
// fall back to the usual aliases. The test samples they run against are made
// up (__tests__/fixtures/guessed). Check them against the first real reply.

import { nameOf, remoteImage } from '../reads/shape';

// The record in a detail reply: the reply itself, or under `data`. Not
// shape.js's recordOf, which prefers a nested `user` and would map a place's
// owner instead of the place.
const recordOf = payload => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  if (payload.id == null && payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
    return payload.data;
  }
  return payload;
};

const LANGS = ['hy', 'en', 'ru'];

const toNumber = value => {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

// A translated field (name, description, about): top-level when the server
// answers in the Accept-Language language, otherwise from the nested copies.
// `lang` picks which nested copy comes first.
export const localized = (record, key, lang = 'hy') => {
  if (!record) return '';
  if (typeof record[key] === 'string' && record[key]) return record[key];
  const order = [lang, ...LANGS.filter(item => item !== lang)];
  const list = Array.isArray(record.translations) ? record.translations : [];
  for (const code of order) {
    const fromObject = record[code]?.[key];
    if (typeof fromObject === 'string' && fromObject) return fromObject;
    const fromList = list.find(row => (row?.locale || row?.lang || row?.language) === code)?.[key];
    if (typeof fromList === 'string' && fromList) return fromList;
  }
  const any = list.find(row => typeof row?.[key] === 'string' && row[key])?.[key];
  return any || '';
};

// The detail endpoints answer 200 with an empty body for an id that doesn't
// exist, so an empty or id-less reply means "not found".
export const isMissing = payload => {
  const record = recordOf(payload);
  return !record || record.id == null;
};

const imageOf = value => {
  if (!value) return null;
  if (typeof value === 'string') return remoteImage(value);
  return remoteImage(value.url || value.path || value.image);
};

const cityName = record =>
  record?.city?.name || (typeof record?.city === 'string' ? record.city : '');

const idList = (ids, list) => {
  if (Array.isArray(ids)) return ids.map(Number).filter(Number.isFinite);
  if (Array.isArray(list)) return list.map(item => Number(item?.id ?? item)).filter(Number.isFinite);
  return [];
};

export const mapPlace = (payload, lang) => {
  const place = recordOf(payload);
  if (!place || place.id == null) return null;
  const name = localized(place, 'name', lang) || nameOf(place);
  return {
    id: place.id,
    name,
    alias: place.alias || place.slug || '',
    description: localized(place, 'description', lang),
    about: localized(place, 'about', lang),
    image: imageOf(place.image || place.cover),
    logo: imageOf(place.logo),
    address: place.address || place.location || cityName(place),
    phone: place.phone_number || place.phone || '',
    email: place.email || '',
    website:
      place.website ||
      (place.social_links || []).find(link => /web|site/i.test(link?.platform || ''))?.url ||
      '',
    latitude: toNumber(place.latitude),
    longitude: toNumber(place.longitude),
    cityId: place.city_id ?? place.city?.id ?? null,
    categoryId: place.category_id ?? place.category?.id ?? null,
    subCategoryId: place.sub_category_id ?? place.sub_category?.id ?? null,
    category: place.sub_category?.name || place.category?.name || '',
    emotionIds: idList(place.emotion_ids, place.emotions),
    workingTimes: Array.isArray(place.working_times) ? place.working_times : [],
  };
};

export const mapEvent = (payload, lang) => {
  const event = recordOf(payload);
  if (!event || event.id == null) return null;
  const place = event.place && typeof event.place === 'object' ? mapPlace(event.place, lang) : null;
  const start = event.start_date || event.starts_at || event.date || null;
  return {
    id: event.id,
    name: localized(event, 'name', lang) || nameOf(event),
    description: localized(event, 'description', lang),
    about: localized(event, 'about', lang),
    image: imageOf(event.image || event.cover),
    start,
    end: event.end_date || event.ends_at || null,
    address: event.address || event.location || place?.address || '',
    phone: event.phone_number || event.phone || place?.phone || '',
    email: event.email || '',
    price: event.price == null || event.price === '' ? null : event.price,
    maxAttendees: toNumber(event.max_attendees),
    // null when the reply has no count (the screen then asks /goings).
    goingCount: toNumber(event.goings_count ?? event.going_count ?? event.goings?.length),
    placeId: event.place_id ?? place?.id ?? null,
    place,
    emotionIds: idList(event.emotion_ids, event.emotions),
    latitude: toNumber(event.latitude),
    longitude: toNumber(event.longitude),
  };
};

// /places/{id}/place-sections is a bare array.
export const mapSection = (item, lang) => ({
  id: item?.id,
  name: localized(item, 'name', lang) || nameOf(item),
});

// The key that ties an item to its section isn't documented; the list query
// filters by `section_id`, so that comes first.
export const mapItem = (item, lang) => ({
  id: item?.id,
  sectionId: item?.section_id ?? item?.place_section_id ?? item?.section?.id ?? null,
  name: localized(item, 'name', lang) || nameOf(item),
  description: localized(item, 'description', lang),
  image: imageOf(item?.image || (Array.isArray(item?.images) ? item.images[0] : null)),
  price: item?.price == null || item.price === '' ? null : item.price,
});

// Items grouped under their sections, in section order. Items whose section
// isn't in the list (or that name none) go last, under no heading, so a wrong
// guess about the section key never hides them.
export const groupItems = (sections, items) => {
  const known = new Set(sections.map(section => section.id));
  const groups = sections
    .map(section => ({ section, items: items.filter(item => item.sectionId === section.id) }))
    .filter(group => group.items.length);
  const rest = items.filter(item => !known.has(item.sectionId));
  return rest.length ? [...groups, { section: null, items: rest }] : groups;
};

// ---- Dates and prices, for the cards ----

const MONTHS = {
  hy: ['Հունվար', 'Փետրվար', 'Մարտ', 'Ապրիլ', 'Մայիս', 'Հունիս', 'Հուլիս', 'Օգոստոս', 'Սեպտեմբեր', 'Հոկտեմբեր', 'Նոյեմբեր', 'Դեկտեմբեր'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
};

const parseDate = value => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

// 'Մայիս 25' / 'May 25' / '25 мая', in the phone's time zone.
export const formatDay = (value, lang = 'hy') => {
  const date = parseDate(value);
  if (!date) return '';
  const month = (MONTHS[lang] || MONTHS.hy)[date.getMonth()];
  return lang === 'ru' ? `${date.getDate()} ${month}` : `${month} ${date.getDate()}`;
};

export const formatTime = value => {
  const date = parseDate(value);
  if (!date) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const ruDays = n => {
  const last = n % 10;
  const lastTwo = n % 100;
  if (last === 1 && lastTwo !== 11) return 'день';
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return 'дня';
  return 'дней';
};

// How far off the start is, in calendar days: '2 օրից' / 'In 2 days',
// 'Այսօր' / 'Today', 'Վաղը' / 'Tomorrow'. Empty once it has started.
export const countdown = (value, lang = 'hy', now = new Date()) => {
  const date = parseDate(value);
  if (!date) return '';
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(date) - day(now)) / 86400000);
  if (days < 0) return '';
  const words = {
    hy: ['Այսօր', 'Վաղը', `${days} օրից`],
    en: ['Today', 'Tomorrow', `In ${days} days`],
    ru: ['Сегодня', 'Завтра', `Через ${days} ${ruDays(days)}`],
  }[lang] || [];
  if (days === 0) return words[0];
  if (days === 1) return words[1];
  return words[2];
};

// The server sends price as a number with no currency. Shown in drams.
export const formatPrice = value => {
  if (value == null || value === '') return '';
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  if (number === 0) return '';
  return `${number.toLocaleString('en-US')} ֏`;
};

// Emotion counts ({ [emotionId]: count }) by the emotion's icon name, for the
// leaf, flame and heart totals on cards. Matched through /emotions' `icon`,
// not hardcoded ids.
export const countsByIcon = (counts, emotions) => {
  const result = {};
  (emotions || []).forEach(emotion => {
    if (emotion?.icon) result[emotion.icon] = Number(counts?.[emotion.id]) || 0;
  });
  return result;
};
