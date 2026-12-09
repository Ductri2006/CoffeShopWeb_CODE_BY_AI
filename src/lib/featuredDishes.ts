import type { BrandKey } from '../types/content.ts';
import type { FeaturedDish, MenuData } from '../types/data.ts';

export type { FeaturedDish };

interface FeaturedDishSpec {
  brandId: BrandKey;
  categoryId: string;
  viName: string;
}

const FEATURED_DISH_SPECS: readonly FeaturedDishSpec[] = [
  {
    brandId: 'phuong_cac',
    categoryId: 'ca-phe-viet',
    viName: 'Cà phê kem muối',
  },
  {
    brandId: 'phuong_cac',
    categoryId: 'ca-phe-viet',
    viName: 'Bạc xỉu đá',
  },
  {
    brandId: 'phuong_cac',
    categoryId: 'food-54',
    viName: 'Bún riêu tôm nổi',
  },
  {
    brandId: 'papaxot_garden',
    categoryId: 'sizzlin-plates',
    viName: 'Cơm xèo bò đặc biệt (phô mai & trứng)',
  },
  {
    brandId: 'papaxot_garden',
    categoryId: 'sizzlin-plates',
    viName: 'Ramen bò nướng',
  },
  {
    brandId: 'papaxot_garden',
    categoryId: 'bo-nuong-chao',
    viName: 'Bò lắc xốt tiêu (kèm cơm / bánh mì)',
  },
];

function lookupFeaturedDish(
  menuData: MenuData,
  spec: FeaturedDishSpec,
): FeaturedDish {
  const brand = menuData.brands.find((entry) => entry.id === spec.brandId);
  if (!brand) {
    throw new Error(`Featured dish lookup failed: missing brand "${spec.brandId}"`);
  }

  const category = brand.categories.find(
    (entry) => entry.id === spec.categoryId,
  );
  if (!category) {
    throw new Error(
      `Featured dish lookup failed: missing category "${spec.categoryId}" in "${spec.brandId}"`,
    );
  }

  const index = category.items.findIndex(
    (entry) => entry.name.vi === spec.viName,
  );
  if (index === -1) {
    throw new Error(
      `Featured dish lookup failed: missing item "${spec.viName}" in "${spec.brandId}/${spec.categoryId}"`,
    );
  }

  const item = category.items[index];
  if (!item.image) {
    throw new Error(
      `Featured dish lookup failed: missing verified photo on "${spec.viName}"`,
    );
  }

  return {
    itemId: `${spec.brandId}:${spec.categoryId}:${index}`,
    brandId: spec.brandId,
    categoryId: spec.categoryId,
    name: item.name,
    price: item.price,
    image: item.image,
  };
}

/**
 * Resolves 6 real menu dishes (3 Phượng Các, 3 Papaxốt Garden) with verified
 * photos and canonical itemIds (`${brandId}:${categoryId}:${index}`) from menu.json.
 */
export function resolveFeaturedDishes(menuData: MenuData): FeaturedDish[] {
  return FEATURED_DISH_SPECS.map((spec) => lookupFeaturedDish(menuData, spec));
}
