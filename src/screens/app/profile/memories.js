import { mapReview } from '../../../state/api/content';
import { ROUT_NAMES } from '../../../constants/rout';
import { P } from './routes';

// The profile's memories from /reviews/my: the reviews that have a photo,
// shaped for MemoryGrid and the memory page ({ id, image, place, city,
// description, emotionIds }). The rows are read like /reviews/{id}/place
// (seen); where /reviews/my names the place is a GUESS (`place`, `entity`,
// or flat `place_name` / `entity_name`), so a missing name shows blank.
const nameOf = value => (typeof value === 'string' ? value : value?.name || value?.title || '');

export const myMemories = rows =>
  (Array.isArray(rows) ? rows : [])
    .map(row => {
      const review = mapReview(row);
      if (!review?.image) return null;
      const place = row.place || row.entity || {};
      return {
        id: `review-${review.id}`,
        image: review.image,
        description: review.text,
        emotionIds: review.emotionIds,
        place: nameOf(place) || row.place_name || row.entity_name || '',
        city: place.city_name || nameOf(place.city) || row.city_name || '',
        // The whole review, so the memory opens as a memory post.
        review,
      };
    })
    .filter(Boolean);

// A memory built from a real review (`review`, see myMemories) opens as a
// memory post; /reviews/my may leave out its author, which is the profile's
// own user. Sample memories keep the older memory page.
export const openMemory = (navigation, item, user) =>
  item.review
    ? navigation.navigate(ROUT_NAMES.MEMORY_POST, {
        memory: {
          ...item.review,
          name: item.review.name || user?.name || '',
          avatar: item.review.avatar || user?.avatar || null,
        },
        place: { name: item.place, location: item.city },
      })
    : navigation.navigate(P.MEMORY, { memory: item, user });
