import venueJson from '@data/venue.json';
import { getCopy } from '../i18n/copy.ts';
import { pickLocale } from '../lib/formatters.ts';
import type { Locale } from '../types/content.ts';
import type { VenueData } from '../types/data.ts';
import { NavigationIcon } from './Icons.tsx';

const venueData: VenueData = venueJson;

export function Header({
  locale,
  onLocaleChange,
}: {
  locale: Locale;
  onLocaleChange: (next: Locale) => void;
}) {
  const copy = getCopy(locale);
  const navLinks = [
    { href: '#khong-gian', label: copy.nav.space },
    { href: '#thuc-don', label: copy.nav.menu },
    { href: '#chi-duong', label: copy.nav.directions },
  ];

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-[var(--border-hairline)] bg-[var(--bg-ground)] md:h-16">
      <a
        href="#top"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2.5 focus:z-50 focus:rounded-[3px] focus:bg-[var(--ink-primary)] focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--ink-on-deep)]"
      >
        {copy.nav.skipToContent}
      </a>

      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <a
          href="#top"
          aria-label={pickLocale(venueData.complex.name, locale)}
          className="inline-flex min-h-[44px] shrink-0 items-center rounded-[3px]"
        >
          <img
            src="/images/logo-phuong-cac-dark.png"
            width={1200}
            height={422}
            alt="Phượng Các Cafe & Food"
            className="h-7 w-auto md:h-9"
          />
        </a>

        <nav
          aria-label={locale === 'vi' ? 'Điều hướng chính' : 'Primary navigation'}
          className="hidden items-center gap-7 md:flex"
        >
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="group relative inline-flex min-h-[44px] items-center rounded-[3px] px-1 text-sm font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:text-[var(--ink-secondary)]"
            >
              <span className="relative py-1 after:absolute after:inset-x-0 after:bottom-0 after:h-[1px] after:origin-left after:scale-x-0 after:bg-[var(--ink-primary)] after:transition-transform after:duration-200 after:ease-[var(--ease-editorial)] group-hover:after:scale-x-100 motion-reduce:after:transition-none">
                {item.label}
              </span>
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 md:gap-3">
          <div
            role="group"
            aria-label={copy.nav.languageAriaLabel}
            className="relative inline-grid grid-cols-2 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-[2px]"
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-[2px] left-[2px] w-[calc(50%-2px)] rounded-[2px] bg-[var(--ink-primary)] transition-transform duration-200 ease-[var(--ease-editorial)] motion-reduce:transition-none ${
                locale === 'en' ? 'translate-x-full' : 'translate-x-0'
              }`}
            />
            {(['vi', 'en'] as const).map((code) => {
              const active = locale === code;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onLocaleChange(code)}
                  className={`btn-tactile-compact relative z-10 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[2px] px-2.5 text-xs font-semibold tracking-wide transition-colors duration-150 select-none ${
                    active
                      ? 'text-[var(--ink-on-deep)]'
                      : 'text-[var(--ink-primary)] hover:text-[var(--ink-secondary)]'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              );
            })}
          </div>

          <a
            href="#thuc-don"
            className="btn-tactile-compact btn-secondary-light inline-flex min-h-[44px] items-center rounded-[3px] px-3 text-xs font-semibold whitespace-nowrap md:hidden"
          >
            {copy.nav.menu}
          </a>

          <a
            href={venueData.complex.directions.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-primary-cta="true"
            className="btn-tactile btn-primary-light hidden text-sm md:inline-flex"
          >
            <NavigationIcon size={16} />
            <span>{copy.nav.openMaps}</span>
          </a>
        </div>
      </div>
    </header>
  );
}
