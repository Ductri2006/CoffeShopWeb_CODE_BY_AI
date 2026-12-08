import { useCallback, useEffect, useState } from 'react';
import menuJson from '@data/menu.json';
import venueJson from '@data/venue.json';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { Hero } from './components/Hero.tsx';
import { MenuSection } from './components/MenuSection.tsx';
import { MobileActionBar } from './components/MobileActionBar.tsx';
import {
  PairingStrip,
  type MenuJumpTarget,
} from './components/PairingStrip.tsx';
import { SpaceSection } from './components/SpaceSection.tsx';
import { VisitSection } from './components/VisitSection.tsx';
import { getComplexLiveStatus } from './lib/venueStatus.ts';
import type { Locale } from './types/content.ts';
import type { ComplexLiveStatus, MenuData, VenueData } from './types/data.ts';

const venueData: VenueData = venueJson;
const menuData: MenuData = menuJson;

const LOCALE_STORAGE_KEY = 'pc-locale';
const CLOCK_REFRESH_MS = 60_000;
// Deterministic HCMC noon baseline so SSR HTML and initial client hydration match bit-for-bit.
const SSR_BASELINE_DATE = new Date('2026-06-15T05:00:00Z');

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
  const [status, setStatus] = useState<ComplexLiveStatus>(() =>
    getComplexLiveStatus(venueData, SSR_BASELINE_DATE),
  );
  const [jumpTarget, setJumpTarget] = useState<MenuJumpTarget | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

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

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === 'en') {
        setLocale('en');
      }
    } catch {
      // Ignore storage access errors (e.g., restricted or private mode)
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = PAGE_TITLES[locale];
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', PAGE_DESCRIPTIONS[locale]);
  }, [locale]);

  useEffect(() => {
    setStatus(getComplexLiveStatus(venueData));
    const timerId = window.setInterval(() => {
      setStatus(getComplexLiveStatus(venueData));
    }, CLOCK_REFRESH_MS);

    return () => {
      window.clearInterval(timerId);
    };
  }, []);

  return (
    <div
      id="app-shell"
      inert={isLightboxOpen || undefined}
      className="min-h-screen bg-[var(--bg-ground)] text-[var(--ink-primary)]"
    >
      <Header locale={locale} onLocaleChange={handleLocaleChange} />

      <main id="main-content" tabIndex={-1} className="outline-none">
        <Hero locale={locale} status={status} />
        <SpaceSection locale={locale} />
        <PairingStrip
          locale={locale}
          status={status}
          menu={menuData}
          onJumpToItem={setJumpTarget}
        />
        <MobileActionBar locale={locale} />
        <MenuSection
          locale={locale}
          status={status}
          menu={menuData}
          jumpTarget={jumpTarget}
          onClearJumpTarget={clearJumpTarget}
          onLightboxOpenChange={setIsLightboxOpen}
        />
        <VisitSection locale={locale} status={status} venue={venueData} />
      </main>

      <Footer locale={locale} venue={venueData} />
    </div>
  );
}

export default App;
