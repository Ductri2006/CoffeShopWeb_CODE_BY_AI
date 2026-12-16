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
  start: string;
  end: string;
  // Illustrate one named component without assigning its photo to a combo SKU.
  picturedComponent?: PairingItemSpec;
  officialComboRef?: string;
  items: readonly PairingItemSpec[];
}

const PAIRING_SPECS: readonly PairingSpec[] = [
  {
    id: 'morning-garden',
    start: '07:00',
    end: '10:30',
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
    start: '11:00',
    end: '13:30',
    picturedComponent: {
      brandId: 'papaxot_garden', categoryId: 'sizzlin-plates', viName: 'Cơm xèo gà nướng',
    },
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
    start: '14:00',
    end: '17:00',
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
    start: '17:30',
    end: '21:30',
    picturedComponent: {
      brandId: 'papaxot_garden', categoryId: 'sizzlin-plates', viName: 'Cơm bò hầm Bashi',
    },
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

export const pairingWindows = PAIRING_SPECS.map(({ id, start, end }) => ({
  id, start, end,
}));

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
    const pictured = spec.picturedComponent
      ? lookupMenuLineItem(menuData, spec.picturedComponent)
      : items[0];
    const totalPrice = items.reduce((sum, line) => sum + line.price, 0);

    return {
      id: spec.id,
      timeWindow: `${spec.start} – ${spec.end}`,
      image: pictured.image,
      imageName: pictured.name,
      items,
      totalPrice,
      officialComboRef: spec.officialComboRef,
    };
  });
}
