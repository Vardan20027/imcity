import { mapReview } from '../../../state/api/content';
import { personOf } from '../../../state/api/social';

// "Who reacted" (Figma: "բիզնեսին կամ իվենթին էմոցիա թողածների ցուցակը"):
// the people who left a review on a place or event, once each, with every
// emotion they left there (newest review first, as the server sends them).
export const reactors = rows => {
  const people = new Map();
  (Array.isArray(rows) ? rows : []).forEach(row => {
    const review = mapReview(row);
    if (!review) return;
    const key = String(review.userId ?? `review-${review.id}`);
    const known = people.get(key);
    if (known) {
      review.emotionIds.forEach(id => {
        if (!known.emotionIds.includes(id)) known.emotionIds.push(id);
      });
      return;
    }
    people.set(key, {
      id: key,
      name: review.name,
      avatar: review.avatar,
      emotionIds: [...review.emotionIds],
      // What the friend page reads (null when the row has no user id).
      user: personOf(row.user),
    });
  });
  return [...people.values()];
};

// Case-insensitive name search.
export const findReactors = (list, query) => {
  const needle = String(query || '').trim().toLowerCase();
  return needle ? list.filter(person => person.name.toLowerCase().includes(needle)) : list;
};
