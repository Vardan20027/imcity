// Request bodies for the business owner's writes (Phase 5). Pure, no React.
//
// Place and event bodies follow CreatePlaceMultipartDto /
// CreateEventMultipartDto from the spec: only those fields are sent, since
// the server answers 400 to any other. Two things the spec doesn't settle
// are guesses, each in one place here:
//  - multipart can't carry objects, so `en`/`hy`/`ru` and `social_links`
//    go as JSON strings (GUESS: NestJS may want `en[name]` instead);
//  - the form has one name field, so that name is sent in all three
//    languages (ASSUMPTION, until the form collects each).
// Working times, sections and items have no fields in the spec at all: one
// guess each, below.

export const LANGS = ['en', 'hy', 'ru'];

const file = (asset, fallback) =>
  asset?.uri
    ? { uri: asset.uri, type: asset.type || 'image/jpeg', name: asset.fileName || asset.name || fallback }
    : null;

// An image-picker asset → the file shape the forms keep.
export const fileFromAsset = asset =>
  asset?.uri
    ? { uri: asset.uri, type: asset.type || 'image/jpeg', fileName: asset.fileName || 'photo.jpg' }
    : null;

// A picked file not yet on the server. A server photo has an id, or (an
// event's or item's image) only a remote url.
export const isNewFile = asset => Boolean(asset?.uri && !asset.id && !/^https?:/i.test(asset.uri));

const text = value => (typeof value === 'string' ? value.trim() : '');

// GUESS: JSON string per language.
const translations = (form, { name, description }) => {
  const entry = { name: text(name) };
  if (text(description)) entry.description = text(description);
  LANGS.forEach(lang => form.append(lang, JSON.stringify(entry)));
};

// The spec's url format needs a scheme.
export const websiteUrl = value => {
  const url = text(value);
  if (!url) return '';
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`;
};

const appendIf = (form, key, value) => {
  if (value === undefined || value === null || value === '') return;
  form.append(key, String(value));
};

// POST /places and PUT /places/{id}. `partial` (an edit) leaves out an
// unchanged cover and logo; a create needs the cover.
export const placeForm = (draft, { partial = false } = {}) => {
  const form = new FormData();
  translations(form, draft);
  appendIf(form, 'city_id', draft.cityId);
  appendIf(form, 'category_id', draft.categoryId);
  appendIf(form, 'sub_category_id', draft.subCategoryId);
  appendIf(form, 'phone_number', text(draft.phone));
  // The form collects several emails; the spec has one.
  appendIf(form, 'email', (draft.emails || []).map(text).find(Boolean));
  appendIf(form, 'address', text(draft.address));
  if (draft.latitude != null && draft.longitude != null) {
    form.append('latitude', String(draft.latitude));
    form.append('longitude', String(draft.longitude));
  }
  const website = websiteUrl(draft.website);
  if (website) form.append('social_links', JSON.stringify([{ platform: 'website', url: website }]));
  const cover = !partial || isNewFile(draft.cover) ? file(draft.cover, 'cover.jpg') : null;
  if (cover) form.append('image', cover);
  const logo = isNewFile(draft.logo) ? file(draft.logo, 'logo.jpg') : null;
  if (logo) form.append('logo', logo);
  return form;
};

// What a create needs before it can be sent (the spec's required fields).
export const placeMissing = draft =>
  [
    !text(draft.name) && 'name',
    draft.cityId == null && 'city',
    draft.categoryId == null && 'category',
    !draft.cover?.uri && 'cover',
  ].filter(Boolean);

// POST /places/{id}/gallery: images[] (in the spec).
export const galleryForm = files => {
  const form = new FormData();
  files.map((item, index) => file(item, `photo-${index}.jpg`)).filter(Boolean).forEach(item => form.append('images', item));
  return form;
};

// GUESS. PUT /places/{id}/working-times (CreateWorkingTimesDto has no
// fields): one row per selected day. The form stores days by their
// Armenian names (`days`, Monday first); they go as 0 = Monday.
export const workingTimesBody = (schedules, days) => ({
  working_times: (schedules || [])
    .filter(row => row?.days?.length && row.start && row.end && row.start !== row.end)
    .flatMap(row =>
      row.days
        .map(day => days.indexOf(day))
        .filter(index => index >= 0)
        .map(index => ({ day_of_week: index, open_time: row.start, close_time: row.end })),
    ),
});

// GUESS. Sections (CreatePlaceSectionDto has no fields): its name in the
// three languages, as the place does.
export const sectionBody = ({ name }) => Object.fromEntries(LANGS.map(lang => [lang, { name: text(name) }]));

// GUESS. Items (CreateItemMultipartDto lists only `image`).
export const itemForm = ({ name, description, price, sectionId, image }, { partial = false } = {}) => {
  const form = new FormData();
  translations(form, { name, description });
  appendIf(form, 'price', price === '' || price == null ? null : Number(String(price).replace(/[^\d.]/g, '')));
  appendIf(form, 'section_id', sectionId);
  const picked = !partial || isNewFile(image) ? file(image, 'item.jpg') : null;
  if (picked) form.append('image', picked);
  return form;
};

// POST /events and PUT /events/{id}.
export const eventForm = (draft, { partial = false } = {}) => {
  const form = new FormData();
  translations(form, draft);
  appendIf(form, 'place_id', draft.placeId);
  appendIf(form, 'start_date', draft.startDate);
  appendIf(form, 'end_date', draft.endDate);
  appendIf(form, 'address', text(draft.address));
  const price = text(String(draft.price ?? '')).replace(/[^\d.]/g, '');
  appendIf(form, 'price', price === '' ? null : Number(price));
  // Only on create: UpdateEventMultipartDto has no emotion_ids.
  if (!partial) (draft.emotionIds || []).forEach(id => form.append('emotion_ids', String(id)));
  const cover = !partial || isNewFile(draft.cover) ? file(draft.cover, 'event.jpg') : null;
  if (cover) form.append('image', cover);
  return form;
};

// One day and an hour range ('19:00') → ISO start and end. An end at or
// before the start is taken as the next day (an event past midnight).
export const eventDates = (day, start, end) => {
  if (!(day instanceof Date) || Number.isNaN(day.getTime()) || !start || !end) return {};
  const at = clock => {
    const [hours, minutes] = String(clock).split(':').map(Number);
    const date = new Date(day);
    date.setHours(hours || 0, minutes || 0, 0, 0);
    return date;
  };
  const from = at(start);
  const to = at(end);
  if (to <= from) to.setDate(to.getDate() + 1);
  return { startDate: from.toISOString(), endDate: to.toISOString() };
};

export const eventMissing = draft =>
  [
    !text(draft.name) && 'name',
    draft.placeId == null && 'place',
    !draft.startDate && 'start',
    !draft.endDate && 'end',
    !draft.cover?.uri && 'cover',
  ].filter(Boolean);

// The created record's id, from { id } or { data: { id } }.
export const createdId = payload => payload?.data?.id ?? payload?.id ?? null;
