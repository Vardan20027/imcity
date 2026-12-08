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

// Drops empty filters so they don't reach the server: it rejects the whole
// request on any query field it doesn't declare.
const cleanParams = params =>
  Object.fromEntries(
    Object.entries(params || {}).filter(([, value]) => value != null && value !== ''),
  );

// Paged lists: /places and /events take ?page&limit (limit at most 100).
// Filters the server accepts (docs/INTEGRATION_PLAN.md §2):
//   places: search, category_id, sub_category_id, is_featured
//   events: place_id, category_id, event_category_id, is_featured
const pagedList = (build, url, type) =>
  build.infiniteQuery({
    infiniteQueryOptions: {
      initialPageParam: 1,
      getNextPageParam: lastPage => nextPageParam(lastPage),
    },
    query: ({ queryArg, pageParam }) => ({
      url,
      params: { ...cleanParams(queryArg), page: pageParam, limit: PAGE_SIZE },
    }),
    transformResponse: toPage,
    providesTags: [type],
  });

const byId = (type, id) => [{ type, id }];

export const api = createApi({
  reducerPath: 'api',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['User', 'City', 'Emotion', 'Category', 'Place', 'Gallery', 'Event', 'EmotionCount', 'Mobile'],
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

    // Events: defined for Phase 2; the server has no events to check them on yet.
    getEvents: pagedList(build, '/events', 'Event'),
    getEvent: build.query({
      query: id => `/events/${id}/detail`,
      providesTags: (result, error, id) => byId('Event', id),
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
  useGetEventQuery,
  useGetEventGalleryQuery,
  useGetEmotionCountsQuery,
  useUpdateProfileMutation,
  useUpdateProfileImageMutation,
  useChangePasswordMutation,
} = api;

// For code that changes data through the older thunks (business/api.js,
// profile/hook.js): mark what it changed so screens refetch.
export const invalidate = tags => api.util.invalidateTags(tags);
