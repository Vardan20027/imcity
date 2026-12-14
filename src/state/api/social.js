// Request bodies and reply rows for contacts, users and notifications
// (Phase 4). Like actions.js: every endpoint needs a token, which the server
// checks before the body, and the spec lists no fields for
// SendContactRequestDto, AcceptContactRequestDto or InviteToEventDto and no
// reply shapes. Each body is ONE guess built here; a wrong one gets a 400
// naming the fields, which the screens show and dev builds log.

import { mapCurrentUser, nameOf, remoteImage } from '../reads/shape';
import { logUnread } from './actions';

// GUESS. POST /contacts/request: who to ask.
export const contactRequestBody = userId => ({ user_id: Number(userId) });

// GUESS. POST /contacts/accept and /reject: which request. Sent as the
// request row's own id (see mapContact: rowId, not userId).
export const contactAnswerBody = rowId => ({ contact_id: Number(rowId) });

// GUESS. POST /events/{id}/invite ("Invite a user", singular): one person
// per request.
export const inviteBody = userId => ({ user_id: Number(userId) });

// /notifications/unread-count: a bare number, or { count } in some form.
export const mapUnreadCount = payload => {
  const value =
    typeof payload === 'number' || typeof payload === 'string'
      ? payload
      : payload?.count ?? payload?.unread_count ?? payload?.unread ?? payload?.data?.count ?? payload?.data;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
};

const isObject = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));

// A user record as the profile screens show it, plus its server id.
export const personOf = record => {
  if (!isObject(record) || record.id == null) return null;
  const profile = mapCurrentUser(record);
  const name = profile.name || nameOf(record) || record.username || record.email || '';
  return { ...profile, name, apiId: record.id };
};

// One contact row → { rowId, userId, user }. The row is either a link (its
// own id, plus the other person nested or as an id) or the user itself.
// rowId and userId stay apart: DELETE /contacts/{id} and the accept and
// reject bodies may want either, and the app sends rowId (a guess).
export const mapContact = (row, myId) => {
  if (!isObject(row)) return null;
  const nested = [row.contact, row.friend, row.user, row.receiver, row.addressee, row.sender, row.requester]
    .filter(isObject)
    .find(person => myId == null || String(person.id) !== String(myId));
  const isBareUser = !nested && (row.first_name || row.last_name || row.username || row.email);
  const record = nested || (isBareUser ? row : null);
  const user = personOf(record);
  if (!user) return null;
  return { rowId: row.id, userId: user.apiId, user, status: row.status || null };
};

export const mapContacts = (rows, myId) => {
  const list = rows || [];
  const mapped = list.map(row => mapContact(row, myId));
  logUnread('contacts', list.filter((row, index) => !mapped[index]));
  return mapped.filter(Boolean);
};

// /users/list minus the user themself, their contacts, and anyone with a
// request either way. `sentIds` are the people already asked (from
// /contacts/sent), shown as such rather than hidden.
export const suggestions = (users, { myId, contacts = [], pending = [], sent = [] }) => {
  const known = new Set([...contacts, ...pending].map(item => String(item.userId)));
  const asked = new Set(sent.map(item => String(item.userId)));
  return (users || [])
    .map(personOf)
    .filter(Boolean)
    .filter(user => String(user.apiId) !== String(myId) && !known.has(String(user.apiId)))
    .map(user => ({ user, sent: asked.has(String(user.apiId)) }));
};

// One /notifications row. Types aren't documented: anything this doesn't
// recognise still shows, as a plain row with its title and text.
export const mapNotification = row => {
  if (!isObject(row) || row.id == null) return null;
  const data = isObject(row.data) ? row.data : isObject(row.payload) ? row.payload : {};
  const type = String(row.type || data.type || '').toLowerCase();
  const actor = [row.actor, row.sender, row.from_user, row.user, data.user, data.sender].find(isObject);
  const person = actor ? personOf(actor) : null;
  // Only an explicit invitation id: "invite" also names contact requests
  // in this app, and a guessed id would answer the wrong thing.
  const invitationId = data.invitation_id ?? row.invitation_id ?? null;
  const avatar = person?.avatar || remoteImage(row.image || data.image) || null;
  return {
    id: row.id,
    type,
    title: row.title || data.title || person?.name || '',
    body: row.body || row.message || row.text || data.message || data.body || '',
    read: Boolean(row.is_read ?? row.read ?? row.read_at),
    sentAt: row.created_at || row.createdAt || null,
    invitationId: invitationId == null ? null : invitationId,
    eventId: data.event_id ?? row.event_id ?? null,
    avatar,
  };
};

export const mapNotifications = rows => {
  const list = rows || [];
  const mapped = list.map(mapNotification);
  logUnread('notifications', list.filter((row, index) => !mapped[index]));
  return mapped.filter(Boolean);
};
