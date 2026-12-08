import { useMemo, useState } from 'react';
import { getCopy } from '../i18n/copy.ts';
import { formatHourRange, formatVnd, pickLocale } from '../lib/formatters.ts';
import { resolvePairings } from '../lib/pairings.ts';
import type { BrandKey, Locale, PairingId } from '../types/content.ts';
import type { ComplexLiveStatus, MenuData } from '../types/data.ts';
import { ArrowRightIcon, ClockIcon } from './Icons.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

export interface MenuJumpTarget {
  brandId: BrandKey;
  categoryId: string;
  itemNameVi: string;
  nonce: number;
}

const BRAND_SHORT_LABEL: Record<BrandKey, { vi: string; en: string }> = {
  phuong_cac: {
    vi: 'Phượng Các',
    en: 'Phượng Các',
  },
  papaxot_garden: {
    vi: 'Papaxốt Garden',
    en: 'Papaxốt Garden',
  },
};

const PAIRING_ALT_TEXT: Record<PairingId, { vi: string; en: string }> = {
  'morning-garden': {
    vi: 'Tô bún riêu buổi sáng kèm ly cà phê bên sân vườn Phượng Các',
    en: 'Morning bowl of bún riêu served beside iced coffee in the Phượng Các garden',
  },
  'sizzling-lunch': {
    vi: 'Phần cơm xèo chảo nóng Papaxốt Garden phục vụ trong khuôn viên 213A',
    en: 'Sizzling chicken rice skillet served at Papaxốt Garden inside 213A',
  },
  'laptop-afternoon': {
    vi: 'Ly Caffè Latte nóng và bánh sừng trâu cho buổi chiều làm việc',
    en: 'Warm Caffè Latte and croissant for an afternoon work session',
  },
  'evening-table': {
    vi: 'Bàn đồ uống và món dùng chung cho buổi tối tại sân vườn Phượng Các',
    en: 'Evening shared drinks and dinner spread in the Phượng Các courtyard',
  },
};

export function PairingStrip({
  locale,
  status,
  menu,
  onJumpToItem,
}: {
  locale: Locale;
  status: ComplexLiveStatus;
  menu: MenuData;
  onJumpToItem: (target: MenuJumpTarget) => void;
}) {
  const copy = getCopy(locale);
  const pairings = useMemo(() => resolvePairings(menu), [menu]);
  const [selectedId, setSelectedId] = useState<PairingId>(
    () => status.defaultPairingId,
  );

  const selectedPairing =
    pairings.find((entry) => entry.id === selectedId) ?? pairings[0];

  if (!selectedPairing) {
    return null;
  }

  const meta = copy.pairings.items[selectedPairing.id];
  const primaryItem = selectedPairing.items[0];
  const hasPapaxotItem = selectedPairing.items.some(
    (item) => item.brandId === 'papaxot_garden',
  );
  const showLateNightKitchenNote =
    hasPapaxotItem &&
    (status.papaxot_garden.state === 'closing_soon' ||
      status.papaxot_garden.state === 'closed');

  const lateNightKitchenNote =
    locale === 'vi'
      ? 'Lưu ý khung giờ: bếp Papaxốt phục vụ đến 21:30 hằng ngày; quầy nước Phượng Các mở đến 22:30.'
      : 'Kitchen hours note: Papaxốt kitchen serves until 21:30 daily; Phượng Các drinks stay open until 22:30.';

  const jumpButtonLabel =
    locale === 'vi' ? 'Xem món này trong thực đơn' : 'View dish in full menu';

  const kitchenScheduleSummary =
    locale === 'vi'
      ? `Phượng Các & FOOD '54: ${formatHourRange(status.phuong_cac.open, status.phuong_cac.close)} · Papaxốt Garden: ${formatHourRange(status.papaxot_garden.open, status.papaxot_garden.close)} · Gọi chung tại một bàn`
      : `Phượng Các & FOOD '54: ${formatHourRange(status.phuong_cac.open, status.phuong_cac.close)} · Papaxốt Garden: ${formatHourRange(status.papaxot_garden.open, status.papaxot_garden.close)} · Order together at one table`;

  return (
    <section
      id="ghep-ban"
      className="bg-[var(--bg-sage-soft)] py-14 md:py-20 border-t border-[var(--border-hairline)]"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] tracking-tight leading-tight">
            {copy.pairings.heading}
          </h2>
          <p className="mt-3 text-base text-[var(--ink-secondary)]">
            {copy.pairings.subheading}
          </p>
          <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] px-2.5 py-1 text-xs sm:text-sm font-medium text-[var(--ink-primary)] tabular">
            <ClockIcon size={14} className="shrink-0 text-[var(--ink-secondary)]" />
            <span>{kitchenScheduleSummary}</span>
          </p>
        </div>

        {/* 4 time-of-day tactile selector pills */}
        <div
          role="group"
          aria-label={copy.pairings.eyebrow}
          className="mt-7 flex flex-wrap gap-2.5"
        >
          {pairings.map((pairing) => {
            const pillMeta = copy.pairings.items[pairing.id];
            const isSelected = pairing.id === selectedPairing.id;
            const isActiveNow = pairing.id === status.defaultPairingId;

            return (
              <button
                key={pairing.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedId(pairing.id)}
                className="btn-tactile btn-chip min-h-[44px] flex-wrap sm:flex-nowrap"
              >
                <span>{pillMeta.label}</span>
                <span
                  className={`tabular text-xs ${
                    isSelected
                      ? 'text-[var(--ink-on-deep-muted)]'
                      : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {pairing.timeWindow}
                </span>
                {isActiveNow ? (
                  <span
                    className={
                      isSelected
                        ? 'rounded-[2px] bg-[var(--accent-luminous)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)]'
                        : 'rounded-[2px] bg-[var(--bg-sage-mid)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)]'
                    }
                  >
                    {copy.pairings.activeNowTag}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Asymmetric 12-col split: ledger breakdown left, real photo right */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-ground)] border border-[var(--border-hairline)] rounded-[3px] overflow-hidden">
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[var(--ink-secondary)]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)] tabular">
                  <ClockIcon size={16} />
                  {selectedPairing.timeWindow}
                </span>
                <span>{meta.guestNote}</span>
              </div>

              <h3 className="mt-3 font-display text-2xl font-semibold text-[var(--ink-primary)] leading-snug">
                {meta.title}
              </h3>

              <p className="mt-2.5 text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
                {meta.summary}
              </p>

              {/* Itemized ledger breakdown */}
              <ul className="mt-6 divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
                {selectedPairing.items.map((item) => {
                  const brandLabel = BRAND_SHORT_LABEL[item.brandId][locale];
                  return (
                    <li
                      key={`${selectedPairing.id}-${item.brandId}-${item.name.vi}`}
                      className="flex items-baseline justify-between gap-4 py-3"
                    >
                      <div className="min-w-0">
                        <span className="block text-xs font-medium text-[var(--ink-secondary)]">
                          {brandLabel}
                        </span>
                        <span className="block text-sm sm:text-base font-medium text-[var(--ink-primary)]">
                          {pickLocale(item.name, locale)}
                        </span>
                      </div>
                      <span className="tabular shrink-0 text-sm sm:text-base font-semibold text-[var(--ink-primary)]">
                        {formatVnd(item.price)}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-3 flex items-baseline justify-between gap-4 pt-1">
                <span className="text-sm font-medium text-[var(--ink-secondary)]">
                  {copy.pairings.totalLabel}
                </span>
                <span className="tabular text-xl font-semibold text-[var(--ink-primary)]">
                  {formatVnd(selectedPairing.totalPrice)}
                </span>
              </div>

              {meta.officialComboNote ? (
                <p className="mt-4 text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                  {meta.officialComboNote}
                </p>
              ) : null}

              {showLateNightKitchenNote ? (
                <p className="mt-3 text-xs sm:text-sm font-medium text-[var(--accent-skillet-ink)] leading-relaxed">
                  {lateNightKitchenNote}
                </p>
              ) : null}
            </div>

            {primaryItem ? (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onJumpToItem({
                      brandId: primaryItem.brandId,
                      categoryId: primaryItem.categoryId,
                      itemNameVi: primaryItem.name.vi,
                      nonce: Date.now(),
                    })
                  }
                  className="btn-tactile btn-secondary-light btn-arrow w-full sm:w-auto"
                >
                  <span>{jumpButtonLabel}</span>
                  <ArrowRightIcon size={17} className="btn-arrow__icon" />
                </button>
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-6 p-3 sm:p-4 lg:pl-0 flex">
            <div className="photo-frame aspect-[4/3] md:aspect-auto w-full lg:min-h-[380px]">
              <ResponsiveImage
                src={selectedPairing.image}
                sizes="(min-width: 1280px) 540px, (min-width: 1024px) 48vw, calc(100vw - 3rem)"
                alt={PAIRING_ALT_TEXT[selectedPairing.id][locale]}
                loading="lazy"
                decoding="async"
                pictureClassName="block h-full w-full"
                className="photo-frame__img"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
