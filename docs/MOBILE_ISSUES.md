# IMCITY app: mobile issues

Found in a full test on 2026-12-19, against the live API with its seed data (120 places, 60 events).

**What was run:**
- **Automated:**
  - Jest: 161 tests pass; only the old `App.test.tsx` suite fails, as before.
  - ESLint: 0 errors and 7 old warnings.
- **Simulator:** the iOS simulator (iPhone 17), signed in, in Armenian.
- **App log:** no app errors, and no 4xx/5xx replies.
- **API:** a sweep of every public read endpoint.

Server-side problems are in [BACKEND_ISSUES.md](BACKEND_ISSUES.md). This file lists only what the app itself gets wrong, or what it can do better with what the server already sends.

**How to read this file**
- **Severity:**
  - **High** means a screen is broken or shows wrong data.
  - **Medium** means a feature does nothing or shows sample data.
  - **Low** means polish.
- Each issue gives the place in the code, steps, actual, expected and a suggested fix.

## Summary

**Status (2026-12-19, later the same day):** issues 1–20 are fixed in the app. 21–24 are still open. While they were being fixed, the server changed too, which made some fixes simpler (noted per row). See "Fixes" at the end.

| # | Severity | Screen | Issue | Status |
|---|---|---|---|---|
| 1 | High | Profile → ≡ → Going | The event card is blank (no name or image) | Fixed |
| 2 | High | Services → Shops / Services | Every sub-category list is empty | Fixed |
| 3 | High | Home search | Finds places only, never events | Fixed |
| 4 | High | Home, event page | Past events come first and can still be joined | Fixed (the server now sorts) |
| 5 | Medium | Attractions, place lists | The emotion chips toggle but filter nothing | Fixed (`emotion_ids` now works) |
| 6 | Medium | Every card | The same three emotion icons everywhere | Fixed |
| 7 | Medium | Home cards, event page | Play and volume buttons on still photos | Fixed |
| 8 | Medium | Attraction detail | The heart isn't saved | Fixed |
| 9 | Medium | Attraction detail | The memories are sample photos, though real reviews now exist | Fixed |
| 10 | Medium | Place → List tab | Items aren't grouped under their sections | Fixed by the server (`place_section_id`) |
| 11 | Low | Attractions | "more" is hardcoded in English and never expands | Fixed |
| 12 | Low | Lists | The empty search message differs from Home | Fixed |
| 13 | Low | Place header | The category is blank when opened from an event or Favorites | Fixed by the server (`category_id`) |
| 14 | Low | Home cards | Only the small avatar opens the event or place | Fixed |
| 15 | Low | Place → Info | Lunch breaks aren't shown | Fixed |
| 16 | Low | Event page | The event gallery, category, city and end time aren't shown | Fixed |
| 17 | Low | Services | "Ծառայություներ" is misspelled | Fixed |
| 18 | Low | Home / Services | The city switcher does nothing and disagrees with Services | Fixed (`city_id` now works) |
| 19 | Low | Code and docs | Stale comments say events can't be searched | Fixed |
| 20 | Low | Tests | No test for the event page's 404 | Fixed |
| 21–24 | — | — | Older open items, carried forward | Partly fixed (see the end) |

---

## 1. Going page: blank event card (High)

**Code:** `goingEvent` in `src/state/api/actions.js:137`

**Steps:** Profile → ≡ ("Միանում եմ") with at least one joined event.

**Actual:** a grey card with no name, no image and no date.

**Cause:**
- A real `/events/goings` row is flat: `{id, createdAt, name, description, slug, event_id, image}`.
- `goingEvent` sees `event_id` and maps only `{id: event_id}`, which throws away `name`, `description` and `image`.

**Fix:**
- Map `{...row, id: row.event_id}`.
- The row has no date, place or price (backend issue 1). Until the server adds them, either fetch `/events/{event_id}` for each card, or show the card without them.
- Add the real row to `__tests__/fixtures/real`, with the user's details removed.

## 2. Shops and Services: every sub-category list is empty (High)

**Code:**
- `src/screens/app/services/index.js:109-118` opens `CategoryList` with the static `SHOPS` and `SERVICE_CATEGORIES` lists.
- `src/screens/app/services/lists.js:160` then opens `PlaceGrid` with no `categoryId` or `subCategoryId`, so the query is skipped.

**Steps:** Services → Խանութներ → Սուպերմարկետներ.

**Actual:** "Առայժմ տվյալներ չկան", although the server has a supermarket. Store and Services hold 26 places in 13 sub-categories, and none of them can be reached.

**Fix:**
- Build these lists from the server: the `sub_categories` of the tapped category in `/categories` (`useGetSubCategoriesQuery` gives the counts).
- Pass `subCategoryId` to `PlaceGrid`, and show the count on each row.
- The static list also has entries the server doesn't have. Drop them.

## 3. Home search never finds events (High)

**Code:**
- `src/screens/app/home/index.js:803-807`: events are skipped when there's a search.
- `src/state/api/feed.js:49-57`: `composeFeed` shows no events with a search.

**Steps:** Home → type "Գրքի".

**Actual:** "Արդյունք չկա".

**Expected:** the 9 matching events. `/events?search=` works now (3+ characters).

**Fix:** send `search` to `/events` as well, and show both lists.

## 4. Past events come first and can still be joined (High)

**Code:** `src/state/api/feed.js` (order), and the Join button on `src/screens/app/home/index.js:583` and `src/screens/app/business/event.js:119,199`.

**Steps:** open Home. The first card is "Կենդանի երաժշտություն", on October 27.

**Actual:**
- The 10 events that have already ended come first.
- Their "Միանում եմ" button still works.

**Expected:**
- Upcoming events first, with past events hidden or last.
- No Join on an event whose `end_date` has passed. Show something like "Ավարտված է" (Ended) instead.

**Fix:** hide or disable Join when `end < now`. Until the server can sort (backend issue 3), move ended events after the upcoming ones in the app.

## 5. Emotion chips on Attractions and place lists do nothing (Medium)

**Code:**
- `src/screens/app/services/attractions.js:82` and `src/screens/app/services/lists.js:75`: `selectedIds` is drawn but never used.

**Steps:** Services → Տեսարժան վայրեր → tap "Հանգստություն".

**Actual:** the chip highlights, and the list doesn't change.

**Expected:** filter as Home does. Every row already has `emotions: [{emotion_id, count}]`.

**Also:** the chips start empty here, but on Home they start from the profile's emotions. Pick one behaviour.

## 6. The same three emotion icons on every card (Medium)

**Code:** `EmotionMarks` in `src/screens/app/services/parts.js:66` and `src/screens/app/profile/parts.js:151`. They're used on:
- Home cards;
- category tiles (`services/index.js:166,190`);
- list cards (`lists.js:52`) and attractions (`attractions.js:53,166`);
- favorites and the profile activity screen.

**Actual:** leaf, flame and heart everywhere.

**Expected:** each card shows its own top emotions from `emotions[]`, sorted by `count`.

**Category tiles:** there are no per-category emotions on the server. Either hide the icons or ask the backend for them.

## 7. Play and volume buttons on still photos (Medium)

**Code:** `src/screens/app/home/index.js:483-500` (also on the event page).

**Actual:**
- Every card shows ▶ and a speaker over a photo.
- Tapping ▶ only hides the icon.
- The speaker has no `onPress`.
- The server sends no video.

**Fix:** show them only when the media is a video, so today never.

## 8. The attraction heart isn't saved (Medium)

**Code:** `src/screens/app/services/attractions.js:34-49`, where `saved` is local state.

**Actual:** tapping the heart on an attraction's detail view fills it. It's gone on return, and the place never appears in Favorites.

**Fix:** use `useFollow('place', id)`, as Home and the place page do.

## 9. Attraction memories are sample data; real reviews now exist (Medium)

**Code:** `src/screens/app/services/attractions.js:160` renders `MEMORIES` from `./data`.

**Actual:** every attraction shows the same sample photos by "Աննա Գևորգ…".

**Now possible:**
- `GET /reviews/{placeId}/place` returns real rows (place 48 has 6). The row shape:

  ```
  { id, text, entity_id, entity_type, status, user_id, createdAt, updatedAt,
    replies_count: "1", likes_count: "3", is_liked,
    user: { id, first_name, last_name, avatar },
    emotions: [{ emotion_id }], images: [] }
  ```

- `GET /reviews/{id}/replies` → `{replies: [...]}`.

This also unblocks "Who reacted" and the memory post, which waited on a real review (`INTEGRATION_PLAN.md`, "Figma gaps").

## 10. List tab: items aren't grouped under sections (Medium)

**Code:** the place page's List tab (`src/screens/app/business/tabs.js`).

**Actual:** all the items show in one flat list, and the section names go unused.

**Fix, until the backend adds `place_section_id` (backend issue 7):** request `/places/{id}/items?section_id=<id>` once per section. A place has about 3 sections.

## 11. Attractions: "more" (Low)

**Code:** `src/screens/app/services/attractions.js:64`, `<Text style={styles.more}>more</Text>`.

**Actual:**
- It's in English inside the Armenian app.
- It isn't translated.
- It still shows when the text is already expanded.
- Tapping it does nothing.

**Fix:** `t('ավելին')` (already in `phrases.js`). Show it only when the text is cut off, and make it expand the text.

## 12. Different "no results" messages (Low)

**Code:** `src/screens/app/services/lists.js` and `attractions.js`.

**Actual:** a search with no results shows "Առայժմ տվյալներ չկան" (no data yet). Home shows "Արդյունք չկա" (no results).

**Fix:** use "Արդյունք չկա" whenever a search is active.

## 13. Place header: category blank from an event or Favorites (Low)

**Code:** `src/screens/app/business/index.js` (`categoryName`).

**Cause:**
- `/places/{id}` has no category (backend issue 8).
- The event page and Favorites pass no `categorySlug`.

**Fix, until the backend adds it:** read `category_id` from `/places/{id}/detail`. Or pass the slug wherever the caller has one.

## 14. Only the avatar opens a Home card (Low)

**Code:** `src/screens/app/home/index.js:640-690`. `openPoster` is attached only to the 60-point avatar.

**Actual:** tapping the name or the photo does nothing.

**Fix:** make the name (and perhaps the photo) open the event or place too.

## 15. Lunch breaks aren't shown (Low)

**Code:** `todayHours` in `src/state/api/content.js:184`.

**Actual:** each `working_times` day carries `breaks: [{start, end}]` (place 48: 14:00–15:00 on Monday). The Info tab shows only "10:00 - 23:00".

**Fix:** append the breaks, or show them on a second line.

## 16. Event page leaves out data it already has (Low)

**Code:** `src/screens/app/business/event.js:45-79`.

**Actual:** `/events/{id}` sends data the page never shows:
- `category_name` and `city_name`;
- `end_date` and `max_attendees`;
- the event gallery (used only as a fallback cover).

**Fix:** check against Figma and add whatever the design has room for: at least the end time and the city.

## 17. Typo: "Ծառայություներ" (Low)

**Code:** `src/screens/app/services/index.js:115` and `src/locales/phrases.js:367`.

**Fix:** "Ծառայություններ", in both places, with the phrase key renamed to match.

## 18. City switcher (Low)

**Code:** the Home header city and the Services header city.

**Actual:**
- The switcher only changes the label; the lists aren't filtered by city (backend issue 4).
- Home's switch is local, while Services shows the profile's city, so the two headers can disagree.

**Fix:** keep one city in state. Filter by it once `city_id` exists.

## 19. Stale comments and docs about event search (Low)

**Code:**
- `src/screens/app/home/index.js:803-805`: "/events rejects `search`".
- `src/state/api/feed.js:49-50`.
- The filter list in `src/state/api/index.js:47-49` omits `search` for `/events`.
- `docs/INTEGRATION_PLAN.md` says events can't be searched.

**Fix:** update them together with issue 3.

## 20. No test for the event page's 404 (Low)

**Code:** `__tests__/placeScreen.test.js` covers "not found" for places only. The event page has the same fix (`event.js`, the `missing` value), with no test.

---

## Older open items (carried forward, not retested today)

21. **Change password on a Google account.** It asks for a current password the account doesn't have (2026-12-18). It needs a backend answer (backend issue 22).
22. **Linked accounts.** The Google and Apple rows show a chevron but do nothing, and Apple shows a grey box with no icon (2026-12-18).
23. **Share emotions (centre tab).**
    - The map is a placeholder, with the hardcoded address "Երևան, Աբովյան 22".
    - It needs a choice of map and geolocation library (`react-native-maps`, or links to the platform's maps apps).
24. **Profile.** The three bubbles (✦, messages, people) show no numbers, and the body under the birthday is empty. Stats wait on backend endpoints (backend issue 23).

---

## Checked and working (2026-12-19)

- **Home:**
  - The feed with real events: date, time, price, the "Join | N" count.
  - The emotion chips filter the feed.
  - Searching places ("Վերնիսաժ" finds the hotel).
- **Event page:** description, address, phone, price, going count, the place's picture. A tap on the place opens the place.
- **Services:**
  - Real category counts.
  - The Attractions list and detail, with search.
  - Category grids (Restaurants).
- **Place page:** the gallery, Info with today's hours and the city, List items with prices, the Events tab, emotion totals matching the server.
- **Other screens:** Favorites (empty state), notifications (empty state), the profile header.
- **English:** server content refetches in English after switching language (checked earlier today).
- **App log:** no JS errors reached the device log, and no request answered 4xx/5xx.

## Not tested

- **Writes:** anything that writes to the account: Join, follow or heart, Share emotions, reviews, contacts and invites, edit profile, and the business owner flow (create or edit a place, event, section or item).
- **Platforms:** Android was not run.
- **Languages:** English and Russian were checked on screen only briefly. Russian category names come from the server in English (backend issue 5).
- **Screens not revisited today** (last walked 2026-12-18):
  - Contacts and suggestions, Messages, Invites;
  - Settings and its sub-screens, Edit profile, Language;
  - the business sign-up screens.
- **Signed-in reply shapes not yet seen:** `/follows`, `/events/invitations`, `/notifications`, `/contacts*` and `/users/list`. Their mappers still accept several guessed shapes.

---

## Fixes (2026-12-19)

How each issue was fixed, and what is left.

1. **Going:** `goingEvent` keeps the row's fields (`{...row, id: event_id}`). The server now also sends the date, place, price and emotions in each row.
2. **Shops / Services:** `CategoryList` builds its rows from the tapped category's `sub_categories` in `/categories`, with counts from `/sub-categories` (`services/subCategories.js`), and opens `PlaceGrid` with `subCategoryId`. The sample lists are only used in mock mode.
3. **Home search:** `/events` gets `search` too; matching events show first, then places.
4. **Ended events:** `hasEnded` (end, or start when there's no end, is past). Home cards and the event page show "Ավարտված է" and disable Join. Someone already going can still leave. Invite falls back to share. The server now lists upcoming events first, so the app doesn't reorder.
5. **Emotion chips:** sent to the server as `emotion_ids` on Home, the place grids and Attractions (comma-separated, matching any). They still filter what has loaded. The Services chips start empty; Home's start from the profile's emotions, as before.
6. **Emotion icons:** `EmotionMarks` takes the card's `ids` (sorted by count) and draws up to three; none when there are none. Category tiles show none. Sample screens (mock mode, the owner previews, profile memories) keep the design's marks.
7. **Play and volume:** removed. Tapping the photo now opens the card.
8. **Attraction heart:** `useFollow('place', id)`.
9. **Memories:** `getReviews` (`/reviews/{id}/place`), mapped by `mapReview`. Reviews with a photo show as memories, with the author's name, avatar and emotions.
10. **List tab:** works with no app change; items now carry `place_section_id`.
11. **"more":** `t('ավելին')`. It shows only when the text runs past two lines, and opens it. The event page does the same past six lines.
12. **"No results":** "Արդյունք չկա" whenever a search, chip or city is active; "Առայժմ տվյալներ չկան" only for an unfiltered empty list.
13. **Place header:** works with no app change; `/places/{id}` now has `category_id`.
14. **Home card:** the name opens the event or place too.
15. **Breaks:** `todayBreaks`; the Info tab shows "Ընդմիջում 14:00 - 15:00" under today's hours.
16. **Event page:** adds the category, "Ավարտ · <end>", the city after the address, and the gallery (tap to open full screen).
17. **Typo:** "Ծառայություններ" in the code and `phrases.js`.
18. **City:** one choice for Home and Services (`src/state/city.js`), starting at "Բոլոր քաղաքները" (All cities), sent as `city_id`.
19. **Comments and docs:** updated (`feed.js`, `home/index.js`, the filter list in `state/api/index.js`, `INTEGRATION_PLAN.md`, `API.md`).
20. **Tests:** `__tests__/eventScreen.test.js` (404, empty reply, ended event, leaving an ended event), `__tests__/writeControls.test.js` (the attraction heart, the memories, Home's Join chip on an ended event) and `__tests__/mobileFixes.test.js`.

**How it was checked:** Jest (185 pass), ESLint (0 errors), and the iOS simulator in Armenian. Nothing that writes was tapped: the heart (8) and the Join chips (4) are covered by tests only, and the break line (15) too, since the place opened had no breaks.

**Left, or new:**
- **Category counts ignore the city.** With a city picked, a tile could say 3 while its list showed "Արդյունք չկա". `/categories` and `/sub-categories` ignore `city_id` (backend issue 4b). *(Second pass: the counts are now hidden while a city is picked.)*
- **Home starts at "All cities", not the profile's city.** Decided 2026-12-19: keep it that way (`state/city.js`).
- 21–24 above.

## Open items, second pass (2026-12-19)

What the app could do without the backend. Checked with Jest (208 pass), ESLint (0 errors), and in the iOS simulator signed in with Google (reads only). The typed address picker is covered by tests only.

21. **Change password on a Google account: fixed in the app (seen).**
    - On a Google session, Change password explains that the account has no password, instead of showing the form.
    - Delete account skips its password step.
    - "Google session" comes from Firebase (`useGoogleSession` in `services/firebase/googleAccount.js`). Signing out of the app signs out of Firebase, and an email sign-in or sign-up now signs out of it first, so an old Google user can't hide the form.
    - Seen: on the Google session, Change password shows the notice.
    - The backend question (backend issue 22) stays open: can a Google account set a password?
22. **Linked accounts: fixed (seen: Google "Կցված է", no Apple row).**
    - The Google row states "Կցված է" or "Կցված չէ", with no chevron and no tap (`SettingRow` `status`). Linking needs an endpoint that doesn't exist.
    - The Apple row is gone: the app has no Apple sign-in and no Apple icon.
23. **Map: fixed with `react-native-maps` 1.29.11 (2026-12-19).**
    - It uses Apple Maps on iOS (no key) and Google Maps on Android. **Android needs a key:** set `MAPS_API_KEY` in `~/.gradle/gradle.properties`, a Google Maps SDK for Android key. Without it, the Android map is blank.
    - A marker shows only at coordinates the server gave: place pages (Info tab), the event page (its location row now opens the map) and the owner's page.
    - An address with no coordinates (Home cards) centres on the city it names, with no marker; there is no geocoding. From the centre tab, the map shows the profile's city. City centres are in `map/region.js`, because `/cities` has none.
    - The business address picker: tap or drag the pin, and type the address. The pick fills `address`, `latitude` and `longitude`.
    - This also fixes an older bug: the owner's edit form set only `location`, which `placeForm` never sends, so an edited address never reached the server. The save itself wasn't run (it writes).
    - → opens the phone's maps app at the point, or searches for the address.
    - **Seen in the simulator:** the map, and the event's pin at its coordinates. The base map tiles don't load on this simulator (`-1003`, Apple's map hosts can't be resolved there; the Mac resolves them, and the simulator's own Maps app stays black too), so the streets themselves weren't seen.
24. **Profile: partly fixed.**
    - The people bubble counts accepted contacts (`/contacts`), unless current-user ever sends a count.
    - The body shows the user's own reviews that have photos (`/reviews/my`), with their own emotion marks. Tapping one opens the memory post (2026-12-20).
    - `/reviews/my` answers `{ data: [], meta }` for the test account, which has no reviews yet. Its rows are unseen: they are read like `/reviews/{id}/place`, and where they name the place is a guess (`profile/memories.js`).
    - Seen: the test account has no contacts, so the bubble shows no number, as it should.
    - ✦ and messages stay blank: there's no endpoint (backend issue 23).
- **Category counts with a city picked: fixed in the app (seen: none in Վանաձոր, back under All cities).** The tiles and sub-category rows hide their counts while a city is picked, since the counts are for every city (backend issue 4b).

