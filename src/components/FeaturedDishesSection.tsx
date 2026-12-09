import { useMemo } from 'react';
import menuJson from '@data/menu.json';
import { IMAGE_MANIFEST } from '../generated/imageManifest.ts';
import { getCopy } from '../i18n/copy.ts';
import { resolveFeaturedDishes } from '../lib/featuredDishes.ts';
import { formatVnd, pickLocale } from '../lib/formatters.ts';
import type { CartLine } from '../types/commerce.ts';
import type { Locale } from '../types/content.ts';
import type { MenuData } from '../types/data.ts';
import { ArrowRightIcon, MinusIcon, PlusIcon } from './Icons.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

const menuData: MenuData = menuJson;

export interface FeaturedDishesSectionProps {
  locale: Locale;
  cartLines: readonly CartLine[];
  onAddToCart: (item: CartLine) => void;
  onUpdateQty: (itemId: string, qty: number) => void;
  onSeeAllMenu: () => void;
}

export function FeaturedDishesSection({
  locale,
  cartLines,
  onAddToCart,
  onUpdateQty,
  onSeeAllMenu,
}: FeaturedDishesSectionProps) {
  const copy = getCopy(locale);
  const dishes = useMemo(() => resolveFeaturedDishes(menuData), []);

  const qtyByItemId = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cartLines) {
      map.set(line.itemId, line.quantity);
    }
    return map;
  }, [cartLines]);

  return (
    <section
      id="mon-goi-y"
      aria-labelledby="featured-dishes-heading"
      className="border-t border-[var(--border-hairline)] bg-[var(--bg-ground)] py-12 md:py-16"
    >
      <div className="mx-auto max-w-6xl px-3 sm:px-6 lg:px-8">
        <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-4 sm:p-7 lg:p-10">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold tracking-wide text-[var(--ink-secondary)] uppercase">
              {copy.featuredDishes.eyebrow}
            </p>
            <h2
              id="featured-dishes-heading"
              className="mt-2 font-display text-[clamp(1.65rem,2.8vw,2.25rem)] font-semibold leading-[1.2] tracking-[-0.015em] text-[var(--ink-primary)]"
            >
              {copy.featuredDishes.heading}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
              {copy.featuredDishes.subheading}
            </p>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-5 lg:grid-cols-3">
            {dishes.map((dish) => {
              const dishName = pickLocale(dish.name, locale);
              const kitchenLabel =
                copy.featuredDishes.kitchenLabels[dish.brandId];
              const currentQty = qtyByItemId.get(dish.itemId) ?? 0;
              const manifestEntry = IMAGE_MANIFEST[dish.image];

              return (
                <article
                  key={dish.itemId}
                  className="group flex flex-col justify-between overflow-hidden rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)]"
                >
                  <div>
                    <div className="photo-frame aspect-[4/3] rounded-none border-0 border-b border-[var(--border-hairline)]">
                      <ResponsiveImage
                        src={dish.image}
                        width={manifestEntry?.width ?? 720}
                        height={manifestEntry?.height ?? 720}
                        sizes="(min-width: 1280px) 340px, (min-width: 1024px) 30vw, 45vw"
                        alt={dishName}
                        loading="lazy"
                        decoding="async"
                        pictureClassName="block h-full w-full"
                        className="photo-frame__img"
                      />
                    </div>

                    <div className="p-2.5 sm:p-4">
                      <span className="inline-block rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                        {kitchenLabel}
                      </span>

                      <h3 className="mt-2 text-sm leading-snug font-semibold text-[var(--ink-primary)] sm:text-base">
                        {dishName}
                      </h3>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 px-2.5 pb-3 sm:px-4 sm:pb-4">
                    <p className="tabular text-sm font-semibold text-[var(--ink-primary)] sm:text-base">
                      {formatVnd(dish.price)}
                    </p>

                    {currentQty <= 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          onAddToCart({
                            itemId: dish.itemId,
                            brandId: dish.brandId,
                            categoryId: dish.categoryId,
                            name: dish.name,
                            unitPriceVnd: dish.price,
                            quantity: 1,
                            image: dish.image,
                          })
                        }
                        className="btn-tactile btn-primary-light min-h-[44px] w-full px-2.5 text-xs sm:px-3 sm:text-sm"
                      >
                        <PlusIcon size={15} className="shrink-0" />
                        <span>{copy.featuredDishes.addToCartLabel}</span>
                      </button>
                    ) : (
                      <div className="flex items-center justify-between rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-sage-soft)]">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(dish.itemId, currentQty - 1)
                          }
                          aria-label={`${copy.cart.decreaseQtyLabel}: ${dishName}`}
                          className="btn-tactile btn-tactile-compact inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-none p-0 text-[var(--ink-primary)] hover:bg-[var(--bg-sage-mid)]"
                        >
                          <MinusIcon size={15} />
                        </button>

                        <span
                          aria-live="polite"
                          className="tabular px-1 text-sm font-semibold text-[var(--ink-primary)]"
                        >
                          {currentQty}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(dish.itemId, currentQty + 1)
                          }
                          aria-label={`${copy.cart.increaseQtyLabel}: ${dishName}`}
                          className="btn-tactile btn-tactile-compact inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-none p-0 text-[var(--ink-primary)] hover:bg-[var(--bg-sage-mid)]"
                        >
                          <PlusIcon size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-7 flex justify-center sm:mt-8">
            <button
              type="button"
              onClick={onSeeAllMenu}
              className="btn-tactile btn-secondary-light btn-arrow min-h-[44px] w-full text-sm sm:w-auto"
            >
              <span>{copy.featuredDishes.viewFullMenuLabel}</span>
              <ArrowRightIcon size={16} className="btn-arrow__icon" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
