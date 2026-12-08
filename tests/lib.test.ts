import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { COPY, getCopy } from '../src/i18n/copy.ts';
import {
  formatHourRange,
  formatRatingScore,
  formatVnd,
  pickLocale,
  truncateDisplayQuery,
} from '../src/lib/formatters.ts';
import { resolvePairings } from '../src/lib/pairings.ts';
import {
  defaultPairingForClock,
  evaluateBrandStatus,
  getComplexLiveStatus,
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
});
