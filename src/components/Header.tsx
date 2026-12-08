import { useEffect, useId, useRef, useState } from 'react';
import venueJson from '@data/venue.json';
import { getCopy } from '../i18n/copy.ts';
import { pickLocale } from '../lib/formatters.ts';
import type { Locale } from '../types/content.ts';
import type { VenueData } from '../types/data.ts';
import { CloseIcon, MenuIcon, NavigationIcon } from './Icons.tsx';

const venueData: VenueData = venueJson;

export function Header({
  locale,
  onLocaleChange,
}: {
  locale: Locale;
  onLocaleChange: (next: Locale) => void;
}) {
  const copy = getCopy(locale);
  const drawerId = useId();
  const headerRef = useRef<HTMLElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: '#khong-gian', label: copy.nav.space },
    { href: '#thuc-don', label: copy.nav.menu },
    { href: '#chi-duong', label: copy.nav.directions },
  ];

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (
        headerRef.current &&
        event.target instanceof Node &&
        !headerRef.current.contains(event.target)
      ) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [mobileMenuOpen]);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 h-14 border-b border-[var(--border-hairline)] bg-[var(--bg-ground)] md:h-16"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2.5 focus:z-50 focus:rounded-[3px] focus:bg-[var(--ink-primary)] focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--ink-on-deep)]"
      >
        {copy.nav.skipToContent}
      </a>

      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          aria-label={pickLocale(venueData.complex.name, locale)}
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center rounded-[3px]"
        >
          <img
            src="/images/logo-phuong-cac-dark.png"
            width={1200}
            height={422}
            alt="Phượng Các Cafe & Food"
            className="h-6 w-auto min-[380px]:h-7 md:h-9"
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
              className="group relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[3px] px-1 text-sm font-medium text-[var(--ink-primary)] transition-colors duration-150 hover:text-[var(--ink-secondary)]"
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
            className="inline-grid grid-cols-2 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-[2px]"
          >
            {(['vi', 'en'] as const).map((code) => {
              const active = locale === code;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onLocaleChange(code)}
                  className={`btn-tactile btn-tactile-compact min-h-[44px] min-w-[44px] rounded-[2px] px-2.5 text-xs font-semibold tracking-wide transition-colors duration-150 ${
                    active
                      ? 'bg-[var(--surface-deep)] text-[var(--ink-on-deep)]'
                      : 'bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-sage-mid)]'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              );
            })}
          </div>

          <a
            href="#khong-gian"
            className="btn-tactile btn-tactile-compact btn-secondary-light hidden min-h-[44px] items-center rounded-[3px] px-2 text-xs font-semibold whitespace-nowrap min-[380px]:inline-flex md:hidden"
          >
            {copy.nav.space}
          </a>

          <a
            href="#thuc-don"
            className="btn-tactile btn-tactile-compact btn-secondary-light hidden min-h-[44px] items-center rounded-[3px] px-2 text-xs font-semibold whitespace-nowrap min-[380px]:inline-flex md:hidden"
          >
            {copy.nav.menu}
          </a>

          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls={drawerId}
            aria-label={
              locale === 'vi'
                ? 'Mở danh mục điều hướng'
                : 'Toggle navigation menu'
            }
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="btn-tactile btn-tactile-compact btn-secondary-light inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[3px] p-0 min-[380px]:hidden"
          >
            {mobileMenuOpen ? <CloseIcon size={18} /> : <MenuIcon size={18} />}
          </button>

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

      {mobileMenuOpen ? (
        <nav
          id={drawerId}
          aria-label={locale === 'vi' ? 'Điều hướng di động' : 'Mobile navigation'}
          className="border-b border-[var(--border-hairline)] bg-[var(--bg-ground)] px-4 py-3 shadow-sm min-[380px]:hidden"
        >
          <ul className="divide-y divide-[var(--border-hairline)]">
            {navLinks.map((item) => (
              <li key={`mobile-${item.href}`}>
                <a
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn-tactile flex min-h-[44px] w-full items-center justify-between px-1 text-sm font-semibold text-[var(--ink-primary)]"
                >
                  <span>{item.label}</span>
                </a>
              </li>
            ))}
          </ul>

          <div className="mt-2 pt-2 border-t border-[var(--border-hairline)]">
            <a
              href={venueData.complex.directions.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="btn-tactile btn-primary-light flex min-h-[44px] w-full text-sm"
            >
              <NavigationIcon size={16} />
              <span>{copy.hero.secondaryCta}</span>
            </a>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
