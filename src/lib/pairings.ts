import type { BrandKey, PairingId } from '../types/content.ts';
import type {
  MenuData,
  PairingLineItem,
  ResolvedPairing,
} from '../types/data.ts';

interface PairingItemSpec {
  brandId: BrandKey;
  categoryId: string;
  viName: string;
}

interface PairingSpec {
  id: PairingId;
  timeWindow: string;
  image: string;
  officialComboRef?: string;
  items: readonly PairingItemSpec[];
}

const PAIRING_SPECS: readonly PairingSpec[] = [
  {
    id: 'morning-garden',
    timeWindow: '07:00 – 10:30',
    image: '/images/food54/pc-bun-rieu-coffee.jpg',
    items: [
      {
        brandId: 'phuong_cac',
        categoryId: 'food-54',
        viName: 'Bún riêu tôm nổi',
      },
      {
        brandId: 'phuong_cac',
        categoryId: 'ca-phe-viet',
        viName: 'Đen đá',
      },
    ],
  },
  {
    id: 'sizzling-lunch',
    timeWindow: '11:00 – 13:30',
    image: '/images/food54/pc-skillet-rice.jpg',
    officialComboRef: 'Combo N1',
    items: [
      {
        brandId: 'papaxot_garden',
        categoryId: 'combos',
        viName:
          'Combo N1 (1 khách): Cơm xèo gà nướng + Canh rong biển + Thanh nhiệt bí đao M',
      },
      {
        brandId: 'phuong_cac',
        categoryId: 'ca-phe-viet',
        viName: 'Cà phê kem muối',
      },
    ],
  },
  {
    id: 'laptop-afternoon',
    timeWindow: '14:00 – 17:00',
    image: '/images/drinks/pc-latte-croissant.jpg',
    items: [
      {
        brandId: 'phuong_cac',
        categoryId: 'ca-phe-y',
        viName: 'Latte',
      },
      {
        brandId: 'phuong_cac',
        categoryId: 'banh-va-mon-nhe',
        viName: 'Sừng trâu (sôcôla / trứng muối)',
      },
    ],
  },
  {
    id: 'evening-table',
    timeWindow: '17:30 – 21:30',
    image: '/images/drinks-spread-1.jpg',
    officialComboRef: 'Combo C9',
    items: [
      {
        brandId: 'papaxot_garden',
        categoryId: 'combos',
        viName:
          'Combo C9 (2 khách): Bò chảo Đăk Bla + Cơm bò hầm Bashi + Bánh mì + Gà zòn 4 viên + 2 Nước',
      },
      {
        brandId: 'phuong_cac',
        categoryId: 'tra-trai-cay-tra-nong',
        viName: 'Trà Olong thảo mộc (trà bình)',
      },
    ],
  },
];

function lookupMenuLineItem(
  menuData: MenuData,
  spec: PairingItemSpec,
): PairingLineItem {
  const brand = menuData.brands.find((entry) => entry.id === spec.brandId);
  if (!brand) {
    throw new Error(`Pairing lookup failed: missing brand "${spec.brandId}"`);
  }

  const category = brand.categories.find(
    (entry) => entry.id === spec.categoryId,
  );
  if (!category) {
    throw new Error(
      `Pairing lookup failed: missing category "${spec.categoryId}" in "${spec.brandId}"`,
    );
  }

  const item = category.items.find((entry) => entry.name.vi === spec.viName);
  if (!item) {
    throw new Error(
      `Pairing lookup failed: missing item "${spec.viName}" in "${spec.brandId}/${spec.categoryId}"`,
    );
  }

  return {
    brandId: spec.brandId,
    categoryId: spec.categoryId,
    name: item.name,
    price: item.price,
    image: item.image,
  };
}

/**
 * Dynamically resolves the 4 time-of-day shared-table pairings from menu.json
 * with exact itemized prices and verified sums.
 */
export function resolvePairings(menuData: MenuData): ResolvedPairing[] {
  return PAIRING_SPECS.map((spec) => {
    const items = spec.items.map((itemSpec) =>
      lookupMenuLineItem(menuData, itemSpec),
    );
    const totalPrice = items.reduce((sum, line) => sum + line.price, 0);

    return {
      id: spec.id,
      timeWindow: spec.timeWindow,
      image: spec.image,
      items,
      totalPrice,
      officialComboRef: spec.officialComboRef,
    };
  });
}
