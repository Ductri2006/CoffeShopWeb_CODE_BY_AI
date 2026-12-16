import { useMemo, useRef } from 'react';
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

  const rail = useRef<HTMLDivElement>(null);
  const move = (direction: number) => {
    const list = rail.current;
    if (!list) return;
    const width = list.children[1].getBoundingClientRect().left - list.children[0].getBoundingClientRect().left;
    const atEnd = list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
    const left = direction > 0 && atEnd ? 0
      : direction < 0 && list.scrollLeft < 2 ? list.scrollWidth
      : list.scrollLeft + width * direction;
    list.scrollTo({ left });
  };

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
      className="garden-featured"
      data-surface="deep"
    >
      <div className="garden-title">
        <h2 id="featured-dishes-heading">
          {locale === 'vi' ? 'Một bàn, hai bếp' : 'One table, two kitchens'}
        </h2>
        <button type="button" onClick={onSeeAllMenu} className="inline-flex min-h-11 items-center gap-3">
          {copy.featuredDishes.viewFullMenuLabel} <ArrowRightIcon size={18} />
        </button>
      </div>
      <div className="garden-dishes" ref={rail}>
        {dishes.map((dish) => {
          const dishName = pickLocale(dish.name, locale);
          const kitchenLabel =
            copy.featuredDishes.kitchenLabels[dish.brandId];
          const currentQty = qtyByItemId.get(dish.itemId) ?? 0;
          const manifestEntry = IMAGE_MANIFEST[dish.image];

          return (
            <article
              key={dish.itemId}
              className="group flex flex-col justify-between"
            >
              <div>
                <div className="photo-frame aspect-[1.1] rounded-none border-0 border-b border-[var(--border-hairline)]">
                  <ResponsiveImage
                    src={dish.image}
                    width={manifestEntry?.width ?? 720}
                    height={manifestEntry?.height ?? 720}
                    sizes="(max-width: 359px) 70vw, (max-width: 1023px) 52vw, min(29vw, 480px)"
                    alt={dishName}
                    loading="lazy"
                    decoding="async"
                    pictureClassName="block h-full w-full"
                    className="photo-frame__img"
                  />
                </div>

                <div className="py-3">
                  <span className="text-[11px] uppercase tracking-widest">
                    {kitchenLabel}
                  </span>

                  <h3 className="mt-1 text-lg leading-snug">
                    {dishName}
                  </h3>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pb-3">
                <p className="tabular text-base">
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
                    className="btn-tactile btn-secondary-deep min-h-[44px] w-full px-2.5 text-xs sm:px-3 sm:text-sm"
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
      <div className="garden-arrows mt-3 justify-end">
        <button type="button" onClick={() => move(-1)} aria-label={locale === 'vi' ? 'Món trước' : 'Previous dish'}>
          <ArrowRightIcon className="rotate-180" size={20} />
        </button>
        <button type="button" onClick={() => move(1)} aria-label={locale === 'vi' ? 'Món tiếp theo' : 'Next dish'}>
          <ArrowRightIcon size={20} />
        </button>
      </div>
    </section>
  );
}
