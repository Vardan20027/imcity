# Connecting the UI to the backend: plan

Written 2026-12-08. It builds on `docs/API.md` (the endpoint reference) and on read-only requests to `https://api.imcity.am` made the same day.

## 1. Where things stand

**Already calls the API**
- **Auth:** sign-up, sign-in, verify-email, resend code, forgot and reset password, token refresh.
- **Profile:** `current-user` (profile tab and owner info), `update-profile` (onboarding and edit profile), `update-profile-image`.
- **Reference data:** cities, emotions, categories.
- **Places:** list, by id, detail, delete, gallery upload and delete, working times.

**Calls the API wrongly**
- ~~Place create and update send JSON. The backend wants multipart `CreatePlaceMultipartDto`. Almost no field name matches (API.md §2 #5).~~ Multipart since Phase 5 (see its status).

**Still mock data**
- ~~Home feed, event details, the business page's Events and List tabs.~~ Wired in Phase 2 (see its status).
- ~~Favorites, invites, joined events.~~ Wired in Phase 3 (see its status).
- ~~Notifications, contacts.~~ Wired in Phase 4 (see its status).
- Add friends at onboarding (nothing opens it), messages and chat.
- Memories, weekly activity and score.
- ~~Owner events, owner lists~~ for a server place: wired in Phase 5 (sample places keep the local screens). Analytics and event stats: no endpoints.
- Most settings sub-screens, the map.

**Why the screens look filled today**
- `useApiList` swallows errors and empty replies, and each screen then falls back to mock data.
- The live server has **0 places and 0 events** (`meta.total` is 0 for both), so every browse screen shows mocks.
- A screen that is wired can't be told from one that isn't until the fallback is switched off.

## 2. What today's requests showed

The server rejects unknown query fields with 400, so a field it accepts is one its query DTO declares. "Accepted" doesn't prove the filter works, because there is no data to filter yet.

| List | Accepted | Rejected |
|---|---|---|
| `GET /places` | `page`, `limit` (max 100), `search`, `category_id`, `sub_category_id`, `event_category_id`, `place_id`, `is_featured`, `is_active`, and (rechecked 2026-12-19) `city_id`, `emotion_ids` | `q`, `name`, `sort`, `order`, `latitude`, `longitude`, `radius`, `slug` |
| `GET /events` | `page`, `limit`, `place_id`, `category_id`, `event_category_id`, `sub_category_id`, `is_featured`, `is_active`, and (rechecked 2026-12-19) `search`, `city_id`, `emotion_ids` | `start_date`, `end_date`, `from`, `to`, `upcoming`, `sort` |
| `GET /places/{id}/items` | `page`, `limit`, `section_id` | `place_section_id`; `search` under 3 characters |
| `GET /events/{id}/goings` | `page`, `limit` | |

Other results:
- `GET /mobile` works: `{ios_version, android_version, force_update, app_working}`.
- `GET /places/attractions` needs a token, and the spec lists it as admin only. It's unclear how a user lists attractions.

Added 2026-12-13 (signed out, read-only):
- **`search` needs at least 3 characters** on `/places` and `/places/{id}/items`. A shorter one gets 400 (`search must be longer than or equal to 3 characters`).
- `/places/{id}/detail` and `/events/{id}/detail` answer **200 with an empty body** for an id that doesn't exist. `/places/{id}/gallery` and `/events/{id}/gallery` answer 404 for it.
- `/places/{id}/place-sections` is a bare array. `/places/{id}/items` and `/events/{id}/goings` use the paged envelope (default limit 10).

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
| Verify the forgot-password code | `POST /users/verify-forgot-password-code` | wired (Phase 6) | Body `{ code, token }`, found by probing. |
| Google sign-in | `POST /users/firebase-sign-in {idToken}` | A | Google sign-in SDK, then Firebase. |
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
| Home feed | `/events` + `/places` (`is_featured`?) | A\* | There is no feed endpoint. The city switcher and the emotion chips filter both lists (`city_id`, `emotion_ids`, since 2026-12-19). |
| Emotion counts on cards | `/reviews/{id}/{place\|event}/emotion-counts` | A | |
| Home search | `/events?search=` + `/places?search=` | A\* | Both lists since 2026-12-19. |
| Map | coordinates from the place detail + a map SDK | D | Needs a map SDK decision. The server has no area search. |

### User actions

| Feature | Endpoint | Tier | Notes |
|---|---|---|---|
| Going to an event; the Joining page | `POST /events/{id}/going` (a toggle), `GET /events/goings` | B | Wired in Phase 3. |
| Leaving an emotion (the "Կիսվել էմոցիաներով" screen) | `POST /reviews` | C | Wired in Phase 3, with a guessed body. Assumption: an emotion is a review. |
| Favorites | `POST /follows` (a toggle), `GET /follows` | B, C | Wired in Phase 3, with a guessed body. Assumption: favorite = follow. |
| Liking a review or reply | `POST /reviews/like` | C | |
| Inviting friends to an event | `POST /events/{id}/invite` | C | Waits for a people picker (Phase 4). |
| Invites tab: accept or decline | `GET /events/invitations`, `.../accept`, `.../reject` | B | Wired in Phase 3. |
| Share | none needed | — | Uses the phone's share sheet. |

### Social

| Feature | Endpoint | Tier | Notes |
|---|---|---|---|
| Contacts: all, incoming, sent | `/contacts`, `/contacts/pending`, `/contacts/sent` | B | Wired in Phase 4. |
| Request, accept, decline, remove a contact | `/contacts/request`, `/accept`, `/reject`, `DELETE /contacts/{id}` | C | Wired in Phase 4, with guessed bodies. |
| Suggested contacts; add friends at onboarding | `/users/list` | B | Suggestions wired in Phase 4. Assumption: this is the suggestion source. The onboarding screen isn't reachable. |
| Notifications and the unread badge | `/notifications`, `/unread-count`, `/{id}/read`, `/read-all` | B | Wired in Phase 4. |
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
| Create or edit a place | `POST/PUT /places`, multipart | wired (Phase 5) | Registration now asks for a city and uses the server's categories. Translations sent as JSON strings: a guess. |
| Working hours | `PUT /places/{id}/working-times` | wired, body guessed | |
| Gallery | `/places/{id}/gallery` | done | |
| Owner lists (menu sections and items) | `/places/{id}/place-sections`, `/items` | wired, bodies guessed | Sections UI since Phase 6. |
| Create, edit or delete an event | `POST/PUT/DELETE /events`, multipart | wired (Phase 5) | Translations as for places. |
| Event participants | `/events/{id}/goings` | wired | |
| Remove a review as owner | `DELETE /reviews/{id}/remove-as-owner` | B | Request added in Phase 6; no screen lists a place's reviews. |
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

**Phase 0 status** (committed in `0944808`):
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
  - The mock flag covers only the screens that now read from the API: place lists, attractions and category counts (and, since Phase 2, the home feed). Profile lists and the memories under an attraction show their samples regardless. (Since Phase 3, favorites follow the flag too: the device list only in mock mode, `/follows` otherwise.) They come with their phases.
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

**Phase 1 status** (committed in `e131882`):
- **Done:**
  - **Cold start.** The profile store is saved on the device while signed in (`profile/data.js`) and read back before the app opens, so the header shows straight away and `current-user` then refreshes it. Signing out clears it. Only the listed fields are kept, and only `{ uri }` avatars.
  - **`current-user` merge.** It now keeps the user's `id` and city id. An empty or missing emotion list no longer wipes the emotions chosen on the device.
  - **Profile writes are RTK Query mutations:** `updateProfile`, `updateProfileImage`, `changePassword`. They are silent, and each screen shows the error in one place, under its button, with no toast. The text is the server's message when it refused the request (4xx other than 401/403), otherwise "Չհաջողվեց պահպանել". The old `changePassword` and `updateProfileImage` thunks are gone; `updateUserProfile` stays for the sign-up information step.
  - **City (settings):** sends `{ city_id }` for the server's cities. The tick moves at once and goes back to the last accepted city if the save fails. The built-in list shown while the server's list loads has no ids, so a tap there isn't sent and shows the same "couldn't save" line.
  - **Emotions (settings):** Save now sends `{ emotion_ids }`. Before, it only went back. It saves only once the server's list has loaded, and only the emotions that list shows. A saved id it doesn't show (one picked from another list at sign-up) doesn't count toward the 3 and is never sent.
  - **Edit profile:** sends `first_name`, `last_name`, and `city_id` when the city changed. A changed city with no server id is not sent.
  - **Avatar:** after an upload the store takes the image the reply names, otherwise the picked file.
  - **Locale.** The app language wins over the account's locale.
    - Sign-up sends `locale`, so the verification email is already in the app language.
    - While signed in, `SessionSync` sends `{ locale }` when the app language differs from the last locale the server accepted, so once per sign-in and once per language change. A failed send is retried on the next language change or the next time `SessionSync` mounts (app start or sign-in).
  - **Tests:**
    - the saved profile (gate, read-back, avatars, sign-out);
    - the `current-user` merge;
    - the exact request bodies (`city_id`, `emotion_ids`, `locale`, change password, multipart image);
    - the sign-up `locale`;
    - the `SessionSync` locale send.
  - **Checked in the simulator, signed out** (the server answers 401). For City and Emotions, a harness-only copy of the error line showed that 401, so those saves really went out. Edit profile with the city unchanged always sends.
    - City reverts the tick and shows the error.
    - Emotions and Edit profile show the error and stay on the screen.
    - With a stale emotion id seeded, three emotions could still be picked and the save went out.
    - No toast in any of them.
- **Not checked:**
  - Anything signed in. The replies of `current-user`, `update-profile`, `update-profile-image` and `change-password` are still unseen. Change password was not tried, so no password went to the server.
  - Start-up order: `RootNavigator` reading the saved profile before it opens the app. The tests cover the store, but this needs a stored token.
  - The avatar upload (needs the photo picker and a session).
- **Guesses:**
  - The change-password body `{ current_password, password, password_confirmation }`, because `ChangePasswordDto` lists no fields (backend question 1).
  - Where `update-profile-image` puts the new image in its reply (`avatar`, `image` or `profile_image` are read).
- **Still local only:**
  - handle, birthday and gender (backend question 4);
  - "Delete photo", which has no endpoint;
  - notification toggles, two-step verification, and changing email or phone.
- **Server messages** come in whatever language the server writes them, sometimes English, whatever the app language.

**Google sign-in through Firebase:**
- **Flow:** the login screen's Google button opens Google's sheet (`@react-native-google-signin/google-signin`). Firebase (`@react-native-firebase/auth`, the native SDK) turns the Google ID token into a Firebase ID token. `POST /users/firebase-sign-in { idToken }` then gives the app's usual session.
- **Token (2026-12-17):** the backend added `/users/firebase-sign-in`, which takes the Firebase ID token as `{ idToken }` (probed signed out: no token → 400 `MISSING_ID_TOKEN`, a bad one → 401 `INVALID_FIREBASE_TOKEN`). The app sends only that token; the three-token fallback to `/users/google-sign-in` is gone. If Firebase gives no token, nothing is sent and the login screen shows its generic Google message, as it does for a 400 or 401. The dev log has the status and code, never the token.
- **Logs with tokens removed:** the HTTP client logged the access token on every request, each request's whole config (headers and body) and whole error objects. `write.js` logged whole responses, Authorization header included, and the verification screen logged its token. These now log method, URL and status at most, in dev only.
- **Config (native Firebase, 2026-12-17):** `ios/imcity/GoogleService-Info.plist` (in the app target's resources) and `android/app/google-services.json`. The JS SDK (`firebase`) is gone.
  - **iOS:** `AppDelegate` calls `FirebaseApp.configure()`. The Podfile now builds every pod as a static framework (`use_frameworks! :linkage => :static`, `$RNFirebaseAsStaticFramework`), as React Native Firebase documents. As plain static libraries, its code couldn't find FirebaseAuth's Swift header. `$RNFirebaseDisableSPM` takes Firebase from CocoaPods, since SPM's Firebase can't link statically.
  - **Checked:** the iOS simulator build succeeds and the app starts with Firebase configured from the plist (no errors in the log). A Google sign-in through the native SDK isn't done yet. Android wasn't built.
  - **Android:** the `com.google.gms.google-services` plugin (4.4.4) reads the JSON.
  - **Version:** React Native Firebase 26.4.2, not 27. Version 27's Firebase JS dependency needs Node 24, and the project runs on Node 22.
  - **Client ids:** `config.js` keeps only the Google client ids for `GoogleSignin.configure`. A test checks they match both files and the URL scheme in `Info.plist`.
  - Firebase's Cocoapods are deprecated after October 2026 (no new versions); moving to SPM needs dynamic frameworks for the whole app.
- **iOS:** the reversed iOS client id is a URL scheme in `Info.plist`. The Podfile turns on modular headers for `GoogleUtilities` and `RecaptchaInterop`, which GoogleSignIn 10's `AppCheckCore` needs.
- **Firebase's own session:** the native SDK keeps its signed-in user (in the keychain on iOS) until sign-out. The app's session is still the backend's token. Signing out of the app also signs out of Google and Firebase.
- **Checked:** Jest covers the token order and fallback, and the Google/Firebase step with both SDKs mocked. Both Firebase API keys work from JS, and Google is enabled as a provider in the project.
- **Checked in the iOS simulator:** the Google button opens Google's sign-in page ("to continue to imcity"), so Google accepts the iOS client and URL scheme. Closing the page or cancelling the system prompt returns to the login screen with no error.
- **First real sign-in (iOS simulator):** Google and Firebase both gave a token, and `/users/google-sign-in` answered 400 to the Firebase ID token and to the Google ID token. Google's OAuth access token is now tried third, and the dev log shows each token's `iss`/`aud`/`azp` and the server's reply. Which token the server takes is still open.
- **Signed in for real (iOS simulator, 2026-12-17):** the user signed in with Google and reached the app. The profile shows their Google name, and home loads signed in. Which of the three tokens the server took wasn't captured: the app was relaunched before its log was read.
- **Google onboarding (fixed):** a Google sign-in used to go straight into the app, so a new Google user skipped the city, emotions, personal information and Add friends steps.
  - Now, after sign-in, the app reads `current-user`. If it says the city is empty (`city` or `city_id` present and null), onboarding starts at the city step, with the Google name and email filled in. Add friends' Continue opens the app.
  - Otherwise the app opens as before: when the account has a city, when the reply has no city field at all (its shape is unseen, and a missing field mustn't send every returning user through onboarding), or when the read fails. A reply with no city field logs that in dev.
  - **Known gap:** closing the app mid-onboarding leaves the tokens stored, so the next launch opens the app without a city.
  - **Checked:** with Jest (`googleOnboarding.test.js`), then with a real Google sign-in on 2026-12-17 (iOS simulator, native Firebase, `/users/firebase-sign-in`). The account went through onboarding: home shows the chosen city (Gyumri) and emotions, and the profile shows the username, birthday and Google photo. The user confirmed that Add friends showed before the app opened. The log for that run wasn't captured (the app was relaunched), so the request itself wasn't seen. Two tries just before, still on the old bundle, got 400 from `/users/google-sign-in` for all three tokens.
- **Also fixed:** the email-verification hook logged the verify token and the whole reply. It now logs only the status and message, in dev.
- **Not checked:** Android was not built.
- **Android release builds** need the release key's SHA-1 added in Firebase. Only the debug key is registered.

**Phase 2: browsing.** Categories and sub-categories; paged place lists; the place page (detail, gallery, Events tab, List tab); event details; the home feed; emotion counts.
- Needs data on the server (section 5).

**Phase 2 status** (not committed yet, 2026-12-13):
- **Done:**
  - **Endpoints:** `getPlaceSections`, `getPlaceItems` (paged, `section_id`) and `getEventGoings` (paged). Paged lists take an id in the path.
  - **Search under 3 characters is no longer sent.** The place grid and attractions used to send any length, so typing one or two letters showed the error state. `searchParam()` in `state/api` drops it and the list stays unfiltered.
  - **Mappers for places, events, sections and items** are in `state/api/content.js`. They are kept apart from `mappers.js` because none is checked against a real reply. They read the create DTO field names first: `image`, `logo`, `address`, `phone_number`, `email`, `latitude`/`longitude`, `social_links`, `start_date`/`end_date`, `price`, `place_id`, `max_attendees` and `emotion_ids`. `name`, `description` and `about` are read top-level, or under `hy`/`en`/`ru` or a `translations` list. The old aliases stay as fallbacks.
  - **Place page** (`business/index.js`, `business/tabs.js`): with a server id it shows only the server's data. Without an id it shows the design's samples, a path that only the sample feed in mock mode reaches.
    - The header, logo and Info tab come from `/places/{id}/detail`. An empty reply shows "Չի գտնվել".
    - The fire, leaf and heart totals come from the emotion counts, matched by the emotion's `icon` from `/emotions`.
    - Gallery tab: `/places/{id}/gallery`.
    - Events tab: `/events?place_id=`, paged, and a tap opens the event page.
    - List tab: sections and items. Items are grouped under their section; items whose section key isn't recognised still show, last, with no heading.
    - Each tab loads the first time it is opened and has loading, empty and error states.
    - The coin pill, the weekly activity card and the sample photos, events and listings don't show for a real place.
  - **Event page** opens with `{ id }`. It reads the detail, the gallery (its first photo is the picture when the event has no `image`) and the goings count (`meta.total`). `{ post }` is still accepted for the sample feed.
  - **Home feed:** the server's events, then its places, each paged; places show once every event page has loaded.
    - A search of 3 or more characters asks `/places` and shows only places, because `/events` rejects `search`. *(Since fixed: `/events` takes `search`, and Home asks both, 2026-12-19.)*
    - Cards open the place or event page by id. A place card's emotion chip shows its emotion total, and an event card shows the number going when the list reply has one.
    - The sample `FEED` shows only with the mock flag on.
    - When the emotion chips hide every loaded card and more pages exist, the next page is asked for, so the feed can't stall empty.
    - When a later events page fails, places still show and load.
  - **Tests:** the mappers, the feed and the List grouping against made-up replies in `__tests__/fixtures/guessed`, kept apart from the saved real replies. The 3-character search, the path ids, `place_id` on the Events tab, dates, countdown and price are also tested. `placeScreen.test.js` renders the place page with its reads stubbed: loading, "Չի գտնվել", and a real place showing no samples.
  - **The detail mappers don't use `shape.js`'s `recordOf`.** It prefers a nested `user`, so a detail reply that embeds its owner would have been mapped as the owner.
  - The whole app bundles for iOS (`react-native bundle`), and lint passes on the changed files.
  - **Checked in the iOS simulator, signed out** (a temporary change opened the app with no token; it was reverted):
    - Home shows "Առայժմ տվյալներ չկան", with no error.
    - A home search of "ar" sends no search; "arm" shows "Արդյունք չկա".
    - Hotels with a 1-letter search shows the empty state, not the error state.
    - A place page and an event page for id 999999 show "Չի գտնվել" and no sample content. The place page's header keeps the name it was opened with.
    - No errors in the app log on a cold start.
  - **Fixed after looking:** the emotion chips row on home grew to fill free space when the feed was short (empty or a few results), leaving a gap under the search field. It is now its content's height.
- **Behaviour change:** with the mock flag off (the default), **the home feed is empty** on the live server ("Առայժմ տվյալներ չկան"), because the server has no places or events.
- **Assumptions to confirm:**
  - **Feed contents:** every event, then every place, in server order. Is there meant to be a feed endpoint, or should the feed use `is_featured`?
  - **Field names:** every reply field above is a guess from the create DTOs.
  - **Dates:** `start_date` is read as the phone's local time when it has no zone.
  - **Prices:** `price` is shown in drams (`15,000 ֏`), and 0 shows nothing.
  - **List tab:** the item's section key is guessed as `section_id`, then `place_section_id`, then `section.id`.
  - **Emotion chips:** a card with no emotion ids stays visible.
  - Emotion counts use the entity types `place` and `event`. Both are accepted signed out (an unknown type gets 500), so these are confirmed.
- **Can't work on the server today:**
  - The home city switcher can't filter, because `city_id` is rejected. *(Since fixed, 2026-12-19.)*
  - The emotion chips filter only the cards already loaded: neither list takes an emotion filter.
  - Event search: `/events` has no `search`. *(Since fixed, 2026-12-19.)*
- **Not checked:**
  - Any screen with real data: there are 0 places and 0 events.
  - The error state's retry on home: the server answered every time.
  - Opening a place page or event page with a real id.
  - Working hours on the Info tab. The reply shape of `working_times` is unknown, and the owner side's `{ days, start, end }` body is itself a guess (tier C), so hours aren't shown for a real place.
- **Left for later phases:** favorites, the going toggle, the emotion button, invites and shares stay as they were (Phase 3). The shop and service sub-lists and attractions are unchanged (team question 5, backend question 5).

**Phase 3: actions.** Going and the Joining page; favorites through follows; emotions through reviews; invitations.

**Phase 3 status** (not committed yet, 2026-12-13):
- **Done:**
  - **Endpoints:**
    - `getMyGoings` and `toggleGoing`;
    - `getFollows` and `toggleFollow`;
    - `getInvitations`, `acceptInvitation` and `rejectInvitation`;
    - `createReview` (multipart).
    
    Each has its own cache tag (`Going`, `Follow`, `Invitation`, `Review`). A going toggle refetches only the user's goings and that event's detail and goings, not every events page. A failed toggle refetches nothing.
  - **Toggles (`state/api/useActions.js`):** whether the user follows or goes comes from their own lists, not a local flip.
    - The new state shows at once and stays until the list refetches.
    - A second tap while one is in flight is ignored, because a toggle sent twice undoes itself.
    - On failure the toggle goes back with no toast: a card has nowhere to show an error line. In dev the status and the server's message are logged, never the request.
  - **Hearts** follow on the server for server cards:
    - home cards;
    - the place page's heart (it was static before);
    - place grid cards;
    - Joining page cards;
    - the favorites screen, where the heart unfollows. The card dims until the list refetches.
    
    Sample cards (mock mode) keep the device-only favorites list.
  - **Favorites screen** lists `/follows` and opens the place or event page by id. It used to send everything to the attractions screen.
  - **Going:** the "Միանում եմ" chip on home event cards and on the event page joins or leaves. The joined look (orange border and background) isn't in the Figma file.
  - **Joining page** lists `/events/goings`, with a heart and a leave chip on each card. It was always empty before.
  - **Invites tab** (Messages) lists `/events/invitations`, still-pending ones only when the reply says. Accept and decline go to the server. A failure shows under the card's buttons; the card dims while it's answered, and tapping the cover opens the event.
  - **Share emotions** from a place page sends `POST /reviews` with the server's emotions.
    - The "+" opens the photo library: the picked photo is uploaded, where before it cycled bundled sample pictures.
    - The success message shows only when the server accepts the review.
    - A failure shows the server's message under the button.
    - The place's emotion counts refetch afterwards.
  - `SaveError` and `saveErrorText` moved from `settings.js` to `profile/parts.js` so other screens can use them.
  - **Tests:** `actions.test.js` covers:
    - the exact paths and bodies, including the review's multipart parts;
    - what refetches after a toggle, and that a failed toggle refetches nothing;
    - the heart going back on failure;
    - a second tap ignored in flight;
    - the state taken from the refetched list;
    - the row readers for follows, goings and invitations.
    
    103 tests pass; `App.test.tsx` fails as before.
  - **Checked in the iOS simulator, signed out** (the same temporary no-token change, reverted). Favorites, the Joining page and the Invites tab each show "Չհաջողվեց բեռնել" with a retry and no toast on the server's 401. The app log showed no errors.
- **Guessed bodies** (one guess each, built in `state/api/actions.js`; backend question 1 below):
  - **follow:** `{ entity_type: 'place'|'event', entity_id }`;
  - **review:** multipart with `entity_type`, `entity_id`, `emotion_ids` (the key repeated), `text`, `is_public` and `images`. Only `images` is in the spec.
- **Guessed reply shapes:** no reply here has been seen. The row readers accept a nested `place`/`event` or `entity`, `entity_type`/`entity_id`, `followable_*` and bare `event_id`/`place_id` rows. An invitation's sender is read from `inviter`, `sender`, `from_user`, `invited_by` or `user`. A link row's own id is never taken as the event's.
- **Why the bodies can't be found from the app today:** every one of these endpoints checks the token before the body (signed out: 401 "No token provided"). With a token, a wrong body should get a 400 that names the fields; the screens show it and dev builds log it. But with 0 places and 0 events there is nothing to tap.
- **Fixed after review:**
  - `/follows` may answer `{ places: [...], events: [...] }`, as the spec's wording suggests. Those rows are now typed by the array they came from; before, that reply would have read as an empty list.
  - A bare event row is read as the event, not as a follow of its place.
  - A tap after the toggle's reply but before the list refetch is ignored too. Before, it sent a second toggle with nothing changed on screen.
  - An answered invitation hides itself, even if the refetched list still holds it.
  - In dev, the app logs the key names (never values) of rows it can't read, and logs when a toggle went through but the refetched list doesn't show it. The first signed-in session will show the real reply shapes.
  - `shareEmotions.test.js` renders the screen with its reads stubbed:
    - nothing is sent before the server's emotions load;
    - a refused review shows the server's message and no success modal;
    - success shows the modal.
- **Known gap:** a home event card's going count doesn't change after joining. The feed isn't refetched, by design; the event page's count does refetch.
- **Not done:**
  - ~~**Sending invites**~~: done in Phase 4, from the event page.
  - Liking a review or reply.
- **Not checked:** anything signed in. That covers every toggle, the review upload, accepting and declining, and every reply shape.

**Phase 4: social.** Contacts; add friends; notifications and the unread badge.

**Phase 4 status** (not committed yet, 2026-12-13)
- **Done:**
  - **Endpoints** (`src/state/api/index.js`): notifications (list, unread count, read one, read all), contacts (all, incoming, sent, request, accept, reject, remove), `/users/list` and `POST /events/{id}/invite`. New tags `Notification`, `Contact` and `Users`. Accepting refetches contacts, incoming requests and notifications; a failure refetches nothing.
  - **Rows** (`src/state/api/social.js`, guessed): a contact row keeps its own id (`rowId`) apart from the other person's (`userId`); the other person is the nested user that isn't me, or the row itself when it's a bare user. Notifications: an unknown type still shows as a plain row. A row is an invitation (with Accept and Decline) only when it names an `invitation_id`; no other id is guessed, since "invite" also names contact requests in this app. Unreadable rows are dropped, and their key names logged in dev.
  - **Bell badge** (`src/components/notificationBell`) on home, services and the profile: refetched when the screen comes into view, never polled, nothing on error. The badge isn't in Figma; it copies the profile's unread-chats badge.
  - **Notifications screen** lists the server's notifications, with loading, error and empty states. Rows that name an event open it. Invitations answer through the same hook as the Invites tab (`useInviteAnswer`).
  - **Contacts screen:**
    - "All" shows contacts, with incoming requests above them (Accept and Decline). That section isn't in Figma; it reuses the invite card's buttons.
    - "Suggested" is `/users/list` without me, my contacts and incoming requests. People already asked (from `/contacts/sent`, or this visit's own successful request) read "Ուղարկված է".
    - Delete in the row's sheet removes the contact on the server. Block has no endpoint and only closes the sheet, as before.
    - Contact rows no longer draw the sample emotion marks.
    - Accept and Decline share one lock, so only one is sent. A row with no readable id sends nothing.
  - **Friend page:** a server person can be asked to connect, or removed if a contact. There's no user-by-id endpoint, so the page shows only what the list row carried. For a real person it no longer shows sample memories, or the chat and contacts pills (chat is sample messages; their contacts can't be read). The add pill hides once asked or for a contact, and its error shows under the pills.
  - **Event invites:** the invite icon on a server event's page opens a sheet of contacts with an "Invite" button each, one request per person, and keeps "Share" as its last row. Not in Figma. A home event card's invite icon opens the same sheet (Figma links that icon to Invite friends); sample cards keep the share sheet.
  - `useRequest` (useActions.js): one-shot buttons ignore a second tap in flight and keep the error for a `SaveError` line. No toasts.
  - Tests:
    - `__tests__/social.test.js`: exact paths and bodies, which lists refetch, a failed request, the row readers and the suggestion filter.
    - `__tests__/socialScreens.test.js` renders the screens with made-up rows: Accept and Delete send the row id, the plus sends the user id, the invite sheet sends `{ eventId, userId }`, read-all goes once and only when a row is unread, an unknown notification type still shows, and Accept shows only with an invitation id.
    - 118 tests pass; `App.test.tsx` fails as before.
  - Simulator, signed out (the same temporary `RootNavigator` edit, reverted):
    - no badge on any bell; Notifications and both Contacts tabs show "Չհաջողվեց բեռնել" with a retry and no toast;
    - with the count temporarily forced to 3 (reverted), the badge draws on the home, services and profile bells without covering the menu icon;
    - the `log stream` command from the brief caught no app lines in this run, so the log proves nothing either way. No error screen appeared.
- **Guessed bodies** (one function each in `social.js`):
  - request: `{ user_id }`;
  - accept and reject: `{ contact_id }` with the request row's own id;
  - `DELETE /contacts/{id}` with the contact row's own id;
  - invite: `{ user_id }`.
- **Assumptions:**
  - Opening the notifications list marks all read (`read-all`, once per visit, only when something is unread), so the badge clears. Only the count refetches, so the rows keep their unread tint (not in Figma) for that visit. The design doesn't say.
  - `/users/list` is the suggestion source.
- **Not done:**
  - Add friends at onboarding (`AddFriend`): nothing navigates to it and its Continue does nothing, so it's left as it is.
  - Block and mute: no endpoints.
  - "Who was already invited" (nothing lists it).
  - Messages and chat: no endpoints.
- **Not checked:** anything signed in, so every reply shape and body above.

**Phase 5: business owner.**
- Place create and edit as multipart, plus the registration form changes.
- Working hours.
- Sections and items.
- Event create, edit and delete.
- Participants.

**Phase 5 status** (not committed yet, 2026-12-13)
- **Done:**
  - **Requests** (`src/state/api/index.js`): place create, edit and delete; working times; gallery upload and delete; sections create and delete; items create, edit and delete; events create, edit and delete. Every body is built in `src/state/api/owner.js`, one function each.
  - **Registration** (`business/register`):
    - Basics takes the category from `/categories`, a city (defaulting to the profile's), and a real logo from the photo library.
    - Photos won't continue without a cover; the spec requires one.
    - Preview sends the place once (a second tap is ignored), then the working times, then the gallery. Each step that succeeds is remembered, so a retry after a failure doesn't create a second place. On failure the error shows under the button and the Success screen doesn't open.
    - Contact no longer writes working times as they're edited.
  - **Business page edit** saves through `PUT /places/{id}` and the working-times call, with a lock and an error line. Cover, logo, gallery and delete go to the server too. A server place with no local copy shows empty metrics, not the sample ones.
  - **Settings** knows an owner (`placeId` on the user) and doesn't send them to register again.
  - **Owner events and lists:** for a server place, the Events and List tabs read and write the server (event form, detail with the going count, participants, items). Sample places keep the old local screens. Event stats stay local; there's no endpoint.
  - **Uploads stay under the server's 1 MB request limit.** The simulator found it: a full-size library photo got nginx's `413 Request Entity Too Large` before the app server saw it, and the screen showed that error page's HTML as the message. Signed-out probes of `POST /places` showed the limit is for the whole request: 900 KB got the app's 401, 1.1 MB and 2 MB got 413. Now:
    - every picker scales photos to 1080 px at 70% (logos and the profile photo to 512 px; `src/utils/pickImage`), usually 150-300 KB each;
    - registration sends gallery photos one per request, and counts those sent (`galleryDone`), so a retry doesn't send any twice;
    - HTML error pages are never shown as text, for any request (`normalizeError`), and a 413 reads "Լուսանկարը չափազանց մեծ է".
  - **Fixed:** an event's or item's existing image (a remote url with no id) counted as a new file, so every edit would have sent it back. Only local files are uploaded now.
  - Tests:
    - `__tests__/owner.test.js`: the exact place, event and hours parts; an edit leaves an unchanged cover and logo out; registration creates once on a double tap, then hours, then one request per new photo, then Success; an hours failure shows its error and a retry doesn't create again; a failed photo shows the size message and a retry sends only the photos not yet sent; a refused create shows the server's message and stays on Preview; a 413 page never shows as HTML.
    - `__tests__/ownerScreens.test.js` renders the server event and item forms: an edit sends the right ids, dates and section and no unchanged image; a new item sends what was typed; a refusal shows the server's message and stays.
    - 132 tests pass; `App.test.tsx` fails as before.
  - **Simulator, signed out** (the temporary `RootNavigator` edit, reverted): the category and city sheets list the server's rows; Continue stays disabled without a city and without a cover; Preview sends a cover and a logo, and shows "Չհաջողվեց պահպանել" above the pinned button and no Success screen. That generic line is what a 401 shows; the probe above shows a request this size reaches the app server, which answers 401 signed out.
- **Guessed bodies** (one function each in `owner.js`; backend question 1):
  - `en`, `hy`, `ru` as JSON strings `{"name","description"}` in the multipart body, and `social_links` as a JSON string `[{platform:'website', url}]`. NestJS may want `en[name]` fields instead.
  - The form has one name field, so that name goes in all three languages.
  - Working times: `{ working_times: [{ day_of_week (0 = Monday), open_time, close_time }] }`, one row per selected day.
  - Section: the name per language. Item: translations, `price`, `section_id`, `image`.
- **Not done:**
  - ~~A sections UI~~: done in Phase 6.
  - The edit screen's free-text hours field isn't sent; only day-and-time rows can be.
  - Analytics, event stats and promotion: no endpoints.
  - Removing a review as owner: see Phase 6.
  - ~~Sub-categories~~: done in Phase 6.
- **Not checked:**
  - anything signed in, so every body and reply above;
  - the server event and item lists, the event detail (delete, going count) and participants: never rendered, in tests or the simulator, since no server place exists;
  - a review with three detailed photos could still pass 1 MB (they go in one request; the spec takes `images` together). Raising nginx's limit would settle it.

**Signed-in test** (2026-12-14, a new account made through sign-up on the simulator):
- **Works:** sign-up, email code and onboarding (done by hand); `current-user`, `/mobile`, `/cities`, `/places`, `/events`, `/follows`, `/notifications/unread-count` (all 200); `POST /users/update-profile` (201).
- **Fails on the server: every file upload.** `POST /users/update-profile-image` (one `image` part, ~200 KB) and `POST /places` (the spec's fields, cover and logo) both get **500 "Internal server error"**. The app's multipart is well formed (React Native adds the boundary), and a JSON write from the same session succeeds, so the server's upload handling is the likely cause (backend question 9). Nothing was created: `/places` is still empty.
- **Not reached, because they need a place or an event, and those need an image:** working times, gallery, sections, items, events, going, favorites, emotions, invites. Contacts weren't tried: a request would go to a real person.

**Phase 6: owner and auth leftovers.** The work left that has endpoints and needs no new library: the forgot-password code check, sub-categories, the owner's menu sections, and removing a review as owner.

**Phase 6 status** (not committed yet, 2026-12-14)
- **Done:**
  - **Forgot password** is now three steps: the email, the code (checked with `POST /users/verify-forgot-password-code`), then the new password. A wrong code is caught before the password is typed. Each step shows its error under its button (the server's message when it refused, otherwise a generic line); before, a failure only went to the log.
  - **The bodies were probed** (signed out, empty and dummy bodies, no real email): the server refuses any field it doesn't declare. The code check takes exactly `{ code, token }`, the reset exactly `{ password, token }`, and forgot-password takes `{ email }`. The old reset sent `email`, `code` and `password_confirmation` too, so it could never have worked. The token comes from the forgot reply (its key is guessed: `verification_token`, `reset_token` or `token`), or from the check's reply if that sends a new one.
  - **No more logging of auth bodies:** the password hooks and `postUser` printed request bodies and whole replies (passwords, codes, tokens). Those lines are gone. The `forgotPassword` and `resetPassword` thunks are removed; the hook calls `postUser` directly.
  - **Sub-category** on registration (Basics) and on the business edit screen: shown when the chosen category has sub-categories (from `/categories`), optional, sent as `sub_category_id`. Choosing another category clears it. The edit screen's Category field now shows the category, not the sub-category's name.
  - **Menu sections** on the owner's List tab (server places): a chip per section and a "+ Section" chip. Adding asks for a name (`POST /place-sections`); tapping a chip asks before deleting it. Items show under their section, as on the visitor's List tab, and the item form has an optional section picker. Figma has no owner sections UI; this reuses the owner screens' chips and sheets.
  - **Remove a review as owner:** the request (`removeReviewAsOwner`) only. No screen lists a place's reviews, and Figma's owner flow has none, so nothing calls it.
  - **Simulator** (a temporary navigator change opened the auth screens without signing out; reverted): Forgot password with a made-up `example.invalid` address shows the server's "Email is not exist" under the button. The code step, opened with a dummy token, shows "Չհաջողվեց ստուգել կոդը" for the server's 500. The password step and the owner pieces weren't reached.
  - Tests: `resetPassword.test.js` (exact bodies, token hand-over, errors under the button); `owner.test.js` (sub-category shown, sent and cleared); `ownerScreens.test.js` (section picker, grouping, adding a section). 144 pass; `App.test.tsx` fails as before.
- **Not done:**
  - Clearing a place's sub-category on edit: an empty value isn't sent (`appendIf` skips it), so the server keeps the old one. Whether it accepts an empty `sub_category_id` is unknown.
  - Renaming a section (`PUT /place-sections/{id}`): no design.
  - A reviews list for owners.
  - The owner list screens' older strings are still Armenian only; only the new section strings are translated.
- **Not checked:**
  - Any of it on the live server. A dummy token gets 500 from both the code check and the reset, so the server doesn't handle a bad token (backend question 10). The forgot reply's token key is unseen.
  - The owner pieces never rendered in the simulator: no place exists, since uploads answer 500.

**Blocked until the backend adds endpoints:** chat, profile stats, analytics, notification preferences, account deletion, changing email or phone, FAQ, support and report.

**Navigation fixes (checked against the Figma prototype).** Not a phase; done after Phase 5.
- **Tabs:** a tab icon now always opens that tab's own page (`popToTopOnBlur`). Before, Services and Profile reopened the last screen left open in them, such as Messages.
- **Home event card:** the invite icon opens the invite sheet, as above. The extra people icon next to it, which also shared and isn't in Figma, is gone.
- **Event page:** the title (logo and name) opens the place that runs the event.
- **Place page:** the fire, leaf and heart totals open the count for each emotion (`EmotionSheet`, with the server's counts). Its bars now scale to the largest count.
- **Checked:** in the iOS simulator, the tab fix only. The server has no places or events, so the other three were checked by tests (`navLinks.test.js`, `placeScreen.test.js`), not seen running.
- **Still different from Figma:**
  - The centre tab (hands icon) opens the address-picker map. The prototype gives it no link; which screen it should open is a team question.
  - The profile ≡ opens "Միանում եմ"; Settings opens from the name. The prototype links neither.
  - The place chat bubble does nothing, and ⋯ on the event and place pages goes straight to the share sheet. Figma has a chat and menus with Hide and Delete; there are no endpoints for chat, hide or delete.
  - Figma's event page shows participant avatars that open the participants list. A server event shows no avatars (nothing in the reply lists them), so there is nothing to tap.

**Figma gaps (whole app, checked against the UI/UX deck's screen list).** Not a phase; done after Phase 6. Sorted by three questions: does an endpoint exist, has its reply been seen, does it need a new native library.
- **Built:**
  - **Add friends at onboarding.** Personal information (step 5) now opens Add friends instead of entering the app. It lists `/users/list` minus the user (id from current-user) and the people already asked (`/contacts/sent`). The plus sends `POST /contacts/request`, and the row then says "Ուղարկված է". A failed request shows under Continue. Continue enters the app and never waits on requests. The sample `data.js` is gone.
  - **Photo viewer.** Tapping a photo in a place's gallery tab opens it full screen (`src/components/photoViewer`): swipe, page dots, and an "n / total" counter. Figma's emotion row and "Էմոցիա | 2640" pill under the photo are left out: gallery photos carry no emotions or counts.
  - **Checked:** with Jest (`addFriend.test.js`, `placeScreen.test.js`). Add friends was also seen in a real Google sign-up on 2026-12-17 (the user confirmed it showed); sending a request from it wasn't checked. The viewer needs a place with photos, and uploads answer 500.
- **Waiting on one real review on the server:** "Who reacted" (the list of people and their emotions) and the memory post (photos, emotions, text and place). `GET /reviews/{id}/{type}` exists but answers `{"reviews": []}`, so a row's shape is unseen. *(Built 2026-12-19, see "Who reacted and the memory post" below.)*
- **Needed a library, now built:** the map (`react-native-maps`, 2026-12-19) and "finding you" before Share emotions (`@react-native-community/geolocation`, 2026-12-20; see below).
- **Blocked on the backend:** phone and SMS sign-up (no endpoint), share to friends (only event invites exist), chat, the ⋯ Hide and Delete menus, and score and stats.
- **Deck corrections:** list sections now have a UI (Phase 6). Profile memories come from current-user's `memories` field when it sends any, and otherwise from `/reviews/my` (since 2026-12-19).

**Whole-app check (iOS simulator, 2026-12-18).** Not a phase. Signed in with the Google account, every tab and the profile and settings screens were opened in the simulator, with the app's log read afterwards.
- **Works, no errors in the log and no failed requests:** the five tabs; categories and sub-categories with their counts (all 0); Contacts (All and Suggested), a suggested person's page; Messages and Invites tabs; notifications; Going; Settings and its City, Emotions (shows the three saved emotions), Notifications, Security, Change password, Linked accounts, Help and FAQ (rows expand), Edit profile (filled from the account) and Language (English and back).
- **Can't be checked on the live server:** place, event and gallery screens. The server had no places or events then, so every list was empty ("Առայժմ տվյալներ չկան"). They were checked against real data on 2026-12-19 (see below).
- **Not done, because each writes to the real account or to someone else:** saving Edit profile, City or Emotions; sending a contact request; starting the business page.
- **Fixed:**
  - Google sign-in printed the whole Google account and the server's reply, tokens included (`console.log` of `account` and `response` in `login/hook.js`). Both lines are gone. A leftover `console.log("TOKEN")` on every request (the word only) is gone too.
  - A person's emotions sheet showed "undefined" as the score when the server sends none. It now shows no score.
  - Linked accounts showed an empty phone row when there's no phone. It now reads "Հեռախոսահամար".
  - In English or Russian, "Create a business page", the password rules title, the phone-code prompt and the Share emotions screen's two headings stayed Armenian. They now go through `t()`; "Ի՞նչ զգացիք այստեղ" was added to `phrases.js`.
- **Still open:**
  - ~~Change password asks for the current password, which a Google account doesn't have.~~ Fixed 2026-12-19: a Google session gets a notice instead (MOBILE_ISSUES #21). Whether a Google account can set a password is still a backend question.
  - ~~The Google and Apple rows in Linked accounts have a chevron but do nothing.~~ Fixed 2026-12-19: Google states its status, the Apple row is gone (MOBILE_ISSUES #22).
  - ~~The home city switcher and the Services header can show different cities.~~ Fixed: both read one shared choice (`src/state/city.js`), starting at All cities.
  - Taps sent quickly after a screen change are sometimes dropped in the simulator. That is the test driver, not the app.

**Business screens translated (2026-12-18).** Not a phase. The business sign-up, the owner page, its settings, analytics, events, lists, the owner emotions screens and Share emotions now go through `t()`, with English and Russian for about 90 new strings in `phrases.js`.
- **Shared parts:** `SheetAction` (sheet menu rows) and `RoundButton` now translate their label, which also translates the profile, contact and chat menus (Share, Block, Mute, Delete). Day names, the hours sheet and the category list translate on display; the saved values stay Armenian, as before.
- **Category names:** the sign-up, the owner's Edit screen and the Preview showed the server's raw category name ("Eat") in every language. They now show the translated name. The business-name placeholder said "First name" in English; it now says "Name".
- **Left as is:** sample content that only shows without a server (sample people, events, notifications, the sample address).
- **Test:** `businessPhrases.test.js` fails if any Armenian string the business screens pass to `t()` or to a translating prop (`label`, `title`, `placeholder`, `emptyTitle`, `message`) lacks English or Russian.
- **Checked:** in the iOS simulator in English and Russian, the sign-up intro, step 1 (with the category list) and step 2 (days and the hours sheet). The owner pages need an existing business, so they were checked by the test only.

**Checked against real data (2026-12-19).** The server now has seed data: 120 places, 60 events, and items, sections, galleries and goings. The browse mappers were first written from guesses, so they were checked against real replies, fixed, and pinned in `__tests__/realReplies.test.js` (samples in `__tests__/fixtures/real`).
- **Fixed in the mappers:**
  - Emotion rows are `{emotion_id, count}`, but the mapper read `id`, so every card had no emotions and the Home emotion chips filtered nothing.
  - Gallery rows are `{original, thumbnail}`; every photo was dropped.
  - Section titles are in `translations[].title`; sections had no names.
  - Event detail names its place in flat `place_name` / `place_image`.
  - City comes from `city_name`; social links use `type`.
- **Fixed endpoints:**
  - `/events/{id}/detail` answers 406 "Only allowed to owner", so every event page failed to load. The event page now reads `/events/{id}`.
  - The place page now reads the public `/places/{id}` (localized name, emotions, working times, `is_followed`). The owner screens keep `/places/{id}/detail`.
  - A 404 shows "not found", not "couldn't load" (tested for the place page).
- **Fixed on screen:**
  - **Home cards:**
    - An event price now shows without an address.
    - There's no empty "|" in the Join chip when the count is unknown, and no blank gap when there's no description.
    - A card without a logo shows the name's first letter.
  - **Place page:**
    - The info tab shows today's hours ("Այսօր փակ է" on a day off) and the city.
    - The header shows the category, found by id or by the slug the list card passes.
  - "more" is now "ավելին" in Armenian.
- **Checked in the iOS simulator (Armenian):**
  - Home feed with real events (date, price, Join count).
  - Event page (description, address, phone, price, 10 going).
  - Services categories with real counts, a category grid, and a place page: gallery, info with hours, list items and events.
  - Emotion totals match the server.
  - Nothing was tapped that writes (Join, follow, heart, share emotions).
- **Server gaps, not worked around:**
  - The event list has no place name or logo, description, address or going count.
  - The place list has no logo.
  - The public `/places/{id}` has no category. *(Fixed on the server later the same day.)*
  - **Items have no section id**, so the List tab can't group items under headings. `/places/{id}/items?section_id=` does filter (4 sections × 4 items = all 16 for place 109), so the app could ask once per section instead. *(Fixed on the server later the same day: items carry `place_section_id`, and the List tab groups them.)*
  - The event list starts with past events (Oct 27).
  - `/places/{id}/working-times` (GET) is 404; times come inside the place reply.
- **Behaviour change:** the Home emotion chips now really filter. They start from the profile's emotions, so with Calm + Romance, Home shows 42 of the 60 events.
- **Also checked:** switching to English refetches the server's names in English ("Live Music Session").
- **Still blank:** the place header category when a place is opened from the event page or Favorites, because those pass no slug. *(Fixed: `/places/{id}` now has `category_id`.)*
- **Not checked:** fields that need a signed-in request (`is_followed`, `is_going`, `has_user_emotion`), since the samples were fetched signed out.

**Mobile issues fixed (2026-12-19).** Every app-side item in `docs/MOBILE_ISSUES.md` (1–20) is fixed; 21–24 stay open (they need a backend answer, endpoints or a map library). While fixing, the server changed: event and place list rows gained the missing fields, events come upcoming first, `city_id` and `emotion_ids` now filter both lists, `/events` takes `search`, items carry `place_section_id`, `/places/{id}` has its category, and missing ids answer 404. `BACKEND_ISSUES.md` is updated to match.
- **Data:**
  - The Going page maps the flat goings row (name, image, and now date, place, price and emotions).
  - Shops and Services list their sub-categories from `/categories`, with counts from `/sub-categories`, and open each one's places.
  - Home search asks `/events` and `/places`.
- **Filters:**
  - One city for Home and Services (`state/city.js`), starting at "Բոլոր քաղաքները" (All cities), as decided on 2026-12-19; it is sent as `city_id` on Home, the place grids and Attractions. The category counts are for all cities (`/categories` ignores `city_id`), so they are hidden while a city is picked (second pass).
  - The emotion chips are sent as `emotion_ids` on the same lists (and still filter what has loaded).
- **Events:** an ended event shows "Ավարտված է" instead of Join and can't be joined; someone already going can still leave. The event page adds the category, the city, the end time and the gallery. No play or volume buttons on photos.
- **Cards:** each card shows its own top three emotions (by count) on Home, the event page, place grids, Attractions, Going and Favorites. Category tiles show none.
- **Attractions:** the heart follows the place on the server; memories are the place's reviews with photos (`getReviews`); "ավելին" shows only when the text is cut, and opens it.
- **Place page:** the Info tab adds today's break ("Ընդմիջում 14:00 - 15:00"). The List tab and the header category work from the new server fields with no app change.
- **Smaller:** the Home card name opens the card; "Արդյունք չկա" whenever a search or filter finds nothing; the "Ծառայություններ" typo.
- **Tests:**
  - `mobileFixes.test.js`: the helpers, and the break line against the real place 48 reply.
  - `eventScreen.test.js`: 404, empty reply, ended event, leaving an ended event.
  - `writeControls.test.js`: the attraction heart, the memories, and Home's Join chip on an ended event, with the write hooks stubbed.
  - Jest: 185 pass; only `App.test.tsx` fails, as before.
- **Checked in the iOS simulator (Armenian):**
  - Home: order, emotions, search "Գրքի", city Վանաձոր.
  - Services: Shops → Supermarkets; the Energy chip on Attractions gave the same 3 places as the server.
  - Attractions detail with a real memory, the event page, the place page (category, Info, List headings) and Going.
  - Nothing that writes was tapped: the heart and the Join chips are checked by tests only.
  - The break line was seen in tests only; the place opened has no breaks.

### Open items, second pass (2026-12-19)

- **Google accounts (21):** no password form and no password step on delete. Firebase tells the session's provider, and email sign-in and sign-up sign out of it first.
- **Linked accounts (22):** the Google row states the link status; the Apple row is removed.
- **Map (23):** a real map (`react-native-maps`).
  - Markers at the server's coordinates: places, events, the owner's page.
  - Addresses alone centre on their city.
  - The picker sets the pin and a typed address (now sent as `address`, `latitude` and `longitude`).
  - Android needs `MAPS_API_KEY`.
- **Profile (24):**
  - the contacts count is read from `/contacts`;
  - memories are read from `/reviews/my` (`{data, meta}`; no rows seen yet).
- **Category counts:** hidden while a city is picked.
- **Checks:** Jest 208 pass. In the simulator (Google session, reads only): the password notice, Linked accounts, the map's city and Apple Maps, and the counts per city.

### Who reacted and the memory post (2026-12-19)

Built from Figma ("բիզնեսին կամ իվենթին էմոցիա թողածների ցուցակը", 6103:39729; "Nkarner details-user", 4365:25804) now that the server has real reviews (`GET /reviews/{id}/{place|event}`, rows with `user`, `emotions`, `images`, `text`, `likes_count`). Reads only. Code in `src/screens/app/reviews`.
- **Who reacted ("Էմոցիաներ · N մարդ"):**
  - Everyone who reviewed the place or event, once each, with all the emotions they left (`reactors()`), and a name search.
  - Opens from the attraction page's Էմոցիա pill, the event page's emotion marks, and "Տեսնել բոլորին" at the bottom of the place page's emotion breakdown sheet (added 2026-12-20).
  - A row opens the person's page (a new root route, `PersonScreen`, the same screen as the friend page). It offers no "add", since who they are to the user isn't known; the user's own row opens nothing.
  - Asks for up to 100 reviews (`limit=100`).
- **Memory post:** one review as a post.
  - It shows the place's logo and name, swipeable full-size photos (`original`) with dots, the review's emotions, share, the Էմոցիա pill with the review's likes, the author (opens their page), the text with "ավելին", and the place's address.
  - Opens from the attraction page's memory tiles.
  - Left out from Figma: the reactor bubbles on the photo (a review has no list of who reacted to it), the ⋯ menu (no endpoint), and video.
- **Shared fix:** `PageHeader` centres a custom (element) title; before, it was drawn inside a `Text` and sat left.
- **Profile memories (2026-12-20):** the profile's own memories (built from `/reviews/my`) open the memory post too (`openMemory` in `profile/memories.js`). The author falls back to the profile's own name and photo, since a `/reviews/my` row may leave its user out; the location row shows the city. Sample memories still open the older memory page. Checked by a test only: the test account has no reviews.
- **Counts differ:** the breakdown sheet's totals (`/reviews/{id}/place/emotion-counts`) are larger than the people listed (only those who left a review). Ռեստորան Նաիրի: 21 🔥 in the sheet, 4 people in the list. Emotions given without a review have no endpoint that says who gave them (asked in `BACKEND_ISSUES.md` #28).
- **Checked:**
  - Jest: `reviewScreens.test.js` (6 tests) and one in `eventScreen.test.js`.
  - iOS simulator (Armenian):
    - Սպա Հին քաղաք → Էմոցիա → "1 մարդ", Armen Melkonyan ♥ → their page.
    - Սպա Մասիս → Karen Avetisyan's memory: 2 photos (swiped), emotions, likes 2, text, address.
  - The event entry is checked by a test (`eventScreen.test.js`), not in the simulator.
    - Ռեստորան Նաիրի → emotion totals → Տեսնել բոլորին → "4 մարդ" (checked 2026-12-20; test in `placeScreen.test.js`).

### "Finding you" before Share emotions (2026-12-20)

Built from Figma (6379:59043 "Որոշվում է ձեր գտնվելու վայրը", 6387:72245 "you can't share emotions until your location is confirmed").
- **Library:** `@react-native-community/geolocation` 3.4.0 (a TurboModule). The library you approved, `react-native-geolocation-service`, was last released in 2022 and has no new-architecture support, and this app runs the new architecture only.
  - **iOS:** `NSLocationWhenInUseUsageDescription` was empty; it now says (Armenian) that location confirms you're at the place when you share emotions. "While in use" only, no background updates.
  - **Android:** `ACCESS_COARSE_LOCATION` and `ACCESS_FINE_LOCATION` in the manifest; the library asks at runtime. Not built.
- **Flow (`business/share.js`, `services/location.js`):**
  - A server place with coordinates opens on the check: the place's logo and name, a spinner and "Որոշվում է ձեր գտնվելու վայրը".
  - Within 300 m of the place (plus the phone's reported accuracy, up to 500 m), the form shows.
  - Farther, or no fix: Figma's "can't share" state, with "Ստուգել լոկացիան" to look again.
  - Permission refused: the same state plus "Թույլատրեք տեղորոշումը կարգավորումներում"; the button opens the phone's Settings, and coming back checks again.
  - No coordinates on the place (or the sample place): nothing to compare with, so the form shows straight away.
  - The place page now passes `logo`, `latitude` and `longitude` to the screen.
- **Not done by the server:** the check is the app's only. `POST /reviews` doesn't take or verify a position.
- **Checked:**
  - Jest (`shareEmotions.test.js`: distance, the four states, Settings, no coordinates).
  - iOS simulator, Ռեստորան Նաիրի (nothing sent):
    - The system prompt shows the new Armenian text.
    - "Don't Allow" → the "can't share" state with the Settings hint.
    - Allowed, simulated 3.3 km away → the "can't share" state, no hint.
    - Simulated at the restaurant → "Ստուգել լոկացիան" → the form.
  - The spinner was too quick to catch in the simulator; the test covers it.
  - **Android (2026-12-20):** first build on this Mac: `./gradlew assembleDebug -PreactNativeArchitectures=arm64-v8a` succeeded (3 min) with `react-native-maps` and the location library. It installs and runs on the `Pixel_4_API_34` emulator, up to sign-in, with no native errors in logcat. After you signed in (email), checked on the emulator with reads only:
      - **Memory post:** Պատկերասրահ Վերնիսաժ → Levon Melkonyan's memory, 2 photos swiped.
      - **Who reacted:** "5 մարդ" from the Էմոցիա pill, and "4 մարդ" from Ռեստորան Նաիրի's "Տեսնել բոլորին". Two avatars were blank on the first load and showed on reopening; the URLs answer 200, so the first fetch was just slow.
      - **Share emotions:**
        - Android's own permission prompt appears; "While using the app" was chosen.
        - Far → "can't share"; at the restaurant → the form.
      - **Map:** blank with no `MAPS_API_KEY` (logcat: "Authorization failure"); no crash, and the address and → show. The pin doesn't draw without a key either.
    - **Fixed from this check:** "Ստուգել լոկացիան" reused the phone's last fix (up to 60 s old), so a user who had just walked in got the old "far" answer again. Every check after the first now asks for a new fix (`maximumAge: 0`). Seen on the emulator: far, then near → the form.
    - Seed coordinates ignore the city (BACKEND_ISSUES #17), so on seed data the pins and the check use the wrong town.
    - Metro: the emulator looks for `10.0.2.2:8081` (the Mac's 8081, another project's Metro). This app's Metro runs on 8083, so the emulator copy is pointed there through its dev setting `debug_http_host` = `10.0.2.2:8083` (in-app: Dev menu → Change bundle location).



**For the backend developer**
1. **Document the DTOs.** Add `@ApiProperty` to the ~20 DTOs with no fields (API.md §5), and add response schemas for at least sign-in, current-user, refresh, update-profile-image, goings, invitations, notifications, contacts, follows and reviews.
   - **Most urgent, because the app guesses them** (Phases 1, 3 and 4):
     - `ChangePasswordDto`;
     - `FollowDto`;
     - the fields of `CreateReviewMultipartDto` besides `images`;
     - `InviteToEventDto`;
     - `SendContactRequestDto` and `AcceptContactRequestDto`, and whether `DELETE /contacts/{id}` takes the contact row's id or the other user's id;
     - (Phase 5) `CreateWorkingTimesDto`, `CreatePlaceSectionDto` and the fields of `CreateItemMultipartDto` besides `image`;
     - (Phase 5) how multipart carries the nested `en`/`hy`/`ru` and `social_links` fields: a JSON string, or `en[name]` keys;
     - (Phase 5) nginx's upload limit (`client_max_body_size`) is 1 MB for the whole request, so a full-size phone photo gets 413. Please raise it (10-20 MB).
   - Also needed: the reply shapes of `GET /follows`, `GET /events/goings`, `GET /events/invitations`, `GET /contacts` (and `/pending`, `/sent`), `GET /users/list`, `GET /notifications` (its types, and how an invitation notification names the invitation) and `GET /notifications/unread-count`.
2. **Confirm the list filters** in section 2. Add `city_id` (needed for the home city switcher), date filters for events, sorting, and an area search for the map.
3. **Seed data.** Put test places and events on the server, or provide a staging server. Today both lists are empty.
4. **Missing endpoints:** chat; a user by id (the friend page); blocking and muting a person; who was already invited to an event; profile stats (score, weekly activity, emotion totals, gold status); owner analytics; notification preferences; account deletion; changing email or phone; username, birthday and gender on the user; removing the profile photo; FAQ, support and report.
5. **Attractions:** how a regular user lists them (`/places/attractions` is admin only).
6. **Confirm the assumptions:**
   - an emotion is `POST /reviews` with an emotion id;
   - a favorite is a follow;
   - memories are review photos;
   - the List tab is sections and items.
7. **Category translations:** the server has hy and ru names missing.
8. **`/mobile` versions:** are `ios_version` and `android_version` the minimum supported version or the latest one? The app asks for an update only when `force_update` is on and the app is older, which is right for "minimum".
9. **File uploads answer 500.** `POST /users/update-profile-image` and `POST /places` get 500 "Internal server error" from a signed-in app with a normal ~200 KB JPEG (2026-12-14). Please check the server log for those requests (likely the storage or upload config). Every create in the business flow needs an image, so this blocks Phase 5 and most of Phase 3 on the live server.

10. **Password reset with a bad token answers 500.** `verify-forgot-password-code` with `{ code, token }` and `reset-password` with `{ password, token }` both answer 500 for a made-up token (2026-12-14); a 400 or 401 would let the app say "wrong or expired code". Also: what is the forgot-password reply's token field called, and does the code check return a new token for the reset?

**For the team**
1. **Data layer:** decided, RTK Query (Phase 0).
2. **Unseen reply shapes:** either the backend developer documents them, or someone signs in on a dev build and saves the logged reply bodies (never tokens).
3. **Business registration changes**, needed because `CreatePlaceMultipartDto` requires them:
   - ~~a city~~: done in Phase 5;
   - ~~a category from the API instead of the hardcoded list~~: done in Phase 5. ~~A sub-category~~: done in Phase 6;
   - the name in three languages: not yet (one name is sent for all three);
   - ~~a required cover image~~: done in Phase 5.
4. **Where to start:** recommended Phase 0, then Phase 1 and 2.
5. **Shop and service sub-categories:** follow the server's grouping, or ask the backend to match the design.
