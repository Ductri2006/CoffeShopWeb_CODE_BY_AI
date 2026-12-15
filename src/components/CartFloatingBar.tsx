import { useEffect, useState } from 'react';
import { getCopy } from '../i18n/copy.ts';
import { getCartSummary } from '../lib/cartStore.ts';
import { formatVnd } from '../lib/formatters.ts';
import type { CartLine, FulfillmentMode } from '../types/commerce.ts';
import type { Locale } from '../types/content.ts';
import { ShoppingBagIcon } from './Icons.tsx';

export interface CartFloatingBarProps {
  locale: Locale;
  cartLines: readonly CartLine[];
  fulfillmentMode: FulfillmentMode;
  onOpenCart: () => void;
}

export function CartFloatingBar({
  locale,
  cartLines,
  fulfillmentMode,
  onOpenCart,
}: CartFloatingBarProps) {
  // The header cart remains available while the opening hours are in view.
  const [atHero, setAtHero] = useState(true);
  useEffect(() => {
    const hero = document.getElementById('top');
    if (!hero || typeof IntersectionObserver === 'undefined') {
      setAtHero(false);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setAtHero(entry.isIntersecting));
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  if (atHero || cartLines.length === 0) {
    return null;
  }

  const summary = getCartSummary(cartLines);
  if (summary.totalCount <= 0) {
    return null;
  }

  const copy = getCopy(locale);
  const modeLabel = copy.cart.fulfillmentOptions[fulfillmentMode].label;
  const ctaLabel =
    locale === 'vi' ? 'Xem giỏ' : 'View cart';
  const regionLabel =
    locale === 'vi' ? 'Tóm tắt giỏ món hiện tại' : 'Current order cart summary';

  return (
    <aside
      data-surface="deep"
      aria-label={regionLabel}
      className="order-dock fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] text-[var(--ink-on-deep)] pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 px-4"
    >
      <div className="mx-auto max-w-6xl flex items-center justify-between gap-3">
        <div className="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="inline-flex items-center rounded-[2px] border border-[var(--border-deep-control)] bg-[var(--surface-deep-raised)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-on-deep)]">
            {modeLabel}
          </span>

          <p className="text-xs sm:text-sm text-[var(--ink-on-deep)] tabular">
            <span className="font-medium">
              {summary.totalCount} {locale === 'en' && summary.totalCount === 1 ? 'item' : copy.cart.itemCountLabel}
            </span>
            <span aria-hidden="true" className="mx-1.5 text-[var(--ink-on-deep-muted)]">
              ·
            </span>
            <span className="font-semibold text-[var(--accent-luminous)]">
              {formatVnd(summary.subtotalVnd)}
            </span>
          </p>

          {summary.kitchenCount > 1 ? (
            <span className="hidden sm:inline-flex items-center rounded-[2px] border border-[var(--border-deep-hairline)] px-2 py-0.5 text-[11px] text-[var(--ink-on-deep-muted)] tabular">
              {locale === 'vi'
                ? `${summary.kitchenCount} bếp`
                : `${summary.kitchenCount} kitchens`}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onOpenCart}
          className="btn-tactile btn-tactile-compact min-h-[44px] shrink-0 whitespace-nowrap bg-[var(--accent-luminous)] hover:bg-[var(--accent-luminous-hover)] active:bg-[var(--accent-luminous-active)] text-[#123B37] border border-transparent text-xs sm:text-sm font-semibold px-3.5 sm:px-4"
        >
          <ShoppingBagIcon size={16} className="shrink-0" />
          <span>{ctaLabel}</span>
        </button>
      </div>
    </aside>
  );
}
