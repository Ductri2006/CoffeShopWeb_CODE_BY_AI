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

const PAGE_TITLES: Record<Locale, string> = {
  vi: 'Phượng Các Cafe & Food × Papaxốt Garden — 213A Nam Kỳ Khởi Nghĩa',
  en: 'Phượng Các Cafe & Food × Papaxốt Garden — 213A Nam Ky Khoi Nghia',
};

function readInitialLocale(): Locale {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === 'vi' || saved === 'en') {
        return saved;
      }
    }
  } catch {
    // Ignore storage access errors (e.g., restricted or private mode)
  }
  return 'vi';
}

export function App() {
  const [locale, setLocale] = useState<Locale>(readInitialLocale);
  const [status, setStatus] = useState<ComplexLiveStatus>(() =>
    getComplexLiveStatus(venueData),
  );
  const [jumpTarget, setJumpTarget] = useState<MenuJumpTarget | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const clearJumpTarget = useCallback(() => {
    setJumpTarget(null);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = PAGE_TITLES[locale];
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage write errors
    }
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
      <Header locale={locale} onLocaleChange={setLocale} />

      <main id="main-content" tabIndex={-1} className="outline-none">
        <Hero locale={locale} status={status} />
        <SpaceSection locale={locale} />
        <PairingStrip
          locale={locale}
          status={status}
          menu={menuData}
          onJumpToItem={setJumpTarget}
        />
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
      <MobileActionBar locale={locale} />
    </div>
  );
}

export default App;
