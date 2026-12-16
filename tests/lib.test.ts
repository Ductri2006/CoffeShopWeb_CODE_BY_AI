import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { COPY, getCopy } from '../src/i18n/copy.ts';
import {
  ApiClientError,
  adminGetMe,
  adminListBookings,
  adminUpdateOrder,
  createBooking,
  createOrder,
} from '../src/lib/apiClient.ts';
import {
  addToCart,
  clearCart,
  createEmptyCart,
  createIdempotencyKey,
  getCartSummary,
  groupCartByKitchen,
  loadCartFromStorage,
  removeFromCart,
  updateCartItemNote,
  updateCartQty,
} from '../src/lib/cartStore.ts';
import { resolveFeaturedDishes } from '../src/lib/featuredDishes.ts';
import {
  formatHourRange,
  formatRatingScore,
  formatVnd,
  pickLocale,
  truncateDisplayQuery,
} from '../src/lib/formatters.ts';
import { resolvePairings } from '../src/lib/pairings.ts';
import {
  activePairingAt,
  kitchenNotice,
  defaultPairingForClock,
  evaluateBrandStatus,
  getComplexLiveStatus,
  getServiceSummary,
  getHcmClockParts,
} from '../src/lib/venueStatus.ts';
import {
  flattenMenuItems,
  normalizeVietnamese,
  searchMenuItems,
} from '../src/lib/vietnameseSearch.ts';
import type { MenuData, VenueData } from '../src/types/data.ts';

const venueData = JSON.parse(
  readFileSync(new URL('../data/venue.json', import.meta.url), 'utf8'),
) as VenueData;

const menuData = JSON.parse(
  readFileSync(new URL('../data/menu.json', import.meta.url), 'utf8'),
) as MenuData;

describe('formatters', () => {
  it('formats VND amounts cleanly with dot separator and no space or ₫', () => {
    assert.equal(formatVnd(47000), '47.000đ');
    assert.equal(formatVnd(6000), '6.000đ');
    assert.equal(formatVnd(105000), '105.000đ');
    assert.equal(formatVnd(1249000), '1.249.000đ');
    assert.equal(formatVnd(0), '0đ');
  });

  it('picks localized strings and formats hour ranges and ratings', () => {
    const label = { vi: 'Đen đá', en: 'Iced Black Coffee' };
    assert.equal(pickLocale(label, 'vi'), 'Đen đá');
    assert.equal(pickLocale(label, 'en'), 'Iced Black Coffee');
    assert.equal(formatHourRange('07:00', '22:30'), '07:00 – 22:30');
    assert.equal(formatRatingScore(4), '4.0');
    assert.equal(formatRatingScore(4.2), '4.2');
  });

  it('truncates long spaceless queries, Vietnamese diacritics, and multi-byte emojis safely', () => {
    assert.equal(truncateDisplayQuery('   '), '');
    assert.equal(truncateDisplayQuery('  cà phê  ', 40), 'cà phê');

    const longSpaceless = 'a'.repeat(500);
    const truncatedDefault = truncateDisplayQuery(longSpaceless);
    assert.equal(truncatedDefault, `${'a'.repeat(40)}…`);
    assert.equal(Array.from(truncatedDefault).length, 41);

    const truncatedCustom = truncateDisplayQuery(longSpaceless, 36);
    assert.equal(truncatedCustom, `${'a'.repeat(36)}…`);

    const vietnamese = '  cà phê kem muối phượng các sân vườn quận ba  ';
    assert.equal(truncateDisplayQuery(vietnamese, 15), 'cà phê kem muối…');

    const emojiQuery = '🍜☕🔥'.repeat(20);
    const truncatedEmoji = truncateDisplayQuery(emojiQuery, 36);
    assert.equal(Array.from(truncatedEmoji).length, 37);
    assert.ok(truncatedEmoji.endsWith('…'));
    assert.doesNotThrow(() => encodeURIComponent(truncatedEmoji));
  });
});

describe('Service band in Saigon time', () => {
  const at = (time: string, locale: 'vi' | 'en' = 'vi') =>
    getServiceSummary(getComplexLiveStatus(venueData, new Date(`2026-12-15T${time}:00+07:00`)), locale);

  it('stays neutral before hydration and distinguishes today from tomorrow', () => {
    assert.equal(getServiceSummary(null, 'vi').state, 'pending');
    assert.equal(at('23:26').detail, 'Mở lại lúc 07:00 ngày mai');
    assert.equal(at('00:00').detail, 'Mở lúc 07:00 hôm nay');
    assert.equal(at('06:59').state, 'closed');
  });

  it('uses inclusive opening and exclusive closing times for both kitchens', () => {
    assert.equal(at('07:00').title, 'Phượng Các đang mở');
    assert.equal(at('08:59').detail, 'Papaxốt mở lúc 09:00');
    assert.equal(at('09:00').title, 'Cả hai bếp đang phục vụ');
    assert.equal(at('20:59').state, 'open');
    assert.equal(at('21:00').state, 'closing');
    assert.equal(at('21:29').title, 'Cả hai bếp đang phục vụ');
    assert.equal(at('21:30').detail, 'Papaxốt đã đóng cửa');
    assert.equal(at('21:59').title, 'Phượng Các đang mở');
    assert.equal(at('22:00').state, 'closing');
    assert.match(at('22:15').title, /15 phút/);
    assert.equal(at('22:29').state, 'closing');
    assert.equal(at('22:30').title, 'Đã đóng cửa');
  });

  it('shows the active kitchen and the next opening in English', () => {
    assert.equal(at('08:15', 'en').detail, 'Papaxốt opens at 09:00');
    assert.equal(at('21:45', 'en').detail, 'Papaxốt is closed');
    assert.equal(at('23:26', 'en').detail, 'Reopens tomorrow at 07:00');
  });
});

describe('venueStatus (Asia/Ho_Chi_Minh)', () => {
  it('detects opening_soon, open, closing_soon, and closed states accurately', () => {
    // 2026-06-15T00:15:00Z = Monday 07:15 HCMC (UTC+7)
    const morning = new Date('2026-06-15T00:15:00Z');
    const pcMorning = evaluateBrandStatus(venueData.brands.phuong_cac.hours, morning);
    const pxMorning = evaluateBrandStatus(venueData.brands.papaxot_garden.hours, morning);
    assert.equal(pcMorning.state, 'open');
    assert.equal(pxMorning.state, 'closed');

    // 2026-06-15T01:15:00Z = Monday 08:15 HCMC -> Papaxot opens at 09:00 (45m < 60m)
    const prePapaxot = new Date('2026-06-15T01:15:00Z');
    assert.equal(
      evaluateBrandStatus(venueData.brands.papaxot_garden.hours, prePapaxot).state,
      'opening_soon',
    );

    // 2026-06-15T14:10:00Z = Monday 21:10 HCMC -> Papaxot closes at 21:30 (20m <= 30m)
    const lateEvening = new Date('2026-06-15T14:10:00Z');
    assert.equal(
      evaluateBrandStatus(venueData.brands.papaxot_garden.hours, lateEvening).state,
      'closing_soon',
    );
    assert.equal(
      evaluateBrandStatus(venueData.brands.phuong_cac.hours, lateEvening).state,
      'open',
    );

    // 2026-06-15T16:00:00Z = Monday 23:00 HCMC -> both closed
    const night = new Date('2026-06-15T16:00:00Z');
    assert.equal(
      evaluateBrandStatus(venueData.brands.phuong_cac.hours, night).state,
      'closed',
    );
  });

  it('distinguishes upcoming pairings from the four live windows in HCMC', () => {
    for (const [time, active, preview] of [
      ['00:03', undefined, 'morning-garden'],
      ['06:59', undefined, 'morning-garden'],
      ['07:00', 'morning-garden', 'morning-garden'],
      ['10:30', undefined, 'sizzling-lunch'],
      ['11:00', 'sizzling-lunch', 'sizzling-lunch'],
      ['13:30', undefined, 'laptop-afternoon'],
      ['14:00', 'laptop-afternoon', 'laptop-afternoon'],
      ['17:00', undefined, 'evening-table'],
      ['17:30', 'evening-table', 'evening-table'],
      ['21:29', 'evening-table', 'evening-table'],
      ['21:30', undefined, 'morning-garden'],
      ['23:59', undefined, 'morning-garden'],
    ] as const) {
      const status = getComplexLiveStatus(venueData, new Date(`2026-12-16T${time}:00+07:00`));
      assert.equal(activePairingAt(status.hcmMinutes), active, time);
      assert.equal(status.defaultPairingId, preview, time);
    }
  });

  it('only warns about kitchens in the order and rolls over at midnight', () => {
    const at = (time: string) => getComplexLiveStatus(venueData, new Date(`2026-12-16T${time}:00+07:00`));
    assert.equal(kitchenNotice(at('21:30'), 'vi', ['phuong_cac']), '');
    assert.match(kitchenNotice(at('21:30'), 'vi', ['papaxot_garden']), /09:00 ngày mai/);
    assert.match(kitchenNotice(at('22:30'), 'en', ['phuong_cac']), /07:00 tomorrow/);
    const both = kitchenNotice(at('00:00'), 'vi', ['phuong_cac', 'papaxot_garden', 'phuong_cac']);
    assert.equal(both.match(/07:00 hôm nay/g)?.length, 1);
    assert.match(both, /09:00 hôm nay/);
    assert.match(kitchenNotice(at('08:59'), 'en', ['papaxot_garden']), /09:00 today/);
    assert.equal(kitchenNotice(at('09:00'), 'en', ['papaxot_garden']), '');
  });

  it('flags Tuesday Papa\'s Day and selects time-of-day default pairing', () => {
    // 2026-06-16T05:00:00Z = Tuesday 12:00 HCMC
    const tuesdayNoon = new Date('2026-06-16T05:00:00Z');
    const status = getComplexLiveStatus(venueData, tuesdayNoon);
    assert.equal(status.isTuesday, true);
    assert.equal(status.hcmTimeLabel, '12:00');
    assert.equal(status.defaultPairingId, 'sizzling-lunch');

    // Monday 08:00 HCMC (01:00Z)
    assert.equal(defaultPairingForClock(new Date('2026-06-15T01:00:00Z')), 'morning-garden');
    // Monday 15:30 HCMC (08:30Z)
    assert.equal(defaultPairingForClock(new Date('2026-06-15T08:30:00Z')), 'laptop-afternoon');
    // Monday 19:00 HCMC (12:00Z)
    assert.equal(defaultPairingForClock(new Date('2026-06-15T12:00:00Z')), 'evening-table');

    const clock = getHcmClockParts(new Date('2026-06-15T00:05:00Z'));
    assert.equal(clock.isTuesday, false);
    assert.equal(clock.timeLabel, '07:05');
  });
});

describe('vietnameseSearch', () => {
  it('normalizes Vietnamese diacritics including explicit đ/Đ -> d', () => {
    assert.equal(normalizeVietnamese('Đen đá Phượng Các'), 'den da phuong cac');
    assert.equal(normalizeVietnamese('Bò chảo Đăk Bla'), 'bo chao dak bla');
    assert.equal(normalizeVietnamese('  Cơm   xèo  gà  '), 'com xeo ga');
  });

  it('flattens all real menu items and performs accent-insensitive multi-token search', () => {
    const items = flattenMenuItems(menuData);
    assert.ok(items.length >= 60, `Expected full menu items, got ${items.length}`);

    const blackCoffee = searchMenuItems(items, 'den da', 'phuong_cac');
    assert.ok(blackCoffee.some((entry) => entry.item.name.vi === 'Đen đá'));

    const dakBla = searchMenuItems(items, 'dak bla', 'papaxot_garden');
    assert.ok(dakBla.some((entry) => entry.item.name.vi.includes('Đăk Bla')));

    // Cross-language English search
    const saltedEgg = searchMenuItems(items, 'salted egg');
    assert.ok(saltedEgg.length >= 2);

    // Multi-token AND match across category & item
    const hotpot = searchMenuItems(items, 'lau tomyum', 'papaxot_garden');
    assert.equal(hotpot.length, 2);
  });
});

describe('pairings', () => {
  it('keeps missing photos empty and uses the correct kitchen for combo illustrations', () => {
    const menu = structuredClone(menuData);
    const items = flattenMenuItems(menu);
    const bashi = items.find(i => i.brandId === 'papaxot_garden' &&
      i.categoryId === 'sizzlin-plates' && i.item.name.vi === 'Cơm bò hầm Bashi');
    assert.ok(bashi);
    delete bashi.item.image;
    const evening = resolvePairings(menu).find(pairing => pairing.id === 'evening-table');
    assert.ok(evening);
    assert.equal(evening.image, undefined);
    assert.equal(evening.items[0].image, undefined);
    assert.equal(evening.items[0].price, 249000);
  });

  it('resolves all 4 pairings dynamically from menu.json with exact sums and existing images', () => {
    const pairings = resolvePairings(menuData);
    assert.equal(pairings.length, 4);

    const byId = new Map(pairings.map((p) => [p.id, p]));
    assert.equal(byId.get('morning-garden')?.totalPrice, 65000 + 47000);
    assert.equal(byId.get('sizzling-lunch')?.totalPrice, 99000 + 65000);
    assert.equal(byId.get('sizzling-lunch')?.officialComboRef, 'Combo N1');
    assert.equal(byId.get('laptop-afternoon')?.totalPrice, 65000 + 39000);
    assert.equal(byId.get('evening-table')?.totalPrice, 249000 + 139000);
    assert.equal(byId.get('evening-table')?.officialComboRef, 'Combo C9');

    for (const pairing of pairings) {
      const sum = pairing.items.reduce((acc, item) => acc + item.price, 0);
      assert.equal(pairing.totalPrice, sum);
      const imagePath = fileURLToPath(
        new URL(`../public${pairing.image}`, import.meta.url),
      );
      assert.ok(existsSync(imagePath), `Missing pairing image: ${pairing.image}`);
    }
  });
});

describe('i18n copy compliance', () => {
  it('provides complete VI and EN bundles free of banned AI cliches and exclamation marks', () => {
    const vi = getCopy('vi');
    const en = getCopy('en');
    assert.equal(vi.locale, 'vi');
    assert.equal(en.locale, 'en');

    const serializedVi = JSON.stringify(COPY.vi);
    const serializedEn = JSON.stringify(COPY.en);
    assert.ok(!serializedVi.includes('!'), 'VI copy must not contain exclamation marks');
    assert.ok(!serializedEn.includes('!'), 'EN copy must not contain exclamation marks');

    const bannedPhrases = [
      'nâng tầm trải nghiệm',
      'nâng niu từng khoảnh khắc',
      'hành trình vị giác',
      'bản giao hưởng hương vị',
      'đánh thức mọi giác quan',
      'đắm chìm',
      'lạc bước',
      'tọa lạc tại trái tim',
      'ẩn mình giữa lòng',
      'chốn dừng chân lý tưởng',
      'thiên đường',
      'hội tụ tinh hoa',
      'đậm đà bản sắc',
      'giao thoa truyền thống và hiện đại',
      'ấm cúng, sang trọng',
      'tinh tế, đẳng cấp',
      'phục vụ tận tâm',
      'đừng bỏ lỡ',
      'khám phá ngay',
    ];

    const normalizedCopy = normalizeVietnamese(serializedVi);
    for (const phrase of bannedPhrases) {
      assert.ok(
        !normalizedCopy.includes(normalizeVietnamese(phrase)),
        `Found banned cliche in VI copy: ${phrase}`,
      );
    }
  });

  it('keeps full structural parity between VI and EN copy bundles without emojis or fabricated proof', () => {
    const collectLeafPaths = (
      node: unknown,
      prefix = '',
      out: Array<{ path: string; value: string }> = [],
    ) => {
      if (typeof node === 'string') {
        out.push({ path: prefix, value: node });
        return out;
      }
      if (node && typeof node === 'object' && !Array.isArray(node)) {
        for (const [key, val] of Object.entries(node)) {
          collectLeafPaths(val, prefix ? `${prefix}.${key}` : key, out);
        }
      }
      return out;
    };

    const viLeaves = collectLeafPaths(COPY.vi);
    const enLeaves = collectLeafPaths(COPY.en);

    assert.deepEqual(
      viLeaves.map((entry) => entry.path),
      enLeaves.map((entry) => entry.path),
      'VI and EN copy bundles must have identical key paths',
    );

    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    for (const leaf of [...viLeaves, ...enLeaves]) {
      assert.ok(leaf.value.trim().length > 0, `Empty copy string at ${leaf.path}`);
      assert.ok(!emojiRegex.test(leaf.value), `Emoji found in copy at ${leaf.path}: ${leaf.value}`);
      assert.ok(!leaf.value.includes('!'), `Exclamation mark found at ${leaf.path}`);
    }

    // New commerce/featured copy must not contain fabricated best-seller/retention claims
    const newSectionsVi = normalizeVietnamese(
      JSON.stringify({
        serviceModes: COPY.vi.serviceModes,
        featuredDishes: COPY.vi.featuredDishes,
        reviews: COPY.vi.reviews,
        bookingForm: COPY.vi.bookingForm,
        cart: COPY.vi.cart,
        admin: COPY.vi.admin,
        footer: COPY.vi.footer,
      }),
    );
    const newSectionsEn = JSON.stringify({
      serviceModes: COPY.en.serviceModes,
      featuredDishes: COPY.en.featuredDishes,
      reviews: COPY.en.reviews,
      bookingForm: COPY.en.bookingForm,
      cart: COPY.en.cart,
      admin: COPY.en.admin,
      footer: COPY.en.footer,
    }).toLowerCase();

    for (const forbidden of ['ban chay', 'hanh trinh vi giac', 'nang tam trai nghiem', 'dam chim']) {
      assert.ok(!newSectionsVi.includes(forbidden), `Forbidden phrase in VI commerce copy: ${forbidden}`);
    }
    for (const forbidden of ['best seller', 'most popular', 'visa', 'mastercard', 'credit card']) {
      assert.ok(!newSectionsEn.includes(forbidden), `Forbidden phrase in EN commerce copy: ${forbidden}`);
    }
  });
});

describe('menu inventory and featuredDishes', () => {
  it('preserves exact 70 Phượng Các + 73 Papaxốt = 143 items and 9 posters with canonical itemIds', () => {
    const items = flattenMenuItems(menuData);
    assert.equal(items.length, 143);

    const pcCount = items.filter((entry) => entry.brandId === 'phuong_cac').length;
    const pxCount = items.filter((entry) => entry.brandId === 'papaxot_garden').length;
    assert.equal(pcCount, 70);
    assert.equal(pxCount, 73);

    const uniqueIds = new Set(items.map((entry) => entry.id));
    assert.equal(uniqueIds.size, 143);

    const papaxotBrand = menuData.brands.find((b) => b.id === 'papaxot_garden');
    assert.equal(papaxotBrand?.posters?.length, 9);
  });

  it('resolves 6 real featured dishes (3 per brand) with verified photos and canonical itemIds', () => {
    const featured = resolveFeaturedDishes(menuData);
    assert.equal(featured.length, 6);

    const pcFeatured = featured.filter((d) => d.brandId === 'phuong_cac');
    const pxFeatured = featured.filter((d) => d.brandId === 'papaxot_garden');
    assert.equal(pcFeatured.length, 3);
    assert.equal(pxFeatured.length, 3);

    const allItems = flattenMenuItems(menuData);
    const byId = new Map(allItems.map((entry) => [entry.id, entry]));

    for (const dish of featured) {
      const canonical = byId.get(dish.itemId);
      assert.ok(canonical, `Canonical itemId not found in menu: ${dish.itemId}`);
      assert.equal(dish.brandId, canonical.brandId);
      assert.equal(dish.categoryId, canonical.categoryId);
      assert.equal(dish.name.vi, canonical.item.name.vi);
      assert.equal(dish.price, canonical.item.price);
      assert.ok(dish.image.startsWith('/images/'));
      const imagePath = fileURLToPath(
        new URL(`../public${dish.image}`, import.meta.url),
      );
      assert.ok(existsSync(imagePath), `Missing featured dish image: ${dish.image}`);
    }
  });
});

describe('cartStore', () => {
  it('supports pure add, update quantity, note editing, removal, and clear operations', () => {
    const featured = resolveFeaturedDishes(menuData);
    const coffee = featured[0];
    const skillet = featured[3];

    let cart = createEmptyCart();
    assert.deepEqual(cart, []);

    cart = addToCart(cart, coffee, 2);
    assert.equal(cart.length, 1);
    assert.equal(cart[0].quantity, 2);
    assert.equal(cart[0].unitPriceVnd, coffee.price);

    // Adding same item increments quantity
    cart = addToCart(cart, coffee, 1);
    assert.equal(cart.length, 1);
    assert.equal(cart[0].quantity, 3);

    // Adding second item from other kitchen
    cart = addToCart(cart, skillet, 1);
    assert.equal(cart.length, 2);

    // Update note & trim
    cart = updateCartItemNote(cart, coffee.itemId, '  Ít đá  ');
    assert.equal(cart[0].note, 'Ít đá');

    // Update quantity -> 0 removes line
    cart = updateCartQty(cart, coffee.itemId, 0);
    assert.equal(cart.length, 1);
    assert.equal(cart[0].itemId, skillet.itemId);

    // Remove remaining item & clear
    cart = removeFromCart(cart, skillet.itemId);
    assert.equal(cart.length, 0);
    assert.deepEqual(clearCart(), []);
  });

  it('groups dual-kitchen items cleanly and calculates accurate subtotals and summary', () => {
    const featured = resolveFeaturedDishes(menuData);
    const pc1 = featured[0]; // 65.000đ
    const pc2 = featured[1]; // 59.000đ
    const px1 = featured[3]; // 99.000đ

    let cart = createEmptyCart();
    cart = addToCart(cart, px1, 2);
    cart = addToCart(cart, pc1, 1);
    cart = addToCart(cart, pc2, 3);

    const groups = groupCartByKitchen(cart);
    assert.equal(groups.length, 2);
    assert.equal(groups[0].brandId, 'phuong_cac');
    assert.equal(groups[0].itemCount, 4);
    assert.equal(groups[0].subtotalVnd, pc1.price + pc2.price * 3);

    assert.equal(groups[1].brandId, 'papaxot_garden');
    assert.equal(groups[1].itemCount, 2);
    assert.equal(groups[1].subtotalVnd, px1.price * 2);

    const summary = getCartSummary(cart);
    assert.equal(summary.totalCount, 6);
    assert.equal(summary.kitchenCount, 2);
    assert.equal(
      summary.subtotalVnd,
      pc1.price + pc2.price * 3 + px1.price * 2,
    );
  });

  it('generates idempotency keys and handles missing browser storage safely', () => {
    const key1 = createIdempotencyKey();
    const key2 = createIdempotencyKey();
    assert.ok(key1.length >= 16);
    assert.notEqual(key1, key2);
    assert.deepEqual(loadCartFromStorage(), []);
  });
});

describe('apiClient', () => {
  it('sends Idempotency-Key and credentials on POST and throws typed ApiClientError on failure', async () => {
    const originalFetch = globalThis.fetch;
    const calls: Array<{ url: string; init: RequestInit | undefined }> = [];

    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), init });
        return new Response(
          JSON.stringify({
            id: 'b-1',
            bookingCode: 'PC-B-100001',
            customerName: 'Minh Anh',
            customerPhone: '0903123456',
            zoneOrBrand: 'koi_pond_deck',
            bookingDate: '2026-12-20',
            bookingTime: '09:30',
            guestCount: 2,
            note: null,
            status: 'pending_confirmation',
            staffNote: null,
            createdAt: '2026-12-09T00:00:00Z',
            updatedAt: '2026-12-09T00:00:00Z',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        );
      }) as typeof fetch;

      const created = await createBooking(
        {
          customerName: 'Minh Anh',
          customerPhone: '0903123456',
          zoneOrBrand: 'koi_pond_deck',
          bookingDate: '2026-12-20',
          bookingTime: '09:30',
          guestCount: 2,
        },
        'idem-key-test-1',
      );
      assert.equal(created.bookingCode, 'PC-B-100001');
      assert.equal(calls[0].url, '/api/bookings');
      assert.equal(calls[0].init?.credentials, 'same-origin');
      assert.equal(
        (calls[0].init?.headers as Record<string, string>)['Idempotency-Key'],
        'idem-key-test-1',
      );

      // Verify HTTP 400/401/503 throws ApiClientError without swallowing
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({ error: 'UNAUTHORIZED', message: 'Login required' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        )) as typeof fetch;

      await assert.rejects(
        () => adminGetMe(),
        (err: unknown) =>
          err instanceof ApiClientError &&
          err.status === 401 &&
          err.code === 'UNAUTHORIZED' &&
          err.message === 'Login required',
      );

      // Ensure query builder & order helpers are wired
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), init });
        if (String(input).startsWith('/api/admin/bookings')) {
          return new Response(JSON.stringify({ bookings: [] }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            id: 'o-1',
            orderCode: 'PC-O-100001',
            customerName: 'Nam',
            customerPhone: '0903123456',
            fulfillmentMode: 'delivery',
            tableCode: null,
            pickupTime: null,
            deliveryAddress: '123 Le Loi, Q1',
            note: null,
            status: 'confirmed',
            subtotalVnd: 65000,
            deliveryFeeVnd: 20000,
            deliveryFeeStatus: 'confirmed',
            totalVnd: 85000,
            staffNote: null,
            kitchenTickets: [],
            items: [],
            createdAt: '2026-12-09T00:00:00Z',
            updatedAt: '2026-12-09T00:00:00Z',
          }),
          { status: 200 },
        );
      }) as typeof fetch;

      const list = await adminListBookings({ status: 'pending_confirmation', zone: 'all' });
      assert.deepEqual(list, []);
      assert.equal(calls[calls.length - 1].url, '/api/admin/bookings?status=pending_confirmation');

      const patched = await adminUpdateOrder('o-1', { deliveryFeeVnd: 20000 });
      assert.equal(patched.totalVnd, 85000);

      const submittedOrder = await createOrder({
        customerName: 'Nam',
        customerPhone: '0903123456',
        fulfillmentMode: 'delivery',
        deliveryAddress: '123 Le Loi, Q1',
        items: [{ itemId: 'phuong_cac:ca-phe-viet:0', quantity: 1 }],
      });
      assert.equal(submittedOrder.orderCode, 'PC-O-100001');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
