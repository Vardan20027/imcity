import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from './baseQuery';
import {
  PAGE_SIZE,
  mapCategory,
  mapCity,
  mapEmotion,
  mapEmotionCounts,
  mapMobileStatus,
  mapSubCategory,
  nextPageParam,
  toList,
  toPage,
} from './mappers';
import { asList } from '../reads/shape';
import { followBody, followRows, reviewForm } from './actions';

// Drops empty filters so they don't reach the server: it rejects the whole
// request on any query field it doesn't declare.
const cleanParams = params =>
  Object.fromEntries(
    Object.entries(params || {}).filter(([, value]) => value != null && value !== ''),
  );

// The server answers 400 to a `search` shorter than 3 characters, so a
// shorter one is left out and the list stays unfiltered.
export const MIN_SEARCH = 3;
export const searchParam = value => {
  const text = String(value ?? '').trim();
  return text.length >= MIN_SEARCH ? text : undefined;
};

// Paged lists take ?page&limit (limit at most 100). Filters the server
// accepts (docs/INTEGRATION_PLAN.md §2):
//   /places: search (3+ characters), category_id, sub_category_id, is_featured
//   /events: place_id, category_id, event_category_id, is_featured
//   /places/{id}/items: section_id
// `url` is a path, or a function of the argument for nested lists; `own`
// names the argument keys that go into the path rather than the query.
// `tags` is a tag type, or providesTags' usual function.
const pagedList = (build, url, tags, own = []) =>
  build.infiniteQuery({
    infiniteQueryOptions: {
      initialPageParam: 1,
      getNextPageParam: lastPage => nextPageParam(lastPage),
    },
    query: ({ queryArg, pageParam }) => {
      const filters = { ...(queryArg || {}) };
      own.forEach(key => delete filters[key]);
      if ('search' in filters) filters.search = searchParam(filters.search);
      return {
        url: typeof url === 'function' ? url(queryArg) : url,
        params: { ...cleanParams(filters), page: pageParam, limit: PAGE_SIZE },
      };
    },
    transformResponse: toPage,
    providesTags: typeof tags === 'function' ? tags : [tags],
  });

const byId = (type, id) => [{ type, id }];

export const api = createApi({
  reducerPath: 'api',
  baseQuery: axiosBaseQuery(),
  tagTypes: [
    'User',
    'City',
    'Emotion',
    'Category',
    'Place',
    'PlaceItem',
    'Gallery',
    'Event',
    'EmotionCount',
    'Mobile',
    'Going',
    'Follow',
    'Invitation',
    'Review',
  ],
  keepUnusedDataFor: 300,
  endpoints: build => ({
    // Session
    getCurrentUser: build.query({
      query: () => '/users/current-user',
      providesTags: ['User'],
    }),
    getMobileStatus: build.query({
      query: () => '/mobile',
      transformResponse: mapMobileStatus,
      providesTags: ['Mobile'],
    }),

    // Reference data (public, bare arrays)
    getCities: build.query({
      query: () => '/cities',
      transformResponse: payload => toList(payload).map(mapCity),
      providesTags: ['City'],
    }),
    getEmotions: build.query({
      query: () => '/emotions',
      transformResponse: payload => toList(payload).map(mapEmotion),
      providesTags: ['Emotion'],
    }),
    getCategories: build.query({
      query: () => '/categories',
      transformResponse: payload => toList(payload).map(mapCategory),
      providesTags: ['Category'],
    }),
    getSubCategories: build.query({
      query: () => '/sub-categories',
      transformResponse: payload => toList(payload).map(mapSubCategory),
      providesTags: ['Category'],
    }),

    // Places. Items stay as the server sends them until a real reply is seen.
    getPlaces: pagedList(build, '/places', 'Place'),
    getPlace: build.query({
      query: id => `/places/${id}`,
      providesTags: (result, error, id) => byId('Place', id),
    }),
    getPlaceDetail: build.query({
      // A missing id answers 200 with an empty body, not 404.
      query: id => `/places/${id}/detail`,
      providesTags: (result, error, id) => byId('Place', id),
    }),
    getPlaceGallery: build.query({
      query: id => `/places/${id}/gallery`,
      // No sample reply yet: accept the list under any of the usual keys.
      transformResponse: asList,
      providesTags: (result, error, id) => byId('Gallery', id),
    }),

    // The place page's List tab: sections (a bare array) and their items
    // (paged). Neither reply has been seen with data.
    getPlaceSections: build.query({
      query: id => `/places/${id}/place-sections`,
      transformResponse: toList,
      providesTags: (result, error, id) => byId('Place', `sections-${id}`),
    }),
    getPlaceItems: pagedList(
      build,
      ({ placeId }) => `/places/${placeId}/items`,
      (result, error, { placeId }) => byId('PlaceItem', placeId),
      ['placeId'],
    ),

    // Events. Replies are kept as sent; screens map them (state/api/content.js).
    getEvents: pagedList(build, '/events', 'Event'),
    getEvent: build.query({
      // Like places, a missing id answers 200 with an empty body.
      query: id => `/events/${id}/detail`,
      providesTags: (result, error, id) => byId('Event', id),
    }),
    // Who is going to one event. Tagged by event, so a going toggle refetches
    // only that event's list, not every events page.
    getEventGoings: pagedList(
      build,
      ({ eventId }) => `/events/${eventId}/goings`,
      (result, error, { eventId }) => byId('Going', eventId),
      ['eventId'],
    ),

    // ---- Phase 3: the signed-in user's actions ----
    // No reply here has been seen (they all need a token), so lists accept a
    // bare array or a { data } envelope, and screens map the rows themselves
    // (state/api/actions.js).

    // Events the user is going to (the Joining page, and which events show
    // as joined).
    getMyGoings: build.query({
      query: () => '/events/goings',
      transformResponse: toList,
      providesTags: byId('Going', 'MINE'),
    }),
    // A toggle with no body: the same call joins and leaves.
    toggleGoing: build.mutation({
      query: eventId => ({ url: `/events/${eventId}/going`, method: 'post' }),
      invalidatesTags: (result, error, eventId) =>
        error ? [] : [...byId('Going', 'MINE'), ...byId('Going', eventId), ...byId('Event', eventId)],
    }),

    // Places and events the user follows: the favorites screen and every heart.
    getFollows: build.query({
      query: () => '/follows',
      transformResponse: followRows,
      providesTags: ['Follow'],
    }),
    // Also a toggle. FollowDto lists no fields; see followBody().
    toggleFollow: build.mutation({
      query: ({ entityType, entityId }) => ({
        url: '/follows',
        method: 'post',
        data: followBody(entityType, entityId),
      }),
      invalidatesTags: (result, error) => (error ? [] : ['Follow']),
    }),

    getInvitations: build.query({
      query: () => '/events/invitations',
      transformResponse: toList,
      providesTags: ['Invitation'],
    }),
    // Accepting may mark the user as going, so their goings refetch too.
    acceptInvitation: build.mutation({
      query: invitationId => ({ url: `/events/invitations/${invitationId}/accept`, method: 'post' }),
      invalidatesTags: (result, error) => (error ? [] : ['Invitation', ...byId('Going', 'MINE')]),
    }),
    rejectInvitation: build.mutation({
      query: invitationId => ({ url: `/events/invitations/${invitationId}/reject`, method: 'post' }),
      invalidatesTags: (result, error) => (error ? [] : ['Invitation']),
    }),

    // "Share your emotions": a review. Only `images` is in the spec; see
    // reviewForm() for the other fields.
    createReview: build.mutation({
      query: review => ({
        url: '/reviews',
        method: 'post',
        data: reviewForm(review),
        headers: { 'Content-Type': 'multipart/form-data' },
        transformRequest: body => body,
      }),
      invalidatesTags: (result, error, { entityType, entityId }) =>
        error ? [] : ['Review', ...byId('EmotionCount', `${entityType}-${entityId}`)],
    }),
    getEventGallery: build.query({
      query: id => `/events/${id}/gallery`,
      transformResponse: asList,
      providesTags: (result, error, id) => byId('Gallery', `event-${id}`),
    }),

    // The signed-in user's own writes. None refetches current-user: the server
    // keeps only some profile fields, and a fresh reply would overwrite the
    // ones the app keeps on the device (handle, birthday, gender).
    //
    // Only UpdateProfileDto fields: first_name, last_name, fcm_token, locale
    // (en|hy|ru), phone_number, latitude, longitude, city_id, emotion_ids. The
    // server rejects the whole request on any other field.
    updateProfile: build.mutation({
      query: body => ({ url: '/users/update-profile', method: 'post', data: body }),
    }),
    // `image` is a picked asset: { uri, type, fileName }.
    updateProfileImage: build.mutation({
      query: image => {
        const data = new FormData();
        data.append('image', {
          uri: image.uri,
          type: image.type || 'image/jpeg',
          name: image.fileName || 'profile.jpg',
        });
        return {
          url: '/users/update-profile-image',
          method: 'post',
          data,
          headers: { 'Content-Type': 'multipart/form-data' },
          transformRequest: body => body,
        };
      },
    }),
    // The spec lists no fields for ChangePasswordDto: the body is a guess,
    // and a 400 reply names the fields the server wants.
    changePassword: build.mutation({
      query: body => ({ url: '/users/change-password', method: 'post', data: body }),
    }),

    // { [emotionId]: count } for a place or an event.
    getEmotionCounts: build.query({
      query: ({ entityId, entityType }) => `/reviews/${entityId}/${entityType}/emotion-counts`,
      transformResponse: mapEmotionCounts,
      providesTags: (result, error, { entityId, entityType }) =>
        byId('EmotionCount', `${entityType}-${entityId}`),
    }),
  }),
});

export const {
  useGetCurrentUserQuery,
  useGetMobileStatusQuery,
  useGetCitiesQuery,
  useGetEmotionsQuery,
  useGetCategoriesQuery,
  useGetSubCategoriesQuery,
  useGetPlacesInfiniteQuery,
  useGetPlaceQuery,
  useGetPlaceDetailQuery,
  useGetPlaceGalleryQuery,
  useGetEventsInfiniteQuery,
  useGetPlaceSectionsQuery,
  useGetPlaceItemsInfiniteQuery,
  useGetEventQuery,
  useGetEventGalleryQuery,
  useGetEventGoingsInfiniteQuery,
  useGetMyGoingsQuery,
  useToggleGoingMutation,
  useGetFollowsQuery,
  useToggleFollowMutation,
  useGetInvitationsQuery,
  useAcceptInvitationMutation,
  useRejectInvitationMutation,
  useCreateReviewMutation,
  useGetEmotionCountsQuery,
  useUpdateProfileMutation,
  useUpdateProfileImageMutation,
  useChangePasswordMutation,
} = api;

// For code that changes data through the older thunks (business/api.js,
// profile/hook.js): mark what it changed so screens refetch.
export const invalidate = tags => api.util.invalidateTags(tags);
