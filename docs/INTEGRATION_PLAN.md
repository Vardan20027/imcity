# Connecting the UI to the backend: plan

Written 2026-12-08. It builds on `docs/API.md` (the endpoint reference) and on read-only requests to `https://api.imcity.am` made the same day.

## 1. Where things stand

**Already calls the API**
- **Auth:** sign-up, sign-in, verify-email, resend code, forgot and reset password, token refresh.
- **Profile:** `current-user` (profile tab and owner info), `update-profile` (onboarding and edit profile), `update-profile-image`.
- **Reference data:** cities, emotions, categories.
- **Places:** list, by id, detail, delete, gallery upload and delete, working times.

**Calls the API wrongly**
- Place create and update send JSON. The backend wants multipart `CreatePlaceMultipartDto`. Almost no field name matches (API.md §2 #5).

**Still mock data**
- Home feed, event details, the business page's Events and List tabs.
- Favorites, notifications.
- Contacts, add friends, messages and chat, invites, joined events.
- Memories, weekly activity and score.
- Owner events, owner lists, analytics.
- Most settings sub-screens, the map.

**Why the screens look filled today**
- `useApiList` swallows errors and empty replies, and each screen then falls back to mock data.
- The live server has **0 places and 0 events** (`meta.total` is 0 for both), so every browse screen shows mocks.
- A screen that is wired can't be told from one that isn't until the fallback is switched off.

## 2. What today's requests showed

The server rejects unknown query fields with 400, so a field it accepts is one its query DTO declares. "Accepted" doesn't prove the filter works, because there is no data to filter yet.

| List | Accepted | Rejected |
|---|---|---|
| `GET /places` | `page`, `limit` (max 100), `search`, `category_id`, `sub_category_id`, `event_category_id`, `place_id`, `is_featured`, `is_active` | `city_id`, `emotion_ids`, `q`, `name`, `sort`, `order`, `latitude`, `longitude`, `radius`, `slug` |
| `GET /events` | `page`, `limit`, `place_id`, `category_id`, `event_category_id`, `sub_category_id`, `is_featured`, `is_active` | `search`, `city_id`, `start_date`, `end_date`, `from`, `to`, `upcoming`, `sort` |

Other results:
- `GET /mobile` works: `{ios_version, android_version, force_update, app_working}`.
- `GET /places/attractions` needs a token, and the spec lists it as admin only. It's unclear how a user lists attractions.

## 3. Readiness tiers

- **A, ready:** public, and the reply shape has been seen.
- **A\*:** public, but its reply or filter can't be seen until there is data.
- **B, needs the reply shape:** needs a token, so its reply hasn't been seen.
- **C, needs DTO fields:** the spec doesn't list the request fields.
- **D, no endpoint.**
- **Assumption:** a guessed mapping to confirm with the backend developer.

### Session and profile

| Feature | Endpoint | Tier | Notes |
|---|---|---|---|
| Restore the session on cold start | `GET /users/current-user` | B | The profile store is filled only at sign-in today. |
| Force update or maintenance screen | `GET /mobile` | A | |
| Sign-up `locale` and `fcm_token` | `POST /users/sign-up` | A | `fcm_token` needs push setup (firebase is installed). |
| Verify the forgot-password code | `POST /users/verify-forgot-password-code` | C | The app skips this step (#6). |
| Google sign-in | `POST /users/google-sign-in {token}` | A | Needs the Google sign-in SDK. |
| Onboarding username, birthday, gender | none | D | `UpdateProfileDto` has none of them, so they stay local. |
| App language saved to the account | `update-profile` `locale` | A | |
| Change password | `POST /users/change-password` | C | |
| Change email or phone, two-step verification, linked accounts, delete account | none | D | |
| Notification preferences | none | D | |
| FAQ, support chat, report a problem | none | D | |

### Browsing

| Feature | Endpoint | Tier | Notes |
|---|---|---|---|
| Services categories and counts | `/categories`, `/sub-categories` | A | Category names exist only in English on the server (a data problem). |
| Place lists (hotels, restaurants…) | `/places?category_id&sub_category_id&search&page&limit` | A\* | Today the app loads page 1 (10 items) and filters by name on the device. |
| Attractions | `/places/attractions` | D? | Needs a token and is admin only. Ask the backend developer. |
| Place page | `/places/{id}/detail`, `/places/{id}/gallery` | A\* | The detail reply hasn't been seen with real data. |
| Place page, Events tab | `/events?place_id=` | A\* | The filter is accepted. |
| Place page, List tab | `/places/{id}/place-sections`, `/places/{id}/items` | A\* | Assumption: List = sections and items. |
| Event details | `/events/{id}/detail`, `/events/{id}/gallery`, `/events/{id}/goings` | A\* | The screen gets a whole mock post today. It needs an id. |
| Home feed | `/events` + `/places` (`is_featured`?) | A\* | There is no feed endpoint, and the home city switcher can't filter: `city_id` is rejected. |
| Emotion counts on cards | `/reviews/{id}/{place\|event}/emotion-counts` | A | |
| Home search | `/places?search=` | A\* | |
| Map | coordinates from the place detail + a map SDK | D | Needs a map SDK decision. The server has no area search. |

### User actions

| Feature | Endpoint | Tier | Notes |
|---|---|---|---|
| Going to an event; the Joining page | `POST /events/{id}/going` (a toggle), `GET /events/goings` | B | |
| Leaving an emotion (the "Էմոցիա" button) | `POST /reviews` | C | Assumption: an emotion is a review. |
| Favorites | `POST /follows` (a toggle), `GET /follows` | B, C | Assumption: favorite = follow. Favorites live only on the device today. |
| Liking a review or reply | `POST /reviews/like` | C | |
| Inviting friends to an event | `POST /events/{id}/invite` | C | |
| Invites tab: accept or decline | `GET /events/invitations`, `.../accept`, `.../reject` | B | |
| Share | none needed | — | Uses the phone's share sheet. |

### Social

| Feature | Endpoint | Tier | Notes |
|---|---|---|---|
| Contacts: all, incoming, sent | `/contacts`, `/contacts/pending`, `/contacts/sent` | B | |
| Request, accept, decline, remove a contact | `/contacts/request`, `/accept`, `/reject`, `DELETE /contacts/{id}` | C | |
| Suggested contacts; add friends at onboarding | `/users/list` | B | Assumption: this is the suggestion source. |
| Notifications and the unread badge | `/notifications`, `/unread-count`, `/{id}/read`, `/read-all` | B | |
| Messages and chat | none | D | |

### Profile stats

| Feature | Endpoint | Tier | Notes |
|---|---|---|---|
| Name, handle, avatar, city | `current-user` | B | |
| Score (coins), weekly activity, fire/leaf/heart totals, gold status | none | D | |
| Memories grid | `/reviews/my` | B | Assumption: memories are the user's review photos. |

### Business owner

| Feature | Endpoint | Tier | Notes |
|---|---|---|---|
| Create or edit a place | `POST/PUT /places`, multipart | A | **The registration UI has to change** (see section 5). |
| Working hours | `PUT /places/{id}/working-times` | C | |
| Gallery | `/places/{id}/gallery` | done | |
| Owner lists (menu sections and items) | `/places/{id}/place-sections`, `/items` | C | Only the image fields are in the spec. |
| Create, edit or delete an event | `POST/PUT/DELETE /events`, multipart | A | The form must collect names in en/hy/ru, start and end dates, and `place_id`. |
| Event participants | `/events/{id}/goings` | A\* | |
| Remove a review as owner | `DELETE /reviews/{id}/remove-as-owner` | B | |
| Analytics, event stats, promotion | none | D | |

## 4. Phases

Every phase is checked with the mock fallback **off**.

**Phase 0: foundations.** No visible change.
1. **Mocks behind a dev-only flag.** Screens show loading, empty and error states instead (the empty states from the Figma work are in place).
2. **One data layer.** Recommended: RTK Query on top of the existing axios `HttpClient`, so the token refresh and `Accept-Language` stay as they are.
   - It caches: cities are fetched in five places today.
   - It refetches by tag, so toggles (going, follow, like) update every list that shows them.
   - It merges pages for paged lists.
   - `@reduxjs/toolkit` 2.x was already installed; `react-redux` 9.3.1 was added for the `Provider`.
3. **One mapper per resource:** place, event, user, review, notification, contact. Each is tested against saved JSON replies, and they replace the guessing in `shape.js`.
4. **Paged lists with filtering on the server,** not on the device.
5. **Navigate with ids** (place id, event id) and fetch on the screen. No more passing whole mock objects.
6. **Cold start:** with a stored token, load `current-user`. Sign out when the refresh fails.
7. **Field errors:** show the server's per-field `message` object on the form fields.
8. **`/mobile` gate** for force update and maintenance.

**Phase 0 status** (not committed yet):
- **Done:**
  - `src/state/api` holds the data layer: endpoints, the axios base query, mappers, error shape, paging helpers and the mock flag.
  - `App.js` has the `Provider`.
  - The store drops cached replies on sign-in and sign-out, and refetches localized data when the language changes.
  - Every read that went through `useApiList` / `useApiItem` now uses a hook:
    - the business pages (owner and public);
    - the profile tab;
    - the home city switcher;
    - services and its place lists;
    - attractions and the attraction detail;
    - the sign-up city and emotion pickers;
    - settings.
  - Place lists filter on the server (`category_id`, `sub_category_id`, `search`) and load more at the end of the scroll.
  - `useList.js` and the read thunks are gone. The write thunks stay, and business writes now refresh places and galleries.
  - `RootNavigator` keeps the profile in step with `current-user` and shows a maintenance or update screen from `/mobile`.
  - Tests cover the mappers against the saved replies, the error shape, the base query, paging, and the silent error toast. `jest.config.js` now transforms Redux Toolkit's ES-module dependencies.
  - Checked in the simulator, signed out:
    - services counts;
    - the empty Hotels and Attractions lists;
    - a server-side search;
    - the error state with retry;
    - both `/mobile` screens (forced);
    - the profile tab;
    - the settings and sign-up city and emotion pickers.
- **Behaviour change:** with the mock flag off (the default), place lists, attractions and the place counts on services are **empty**, because the server has no places.
- **Kept on purpose:**
  - Cities and emotions still fall back to the app's own lists when the server is unreachable.
  - The mock flag covers only the screens that now read from the API: place lists, attractions and category counts. The home feed, favorites, profile lists, the business page's sample text and the memories under an attraction show their samples regardless. They come with their phases.
- **Not done:**
  - Field errors are not yet shown on forms: `fieldErrors()` exists, and the forms switch over with their phases.
  - Mappers for place, event and user wait for a real reply.
  - Saving the profile does not refetch `current-user`. The server takes only the name and city, so a refetch would undo the handle, birthday and gender kept on the device. It waits for backend question 4.
  - **The shop and service sub-lists lead nowhere.** They still list the design's samples and open the grid with no id, so it stays empty even once places exist. The server groups them differently: `store` has 9 sub-categories, and flowers, jewelry, cosmetics and for-baby sit under `services`, while the design puts those under shops. This needs a decision (team question 5) before they can be wired.
  - **Not checked signed in:**
    - `SessionSync` merging `current-user` into the profile;
    - the cache reset on sign-in;
    - the owner's business page and its refresh after a write.
  - `__tests__/App.test.tsx` fails at `import … from '@react-navigation/native'` in `App.js`, which was already there. Making it pass needs `@react-navigation` and the native modules mocked.

**Phase 1: session and profile.** Cold start; the profile header from `current-user`; language as `locale`; avatar; change password once its fields are known.

**Phase 2: browsing.** Categories and sub-categories; paged place lists; the place page (detail, gallery, Events tab, List tab); event details; the home feed; emotion counts.
- Needs data on the server (section 5).

**Phase 3: actions.** Going and the Joining page; favorites through follows; emotions through reviews; invitations.

**Phase 4: social.** Contacts; add friends; notifications and the unread badge.

**Phase 5: business owner.**
- Place create and edit as multipart, plus the registration form changes.
- Working hours.
- Sections and items.
- Event create, edit and delete.
- Participants.

**Blocked until the backend adds endpoints:** chat, profile stats, analytics, notification preferences, account deletion, changing email or phone, FAQ, support and report.

## 5. Open questions

**For the backend developer**
1. **Document the DTOs.** Add `@ApiProperty` to the ~20 DTOs with no fields (API.md §5), and add response schemas for at least sign-in, current-user, refresh, goings, invitations, notifications, contacts, follows and reviews.
2. **Confirm the list filters** in section 2. Add `city_id` (needed for the home city switcher), date filters for events, sorting, and an area search for the map.
3. **Seed data.** Put test places and events on the server, or provide a staging server. Today both lists are empty.
4. **Missing endpoints:** chat; profile stats (score, weekly activity, emotion totals, gold status); owner analytics; notification preferences; account deletion; changing email or phone; username, birthday and gender on the user; FAQ, support and report.
5. **Attractions:** how a regular user lists them (`/places/attractions` is admin only).
6. **Confirm the assumptions:**
   - an emotion is `POST /reviews` with an emotion id;
   - a favorite is a follow;
   - memories are review photos;
   - the List tab is sections and items.
7. **Category translations:** the server has hy and ru names missing.
8. **`/mobile` versions:** are `ios_version` and `android_version` the minimum supported version or the latest one? The app asks for an update only when `force_update` is on and the app is older, which is right for "minimum".

**For the team**
1. **Data layer:** decided, RTK Query (Phase 0).
2. **Unseen reply shapes:** either the backend developer documents them, or someone signs in on a dev build and saves the logged reply bodies (never tokens).
3. **Business registration changes**, needed because `CreatePlaceMultipartDto` requires them:
   - a city;
   - a category and sub-category from the API instead of the hardcoded list;
   - the name in three languages;
   - a required cover image.
4. **Where to start:** recommended Phase 0, then Phase 1 and 2.
5. **Shop and service sub-categories:** follow the server's grouping, or ask the backend to match the design.
