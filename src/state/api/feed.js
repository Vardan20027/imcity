// The home feed's cards from server events and places, in the shape the
// home screen's PostCard reads (the same fields as its sample FEED).
//
// Assumptions to confirm (docs/INTEGRATION_PLAN.md, Phase 2):
// - There is no feed endpoint, so the feed is every event, then every place,
//   each in the order the server lists them. `is_featured` isn't used: what
//   it means for the feed isn't documented.
// - Card ids are prefixed ('event-3', 'place-3') because places and events
//   can share an id; `apiId` keeps the server id for navigation.
import { countdown, formatDay, formatPrice, formatTime, hasEnded, mapEvent, mapPlace } from './content';

export const eventCard = (event, lang) => ({
  id: `event-${event.id}`,
  apiId: event.id,
  type: 'event',
  emotions: event.emotionIds,
  author: event.name,
  logo: event.place?.logo || null,
  media: event.image,
  date: formatDay(event.start, lang),
  time: formatTime(event.start),
  countdown: countdown(event.start, lang),
  // An event that is over can't be joined (only left, by someone going).
  ended: hasEnded(event),
  description: event.description || event.about,
  location: event.address,
  locationBold: true,
  price: formatPrice(event.price),
  actionLabel: 'Միանում եմ',
  count: event.goingCount == null ? '' : String(event.goingCount),
  reactors: [],
});

export const placeCard = (place, lang) => ({
  id: `place-${place.id}`,
  apiId: place.id,
  type: 'business',
  emotions: place.emotionIds,
  author: place.name,
  logo: place.logo,
  categorySlug: place.subCategorySlug || place.categorySlug,
  media: place.image,
  description: place.description || place.about,
  location: place.address,
  actionLabel: 'Էմոցիա',
  // The emotion total is read per card (useCardCount on the home screen).
  count: '',
  reactors: [],
});

// What the home feed shows from its two lists, with or without a search
// (both /events and /places take `search`). Places wait until every event
// page has loaded, so a later events page never lands above places already
// on screen; an events error counts as done, so places still show.
export const composeFeed = ({ events, places, lang }) => {
  const eventsDone = !events.hasNextPage || events.isError;
  const showPlaces = eventsDone && !events.isLoading;
  return feedItems({
    events: events.items,
    places: showPlaces ? places.items : [],
    lang,
  });
};

// Which list the end of the scroll asks for its next page.
export const nextList = ({ events }) =>
  events.hasNextPage && !events.isError ? 'events' : 'places';

export const feedItems = ({ events = [], places = [], lang }) => [
  ...events.map(item => mapEvent(item, lang)).filter(Boolean).map(event => eventCard(event, lang)),
  ...places.map(item => mapPlace(item, lang)).filter(Boolean).map(place => placeCard(place, lang)),
];

// The emotion chips and, for the sample feed, the search text. The server
// lists already filter by emotion (`emotion_ids`); this also covers the
// sample feed and cards loaded before a chip changed. A card that carries no
// emotions at all is kept rather than hidden.
export const filterFeed = (items, { emotionIds, needle = '' }) =>
  items.filter(item => {
    const emotions = item.emotions || [];
    if (emotionIds?.size && emotions.length && !emotions.some(id => emotionIds.has(id))) {
      return false;
    }
    if (!needle) return true;
    return [item.author, item.description, item.location, item.memoryAuthor]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(needle);
  });
