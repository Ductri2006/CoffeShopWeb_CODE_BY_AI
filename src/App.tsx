import { useState } from 'react';
import menuJson from '@data/menu.json';
import venueJson from '@data/venue.json';
import { getCopy } from './i18n/copy.ts';
import { formatVnd, pickLocale } from './lib/formatters.ts';
import { resolvePairings } from './lib/pairings.ts';
import { getComplexLiveStatus } from './lib/venueStatus.ts';
import type { Locale } from './types/content.ts';
import type { MenuData, VenueData } from './types/data.ts';

const venueData: VenueData = venueJson;
const menuData: MenuData = menuJson;

export function App() {
  const [locale, setLocale] = useState<Locale>('vi');
  const copy = getCopy(locale);
  const status = getComplexLiveStatus(venueData);
  const pairings = resolvePairings(menuData);

  return (
    <div className="min-h-screen bg-ground text-ink-primary">
      <main className="mx-auto max-w-5xl px-6 py-16">
        <p className="text-sm font-medium text-ink-secondary">
          {copy.hero.eyebrow}
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold text-ink-primary">
          {copy.hero.headline}
        </h1>
        <p className="mt-4 max-w-2xl text-base text-ink-secondary">
          {pickLocale(venueData.complex.sharedModelNote, locale)}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            className="btn-tactile btn-primary-light"
            onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')}
          >
            {locale === 'vi' ? 'EN' : 'VI'}
          </button>
          <span className="btn-tactile btn-secondary-light tabular">
            {status.hcmTimeLabel} · {formatVnd(pairings[0]?.totalPrice ?? 0)}
          </span>
        </div>
      </main>
    </div>
  );
}

export default App;
