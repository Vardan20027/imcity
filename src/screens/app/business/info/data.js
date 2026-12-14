import { useRoute } from '@react-navigation/native';
import { useCreatedBusiness, usePromoted } from '../register/store';
import {
  useGetCurrentUserQuery,
  useGetPlaceDetailQuery,
  useGetPlaceGalleryQuery,
} from '../../../../state/api';
import { mapGalleryPhoto, mapPlace, numericId } from '../../../../state/reads/shape';
import { useProfile } from '../../profile/data';

const hotel = require('../../../../assets/images/home/hotel.png');
const memory = require('../../../../assets/images/home/memory.png');
const attraction = require('../../../../assets/images/home/attraction.png');
const concert = require('../../../../assets/images/home/concert.png');

export const SAMPLE_PHOTOS = [hotel, memory, attraction, concert, hotel, memory];

export const PROMO_POINTS = [
  {
    id: 'see',
    title: 'Տեսանելիության բարձրացում',
    body: 'Ձեր բիզնեսը ավելի հաճախ է ցուցադրվելու գլխավոր էջում, բաժիններում և առաջարկություններում',
  },
  {
    id: 'visits',
    title: 'Ավելի շատ իրական այցելուներ',
    body: 'Ձեր բիզնեսը կտեսնեն այն մարդիկ, ովքեր ավելի մեծ հավանականությամբ կայցելեն ձեր մոտ',
  },
  {
    id: 'feel',
    title: 'Ավելի շատ էմոցիաներ',
    body: 'Ավելի շատ այցելուներ նշանակում է ավելի շատ էմոցիաներ և ավելի հարուստ էմոցիոնալ պրոֆիլ',
  },
  {
    id: 'look',
    title: 'Տարբերվող դիզայն',
    body: 'Ձեր էջը ստանում է արտահայտիչ տեքստ, որը գրավում է այցելուների ուշադրությունը',
  },
];

export const NOTES = [
  {
    id: 'n1',
    title: 'Scorpions համերգ',
    body: 'Խումբը կներկայացնի իր հայտնի հիթերը կենդանի կատարմամբ:',
    time: '20 րոպե առաջ',
    image: concert,
  },
  {
    id: 'n2',
    title: 'SMM դասընթաց',
    body: 'Սկսվում է նոր դասընթաց SMM թեմայով:',
    time: '1 ժամ առաջ',
    image: memory,
  },
];

export const SAMPLE_METRICS = {
  fire: '1500',
  leaf: '720',
  heart: '500',
  score: '2,500',
  progress: 0.68,
  messages: 3,
  reach: '3500',
  reachDelta: '+24%',
  views: '10,680',
  viewsDelta: '+14%',
};

export const EMPTY_METRICS = {
  fire: '0',
  leaf: '0',
  heart: '0',
  score: '0',
  progress: 0,
  messages: 0,
  reach: '0',
  reachDelta: '',
  views: '0',
  viewsDelta: '',
};

// A server place before its detail has loaded: nothing from the sample.
const EMPTY_PAGE = {
  name: '',
  handle: '',
  logo: null,
  category: '',
  caption: '',
  description: '',
  location: '',
  phone: '',
  website: '',
  hours: '',
  emails: [],
  cover: null,
  photos: [],
  schedules: [],
};

const FALLBACK = {
  name: 'Արմենիա հյուրանոց',
  handle: '@armenia hotel',
  logo: require('../../../../assets/images/home/hotel-logo.png'),
  category: 'Հյուրանոցներ',
  caption: 'Էներգիաներով լիցքավորված',
  description:
    'Բացահայտեք բարձրակարգ խոհանոցը մեզ հետ: Վայելեք յուրահատուկ համեր և հարմարավետ միջավայր',
  location: 'Event Hub',
  phone: '+37477543321',
  website: 'www.armenia.hotel',
  hours: '09:00 - 23:00',
  emails: [],
  cover: hotel,
  photos: SAMPLE_PHOTOS,
};

export const useBusinessPage = () => {
  const route = useRoute();
  const created = useCreatedBusiness();
  const promoted = usePromoted();
  const user = useProfile();
  const explicitId = route.params?.id || route.params?.placeId || created?.id || created?.placeId;
  const placeId = numericId(explicitId || user.placeId);

  // Without a place id, ask the server which place the user owns; SessionSync
  // copies place_id into the profile store and this hook runs again with it.
  useGetCurrentUserQuery(undefined, { skip: Boolean(placeId), refetchOnMountOrArgChange: true });
  const { data: remote } = useGetPlaceDetailQuery(placeId, { skip: !placeId });
  const { data: gallery } = useGetPlaceGalleryQuery(placeId, { skip: !placeId });
  const source = created || (route.params?.name ? route.params : null);
  // The sample business only when there's no place at all: an owner whose
  // place is on the server (user.placeId) sees it, even after a restart
  // emptied the local copy, and never the sample metrics.
  const sample = !created && !placeId;
  const metrics = sample ? SAMPLE_METRICS : EMPTY_METRICS;
  const base = !source
    ? sample
      ? { ...FALLBACK, sample, promoted, metrics }
      : { ...EMPTY_PAGE, id: placeId, placeId, sample, promoted, metrics }
    : {
        id: source.id,
        placeId: source.placeId || source.id,
        name: source.name || '',
        handle: source.handle || '',
        logo: source.logo || null,
        category: source.category || source.caption || '',
        caption: source.caption || source.category || '',
        description: source.description || '',
        location: source.location || '',
        phone: source.phone || '',
        website: source.website || '',
        hours: source.hours || '',
        emails: source.emails || [],
        cover: source.cover || null,
        photos: source.photos || [],
        schedules: source.schedules || [],
        sample,
        promoted,
        metrics,
      };
  const page = { ...base, ...mapPlace(remote) };
  const galleryPhotos = (gallery || []).map(mapGalleryPhoto).filter(Boolean);
  if (galleryPhotos.length) page.photos = galleryPhotos;
  return page;
};
