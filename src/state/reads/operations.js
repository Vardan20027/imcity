import { createAsyncThunk } from '@reduxjs/toolkit';
import { deleteResource, postResource, putResource } from './write';
import {
  galleryImageUrl,
  galleryUrl,
  getPlacesEndpoint,
  placeByIdUrl,
  workingTimesUrl,
  workingTimeUrl,
} from './endpoints';

// Writes only: reads go through RTK Query (src/state/api).
const read = (type, request) =>
  createAsyncThunk(type, async arg => {
    try {
      return await request(arg);
    } catch (err) {
      console.log(err.message, 'ERROR');
      throw err;
    }
  });

export const createPlace = read('places/createPlace', payload =>
  postResource(getPlacesEndpoint.url, payload),
);

export const deletePlace = read('places/deletePlace', id => deleteResource(placeByIdUrl(id)));

export const updatePlace = read('places/updatePlace', ({ id, ...payload }) =>
  putResource(placeByIdUrl(id), payload),
);

export const saveWorkingTimes = read('places/saveWorkingTimes', ({ id, ...payload }) =>
  putResource(workingTimesUrl(id), payload),
);

export const updateWorkingTime = read('places/updateWorkingTime', ({ placeId, id, ...payload }) =>
  putResource(workingTimeUrl(placeId, id), payload),
);

export const uploadGallery = read('places/uploadGallery', ({ placeId, files }) => {
  const body = new FormData();
  files.forEach(file => {
    body.append('images', {
      uri: file.uri,
      type: file.type || 'image/jpeg',
      name: file.fileName || file.name || 'photo.jpg',
    });
  });
  return postResource(galleryUrl(placeId), body, {
    headers: { 'Content-Type': 'multipart/form-data' },
    transformRequest: data => data,
  });
});

export const deleteGalleryImage = read('places/deleteGalleryImage', ({ placeId, imageId }) =>
  deleteResource(galleryImageUrl(placeId, imageId)),
);
