import { toPhrase } from '../../../locales/catalog';

// A category's sub-categories (Shops, Services): names from /categories,
// place counts from /sub-categories (the nested copies have none). A row
// opens the places of that sub-category.
// The counts are for every city (/categories and /sub-categories ignore
// city_id), so with a city picked the rows show none (allCities false).
export const subCategoryRows = ({
  categories,
  subCategories,
  categoryId,
  icons = 'shop',
  samples,
  allCities = true,
}) => {
  const category = (categories || []).find(item => item?.id === categoryId);
  const counts = new Map((subCategories || []).map(item => [item.id, item.placesCount]));
  const iconFor = title =>
    (samples || []).find(item => item.title === title)?.icon || `${icons}_generic`;
  return (category?.subCategories || []).map(sub => {
    const title = toPhrase(sub.name);
    return {
      id: sub.id,
      subCategoryId: sub.id,
      title,
      icon: iconFor(title),
      count: allCities && counts.has(sub.id) ? String(counts.get(sub.id)) : '',
    };
  });
};

// A category tile's count: '' with a city picked (see above), the dev mock
// when mocks are on and there's none, else the server's number.
export const tileCount = (count, { allCities = true, mock, useMocks = false } = {}) => {
  if (!allCities) return '';
  if (useMocks && !count) return mock;
  return count == null ? '' : String(count);
};
