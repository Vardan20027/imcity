// Turn API replies into the shapes screens use.
//
// Verified against real replies (see __tests__/fixtures): cities, emotions,
// categories, sub-categories, emotion counts, /mobile and the paged envelope.
// Places, events and the current user have no sample reply yet (the server has
// no places or events, and current-user needs a token), so screens keep the
// best-guess mapping in state/reads/shape.js for those until a reply is seen.

export const PAGE_SIZE = 20;

const toNumber = value => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

// Bare arrays (/cities, /emotions…) and { data: [...] } envelopes alike.
export const toList = payload => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

// /places and /events: { data: [...], meta: { total, page, limit, pages_count } }.
export const toPage = payload => {
  const meta = payload?.meta || {};
  return {
    items: toList(payload),
    meta: {
      total: toNumber(meta.total),
      page: toNumber(meta.page) || 1,
      limit: toNumber(meta.limit) || PAGE_SIZE,
      pages: toNumber(meta.pages_count),
    },
  };
};

export const nextPageParam = lastPage => {
  const { page, pages } = lastPage?.meta || {};
  return page && pages && page < pages ? page + 1 : undefined;
};

// The emotion chips as the lists' `emotion_ids` filter: ids joined by
// commas (a row matches any of them); none picked, no filter.
export const emotionParam = ids => (ids?.size ? [...ids].sort((x, y) => x - y).join(',') : undefined);

// All items of an infinite query, in page order.
export const pageItems = data => (data?.pages || []).flatMap(page => page.items);

export const mapCity = item => ({
  id: item?.id,
  slug: item?.slug,
  name: item?.name || '',
});

export const mapEmotion = item => ({
  id: item?.id,
  // A name such as leaf, flame, heart, mask, lightbulb, briefcase or crown.
  icon: item?.icon,
  color: item?.color,
  name: item?.name || '',
});

export const mapSubCategory = item => ({
  id: item?.id,
  slug: item?.slug,
  icon: item?.icon || null,
  categoryId: item?.category_id,
  name: item?.name || '',
  // The server sends the count as a string ("0").
  placesCount: toNumber(item?.places_count),
});

export const mapCategory = item => ({
  id: item?.id,
  slug: item?.slug,
  icon: item?.icon || null,
  name: item?.name || '',
  placesCount: toNumber(item?.places_count),
  // Nested sub-categories come without category_id or places_count.
  subCategories: (item?.sub_categories || []).map(sub => ({
    ...mapSubCategory(sub),
    categoryId: sub?.category_id ?? item?.id,
  })),
});

// [{ emotion_id, count }] → { [emotionId]: count }
export const mapEmotionCounts = payload =>
  Object.fromEntries(toList(payload).map(item => [item?.emotion_id, toNumber(item?.count)]));

export const mapMobileStatus = payload => ({
  iosVersion: payload?.ios_version || '',
  androidVersion: payload?.android_version || '',
  forceUpdate: payload?.force_update === true,
  // Only an explicit false means the app is down.
  appWorking: payload?.app_working !== false,
});

// Compares dotted versions: '1.0' equals '1.0.0', '1.2' is below '1.10'.
export const compareVersions = (a, b) => {
  const left = String(a || '0').split('.').map(toNumber);
  const right = String(b || '0').split('.').map(toNumber);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const diff = (left[index] || 0) - (right[index] || 0);
    if (diff) return diff > 0 ? 1 : -1;
  }
  return 0;
};

// What /mobile asks the app to do: 'maintenance', 'update' or null.
// The app fails open: no reply, or a reply it doesn't understand, never blocks.
// Whether the server's version is the minimum or the latest isn't documented,
// so an update is required only when force_update is on and the app is older.
export const mobileGate = (status, { platform, version }) => {
  if (!status) return null;
  if (status.appWorking === false) return 'maintenance';
  const required = platform === 'ios' ? status.iosVersion : status.androidVersion;
  if (status.forceUpdate && required && version && compareVersions(version, required) < 0) {
    return 'update';
  }
  return null;
};
