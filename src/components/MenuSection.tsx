import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getCopy } from '../i18n/copy.ts';
import {
  formatVnd,
  pickLocale,
  truncateDisplayQuery,
} from '../lib/formatters.ts';
import { MAX_CART_ITEM_QTY } from '../lib/cartStore.ts';
import { flattenMenuItems, searchMenuItems } from '../lib/vietnameseSearch.ts';
import type { CartLine } from '../types/commerce.ts';
import type {
  BrandKey,
  Locale,
  MenuItemTag,
  MenuTabId,
} from '../types/content.ts';
import type {
  ComplexLiveStatus,
  MenuBrand,
  MenuCategory,
  MenuData,
  MenuItem,
} from '../types/data.ts';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  CoffeeIcon,
  FlameIcon,
  ImageIcon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  UtensilsIcon,
} from './Icons.tsx';
import type { MenuJumpTarget } from './PairingStrip.tsx';
import { PosterLightbox } from './PosterLightbox.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

export type { MenuJumpTarget };

export interface LightboxAsset {
  id: string;
  src: string;
  title: string;
  subtitle?: string;
  priceLabel?: string;
  kind: 'poster' | 'dish';
  targetBrandId?: BrandKey;
  targetCategoryId?: string;
}

type QuickFilterId = 'all' | 'house_picks' | 'under_70k' | 'with_photo';

const POSTER_CATEGORY_TARGETS: Record<string, string> = {
  'poster-banner': 'sizzlin-plates',
  'poster-lau-tho': 'lau-tho-va-mon-nuoc',
  'poster-bo-nuong-chao': 'bo-nuong-chao',
  'poster-mi-xot-xeo': 'sizzlin-plates',
  'poster-com-mi-ham': 'sizzlin-plates',
  'poster-ga-zon': 'bo-nuong-chao',
  'poster-combo-bo': 'combos',
  'poster-combo-xeo': 'combos',
  'poster-beverages': 'do-uong-papaxot',
};

const QUICK_SEARCH_SUGGESTIONS: Record<Locale, readonly string[]> = {
  vi: ['cà phê kem muối', 'bún riêu', 'cơm xèo bò', 'lẩu thố', 'món chay'],
  en: ['salted cream coffee', 'bun rieu', 'sizzling beef', 'hotpot', 'vegetarian'],
};

const LANDSCAPE_CATEGORY_IMAGES = new Set([
  '/images/drinks/pc-latte-croissant.jpg',
  '/images/food54/pc-bun-rieu.jpg',
]);

function countBrandItems(brand: MenuBrand | undefined): number {
  if (!brand) return 0;
  return brand.categories.reduce((sum, cat) => sum + cat.items.length, 0);
}

function isMenuItemTag(tag: string | undefined): tag is MenuItemTag {
  return tag === 'signature' || tag === 'best_seller' || tag === 'promo';
}

function getCategoryPhotoFrameClass(src: string): string {
  if (src.startsWith('/images/dishes/')) {
    return 'max-w-[320px] aspect-square';
  }
  if (LANDSCAPE_CATEGORY_IMAGES.has(src)) {
    return 'max-w-[360px] aspect-[4/3]';
  }
  return 'max-w-[300px] aspect-[3/4]';
}

function getAssetKind(src: string): 'poster' | 'dish' {
  return src.includes('/images/posters/') ? 'poster' : 'dish';
}

function isVerifiedVegetarianItem(item: MenuItem): boolean {
  return (
    item.name.vi.includes('(Chay)') ||
    item.name.en.toLowerCase().includes('vegetarian')
  );
}

const KITCHEN_BADGE_LABEL: Record<BrandKey, string> = {
  phuong_cac: 'Phượng Các 1989',
  papaxot_garden: 'Papaxốt Garden',
};

export interface MenuSectionProps {
  locale: Locale;
  status: ComplexLiveStatus;
  menu: MenuData;
  jumpTarget: MenuJumpTarget | null;
  onClearJumpTarget: () => void;
  onLightboxOpenChange?: (isOpen: boolean) => void;
  cartLines: readonly CartLine[];
  onAddToCart: (item: CartLine) => void;
  onUpdateQty: (itemId: string, qty: number) => void;
}

export function MenuSection({
  locale,
  status,
  menu,
  jumpTarget,
  onClearJumpTarget,
  onLightboxOpenChange,
  cartLines,
  onAddToCart,
  onUpdateQty,
}: MenuSectionProps) {
  const copy = getCopy(locale);
  const searchInputId = useId();

  const [activeTab, setActiveTab] = useState<MenuTabId>('phuong_cac');
  const [instantTabSwap, setInstantTabSwap] = useState(false);
  const [query, setQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilterId>('all');
  const [searchBothBrands, setSearchBothBrands] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string>('');
  const [railScrollState, setRailScrollState] = useState({
    canScrollLeft: false,
    canScrollRight: false,
  });
  const [highlightedItemKey, setHighlightedItemKey] = useState<string | null>(
    null,
  );
  const [pendingScrollCategory, setPendingScrollCategory] = useState<{
    brandId: BrandKey;
    categoryId: string;
    nonce: number;
  } | null>(null);

  const [lightboxItems, setLightboxItems] = useState<readonly LightboxAsset[]>(
    [],
  );
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const categoryRailRef = useRef<HTMLDivElement | null>(null);
  const itemRowRefs = useRef<Map<string, HTMLElement>>(new Map());
  const categorySectionRefs = useRef<Map<string, HTMLElement>>(new Map());

  const phuongCacBrand = useMemo(
    () => menu.brands.find((b) => b.id === 'phuong_cac'),
    [menu],
  );
  const papaxotBrand = useMemo(
    () => menu.brands.find((b) => b.id === 'papaxot_garden'),
    [menu],
  );

  const pcCount = useMemo(
    () => countBrandItems(phuongCacBrand),
    [phuongCacBrand],
  );
  const pxCount = useMemo(
    () => countBrandItems(papaxotBrand),
    [papaxotBrand],
  );
  const posters = useMemo(
    () => papaxotBrand?.posters ?? [],
    [papaxotBrand],
  );

  const posterAssets = useMemo<LightboxAsset[]>(
    () =>
      posters.map((poster) => ({
        id: poster.id,
        src: poster.image,
        title: pickLocale(poster.title, locale),
        subtitle: 'Papaxốt Garden',
        kind: 'poster',
        targetBrandId: 'papaxot_garden',
        targetCategoryId: POSTER_CATEGORY_TARGETS[poster.id] ?? 'sizzlin-plates',
      })),
    [posters, locale],
  );

  const tabs = useMemo(
    () =>
      [
        {
          id: 'phuong_cac' as const,
          label: `Phượng Các 1989 (${pcCount})`,
        },
        {
          id: 'papaxot_garden' as const,
          label: `Papaxốt Garden (${pxCount})`,
        },
        {
          id: 'posters' as const,
          label: `${copy.menu.tabs.posters} (${posters.length})`,
        },
      ] as const,
    [pcCount, pxCount, posters.length, copy.menu.tabs.posters],
  );

  const activeTabIndex = tabs.findIndex((tab) => tab.id === activeTab);
  const segLeft = `${(Math.max(0, activeTabIndex) / tabs.length) * 100}%`;
  const segRight = `${((tabs.length - 1 - Math.max(0, activeTabIndex)) / tabs.length) * 100}%`;

  const allFlattenedItems = useMemo(() => flattenMenuItems(menu), [menu]);

  const cartQtyByItemId = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cartLines) {
      map.set(line.itemId, line.quantity);
    }
    return map;
  }, [cartLines]);

  const hasTextQuery = query.trim().length > 0;
  const isFiltering =
    activeTab !== 'posters' && (hasTextQuery || quickFilter !== 'all');
  const activeBrandKey: BrandKey =
    activeTab === 'papaxot_garden' ? 'papaxot_garden' : 'phuong_cac';
  const showCrossBrandScope = hasTextQuery || searchBothBrands;

  const allMatchingItems = useMemo(() => {
    if (!isFiltering) return [];
    const base = searchMenuItems(allFlattenedItems, query, 'all');
    switch (quickFilter) {
      case 'house_picks':
        return base.filter((entry) => Boolean(entry.item.tag));
      case 'under_70k':
        return base.filter((entry) => entry.item.price < 70000);
      case 'with_photo':
        return base.filter((entry) => Boolean(entry.item.image));
      case 'all':
      default:
        return base;
    }
  }, [allFlattenedItems, isFiltering, query, quickFilter]);

  const filteredItems = useMemo(() => {
    if (!isFiltering) return [];
    if (showCrossBrandScope) return allMatchingItems;
    return allMatchingItems.filter((entry) => entry.brandId === activeBrandKey);
  }, [isFiltering, showCrossBrandScope, allMatchingItems, activeBrandKey]);

  const currentBrand =
    activeTab === 'papaxot_garden' ? papaxotBrand : phuongCacBrand;
  const currentBrandItemCount =
    activeBrandKey === 'papaxot_garden' ? pxCount : pcCount;
  const currentBrandLabel =
    activeBrandKey === 'papaxot_garden'
      ? 'Papaxốt Garden'
      : 'Phượng Các 1989';
  const totalMenuCount = pcCount + pxCount;
  const currentCategories: readonly MenuCategory[] =
    currentBrand?.categories ?? [];

  const updateRailScrollState = useCallback(() => {
    const el = categoryRailRef.current;
    if (!el) return;
    const canScrollLeft = el.scrollLeft > 4;
    const canScrollRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setRailScrollState((prev) =>
      prev.canScrollLeft === canScrollLeft &&
      prev.canScrollRight === canScrollRight
        ? prev
        : { canScrollLeft, canScrollRight },
    );
  }, []);

  useEffect(() => {
    const el = categoryRailRef.current;
    if (!el || activeTab === 'posters' || isFiltering) return undefined;

    updateRailScrollState();
    const raf = requestAnimationFrame(updateRailScrollState);
    el.addEventListener('scroll', updateRailScrollState, { passive: true });
    window.addEventListener('resize', updateRailScrollState);

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateRailScrollState);
      resizeObserver.observe(el);
    }

    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', updateRailScrollState);
      window.removeEventListener('resize', updateRailScrollState);
      resizeObserver?.disconnect();
    };
  }, [activeTab, isFiltering, currentCategories, updateRailScrollState]);

  // Keep activeCategoryId synchronized when switching tabs
  useEffect(() => {
    if (currentCategories.length > 0) {
      setActiveCategoryId((prev) =>
        currentCategories.some((cat) => cat.id === prev)
          ? prev
          : currentCategories[0].id,
      );
    }
  }, [currentCategories]);

  // Update activeCategoryId as user scrolls through categories
  useEffect(() => {
    if (
      activeTab === 'posters' ||
      isFiltering ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          );
        const topMatch = visible[0]?.target.getAttribute('data-cat-id');
        if (topMatch) {
          setActiveCategoryId(topMatch);
        }
      },
      {
        rootMargin: '-140px 0px -55% 0px',
        threshold: 0,
      },
    );

    for (const cat of currentCategories) {
      const el = categorySectionRefs.current.get(cat.id);
      if (el) {
        observer.observe(el);
      }
    }

    return () => observer.disconnect();
  }, [activeTab, isFiltering, currentCategories]);

  // Notify parent when lightbox opens or closes
  useEffect(() => {
    onLightboxOpenChange?.(lightboxIndex !== null);
  }, [lightboxIndex, onLightboxOpenChange]);

  // Handle jumpTarget from PairingStrip
  useEffect(() => {
    if (!jumpTarget) return undefined;

    setInstantTabSwap(false);
    setActiveTab(jumpTarget.brandId);
    setQuery('');
    setQuickFilter('all');
    setActiveCategoryId(jumpTarget.categoryId);

    const key = `${jumpTarget.brandId}:${jumpTarget.categoryId}:${jumpTarget.itemNameVi}`;
    setHighlightedItemKey(key);

    const raf = requestAnimationFrame(() => {
      const targetRow = itemRowRefs.current.get(key);
      if (targetRow) {
        const reduced =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        targetRow.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'center',
        });
      }
    });

    const clearTimer = window.setTimeout(() => {
      setHighlightedItemKey((current) => (current === key ? null : current));
      onClearJumpTarget();
    }, 2600);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(clearTimer);
    };
  }, [jumpTarget, onClearJumpTarget]);

  // Handle jump-to-category from PosterLightbox
  useEffect(() => {
    if (!pendingScrollCategory) return undefined;

    const raf = requestAnimationFrame(() => {
      const section = categorySectionRefs.current.get(
        pendingScrollCategory.categoryId,
      );
      if (section) {
        const reduced =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        section.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });

    return () => cancelAnimationFrame(raf);
  }, [pendingScrollCategory]);

  const openSingleAssetLightbox = useCallback((asset: LightboxAsset) => {
    setLightboxItems([asset]);
    setLightboxIndex(0);
  }, []);

  const openPosterLightbox = useCallback(
    (posterId: string) => {
      const idx = posterAssets.findIndex((p) => p.id === posterId);
      setLightboxItems(posterAssets);
      setLightboxIndex(idx >= 0 ? idx : 0);
    },
    [posterAssets],
  );

  const openCategoryImagesLightbox = useCallback(
    (category: MenuCategory, brandId: BrandKey, focusImageSrc?: string) => {
      const assets: LightboxAsset[] = [];
      const seenSrc = new Set<string>();

      if (category.image) {
        seenSrc.add(category.image);
        assets.push({
          id: `${brandId}:${category.id}:cover`,
          src: category.image,
          title: pickLocale(category.name, locale),
          subtitle:
            brandId === 'papaxot_garden' ? 'Papaxốt Garden' : 'Phượng Các 1989',
          kind: getAssetKind(category.image),
          targetBrandId: brandId,
          targetCategoryId: category.id,
        });
      }

      category.items.forEach((item, index) => {
        if (!item.image || seenSrc.has(item.image)) {
          if (item.image && focusImageSrc === item.image) {
            // Ensure clicking a specific dish item still shows that dish's title & price
            assets.push({
              id: `${brandId}:${category.id}:${index}`,
              src: item.image,
              title: pickLocale(item.name, locale),
              subtitle: pickLocale(category.name, locale),
              priceLabel: formatVnd(item.price),
              kind: getAssetKind(item.image),
              targetBrandId: brandId,
              targetCategoryId: category.id,
            });
          }
          return;
        }
        seenSrc.add(item.image);
        assets.push({
          id: `${brandId}:${category.id}:${index}`,
          src: item.image,
          title: pickLocale(item.name, locale),
          subtitle: pickLocale(category.name, locale),
          priceLabel: formatVnd(item.price),
          kind: getAssetKind(item.image),
          targetBrandId: brandId,
          targetCategoryId: category.id,
        });
      });

      if (assets.length === 0) return;

      const focusIdx = focusImageSrc
        ? assets.map((asset) => asset.src).lastIndexOf(focusImageSrc)
        : 0;
      setLightboxItems(assets);
      setLightboxIndex(focusIdx >= 0 ? focusIdx : 0);
    },
    [locale],
  );

  const handleJumpToCategory = useCallback(
    (brandId: BrandKey, categoryId: string) => {
      setInstantTabSwap(false);
      setActiveTab(brandId);
      setQuery('');
      setQuickFilter('all');
      setActiveCategoryId(categoryId);
      setPendingScrollCategory({ brandId, categoryId, nonce: Date.now() });
    },
    [],
  );

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      setInstantTabSwap(true);
      setActiveTab(tabs[nextIndex].id);
      tabButtonRefs.current[nextIndex]?.focus();
    }
  };

  const handleResetFilters = () => {
    setQuery('');
    setQuickFilter('all');
    setSearchBothBrands(false);
  };

  const scrollCategoryRail = (direction: 'left' | 'right') => {
    const el = categoryRailRef.current;
    if (!el) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({
      left: direction === 'right' ? 220 : -220,
      behavior: reduced ? 'auto' : 'smooth',
    });
  };

  const handleCategoryRailClick = (categoryId: string) => {
    setActiveCategoryId(categoryId);
    const section = categorySectionRefs.current.get(categoryId);
    if (section) {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      section.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  const quickFilterOptions: readonly {
    id: QuickFilterId;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'all',
      label: locale === 'vi' ? 'Tất cả' : 'All',
      icon: null,
    },
    {
      id: 'house_picks',
      label: locale === 'vi' ? 'Gợi ý quán' : 'House picks',
      icon: <StarIcon size={15} />,
    },
    {
      id: 'under_70k',
      label: locale === 'vi' ? 'Dưới 70.000đ' : 'Under 70.000đ',
      icon: <FlameIcon size={15} />,
    },
    {
      id: 'with_photo',
      label: locale === 'vi' ? 'Có ảnh' : 'With photo',
      icon: <ImageIcon size={15} />,
    },
  ];

  const renderTagBadge = (tag: string | undefined) => {
    if (!isMenuItemTag(tag)) return null;
    if (tag === 'promo') {
      return (
        <span className="inline-flex items-center rounded-[2px] bg-[#B85228] px-1.5 py-0.5 text-[11px] font-semibold text-[#F4F7F2]">
          {copy.menu.tags.promo}
        </span>
      );
    }
    const label =
      tag === 'signature'
        ? copy.menu.tags.signature
        : locale === 'vi'
          ? 'Gợi ý quán'
          : 'House pick';
    return (
      <span className="inline-flex items-center rounded-[2px] bg-[#CEE2C8] px-1.5 py-0.5 text-[11px] font-semibold text-[#123B37]">
        {label}
      </span>
    );
  };

  const renderMenuItemRow = ({
    itemId,
    brandId,
    category,
    item,
    rowIndex,
    subtitleLabel,
    categorySubtitle,
    compactLayout = false,
  }: {
    itemId: string;
    brandId: BrandKey;
    category: MenuCategory;
    item: MenuItem;
    rowIndex: number;
    subtitleLabel?: string;
    categorySubtitle?: string;
    compactLayout?: boolean;
  }) => {
    const itemKey = `${brandId}:${category.id}:${item.name.vi}`;
    const isHighlighted = highlightedItemKey === itemKey;
    const itemName = pickLocale(item.name, locale);
    const isVegetarian = isVerifiedVegetarianItem(item);
    const qtyInCart = cartQtyByItemId.get(itemId) ?? 0;

    const handleAdd = () => {
      onAddToCart({
        itemId,
        brandId,
        categoryId: category.id,
        name: { ...item.name },
        unitPriceVnd: item.price,
        quantity: 1,
        ...(item.image ? { image: item.image } : {}),
      });
    };

    const rowLayoutClass = compactLayout
      ? 'flex-col sm:flex-row lg:flex-col sm:items-center lg:items-stretch'
      : 'flex-col sm:flex-row sm:items-center';

    const controlRowClass = compactLayout
      ? 'flex items-center justify-between sm:justify-end lg:justify-between gap-2.5 shrink-0'
      : 'flex items-center justify-between sm:justify-end gap-2.5 shrink-0';

    return (
      <div
        key={`${itemId}:${rowIndex}`}
        data-menu-item-key={itemKey}
        data-item-id={itemId}
        ref={(el) => {
          if (el) {
            itemRowRefs.current.set(itemKey, el);
          } else {
            itemRowRefs.current.delete(itemKey);
          }
        }}
        className={`min-h-[56px] flex justify-between gap-2.5 sm:gap-3 py-3 px-2 -mx-2 rounded-[3px] border-b border-[var(--border-hairline)] transition-colors duration-200 ${rowLayoutClass} ${
          isHighlighted ? 'bg-[var(--bg-sage-soft)]' : ''
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {item.image ? (
            <button
              type="button"
              onClick={() => {
                if (subtitleLabel) {
                  openSingleAssetLightbox({
                    id: itemId,
                    src: item.image!,
                    title: itemName,
                    subtitle: subtitleLabel,
                    priceLabel: formatVnd(item.price),
                    kind: getAssetKind(item.image!),
                    targetBrandId: brandId,
                    targetCategoryId: category.id,
                  });
                } else {
                  openCategoryImagesLightbox(category, brandId, item.image);
                }
              }}
              aria-label={`${copy.menu.openPosterLabel}: ${itemName}`}
              className="photo-frame btn-tactile btn-tactile-compact p-0 w-[52px] h-[52px] shrink-0"
            >
              <ResponsiveImage
                src={item.image}
                variant="thumb"
                sizes="52px"
                alt={itemName}
                width={52}
                height={52}
                loading="lazy"
                decoding="async"
                pictureClassName="block h-full w-full"
                className="photo-frame__img"
              />
            </button>
          ) : null}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm sm:text-base font-medium text-[var(--ink-primary)] leading-snug">
                {itemName}
              </span>
              {renderTagBadge(item.tag)}
              {isVegetarian ? (
                <span className="inline-flex items-center rounded-[2px] bg-[#CEE2C8] px-1.5 py-0.5 text-[11px] font-semibold text-[#123B37]">
                  {locale === 'vi' ? 'Chay' : 'Veg'}
                </span>
              ) : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-secondary)]">
              <span
                className={
                  brandId === 'papaxot_garden'
                    ? 'inline-flex items-center rounded-[2px] border border-[var(--accent-skillet)]/30 bg-[var(--bg-ground)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent-skillet-ink)]'
                    : 'inline-flex items-center rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]'
                }
              >
                {KITCHEN_BADGE_LABEL[brandId]}
              </span>
              {categorySubtitle ? <span>{categorySubtitle}</span> : null}
            </div>
          </div>
        </div>

        <div className={controlRowClass}>
          <span className="tabular shrink-0 text-sm sm:text-base font-semibold text-[var(--ink-primary)]">
            {formatVnd(item.price)}
          </span>

          {qtyInCart === 0 ? (
            <button
              type="button"
              onClick={handleAdd}
              aria-label={`${copy.menu.addToCartLabel}: ${itemName}`}
              className="btn-tactile btn-tactile-compact btn-secondary-light min-h-[44px] px-3 text-xs sm:text-sm whitespace-nowrap shrink-0"
            >
              <PlusIcon size={14} className="shrink-0" />
              <span>{copy.menu.addToCartLabel}</span>
            </button>
          ) : (
            <div
              role="group"
              aria-label={`${itemName} — ${copy.menu.inCartLabel}: ${qtyInCart}`}
              className="inline-flex items-center rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-sage-soft)] shrink-0"
            >
              <button
                type="button"
                onClick={() => onUpdateQty(itemId, qtyInCart - 1)}
                aria-label={`${copy.cart.decreaseQtyLabel}: ${itemName}`}
                className="btn-tactile btn-tactile-compact min-h-[44px] min-w-[44px] p-0 border-0 rounded-none rounded-l-[2px] bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-sage-mid)]"
              >
                <MinusIcon size={15} />
              </button>
              <span
                aria-live="polite"
                className="tabular min-w-[26px] px-1 text-center text-sm font-semibold text-[var(--ink-primary)] select-none"
              >
                {qtyInCart}
              </span>
              <button
                type="button"
                onClick={() => onUpdateQty(itemId, qtyInCart + 1)}
                disabled={qtyInCart >= MAX_CART_ITEM_QTY}
                aria-label={`${copy.cart.increaseQtyLabel}: ${itemName}`}
                className="btn-tactile btn-tactile-compact min-h-[44px] min-w-[44px] p-0 border-0 rounded-none rounded-r-[2px] bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-sage-mid)]"
              >
                <PlusIcon size={15} />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const bannerPoster = posters.find((p) => p.id === 'poster-banner');
  const gridPosters = posters.filter((p) => p.id !== 'poster-banner');

  return (
    <section
      id="thuc-don"
      className="bg-[var(--bg-ground)] py-14 md:py-20 border-t border-[var(--border-hairline)]"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Heading FIRST — no uppercase eyebrow above H2 */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)] tracking-tight leading-tight">
              {copy.menu.heading}
            </h2>
          </div>
        </div>

        {status.isTuesday ? (
          <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] px-4 py-3">
            <div className="flex items-start sm:items-center gap-2.5">
              <span className="inline-flex items-center rounded-[2px] bg-[#B85228] px-2 py-0.5 text-xs font-semibold text-[#F4F7F2] tabular shrink-0">
                69.000đ
              </span>
              <div>
                <p className="text-sm font-semibold text-[var(--ink-primary)]">
                  {copy.status.tuesdayBannerTitle}
                </p>
                <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
                  {copy.status.tuesdayBannerBody}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {/* 3-mode clip-path dual-layer segmented switcher */}
        <div className="mt-7 relative rounded-[3px] bg-[var(--bg-sage-mid)] p-1 border border-[var(--border-hairline)]">
          <div
            role="tablist"
            aria-label={copy.menu.heading}
            className="relative grid grid-cols-3"
          >
            {tabs.map((tab, index) => {
              const isSelected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabButtonRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => {
                    setInstantTabSwap(false);
                    setActiveTab(tab.id);
                    setSearchBothBrands(false);
                  }}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className="btn-tactile min-h-[44px] w-full px-2 py-2 text-center text-xs sm:text-sm font-semibold text-[var(--ink-primary)] rounded-[2px] leading-tight"
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            aria-hidden="true"
            style={
              {
                '--seg-left': segLeft,
                '--seg-right': segRight,
                transitionDuration: instantTabSwap ? '0ms' : undefined,
              } as React.CSSProperties
            }
            className="segmented-active-overlay pointer-events-none absolute inset-1 grid grid-cols-3 bg-[var(--surface-deep)] text-[var(--accent-luminous)] rounded-[2px]"
          >
            {tabs.map((tab) => (
              <span
                key={`overlay-${tab.id}`}
                className="flex min-h-[44px] items-center justify-center px-2 py-2 text-center text-xs sm:text-sm font-semibold leading-tight"
              >
                {tab.label}
              </span>
            ))}
          </div>
        </div>

        {/* Search & quick filters (visible on food/drink tabs, or switches out of posters on input) */}
        <div className="mt-5 space-y-3">
          <div className="relative">
            <label htmlFor={searchInputId} className="sr-only">
              {copy.menu.searchLabel}
            </label>
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[var(--ink-secondary)]">
              <SearchIcon size={18} />
            </span>
            <input
              id={searchInputId}
              type="search"
              maxLength={500}
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                if (activeTab === 'posters' && next.trim().length > 0) {
                  setInstantTabSwap(false);
                  setActiveTab('phuong_cac');
                }
              }}
              placeholder={copy.menu.searchPlaceholder}
              className="w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] pl-10 pr-12 py-2.5 text-sm sm:text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/80"
            />
            {query.length > 0 ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={copy.menu.clearSearch}
                className="btn-tactile btn-tactile-compact p-0 absolute inset-y-0 right-1 my-auto h-[44px] w-[44px] text-[var(--ink-primary)] hover:bg-[var(--bg-sage-soft)]"
              >
                <CloseIcon size={17} />
              </button>
            ) : null}
          </div>

          {/* 1-tap suggestion buttons when search query is empty */}
          {query.trim().length === 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {QUICK_SEARCH_SUGGESTIONS[locale].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setQuery(term);
                    if (activeTab === 'posters') {
                      setInstantTabSwap(false);
                      setActiveTab('phuong_cac');
                    }
                  }}
                  className="btn-tactile btn-chip min-h-[44px] text-xs sm:text-sm"
                >
                  {term}
                </button>
              ))}
            </div>
          ) : null}

          {/* 4 Quick Filter Chips */}
          {activeTab !== 'posters' ? (
            <div
              role="group"
              aria-label={copy.menu.allCategories}
              className="flex flex-wrap items-center gap-2"
            >
              {quickFilterOptions.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={quickFilter === chip.id}
                  onClick={() => {
                    setQuickFilter(chip.id);
                    if (chip.id === 'all' && !hasTextQuery) {
                      setSearchBothBrands(false);
                    }
                  }}
                  className="btn-tactile btn-chip min-h-[44px] gap-2"
                >
                  {chip.icon}
                  <span>{chip.label}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Sticky Category Rail (only in drink/food view when not filtering) */}
      {activeTab !== 'posters' && !isFiltering && currentCategories.length > 0 ? (
        <div className="sticky top-14 md:top-16 z-30 mt-6 bg-[#F4F7F2]/95 border-y border-[var(--border-hairline)]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="relative flex items-center gap-2 py-2.5">
              {railScrollState.canScrollLeft ? (
                <button
                  type="button"
                  onClick={() => scrollCategoryRail('left')}
                  aria-label={
                    locale === 'vi'
                      ? 'Cuộn trái xem nhóm món trước'
                      : 'Scroll category list left'
                  }
                  className="btn-tactile btn-tactile-compact btn-secondary-light min-h-[44px] min-w-[44px] shrink-0 p-0"
                >
                  <ChevronLeftIcon size={18} />
                </button>
              ) : null}

              <div className="relative min-w-0 flex-1">
                <div
                  ref={categoryRailRef}
                  style={{ touchAction: 'pan-x pan-y' }}
                  className="no-scrollbar flex items-center gap-2 overflow-x-auto"
                >
                  {currentCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={activeCategoryId === cat.id}
                      onClick={() => handleCategoryRailClick(cat.id)}
                      className="btn-tactile btn-chip min-h-[44px] shrink-0"
                    >
                      {pickLocale(cat.name, locale)}
                    </button>
                  ))}
                </div>

                {railScrollState.canScrollLeft ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-[#F4F7F2] via-[#F4F7F2]/85 to-transparent"
                  />
                ) : null}
                {railScrollState.canScrollRight ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-9 bg-gradient-to-l from-[#F4F7F2] via-[#F4F7F2]/85 to-transparent"
                  />
                ) : null}
              </div>

              {railScrollState.canScrollRight ? (
                <button
                  type="button"
                  onClick={() => scrollCategoryRail('right')}
                  aria-label={
                    locale === 'vi'
                      ? 'Cuộn phải xem thêm nhóm món'
                      : 'Scroll category list right'
                  }
                  className="btn-tactile btn-tactile-compact btn-secondary-light min-h-[44px] min-w-[44px] shrink-0 p-0"
                >
                  <ChevronRightIcon size={18} />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Cross-brand search / scoped quick-filter view */}
        {isFiltering ? (
          <div className="pt-8">
            <div className="min-w-0 max-w-full overflow-hidden flex flex-col gap-3 rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-sage-soft)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 max-w-full overflow-hidden flex-1 space-y-1">
                <p
                  role="status"
                  aria-live="polite"
                  className="text-sm sm:text-base font-semibold text-[var(--ink-primary)] tabular"
                >
                  {showCrossBrandScope
                    ? locale === 'vi'
                      ? `Đang hiện ${filteredItems.length} / ${totalMenuCount} món trên cả 2 bếp`
                      : `Showing ${filteredItems.length} / ${totalMenuCount} items across both kitchens`
                    : locale === 'vi'
                      ? `Đang hiện ${filteredItems.length} / ${currentBrandItemCount} món tại ${currentBrandLabel}`
                      : `Showing ${filteredItems.length} / ${currentBrandItemCount} items at ${currentBrandLabel}`}
                </p>
                <div className="min-w-0 max-w-full flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]">
                  {quickFilter !== 'all' ? (
                    <span className="inline-flex items-center rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] px-2 py-0.5 font-medium text-[var(--ink-primary)]">
                      {locale === 'vi' ? 'Bộ lọc:' : 'Filter:'}{' '}
                      {quickFilterOptions.find((f) => f.id === quickFilter)?.label}
                    </span>
                  ) : null}
                  {hasTextQuery ? (
                    <span className="inline-flex min-w-0 max-w-full items-center rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] px-2 py-0.5 font-medium text-[var(--ink-primary)]">
                      <span className="min-w-0 max-w-full break-all [overflow-wrap:anywhere]">
                        “{truncateDisplayQuery(query.trim(), 36)}”
                      </span>
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
                {!hasTextQuery && quickFilter !== 'all' ? (
                  <button
                    type="button"
                    aria-pressed={searchBothBrands}
                    onClick={() => setSearchBothBrands((prev) => !prev)}
                    className="btn-tactile btn-chip min-h-[44px] max-w-full text-xs sm:text-sm tabular"
                  >
                    {searchBothBrands
                      ? locale === 'vi'
                        ? `Chỉ xem ${currentBrandLabel}`
                        : `${currentBrandLabel} only`
                      : locale === 'vi'
                        ? `Xem cả 2 bếp (${allMatchingItems.length} / ${totalMenuCount})`
                        : `Show both kitchens (${allMatchingItems.length} / ${totalMenuCount})`}
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="btn-tactile btn-primary-light min-h-[44px] max-w-full text-xs sm:text-sm tabular"
                >
                  <CloseIcon size={15} className="shrink-0" />
                  <span>
                    {locale === 'vi'
                      ? `Xóa bộ lọc · Hiện đủ ${showCrossBrandScope ? totalMenuCount : currentBrandItemCount} món`
                      : `Clear filter · Show all ${showCrossBrandScope ? totalMenuCount : currentBrandItemCount}`}
                  </span>
                </button>
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="mt-8 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-6 sm:p-8 max-w-xl">
                <h3 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                  {copy.menu.emptySearchTitle}
                </h3>
                <p className="mt-2 text-sm sm:text-base text-[var(--ink-secondary)]">
                  {copy.menu.emptySearchBody}
                </p>
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="btn-tactile btn-secondary-light"
                  >
                    {copy.menu.resetFilters}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-2 grid grid-cols-1 lg:grid-cols-2 gap-x-8">
                {filteredItems.map((entry, idx) => {
                  const categoryStub: MenuCategory = {
                    id: entry.categoryId,
                    name: entry.categoryName,
                    items: [entry.item],
                  };
                  const categoryName = pickLocale(entry.categoryName, locale);
                  const subtitle = `${pickLocale(entry.brandName, locale)} · ${categoryName}`;
                  return renderMenuItemRow({
                    itemId: entry.id,
                    brandId: entry.brandId,
                    category: categoryStub,
                    item: entry.item,
                    rowIndex: idx,
                    subtitleLabel: subtitle,
                    categorySubtitle: categoryName,
                  });
                })}
              </div>
            )}
          </div>
        ) : activeTab === 'posters' ? (
          /* Official Posters Grid */
          <div className="pt-8">
            <div className="max-w-2xl">
              <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)]">
                {copy.menu.postersHeading}
              </h3>
              <p className="mt-2 text-sm sm:text-base text-[var(--ink-secondary)]">
                {copy.menu.postersSubheading}
              </p>
            </div>

            {bannerPoster ? (
              <button
                type="button"
                onClick={() => openPosterLightbox(bannerPoster.id)}
                aria-label={`${copy.menu.openPosterLabel}: ${pickLocale(bannerPoster.title, locale)}`}
                className="group photo-frame btn-tactile p-0 mt-6 block w-full overflow-hidden text-left"
              >
                <ResponsiveImage
                  src={bannerPoster.image}
                  sizes="(min-width: 1280px) 1088px, calc(100vw - 2rem)"
                  alt={pickLocale(bannerPoster.title, locale)}
                  loading="lazy"
                  decoding="async"
                  pictureClassName="block h-full w-full"
                  className="photo-frame__img aspect-[1600/592]"
                />
              </button>
            ) : null}

            <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
              {gridPosters.map((poster) => {
                const title = pickLocale(poster.title, locale);
                return (
                  <button
                    key={poster.id}
                    type="button"
                    onClick={() => openPosterLightbox(poster.id)}
                    aria-label={`${copy.menu.openPosterLabel}: ${title}`}
                    className="group btn-tactile p-0 flex flex-col items-stretch justify-start gap-0 text-left rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] overflow-hidden"
                  >
                    <div className="photo-frame w-full aspect-[1400/1880] border-0 rounded-none">
                      <ResponsiveImage
                        src={poster.image}
                        sizes="(min-width: 1024px) 260px, 46vw"
                        alt={title}
                        loading="lazy"
                        decoding="async"
                        pictureClassName="block h-full w-full"
                        className="photo-frame__img"
                      />
                    </div>
                    <span className="block px-3 py-2.5 text-xs sm:text-sm font-medium text-[var(--ink-primary)] leading-snug">
                      {title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Editorial 4/8 Brand Ledger */
          <div className="pt-6">
            {currentBrand ? (
              <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-[var(--border-hairline)] text-sm text-[var(--ink-secondary)]">
                {activeTab === 'papaxot_garden' ? (
                  <UtensilsIcon size={16} />
                ) : (
                  <CoffeeIcon size={16} />
                )}
                <span className="font-medium text-[var(--ink-primary)]">
                  {pickLocale(currentBrand.name, locale)}
                </span>
                <span>·</span>
                <span>{pickLocale(currentBrand.tagline, locale)}</span>
              </div>
            ) : null}

            {activeTab === 'papaxot_garden' && bannerPoster ? (
              <div className="pt-6">
                <button
                  type="button"
                  onClick={() => openPosterLightbox(bannerPoster.id)}
                  aria-label={`${copy.menu.openPosterLabel}: ${pickLocale(bannerPoster.title, locale)}`}
                  className="group photo-frame btn-tactile p-0 block w-full overflow-hidden"
                >
                  <ResponsiveImage
                    src={bannerPoster.image}
                    sizes="(min-width: 1280px) 1088px, calc(100vw - 2rem)"
                    alt={pickLocale(bannerPoster.title, locale)}
                    loading="lazy"
                    decoding="async"
                    pictureClassName="block h-full w-full"
                    className="photo-frame__img aspect-[1600/592]"
                  />
                </button>
              </div>
            ) : null}

            <div className="divide-y divide-[var(--border-hairline)]">
              {currentCategories.map((category) => {
                const brandId: BrandKey =
                  activeTab === 'papaxot_garden'
                    ? 'papaxot_garden'
                    : 'phuong_cac';
                const catName = pickLocale(category.name, locale);
                const useTwoCols = category.items.length >= 8;

                return (
                  <section
                    key={category.id}
                    id={`menu-cat-${category.id}`}
                    data-cat-id={category.id}
                    ref={(el) => {
                      if (el) {
                        categorySectionRefs.current.set(category.id, el);
                      } else {
                        categorySectionRefs.current.delete(category.id);
                      }
                    }}
                    className="scroll-mt-36 py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start"
                  >
                    <div className="lg:col-span-4 lg:sticky lg:top-36">
                      <h3 className="font-display text-2xl font-semibold text-[var(--ink-primary)] leading-snug">
                        {catName}
                      </h3>
                      {category.note ? (
                        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                          {pickLocale(category.note, locale)}
                        </p>
                      ) : null}

                      {category.image ? (
                        <button
                          type="button"
                          onClick={() =>
                            openCategoryImagesLightbox(category, brandId)
                          }
                          aria-label={`${copy.menu.openPosterLabel}: ${catName}`}
                          className={`group photo-frame btn-tactile p-0 mt-4 block w-full ${getCategoryPhotoFrameClass(
                            category.image,
                          )}`}
                        >
                          <ResponsiveImage
                            src={category.image}
                            sizes="(min-width: 1024px) 360px, min(92vw, 360px)"
                            alt={catName}
                            loading="lazy"
                            decoding="async"
                            pictureClassName="block h-full w-full"
                            className="photo-frame__img"
                          />
                        </button>
                      ) : null}
                    </div>

                    <div className="lg:col-span-8">
                      <div
                        className={
                          useTwoCols
                            ? 'grid grid-cols-1 lg:grid-cols-2 gap-x-8'
                            : 'grid grid-cols-1'
                        }
                      >
                        {category.items.map((item, idx) =>
                          renderMenuItemRow({
                            itemId: `${brandId}:${category.id}:${idx}`,
                            brandId,
                            category,
                            item,
                            rowIndex: idx,
                            compactLayout: useTwoCols,
                          }),
                        )}
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        )}

        {/* Menu footnote */}
        <footer className="mt-10 pt-6 border-t border-[var(--border-hairline)] text-xs sm:text-sm text-[var(--ink-secondary)] space-y-1.5">
          <p>
            <span className="font-medium text-[var(--ink-primary)]">
              {copy.menu.sourceNoteLabel}:
            </span>{' '}
            {pickLocale(menu.sourceNote, locale)}
          </p>
          <p>{copy.menu.priceDisclaimer}</p>
        </footer>
      </div>

      <PosterLightbox
        locale={locale}
        items={lightboxItems}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={(next) => setLightboxIndex(next)}
        onJumpToCategory={handleJumpToCategory}
      />
    </section>
  );
}
