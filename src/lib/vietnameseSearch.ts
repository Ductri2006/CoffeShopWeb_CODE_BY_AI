import type { BrandKey } from '../types/content.ts';
import type { FlattenedMenuItem, MenuData } from '../types/data.ts';

/**
 * Normalizes Vietnamese text for diacritic-insensitive matching:
 * maps đ/Đ -> d, strips NFD combining marks, lowercases, and collapses whitespace.
 */
export function normalizeVietnamese(input: string): string {
  return input
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function toBrandKey(id: string): BrandKey {
  if (id === 'phuong_cac' || id === 'papaxot_garden') {
    return id;
  }
  throw new Error(`Unknown brand id in menu data: ${id}`);
}

/**
 * Flattens all menu brands and categories into searchable item records.
 */
export function flattenMenuItems(menu: MenuData): FlattenedMenuItem[] {
  const result: FlattenedMenuItem[] = [];

  for (const brand of menu.brands) {
    const brandId = toBrandKey(brand.id);
    for (const category of brand.categories) {
      category.items.forEach((item, index) => {
        const searchText = normalizeVietnamese(
          [
            item.name.vi,
            item.name.en,
            category.name.vi,
            category.name.en,
            brand.name.vi,
            brand.name.en,
          ].join(' '),
        );

        result.push({
          id: `${brandId}:${category.id}:${index}`,
          brandId,
          brandName: brand.name,
          categoryId: category.id,
          categoryName: category.name,
          item,
          searchText,
        });
      });
    }
  }

  return result;
}

/**
 * Filters flattened menu items using multi-token AND matching across VI/EN item,
 * category, and brand names.
 */
export function searchMenuItems(
  items: readonly FlattenedMenuItem[],
  query: string,
  brandFilter: BrandKey | 'all' = 'all',
): FlattenedMenuItem[] {
  const scoped =
    brandFilter === 'all'
      ? items
      : items.filter((entry) => entry.brandId === brandFilter);

  const normalized = normalizeVietnamese(query);
  if (!normalized) {
    return [...scoped];
  }

  const tokens = normalized.split(' ').filter((token) => token.length > 0);
  return scoped.filter((entry) =>
    tokens.every((token) => entry.searchText.includes(token)),
  );
}
