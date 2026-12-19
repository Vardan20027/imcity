# IMCITY API: issues for the backend

Found while testing the mobile app against `https://api.imcity.am` with the seed data (120 places, 60 events), on 2026-12-19.

**How to read this file**
- **Severity:**
  - **High** blocks a screen or makes it show wrong data.
  - **Medium** forces a workaround or leaves a screen half-filled.
  - **Low** is cleanup.
- **Repro:** every repro is a signed-out `curl` unless it says otherwise. Add `-H 'Accept-Language: hy'` (or `en`, `ru`) where the language matters.
- **Rechecked:** each item says either "Rechecked 2026-12-19" or "Last seen <date>, not retested".

## Summary

**Rechecked later on 2026-12-19.** The server changed after this file was first written, and many items are now fixed. The Status column is the latest; the detailed sections below keep the original report for reference.

| # | Severity | Area | Issue | Status |
|---|---|---|---|---|
| 1 | High | `GET /events/goings` | The rows lack the event's date, place, price and emotions | Fixed (seen in the app) |
| 2 | High | `GET /events` | The list rows lack place, description, address, going count, category and city | Fixed |
| 3 | High | `GET /events` | Past events come first, and there's no date filter or sorting | Order fixed (upcoming first, ended last). Still no date filter or `sort` (400) |
| 4 | High | `GET /places`, `GET /events` | No city filter | Fixed (`city_id`) |
| 4b | Medium | `GET /categories`, `/sub-categories` | **New:** the place counts can't be filtered by city, so a tile's count doesn't match its list once a city is picked | Open |
| 5 | High | `GET /categories`, `/sub-categories` | Names are English in every language | Fixed |
| 6 | Medium | Places and events | Addresses are English only | Open (event rows: "Near Hotel Armenia"; place detail: "94 Abovyan St." in hy and ru) |
| 7 | Medium | `GET /places/{id}/items` | Items don't say which section they belong to | Fixed (`place_section_id`) |
| 8 | Medium | `GET /places/{id}` | No category | Fixed |
| 9 | Medium | List filters | Some parameters are accepted but do nothing | Partly: `/events?is_featured` now works. Still ignored: `emotion_id` on both lists, `is_featured` on `/places` |
| 10 | Medium | Search | Matches names only in the request's language | Fixed (an Armenian word finds the same 9 events in `en`) |
| 11 | Medium | Emotion filter | Lists can't be filtered by emotion | Fixed (`emotion_ids=1,3` on both lists) |
| 12 | Low | `GET /places` | The list rows have no logo and no city | Fixed |
| 13 | Low | `GET /places/{id}/detail` | A missing id answers 200 with an empty body | Fixed (404) |
| 14 | Low | Several | Numbers are sent as strings | Partly: counts are numbers now; `price` is still a string ("9000.00") |
| 15 | Low | `GET /categories` | Nested sub-categories have no `places_count` | Fixed |
| 16 | Low | Working times | No GET endpoint, and `breaks` is undocumented | Open (GET is still 404) |
| 17 | Low | Seed data | Placeholder content that may confuse testing | Open |
| 18–27 | — | — | Older open items, carried forward (not retested) | Open; 26 (attractions, admin only) still 401 |
| 28 | Medium | `GET /reviews/{id}/{type}/emotion-counts` | **New (2026-12-20):** the counts are far larger than the reviews, and no endpoint lists who left the other emotions | Open |

### 4b. Category counts can't follow the city (Medium, new)

- **Repro:** `curl 'https://api.imcity.am/categories?city_id=19'` and `curl 'https://api.imcity.am/sub-categories?city_id=19'`.
- **Actual:** `city_id` is accepted (200), but the counts don't change: they are for all cities.
- **Expected:** accept `city_id` and count only that city's places.
- **Why it matters:** the app's city switcher now filters the lists by `city_id`. With Վանաձոր picked, the Furniture row says 3 but its list is empty.
- **Meanwhile:** the app hides the counts while a city is picked. Once `city_id` filters them, it can show them again.

---

## 1. `/events/goings` rows lack most of the event (High)

**Status (rechecked later 2026-12-19): fixed.** The app's Going card now shows the date, place, price and emotions from the row.

**Rechecked 2026-12-19.** This needs a signed-in token, and it's the first time a real row was seen.

- **Repro:** signed in, `GET /events/goings`.
- **Actual:** each row has only these keys: `id, createdAt, name, description, slug, event_id, image`.
  - There's no `start_date`, `end_date`, place, price, address or emotions.
  - The response schema isn't in Swagger either.
- **Expected:** embed the same event object as `GET /events/{id}` under `event`, or at least add `start_date`, `end_date`, `price`, `place_id`/`place_name` and `emotions`.
- **Why it matters:** the "Միանում եմ" (Going) page shows a date and a place on each card. Without them, the app would need one extra request per row.

## 2. Event list rows are too thin for the feed (High)

**Status (rechecked later 2026-12-19): fixed.** Rows now carry `description`, `address`, `place_name`, `place_image`, `place_logo`, `city_name`, `category_name`, `going_count` and `is_going`.

**Rechecked 2026-12-19.**

- **Repro:** `curl 'https://api.imcity.am/events?page=1&limit=5'`
- **Actual:** the row keys are `emotions, end_date, has_user_emotion, id, image, is_followed, name, place_id, price, slug, start_date`.
- **Expected:** add these fields, which `/events/{id}` already returns:
  - `place_name`, `place_image` and a place logo;
  - `description`, `address`, `city_name`, `category_name`;
  - `going_count` and `is_going`.
- **Why it matters:** the Home feed cards show the place, the description, the address and the "Join | N" count. Today the cards come out sparse, unless the app fetches every event separately.

## 3. Past events come first; no date filter or sorting (High)

**Status (rechecked later 2026-12-19): partly fixed.** Upcoming events now come first (ascending) and ended ones last. `sort`, `from`, `date` and `upcoming` still answer 400.

**Rechecked 2026-12-19.**

- **Repro:**
  - `curl 'https://api.imcity.am/events?page=1&limit=12'` lists start dates from 2026-10-27 to 2026-12-22, sorted ascending.
  - 10 of the 60 events have already ended, and they're the first 10 rows.
  - These are all rejected with 400 "property … should not exist":
    - `curl 'https://api.imcity.am/events?from=2026-12-19'`
    - `curl 'https://api.imcity.am/events?upcoming=true'`
    - `curl 'https://api.imcity.am/events?sort=start_date'`
- **Expected:**
  - By default, return upcoming and ongoing events first (`end_date >= now`, ascending by `start_date`).
  - Add a date-range filter (`from`, `to`) and a way to ask for past events (for "what happened here").

## 4. No city filter (High)

**Status (rechecked later 2026-12-19): fixed.** `city_id` filters both lists (city 33: 6 places, 4 events). See 4b for the category counts.

**Rechecked 2026-12-19.**

- **Repro:** both answer 400 "property city_id should not exist":
  - `curl 'https://api.imcity.am/places?city_id=1'`
  - `curl 'https://api.imcity.am/events?city_id=1'`
- **Expected:** `city_id` (or `city` as a slug) on `/places` and `/events`.
- **Why it matters:** the app's city switcher on Home and Services can't filter anything.

## 5. Category and sub-category names aren't translated (High)

**Status (rechecked later 2026-12-19): fixed.** hy, ru and en each get their own names.

**Rechecked 2026-12-19.**

- **Repro:** `curl -H 'Accept-Language: hy' https://api.imcity.am/categories`, and the same with `ru`.
- **Actual:**
  - Every language returns English: "Attractions", "Hotels", "Eat", "Store", and so on.
  - `/sub-categories` is the same ("Supermarkets", "Grocery", …).
  - `/event-categories` is translated correctly, so the mechanism exists.
- **Expected:** Armenian and Russian names for all 12 categories and 13 sub-categories.

## 6. Addresses are English only (Medium)

**Status (rechecked later 2026-12-19): open.** Event rows still say "Near Hotel Armenia", and `/places/48` says "94 Abovyan St." in hy and ru.

**Rechecked 2026-12-19.**

- **Repro:** `curl -H 'Accept-Language: hy' https://api.imcity.am/places/48` returns `address` as "…Sayat-Nova St.".
  - All 120 place addresses and all 60 event addresses are English in every language.
  - Event addresses use the English place name, for example "Near Lounge Lusine".
- **Expected:** a localized `address`, as `name` and `description` already are.

## 7. Items don't name their section (Medium)

**Status (rechecked later 2026-12-19): fixed.** Items carry `place_section_id`.

**Rechecked 2026-12-19.**

- **Repro:** `curl 'https://api.imcity.am/places/48/items'`
- **Actual:**
  - Each row is `{id, title, description, image, price, currency}`, with no section id.
  - `?section_id=` does filter correctly.
- **Expected:** add `place_section_id` to every item row, or nest the items inside `GET /places/{id}/place-sections`.
- **Why it matters:** the place's List tab groups items under section headings. Today that takes one request per section.

## 8. The public place has no category (Medium)

**Status (rechecked later 2026-12-19): fixed.** `/places/{id}` has `category_id`, `category_name` and the sub-category fields.

**Rechecked 2026-12-19.**

- **Repro:** `curl https://api.imcity.am/places/48` has no `category_id`, `sub_category_id`, `category_slug` or category name.
  - The list rows have `category_slug` and `sub_category_slug`.
  - The owner's `/places/{id}/detail` has `category_id`.
- **Expected:** `category_id`, `sub_category_id` and a localized `category_name` on `/places/{id}`.
- **Why it matters:** the place header shows the category. It stays blank when a place is opened from an event or from Favorites, because the app has no list row to take the category from.

## 9. Some filters are accepted but do nothing (Medium)

**Status (rechecked later 2026-12-19): partly fixed.** `/events?is_featured=false` now gives 54 (true: 6). Still ignored: `emotion_id` (singular) on both lists and `is_featured` on `/places` (120 either way). Also new: `/categories?city_id` and `/sub-categories?city_id` are accepted but ignored (4b).

**Rechecked 2026-12-19.** Each should either filter or be rejected with 400, as unknown parameters already are.

| Request | Result | Expected |
|---|---|---|
| `/places?is_featured=true` and `/places?is_featured=false` | 120 both times | Only featured or non-featured places |
| `/events?is_featured=false` | 6, the same as `=true` (the string "false" seems to count as true) | Non-featured events |
| `/places?emotion_id=1`, `/events?emotion_id=1` | 120 / 60 (ignored) | Filter, or 400 |
| `/events?category_id=1`, `/events?sub_category_id=1` | 60 (ignored) | Filter by the place's category, or 400 |

`/events?event_category_id=1` (9 results) and `/events?place_id=48` (2 results) work.

## 10. Search only matches the request's language (Medium)

**Status (rechecked later 2026-12-19): fixed.** "Գրքի" finds the same 9 events with `Accept-Language: en`, and "Book" finds them in hy.

**Rechecked 2026-12-19.**

- **Repro:**
  - `curl -H 'Accept-Language: hy' 'https://api.imcity.am/places?search=Spa'` returns 0. Typing the Armenian name finds the place.
  - `curl -H 'Accept-Language: en' 'https://api.imcity.am/places?search=Վերնիսաժ'` returns 0. With `hy` it returns 9.
- **Expected:** match the name in any language. People often type Latin letters while the app is in Armenian.

`/events?search=` works now: "Գրքի" returns 9 results, and under 3 characters it answers 400. Thank you.

## 11. No emotion filter (Medium)

**Status (rechecked later 2026-12-19): fixed.** `emotion_ids=1,3` works on both lists and matches any of the ids. The app now sends it.

**Rechecked 2026-12-19.**

- **Repro:** `curl 'https://api.imcity.am/events?emotion_ids=1,3'` answers 400 "property emotion_ids should not exist".
- **Expected:** `emotion_ids` (comma-separated, matching any) on `/places` and `/events`.
- **Why it matters:** the emotion chips on Home and in the place lists filter only the rows already loaded, page by page. A filter that matches few rows can show an empty screen while the next pages still hold matches.

## 12. Place list rows have no logo and no city (Low)

**Status (rechecked later 2026-12-19): fixed.** Rows carry `logo` and `city_name`. They still have no `address`.

**Rechecked 2026-12-19.**
- **Repro:** `curl 'https://api.imcity.am/places?limit=5'` has no `logo` and no `city_name`.
- **Expected:** both, since the cards show them.

## 13. A missing place's `/detail` answers 200 with an empty body (Low)

**Status (rechecked later 2026-12-19): fixed.** `/places/999999/detail`, `/places/999999` and `/events/999999` answer 404.

**Rechecked 2026-12-19.**
- **Repro:** `curl -i https://api.imcity.am/places/999999/detail` gives 200 with 0 bytes.
- **Expected:** 404 "Place not found", as `/places/999999` already does.

## 14. Numbers are sent as strings (Low)

**Status (rechecked later 2026-12-19): partly fixed.** `places_count`, `going_count`, emotion counts and review `likes_count`/`replies_count` are numbers now. `price` is still a string ("9000.00").

**Rechecked 2026-12-19.**
- **Actual:** these are strings:
  - `price` ("19000.00" on events and items);
  - `going_count` ("2");
  - `places_count` ("12");
  - `likes_count` and `replies_count` on reviews.
- `emotions[].count` is a number, so the API isn't consistent with itself.
- **Expected:** JSON numbers, or document that they're decimal strings.

## 15. Nested sub-categories have no `places_count` (Low)

**Status (rechecked later 2026-12-19): fixed.**

**Rechecked 2026-12-19.**
- **Repro:** in `curl https://api.imcity.am/categories`, the `sub_categories[]` objects have no `places_count`. `/sub-categories` has it.
- **Expected:** the same fields in both places.

## 16. Working times (Low)

**Status (rechecked later 2026-12-19): open.** `GET /places/{id}/working-times` is still 404; the times (with `breaks`) come inside `/places/{id}`, which the app uses.

**Rechecked 2026-12-19.**
- `GET /places/{id}/working-times` is 404 ("Cannot GET"). The times only come inside `/places/{id}`. That's fine, but please confirm it's intended.
- Each day has a `breaks: [{start, end}]` field, which isn't in Swagger. Please document it, and say whether the owner's `PUT /places/{id}/working-times` accepts it.

## 17. Seed data notes (Low, informational)

**Rechecked 2026-12-19.**
- **Images:**
  - All images are `picsum.photos` placeholders.
  - The social links point to accounts that don't exist.
- **Odd category:** event 1 ("Jazz Night", "Джазовый вечер") is in the event category "Exhibition".
- **Date spread:** event dates run from 2026-10-27, so some are already past. That's useful for testing issue 3, as long as it's deliberate.
- **Coordinates don't match the city (seen 2026-12-20):** all 120 places have `latitude`/`longitude`, but they ignore the place's city. Most sit 1–7 km from central Yerevan, whatever the city; others are scattered up to 157 km away.
  - Repro: `curl 'https://api.imcity.am/places/109'` is in Vanadzor (address "111 Sayat-Nova St., Վանաձոր") at `40.1787, 44.4751`, which is central Yerevan. Vanadzor is about 70 km north.
  - Why it matters now: the app puts the place's pin on the map at these coordinates, and Share emotions only opens within about 300 m of them. On seed data the pin and the check point to the wrong town.

---

## Older open items (carried forward)

These come from earlier testing (`docs/INTEGRATION_PLAN.md` §5). They need a signed-in account or a write, so they weren't retested today.

### 18. Document the DTOs (High)

**Last seen 2026-12-14, not retested.**

About 20 DTOs show no fields in Swagger. The app guesses these bodies:
- `ChangePasswordDto` and `FollowDto`;
- `CreateReviewMultipartDto` (everything except `images`);
- `InviteToEventDto`;
- `SendContactRequestDto` and `AcceptContactRequestDto`. Also say whether `DELETE /contacts/{id}` takes the contact row's id or the other user's id.
- `CreateWorkingTimesDto` and `CreatePlaceSectionDto`;
- `CreateItemMultipartDto` (everything except `image`);
- how multipart carries the nested `en`/`hy`/`ru` and `social_links` fields: a JSON string, or `en[name]` keys.

Please also add response schemas for:
- sign-in, current-user and refresh;
- update-profile-image;
- goings (see issue 1) and invitations;
- notifications (including the types, and how an invitation notification names the invitation) and unread-count;
- contacts (and `/pending`, `/sent`), `/users/list` and follows.

### 19. File uploads answer 500 (High)

**Last seen 2026-12-14, not retested.**
- `POST /users/update-profile-image` and `POST /places` answer 500 "Internal server error" for a normal JPEG of about 200 KB, from a signed-in app.
- Every create in the business flow needs an image, so this blocks creating places and events.

### 20. Upload size limit (High)

**Last seen 2026-12-14, not retested.**
- nginx `client_max_body_size` is about 1 MB for the whole request, so a full-size phone photo gets 413.
- Please raise it to 10–20 MB.

### 21. Password reset with a bad token answers 500 (Medium)

**Last seen 2026-12-14, not retested.**
- `POST /users/verify-forgot-password-code {code, token}` and `POST /users/reset-password {password, token}` answer 500 for a made-up token.
- **Expected:** 400 or 401, so the app can say "wrong or expired code".
- **Also needed:**
  - the name of the token field in the forgot-password reply;
  - whether the code check returns a new token for the reset.

### 22. Change password for Google accounts (Medium)

**Status (2026-12-19):** the app now hides the password form for Google sessions. The question stays: can a Google account set a password, and what does `/users/change-password` expect?

**Last seen 2026-12-18, not retested.**
- Change password asks for the current password, which an account created with Google doesn't have.
- What should the app send for those accounts? Or should it hide the screen?

### 23. Missing endpoints (Medium)

**Note (2026-12-19):** the app now reads `/reviews/my` for the profile's memories. It answers `{data, meta}`; please document a row, and say where it names its place.

**Last seen 2026-12-18.** No endpoint exists for:
- **Social:** chat; a user by id (the friend's page); blocking and muting a person; who was already invited to an event.
- **Stats:** profile stats (score, weekly activity, emotion totals, gold status); owner analytics.
- **Account:** notification preferences; account deletion; changing email or phone; username, birthday and gender on the user; removing the profile photo; phone and SMS sign-up.
- **Support:** FAQ, support and report.

### 24. `/mobile` versions (Low)

**Last seen 2026-12-14.** Are `ios_version` and `android_version` the minimum supported version or the latest one? The app treats them as the minimum when `force_update` is on.

### 25. Confirm the app's assumptions (Medium)

**Last seen 2026-12-14.** Please confirm each:
- an emotion is a `POST /reviews` with emotion ids;
- a favorite is a follow;
- memories are review photos;
- a place's "List" tab is its sections and items.

### 26. Attractions for regular users (resolved?)

**Rechecked 2026-12-19.** `GET /places/attractions` still answers 401. The app now lists attractions as `/places?category_id=<attractions>`, which works. If that's the intended way, this can be closed.

### 27. Emotion counts: two shapes (informational, not a bug)

**Rechecked 2026-12-19.**
- `/reviews/{id}/place/emotion-counts` includes zero rows; `/places/{id}` → `emotions` leaves them out.
- The numbers agree. Just keep them consistent if one changes.

### 28. Who left an emotion: counts don't match any list (Medium, new)

**Seen 2026-12-20.**
- **Repro:**
  - `curl 'https://api.imcity.am/reviews/109/place/emotion-counts'` adds up to 37 emotions (21 for emotion 2).
  - `curl 'https://api.imcity.am/reviews/109/place?limit=100'` has 4 reviews from 4 people (`meta.total` 4).
  - Every place checked is the same; for example, place 92 counts 59 emotions from 5 reviews.
- **Why it matters:** the app's new "Who reacted" screen (from Figma) lists the people behind a place's or event's emotions. It can only build that list from reviews, so it shows 4 people under a sheet that says 21 🔥.
- **Questions:**
  1. Where do the extra counts come from: emotions left without a review, or seed numbers with no rows behind them?
  2. If they are real emotions: please add a list of who left them, e.g. `GET /reviews/{id}/{place|event}/reactors?page&limit&search` → `{data: [{user: {id, first_name, last_name, avatar}, emotion_ids: [..]}], meta}`, one row per person, with `search` on the name.
  3. If they are seed numbers: please derive the counts from the stored emotions, so the totals and the list agree.
- **Meanwhile:** the app lists the people who left a review, with every emotion they left.

---

## What works (checked 2026-12-19)

- Every public read in Swagger answered as expected:
  - `/`, `/mobile`, `/cities`, `/emotions`, `/event-categories`;
  - `/places` and `/events` with paging (limit ≤ 100), `/places/{id}`, `/events/{id}`;
  - galleries, sections, items, item detail and item images;
  - event goings, reviews, replies and emotion counts.
- Every read took about 230–320 ms.
- Names and descriptions are localized in hy, en and ru for all places and events.
- 404s are correct for missing places and events, including by alias.
- Signed-out calls to protected routes answer 401.
- Category counts match the place lists.
- Every event's `place_id` exists.
- Every event has `end_date ≥ start_date`.
- **Added on the recheck (later 2026-12-19):**
  - `search`, `city_id` and `emotion_ids` on both lists, and `is_featured` on `/events`;
  - upcoming events first in `/events`;
  - `/reviews/{id}/place` rows with photos (`images[{original, thumbnail}]`), used by the app's attraction memories;
  - translated category and sub-category names.

## Not tested

- **Writes:** every write: going, follows, reviews and emotions, uploads, contacts, invites, and the whole owner flow (creating or editing a place, event, section or item).
- **Signed-in replies:** apart from `/events/goings` (seen only through the app's screen on the recheck, not as raw JSON), these weren't seen today: `/follows`, `/events/invitations`, `/notifications`, `/contacts*` and `/users/list`.
- **Signed-in fields:** `is_followed`, `is_going` and `has_user_emotion` with a token.
