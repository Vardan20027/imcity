import { toPhrase } from '../../../locales/catalog';

// A category's sub-categories (Shops, Services): names from /categories,
// place counts from /sub-categories (the nested copies have none). A row
// opens the places of that sub-category.
export const subCategoryRows = ({ categories, subCategories, categoryId, icons = 'shop', samples }) => {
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
      count: counts.has(sub.id) ? String(counts.get(sub.id)) : '',
    };
  });
};
