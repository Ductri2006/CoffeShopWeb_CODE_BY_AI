import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import menuJson from '@data/menu.json';
import venueJson from '@data/venue.json';
import { CartDrawer } from './components/CartDrawer.tsx';
import { flattenMenuItems } from './lib/vietnameseSearch.ts';
import { FeaturedDishesSection } from './components/FeaturedDishesSection.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { Hero } from './components/Hero.tsx';
import { MenuSection } from './components/MenuSection.tsx';
import {
  PairingStrip,
  type MenuJumpTarget,
} from './components/PairingStrip.tsx';
import { ReviewsSection } from './components/ReviewsSection.tsx';
import { ServiceModeSection } from './components/ServiceModeSection.tsx';
import { SpaceSection } from './components/SpaceSection.tsx';
import { VisitSection } from './components/VisitSection.tsx';
import { getCopy } from './i18n/copy.ts';
import {
  addToCart,
  clearCart,
  createEmptyCart,
  getCartSummary,
  loadCartFromStorage,
  removeFromCart,
  saveCartToStorage,
  updateCartItemNote,
  updateCartQty,
} from './lib/cartStore.ts';
import { getComplexLiveStatus } from './lib/venueStatus.ts';
import type { CartLine, FulfillmentMode, BookingZone } from './types/commerce.ts';
import type { Locale } from './types/content.ts';
import type { ComplexLiveStatus, MenuData, VenueData } from './types/data.ts';

const AdminDashboard = lazy(() => import('./components/AdminDashboard.tsx'));

const venueData: VenueData = venueJson;
const menuData: MenuData = menuJson;
const menuById = new Map(flattenMenuItems(menuData).map(entry => [entry.id, entry]));

const LOCALE_STORAGE_KEY = 'pc-locale';
const CLOCK_REFRESH_MS = 60_000;
const PAGE_TITLES: Record<Locale, string> = {
  vi: 'Phượng Các Cafe & Food × Papaxốt Garden — 213A Nam Kỳ Khởi Nghĩa',
  en: 'Phượng Các Cafe & Food × Papaxốt Garden — 213A Nam Ky Khoi Nghia',
};

const PAGE_DESCRIPTIONS: Record<Locale, string> = {
  vi: 'Cà phê sân vườn Phượng Các từ 1989 và bếp chảo nóng Papaxốt Garden chung khuôn viên 213A Nam Kỳ Khởi Nghĩa, P. Xuân Hòa, TP.HCM. Xem thực đơn và chỉ đường.',
  en: 'Phượng Các garden cafe since 1989 & Papaxốt Garden sizzling skillets sharing one courtyard at 213A Nam Ky Khoi Nghia, HCMC. Full menu & directions.',
};

export function App() {
  const [locale, setLocale] = useState<Locale>('vi');
  // Always start false so Node SSR renders the public 9-section landing page and matches hydration.
  const [isAdminRoute, setIsAdminRoute] = useState(false);
  // Prerendered HTML cannot know the visitor's arrival time.
  const [status, setStatus] = useState<ComplexLiveStatus | null>(null);
  const [zoneRequest, setZoneRequest] = useState<{ zone: BookingZone }>();
  const [fulfillmentMode, setFulfillmentMode] =
    useState<FulfillmentMode>('dine_in');
  const [cartLines, setCartLines] = useState<CartLine[]>(() =>
    createEmptyCart(),
  );
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [jumpTarget, setJumpTarget] = useState<MenuJumpTarget | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const hasHydratedCartRef = useRef(false);

  const cartSummary = useMemo(() => getCartSummary(cartLines), [cartLines]);

  const clearJumpTarget = useCallback(() => {
    setJumpTarget(null);
  }, []);

  const handleLocaleChange = useCallback((next: Locale) => {
    setLocale(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const handleSelectFulfillmentMode = useCallback((mode: FulfillmentMode) => {
    setFulfillmentMode(mode);
  }, []);

  const scrollToMenu = useCallback(() => {
    if (typeof document === 'undefined') return;
    const target = document.getElementById('thuc-don');
    if (!target) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start',
    });
  }, []);

  const handleAddToCart = useCallback((item: CartLine) => {
    setCartLines((prev) => addToCart(prev, item, item.quantity));
  }, []);

  const handleAddPairingToCart = useCallback((items: CartLine[]) => {
    setCartLines((prev) =>
      items.reduce((acc, item) => addToCart(acc, item, item.quantity), prev),
    );
  }, []);

  const handleUpdateQty = useCallback((itemId: string, qty: number) => {
    setCartLines((prev) => updateCartQty(prev, itemId, qty));
  }, []);

  const handleUpdateNote = useCallback((itemId: string, note: string) => {
    setCartLines((prev) => updateCartItemNote(prev, itemId, note));
  }, []);

  const handleRemoveLine = useCallback((itemId: string) => {
    setCartLines((prev) => removeFromCart(prev, itemId));
  }, []);

  const handleClearCart = useCallback(() => {
    setCartLines(clearCart());
  }, []);

  useEffect(() => {
    const pathname = window.location.pathname;
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      setIsAdminRoute(true);
    }

    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === 'en') {
        setLocale('en');
      }
    } catch {
      // Ignore storage access errors (e.g., restricted or private mode)
    }

    const loadedCart = loadCartFromStorage();
    if (loadedCart.length > 0) {
      // Refresh cached photos only when the item still matches its original menu entry.
      setCartLines(loadedCart.map(line => {
        const entry = menuById.get(line.itemId);
        const matches = entry && entry.brandId === line.brandId &&
          entry.categoryId === line.categoryId && entry.item.name.vi === line.name.vi;
        return { ...line, image: matches ? entry.item.image : undefined };
      }));
    }
    hasHydratedCartRef.current = true;
  }, []);

  useEffect(() => {
    if (!hasHydratedCartRef.current) {
      return;
    }
    saveCartToStorage(cartLines);
  }, [cartLines]);

  useEffect(() => {
    document.documentElement.lang = locale;
    if (isAdminRoute) {
      document.title = `${getCopy(locale).admin.pageTitle} — Phượng Các`;
    } else {
      document.title = PAGE_TITLES[locale];
    }
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', PAGE_DESCRIPTIONS[locale]);
  }, [locale, isAdminRoute]);

  useEffect(() => {
    if (isAdminRoute) {
      return undefined;
    }
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      const now = new Date();
      setStatus(getComplexLiveStatus(venueData, now));
      timer = window.setTimeout(refresh, CLOCK_REFRESH_MS - now.getTime() % CLOCK_REFRESH_MS);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [isAdminRoute]);

  if (isAdminRoute) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[var(--bg-ground)] px-4 py-16 text-[var(--ink-primary)]">
            <div className="mx-auto max-w-md rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-6 text-center">
              <p className="text-sm font-medium text-[var(--ink-secondary)]">
                {locale === 'vi'
                  ? 'Đang tải cổng điều phối nhân sự...'
                  : 'Loading staff dispatch console...'}
              </p>
            </div>
          </div>
        }
      >
        <AdminDashboard
          locale={locale}
          onLocaleChange={handleLocaleChange}
        />
      </Suspense>
    );
  }

  return (
    <>
      <div
        id="app-shell"
        inert={isLightboxOpen || isCartOpen || undefined}
        className="min-h-screen bg-[var(--bg-ground)] text-[var(--ink-primary)]"
      >
        <Header
          locale={locale}
          onLocaleChange={handleLocaleChange}
          cartCount={cartSummary.totalCount}
          subtotal={cartSummary.subtotalVnd}
          onOpenCart={() => setIsCartOpen(true)}
        />

        <main id="main-content" tabIndex={-1} className="outline-none">
          <Hero locale={locale} status={status} />
          <FeaturedDishesSection
            locale={locale}
            cartLines={cartLines}
            onAddToCart={handleAddToCart}
            onUpdateQty={handleUpdateQty}
            onSeeAllMenu={scrollToMenu}
          />
          <ServiceModeSection
            locale={locale}
            fulfillmentMode={fulfillmentMode}
            onSelectMode={handleSelectFulfillmentMode}
            onJumpToMenu={scrollToMenu}
          />
          <PairingStrip
            locale={locale}
            status={status}
            menu={menuData}
            onJumpToItem={setJumpTarget}
            onAddPairingToCart={handleAddPairingToCart}
          />
          <MenuSection
            locale={locale}
            status={status}
            menu={menuData}
            fulfillmentMode={fulfillmentMode}
            onOpenCart={() => setIsCartOpen(true)}
            jumpTarget={jumpTarget}
            onClearJumpTarget={clearJumpTarget}
            onLightboxOpenChange={setIsLightboxOpen}
            cartLines={cartLines}
            onAddToCart={handleAddToCart}
            onUpdateQty={handleUpdateQty}
          />
          <SpaceSection locale={locale} onChoose={zone => setZoneRequest({ zone })} />
          <ReviewsSection locale={locale} venue={venueData} />
          <VisitSection zoneRequest={zoneRequest} locale={locale} status={status} venue={venueData} />
        </main>

        <Footer locale={locale} venue={venueData} />
      </div>

      <CartDrawer
        status={status}
        locale={locale}
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartLines={cartLines}
        fulfillmentMode={fulfillmentMode}
        onFulfillmentModeChange={setFulfillmentMode}
        onUpdateQty={handleUpdateQty}
        onUpdateNote={handleUpdateNote}
        onRemoveLine={handleRemoveLine}
        onClearCart={handleClearCart}
      />
    </>
  );
}

export default App;
