# Infocity API: reference for the mobile app

Built on 2026-12-08 from the Swagger spec (`docs/swagger.json`, OpenAPI 3.0, "Infocity API" v1.0)
and from requests made to the live server's public endpoints.

Each fact carries a source tag:

- **[spec]**: written in the Swagger spec.
- **[probe]**: seen in a real request to `https://api.imcity.am`.
- **[app]**: what the code in `src/` currently does.
- **[unverified]**: neither the spec nor a request shows it. Check it before relying on it.

---

## 1. Basics

| Topic | Details |
|---|---|
| Base URL | `https://api.imcity.am/`. The server list in the spec is empty. [spec] |
| Swagger UI | `https://api.imcity.am/api`. Raw JSON is at `https://api.imcity.am/api-json`. Both need an HTTP basic-auth login. [probe] |
| Auth | `Authorization: Bearer <JWT access token>`. [spec] |
| Missing token | `401 {"statusCode":401,"message":"No token provided","error":"Unauthorized"}` [probe] |
| Bad or expired token | `403 {"statusCode":403,"message":"Access token invalid or expired","error":"Forbidden"}`. A **403** is the signal to refresh. [probe] |
| Refresh | `POST /users/refresh-token` with body `{ "refresh_token": "<token>" }`. [spec, probe: the field name comes from the validation error] |
| Language | Query `?lang=en\|hy\|ru` (`?locale=` also works), or the `Accept-Language` header. Without either, the response is in English. [spec, probe] |
| Unknown fields | **The whole request is rejected** with 400 `{"message":{"foo":"property foo should not exist"}}`. Send only the fields the DTO lists. [probe] |
| Error shape | `{ statusCode, message, error }`. On validation errors `message` is an **object keyed by field**, not a string, e.g. `{"refresh_token":"Token should not be empty"}`. [probe] |
| Paginated lists | `/places` and `/events` return `{ data: [...], meta: { total, page, limit, pages_count } }` and accept `?page=&limit=`. The default limit is 10. [probe] Neither the spec nor the requests show any other filters. |
| Other lists | `/categories`, `/sub-categories`, `/cities`, `/emotions`, `/event-categories` and `emotion-counts` return **bare arrays** with no envelope. [probe] |
| Roles | `user` is the mobile app. `admin` and `super-admin` are the admin panel. Each operation's description in the spec names the roles it allows. [spec] |

### Language: what was tested

| Request | Result |
|---|---|
| `GET /cities?lang=hy` | Armenian names [probe] |
| `GET /emotions?lang=ru`, `?locale=hy` | Translated [probe] |
| `Accept-Language: ru` | Translated [probe] |
| `x-language-code: ru` **as a header** | Ignored. It only works as a query alias. [probe] |
| `X-localization: ru` (what the app sent before 2026-12-08) | **Ignored**, so the app always got English. The app now sends `Accept-Language`. [probe] |
| `/categories?lang=ru` | Still English. The server has no hy or ru names for categories, which is a data problem, not an app problem. [probe] |

The app's language codes are already `hy`, `en` and `ru` (`src/services/language.js`), the same codes the backend uses. [app]

---

## 2. Mismatches between the app and the backend

#1–#4 were fixed on 2026-12-08 (uncommitted at the time of writing). #5–#8 are still open.

| # | Where | Problem | Source |
|---|---|---|---|
| 1 ✅ | `src/services/api/auth/refreshToken.js`, `endpoint.js`, `HttpClient` 403 handler | Token refresh is broken in four ways. (a) The path `auth/access-token` returns **404**; the real one is `/users/refresh-token`. (b) The body sends `{token}`; the backend expects `{refresh_token}`. (c) The value comes from `error.response.data.refreshToken`, but the 403 body has no such field. The stored token (`getRefreshToken()`) is never read. (d) The reply is read as `data.data.accessToken`, while sign-in replies use `access_token`. | probe + app. The reply shape in (d) is unverified. |
| 2 ✅ | `src/services/HttpClient/index.js` | It sends the `X-localization` header, which the backend ignores. Send `Accept-Language: <lang>` or `params.lang` instead. | probe |
| 3 ✅ | `uploadGallery` in `src/state/reads/operations.js` | Uses the multipart field `images[]`; the spec field is `images`. Multer usually rejects an unexpected field name. | spec. The rejection is unverified. |
| 4 ✅ | `src/screens/auth/information/index.js` and `EditProfileScreen` in `profile/settings.js` → `update-profile` | It sends `username`, `birthday`, `gender`, `city` (a **name**) and `email`. **None of these are in `UpdateProfileDto`.** The DTO accepts `first_name`, `last_name`, `fcm_token`, `locale`, `phone_number`, `latitude`, `longitude`, `city_id` (a number) and `emotion_ids` (number[]). The chosen emotions are never sent. Errors are thrown away by `.catch(() => {})`. Because the server rejects unknown fields, every one of these saves failed. | spec + probe + app |
| 5 | `placeBody` and `createPlace`/`updatePlace` in `src/screens/app/business/api.js` | The app sends **JSON** with `name, handle, username, category, description, phone, website, emails, location, address`. The spec wants **multipart** `CreatePlaceMultipartDto`: `image`* (file), `logo`, `en`*/`hy`*/`ru`* `{name*, description, about}`, `social_links[{platform, url}]`, `latitude`, `longitude`, `city_id`*, `category_id`*, `sub_category_id`, `email`, `phone_number`, `address`. Nested objects may be sent as JSON strings. Almost no field name matches. | spec + app |
| 6 | Forgot-password flow | `POST /users/verify-forgot-password-code` exists, but the app jumps straight from forgot-password to reset-password. | spec + app |
| 7 | `shape.js` | It guesses at list envelopes and field names. The real shapes are listed in section 3. Note that `places_count` is a **string** (`"0"`). | probe |
| 8 | Sign-up | `SignUpDto` also accepts `fcm_token` and `locale`, but the app never sends them. Push notifications will need `fcm_token`. | spec + app |

---

## 3. Endpoints the mobile app uses or can use

Token column: **req** = required, **opt** = optional (the response is personalized when a token is sent), **—** = public.
In the App column, ✓ = the app calls it, ✗ = called wrongly (see section 2), blank = not used yet.

### Users and auth

| Method | Path | Token | Body or response | App |
|---|---|---|---|---|
| POST | `/users/sign-up` | — | `SignUpDto`: `email`*, `password`* (min 6), `first_name`*, `last_name`*, `fcm_token`, `locale`. [spec] | ✓ |
| POST | `/users/sign-in` | — | DTO fields not in the spec. The app sends `{email, password}` and reads `access_token`, `refresh_token`, `user` and `verification_token` from the reply. [unverified] | ✓ |
| POST | `/users/firebase-sign-in` | — | `{ idToken* }`: a Firebase ID token. No idToken → 400 `MISSING_ID_TOKEN`; a bad one → 401 `INVALID_FIREBASE_TOKEN`; other fields refused [probe] | |
| POST | `/users/google-sign-in` | — | `{ token* }` [spec]. No longer used by the app. | |
| POST | `/users/facebook-sign-in` | — | `{ token* }` [spec] | |
| POST | `/users/refresh-token` | — | `{ refresh_token* }` [probe]. An invalid token gets 401 `"Invalid refresh token"`. [probe] Reply shape unverified. | ✓ |
| POST | `/users/verify-email` | — | DTO fields not in the spec. The app sends `{code, token}`. | ✓ |
| POST | `/users/resend-email-code` | — | DTO fields not in the spec. The app sends `{token}`. | ✓ |
| POST | `/users/forgot-password` | — | DTO fields not in the spec. The app sends `{email}`. | ✓ |
| POST | `/users/verify-forgot-password-code` | — | Uses `VerifyDto`, the same DTO as verify-email; its fields aren't in the spec. | |
| POST | `/users/reset-password` | — | DTO fields not in the spec. | ✓ |
| POST | `/users/change-password` | req | DTO fields not in the spec. | defined |
| POST | `/users/update-profile` | req | `UpdateProfileDto` (see section 2, #4). | ✓ |
| POST | `/users/update-profile-image` | req | multipart `image`* | ✓ |
| GET | `/users/current-user` | req | Reply shape not in the spec. | ✓ |
| GET | `/users/list` | req | "List users" (role `user`), probably for invites and contacts. | |

### Reference data (all public, bare arrays)

| Method | Path | Reply [probe] | App |
|---|---|---|---|
| GET | `/categories` | `[{id, slug, icon, places_count: string, name, sub_categories: []}]` | ✓ |
| GET | `/sub-categories` | `[{id, slug, icon, category_id, places_count: string, name}]` | |
| GET | `/cities` | `[{id, slug, name}]` | ✓ |
| GET | `/emotions` | `[{id, icon, color, name}]`. `icon` is a name such as `leaf`, `flame`, `heart`, `mask`, `lightbulb`, `briefcase` or `crown`. | ✓ |
| GET | `/event-categories` | Currently `[]` | |
| GET | `/event-categories/{id}` | One category | |
| GET | `/mobile` | `{ios_version, android_version, force_update, app_working}`. Useful for a force-update or maintenance screen. | |
| GET | `/` | Health check | |

### Places

| Method | Path | Token | Notes | App |
|---|---|---|---|---|
| GET | `/places` | opt | `{data, meta}`, `?page&limit` [probe] | ✓ |
| GET | `/places/by-alias/{alias}` | opt | | |
| GET | `/places/{id}` | opt | The public place: localized `name`, `city_name`, `emotions` (`{emotion_id, count}`), `working_times`, `place_sections`, `is_followed`, and (since 2026-12-19, late) `category_id`, `category_name`, `sub_category_*`. 404 `"Place not found"` when the id doesn't exist [probe] | ✓ |
| GET | `/places/{id}/detail` | opt | The owner's copy: every translation (`translations[].language`), `category_id`, `user_id`. A missing id returns **200 with an empty body**, not 404. [probe] | ✓ |
| POST | `/places` | req | multipart `CreatePlaceMultipartDto` (see section 2, #5) | ✗ |
| PUT | `/places/{id}` | req | multipart `UpdatePlaceMultipartDto`: the same fields, all optional | ✗ |
| DELETE | `/places/{id}` | req | | ✓ |
| PUT | `/places/{id}/working-times` | req | Replaces all working times. DTO fields not in the spec. The app sends `{hours, working_times:[{id, days, start, end}]}`. [unverified] | ✓ |
| PUT | `/places/{id}/working-times/{timeId}` | req | DTO fields not in the spec | ✓ |
| GET | `/places/{id}/gallery` | — | `{message, gallery: [{id, type, original, thumbnail}]}` [probe] | ✓ |
| POST | `/places/{id}/gallery` | req | multipart `images`* (file[]) | ✓ |
| DELETE | `/places/{id}/gallery/{imageId}` | req | | ✓ |
| GET | `/places/{placeId}/place-sections` | — | Sections (menus) of a place | |
| POST / PUT / DELETE | `/places/{placeId}/place-sections[/{menuId}]` | req | DTO fields not in the spec | |
| GET | `/places/{placeId}/items` | — | Items (menu entries or products) | |
| GET | `/places/{placeId}/items/{itemId}` | — | | |
| POST / PUT | `/places/{placeId}/items[/{itemId}]` | req | multipart; only `image` is in the spec | |
| DELETE | `/places/{placeId}/items/{itemId}` | req | | |
| GET | `/places/{placeId}/items/{itemId}/images` | — | | |
| POST | `/places/{placeId}/items/{itemId}/images` | req | multipart `images`* | |
| DELETE | `/places/{placeId}/items/{itemId}/images/{imageId}` | req | | |

### Events

| Method | Path | Token | Notes |
|---|---|---|---|
| GET | `/events` | opt | `{data, meta}`, `?page&limit` [probe] |
| GET | `/events/goings` | req | Events the current user is going to |
| GET | `/events/invitations` | req | Invitations for the current user |
| GET | `/events/by-alias/{alias}`, `/events/{id}`, `/events/{id}/detail` | opt | `/events/{id}` is the public event (`place_name`, `place_image`, `category_name`, `city_name`, `going_count` as a string). `/events/{id}/detail` answers **406 "Only allowed to owner"** to anyone else. [probe] |
| POST | `/events` | req | multipart `CreateEventMultipartDto`: `image`*, `en`*/`hy`*/`ru`* `{name*, description, about}`, `start_date`*, `end_date`*, `place_id`*, `event_category_id`, `latitude`, `longitude`, `email`, `phone_number`, `address`, `price` (≥0), `max_attendees` (≥1), `is_active`, `is_featured`, `emotion_ids` |
| PUT / DELETE | `/events/{id}` | req | PUT is multipart with the same fields, all optional; `emotion_ids` isn't listed in the update DTO. [spec] |
| GET | `/events/{id}/gallery` | — | |
| POST | `/events/{id}/gallery` | req | multipart `images`* |
| DELETE | `/events/{id}/gallery/{imageId}` | req | |
| POST | `/events/{id}/invite` | req | DTO fields not in the spec |
| POST | `/events/{id}/going` | req | **Toggles** going; no body |
| POST | `/events/invitations/{invitationId}/accept` and `/reject` | req | |
| GET | `/events/{id}/goings` | — | Users going to the event |

### Reviews

| Method | Path | Token | Notes |
|---|---|---|---|
| POST | `/reviews` | req | multipart; only `images` (up to 3) is in the spec. The other fields aren't documented. |
| GET | `/reviews/my` | req | |
| GET | `/reviews/{entityId}/{entityType}` | opt | `entityType` = `place` or `event`; `?page&limit`. Reply `{reviews: [{id, text, user{first_name, last_name, avatar}, emotions[{emotion_id}], images[{original, thumbnail, id}], likes_count, replies_count, is_liked, …}], meta}` [probe]. The app's `getReviews` reads it for the attraction memories. |
| GET | `/reviews/{entityId}/{entityType}/emotion-counts` | — | `[{emotion_id, count}]` [probe] |
| GET | `/reviews/{reviewId}/replies` | opt | `?page&limit` |
| GET | `/reviews/{id}/images` | opt | |
| PUT | `/reviews/{id}` | req | multipart `images` (up to 3) |
| DELETE | `/reviews/{id}` | req | The author deletes their own review |
| DELETE | `/reviews/{id}/remove-as-owner` | req | The place or event owner removes a review |
| DELETE | `/reviews/{id}/images/{imageId}` | req | |
| POST | `/reviews/replies` | req | DTO fields not in the spec |
| PUT / DELETE | `/reviews/replies/{id}` | req | |
| POST | `/reviews/like` | req | **Toggles** a like on a review or reply; DTO fields not in the spec |

### Follows, notifications, contacts (all need a token)

| Method | Path | Notes |
|---|---|---|
| POST | `/follows` | **Toggles** following a place or event; DTO fields not in the spec |
| GET | `/follows` | Places and events the user follows |
| GET | `/notifications` | |
| GET | `/notifications/unread-count` | |
| PATCH | `/notifications/{id}/read` | |
| POST | `/notifications/read-all` | |
| POST | `/contacts/request` | DTO fields not in the spec |
| POST | `/contacts/accept`, `/contacts/reject` | Both use `AcceptContactRequestDto`; its fields aren't in the spec |
| DELETE | `/contacts/{id}` | |
| GET | `/contacts`, `/contacts/pending`, `/contacts/sent` | Accepted contacts, incoming requests, sent requests |

---

## 4. Admin-only endpoints (role admin or super-admin; not for the mobile app)

- `GET /users`
- Categories, sub-categories, cities, emotions and event-categories each have `POST /x`, `PUT /x/{id}`, `DELETE /x/{id}`, `GET /x/admin` and `POST /x/order` (body `BulkUpdateOrderDto`). The create bodies for categories and sub-categories use `translations` as a **JSON string**: `[{"language":"en","name":"..."}, ...]`.
- `PUT /mobile/{id}` sets the app versions and the force-update flag.
- `GET /places/admin`, `GET /places/attractions`, `POST /places/attraction` (multipart `CreateAttractionMultipartDto`)

---

## 5. What the spec leaves out

- **The spec has no response schemas.** Every reply above comes from a request to the live server, and only public endpoints were checked. Replies from sign-in, verify, refresh, current-user, and every route that needs a token are unverified.
- **About 20 DTOs have no fields listed**: `SignInDto`, `RefreshTokenDto` (the field was found by request), `VerifyDto`, `ResendDto`, `ForgotPasswordDto`, `ResetPasswordDto`, `ChangePasswordDto`, `CreateCityDto`, `CreateEmotionDto`, `BulkUpdateOrderDto`, `UpdateVersionsDto`, `CreateWorkingTimesDto`, `CreateWorkingTimeDto`, `CreatePlaceSectionDto`, `UpdatePlaceSectionDto`, `InviteToEventDto`, `FollowDto`, `CreateReviewReplyDto`, `UpdateReviewReplyDto`, `ToggleLikeDto`, `SendContactRequestDto`, `AcceptContactRequestDto`. The review and item multipart DTOs list only their file fields. Asking the backend developer to add `@ApiProperty` to these would close most of the gaps.
- The device headers the app sends (`guid_id` on iOS, `app_id` on Android) aren't in the spec. Whether the backend reads them is unknown.

## Refreshing `docs/swagger.json`

The spec sits behind basic auth, so fetch it yourself:

```bash
curl -u admin -o docs/swagger.json https://api.imcity.am/api-json
```

### Seen in real replies (2026-12-19)

- **Lists:** `/places` and `/events` rows have `emotions` as `{emotion_id, count}`.
  - **Rechecked later the same day (the server changed):** place rows now have `logo` and `city_name`. Event rows now have `description`, `address`, `place_name`, `place_image`, `place_logo`, `city_name`, `category_name`, `going_count` and `is_going`.
  - Events now come upcoming first (ascending), with ended events last.
  - Filters that now work: `search` and `city_id` on both lists, `emotion_ids` (comma-separated, matching any) on both, `is_featured` on `/events`. Still ignored: `emotion_id`, and `is_featured` on `/places`. Still 400: `sort`, `from`, `date`, `upcoming`.
- **Items:** `/places/{id}/items` rows are `{id, title, description, image, price, currency}`, and now also `place_section_id`. `?section_id=` filters them.
- **Missing ids:** `/places/{id}/detail`, `/places/{id}` and `/events/{id}` now answer 404.
- **Working times:** `GET /places/{id}/working-times` is 404. The times come inside `/places/{id}`.
- **Language:** names, descriptions and category names follow `Accept-Language`. Search matches names in that language.
