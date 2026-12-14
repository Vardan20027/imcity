// The owner's place writes for the business info screens, as plain async
// functions over the RTK Query mutations (silent; bodies in
// state/api/owner.js). Each throws the normalized error for the screen to
// show under its button.
import dispatch from '../../../utils/dispatch/dispatch';
import { api } from '../../../state/api';
import { workingTimesBody } from '../../../state/api/owner';
import { asList, mapGalleryPhoto } from '../../../state/reads/shape';
import { DAYS } from './register/data';

const send = (endpoint, arg) => dispatch(api.endpoints[endpoint].initiate(arg)).unwrap();

// `draft` in the form's shape (name, description, categoryId, cityId, phone,
// emails, website, cover, logo); only what's set is sent.
export const updatePlaceRequest = ({ id, ...draft }) => send('updatePlace', { id, ...draft });

export const deletePlaceRequest = id => send('deletePlace', id);

// Resolves without a request when no row has days and times.
export const saveWorkingTimesRequest = async ({ id, schedules }) => {
  const body = workingTimesBody(schedules, DAYS);
  if (!body.working_times.length) return null;
  return send('savePlaceHours', { id, body });
};

export const uploadGalleryRequest = async ({ placeId, files }) => {
  const response = await send('uploadPlaceGallery', { placeId, files });
  const photos = asList(response).map(mapGalleryPhoto).filter(Boolean);
  return photos.length ? photos : null;
};

export const deleteGalleryRequest = ({ placeId, imageId }) =>
  send('deletePlaceGalleryImage', { placeId, imageId });

export { fileFromAsset } from '../../../state/api/owner';
