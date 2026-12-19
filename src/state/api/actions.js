// Request bodies and reply rows for the user's actions (Phase 3).
//
// Every endpoint here needs a token, and the server checks the token before
// the body, so a signed-out request says nothing about the fields. The spec
// lists none for FollowDto or InviteToEventDto and only `images` for the
// review. Each body below is ONE guess, built in one place: when the server
// rejects it, its 400 names the fields it wants (shown under the button, and
// logged in dev), and only the function here needs to change.
//
// No reply has been seen either: the row readers accept the shapes such an
// API usually sends (a nested place or event, or the item itself).

import { mapEvent, mapPlace } from './content';
import { nameOf, remoteImage } from '../reads/shape';

// The `entityType` the review paths already use: 'place' or 'event'.
export const ENTITY = { place: 'place', event: 'event' };

// GUESS. Named like the review paths' {entityId}/{entityType}.
export const followBody = (entityType, entityId) => ({
  entity_type: entityType,
  entity_id: Number(entityId),
});

// GUESS, except `images` (up to 3 files; in the spec). `image` is a picked
// asset { uri, type, fileName }, or null. Array fields repeat their key.
export const reviewForm = ({ entityType, entityId, emotionIds = [], text = '', isPublic = true, image }) => {
  const form = new FormData();
  form.append('entity_type', entityType);
  form.append('entity_id', String(entityId));
  emotionIds.forEach(id => form.append('emotion_ids', String(id)));
  if (text.trim()) form.append('text', text.trim());
  form.append('is_public', isPublic ? 'true' : 'false');
  if (image?.uri) {
    form.append('images', {
      uri: image.uri,
      type: image.type || 'image/jpeg',
      name: image.fileName || 'review.jpg',
    });
  }
  return form;
};

const typeOf = row => {
  const declared = String(row?.entity_type || row?.followable_type || row?.type || '').toLowerCase();
  if (declared.includes('event')) return ENTITY.event;
  if (declared.includes('place')) return ENTITY.place;
  if (row?.event && typeof row.event === 'object') return ENTITY.event;
  if (row?.place && typeof row.place === 'object') return ENTITY.place;
  if (row?.event_id != null) return ENTITY.event;
  // A bare event (it has dates) carries its place's id: that isn't a
  // followed place.
  if (row?.start_date || row?.end_date) return ENTITY.event;
  if (row?.place_id != null) return ENTITY.place;
  return null;
};

// Dev only: the key names (never the values) of rows a reader couldn't
// use, so the first signed-in session shows the real reply shape.
export const logUnread = (label, rows) => {
  if (__DEV__ && rows.length) {
    console.log(`${label}: ${rows.length} row(s) not understood, keys: ${Object.keys(rows[0] || {}).join(', ')}`);
  }
};

// /follows → rows. The spec says it lists "places and events", so besides a
// list or { data: [...] } it may be { places: [...], events: [...] }: those
// rows are typed by the array they came from.
export const followRows = payload => {
  if (Array.isArray(payload)) return payload;
  const body = payload && typeof payload === 'object' ? payload : {};
  const inner = body.data && typeof body.data === 'object' ? body.data : body;
  if (Array.isArray(inner)) return inner;
  const places = Array.isArray(inner.places) ? inner.places : [];
  const events = Array.isArray(inner.events) ? inner.events : [];
  if (!places.length && !events.length) {
    if (Object.keys(body).length) logUnread('follows', [body]);
    return [];
  }
  return [
    ...places.map(place => ({ entity_type: ENTITY.place, place })),
    ...events.map(event => ({ entity_type: ENTITY.event, event })),
  ];
};

// 'place-12' / 'event-7': the key the hearts look up.
export const entityKey = (entityType, entityId) => `${entityType}-${entityId}`;

// One /follows row → { type, id, record } (record: the nested place or
// event, when the row carries one).
export const followedEntity = row => {
  const type = typeOf(row);
  if (!type) return null;
  const bareEvent = type === ENTITY.event && row.event_id == null && Boolean(row.start_date || row.end_date);
  const record =
    (type === ENTITY.event ? row.event : row.place) ||
    (row.entity && typeof row.entity === 'object' ? row.entity : null) ||
    (row.followable && typeof row.followable === 'object' ? row.followable : null) ||
    (bareEvent ? row : null);
  const id = record?.id ?? row.entity_id ?? row.followable_id ?? (type === ENTITY.event ? row.event_id : row.place_id);
  return id == null ? null : { type, id: Number(id), record };
};

export const followKeys = rows => {
  const list = rows || [];
  logUnread('follows', list.filter(row => !followedEntity(row)));
  return new Set(
    list
      .map(followedEntity)
      .filter(Boolean)
      .map(item => entityKey(item.type, item.id)),
  );
};

// A favorites-screen card from a /follows row. A row with no nested record
// still gets a card (named by its id) so it can be opened and removed.
export const favoriteCard = (row, lang) => {
  const followed = followedEntity(row);
  if (!followed) return null;
  const mapped =
    followed.record &&
    (followed.type === ENTITY.event ? mapEvent(followed.record, lang) : mapPlace(followed.record, lang));
  return {
    id: entityKey(followed.type, followed.id),
    apiId: followed.id,
    type: followed.type,
    title: mapped?.name || '',
    description: mapped?.description || mapped?.about || '',
    location: mapped?.address || '',
    image: mapped?.image || mapped?.logo || null,
    emotions: mapped?.emotionIds || [],
    score: '',
  };
};

// One /events/goings row → the event: nested, or the row itself. A real row
// is flat ({id, createdAt, name, description, slug, event_id, image}), so
// keep its fields and take the id from `event_id`, never the link row's own.
export const goingEvent = (row, lang) => {
  if (row?.event && typeof row.event === 'object') return mapEvent(row.event, lang);
  if (row?.event_id != null) return mapEvent({ ...row, id: row.event_id }, lang);
  return mapEvent(row, lang);
};

export const goingIds = rows =>
  new Set(
    (rows || [])
      .map(row => row?.event?.id ?? row?.event_id ?? row?.id)
      .filter(id => id != null)
      .map(Number),
  );

const personOf = row =>
  [row?.inviter, row?.sender, row?.from_user, row?.invited_by, row?.user].find(
    value => value && typeof value === 'object',
  ) || null;

// One /events/invitations row → what the Invites tab shows.
export const mapInvitation = (row, lang) => {
  if (row?.id == null) return null;
  const event = row.event && typeof row.event === 'object' ? mapEvent(row.event, lang) : null;
  const person = personOf(row);
  const name = person
    ? [person.first_name, person.last_name].filter(Boolean).join(' ') || nameOf(person) || person.username || ''
    : '';
  const avatar = person?.avatar || person?.image || person?.profile_image;
  return {
    id: row.id,
    eventId: event?.id ?? row.event_id ?? null,
    eventName: event?.name || '',
    cover: event?.image || null,
    name,
    avatar: typeof avatar === 'string' ? remoteImage(avatar) : null,
    status: row.status || null,
    sentAt: row.created_at || row.createdAt || null,
  };
};

// Only invitations still waiting for an answer, when the reply says which.
export const pendingInvitations = list =>
  list.filter(item => !item.status || /pending|sent|new/i.test(String(item.status)));
