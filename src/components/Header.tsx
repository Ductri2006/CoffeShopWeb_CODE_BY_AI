import { useEffect, useId, useRef, useState } from 'react';
import venueJson from '@data/venue.json';
import { getCopy } from '../i18n/copy.ts';
import { formatVnd, pickLocale } from '../lib/formatters.ts';
import type { Locale } from '../types/content.ts';
import type { VenueData } from '../types/data.ts';
import {
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  MenuIcon,
  PhoneIcon,
  ShoppingBagIcon,
} from './Icons.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

const venueData: VenueData = venueJson;

export interface HeaderProps {
  locale: Locale;
  onLocaleChange: (next: Locale) => void;
  cartCount: number;
  subtotal: number;
  onOpenCart: () => void;
}

export function Header({
  locale,
  onLocaleChange,
  cartCount,
  subtotal,
  onOpenCart,
}: HeaderProps) {
  const copy = getCopy(locale);
  const drawerId = useId();
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [languageOpen, setLanguageOpen] = useState(false);
  const languageId = useId();
  const languageButton = useRef<HTMLButtonElement>(null);
  const languagePicker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!languageOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !languagePicker.current?.contains(event.target)) {
        setLanguageOpen(false);
      }
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [languageOpen]);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const track = () => setScrolled(window.scrollY > 24);
    track();
    window.addEventListener('scroll', track, { passive: true });
    return () => window.removeEventListener('scroll', track);
  }, []);

  const navLinks = [
    { href: '#khong-gian', label: copy.nav.space },
    { href: '#thuc-don', label: copy.nav.menu },
    { href: '#danh-gia', label: copy.nav.reviews },
    { href: '#chi-duong', label: copy.nav.directions },
  ];

  const phuongCacPhone = venueData.brands.phuong_cac.phone;
  const papaxotPhone = venueData.brands.papaxot_garden.phone;
  const papaxotBranchDisplay = papaxotPhone.branchDisplay ?? papaxotPhone.display;
  const papaxotBranchTel = papaxotPhone.branchTel ?? papaxotPhone.tel;

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeMenu = () => setMobileMenuOpen(false);
    desktop.addEventListener('change', closeMenu);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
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
      desktop.removeEventListener('change', closeMenu);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [mobileMenuOpen]);

  return (
    <header
      ref={headerRef}
      className="garden-header fixed inset-x-0 top-0 z-40"
      data-solid={scrolled || mobileMenuOpen}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2.5 focus:z-50 focus:rounded-[3px] focus:bg-[var(--ink-primary)] focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--ink-on-deep)]"
      >
        {copy.nav.skipToContent}
      </a>

      <div className="garden-bar flex h-full items-center justify-between gap-2">
        <a
          href="#top"
          onClick={() => setMobileMenuOpen(false)}
          aria-label={pickLocale(venueData.complex.name, locale)}
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center rounded-[3px]"
        >
          <ResponsiveImage
            src="/images/logo-phuong-cac-light.png"
            width={480}
            height={169}
            sizes="(min-width: 1024px) 174px, 108px"
            alt="Phượng Các Cafe & Food"
            loading="eager"
            decoding="async"
            pictureClassName="contents"
            className="h-6 w-auto min-[390px]:h-7 md:h-9"
          />
        </a>

        <nav
          aria-label={locale === 'vi' ? 'Điều hướng chính' : 'Primary navigation'}
          className="hidden items-center gap-6 lg:flex xl:gap-7"
        >
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="group relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[3px] px-1 text-sm font-medium whitespace-nowrap text-[var(--ink-primary)] transition-colors duration-150 hover:text-[var(--ink-secondary)]"
            >
              <span className="relative py-1 after:absolute after:inset-x-0 after:bottom-0 after:h-[1px] after:origin-left after:scale-x-0 after:bg-[var(--ink-primary)] after:transition-transform after:duration-200 after:ease-[var(--ease-editorial)] group-hover:after:scale-x-100 motion-reduce:after:transition-none">
                {item.label}
              </span>
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 md:gap-2.5">
          <div
            className="language-picker"
            ref={languagePicker}
            onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) setLanguageOpen(false);
            }}
            onKeyDown={event => {
              if (event.key === 'Escape' && languageOpen) {
                setLanguageOpen(false);
                languageButton.current?.focus();
              }
            }}
          >
            <button
              type="button"
              ref={languageButton}
              aria-label={`${copy.nav.languageAriaLabel} · ${locale.toUpperCase()}`}
              aria-expanded={languageOpen}
              aria-controls={languageId}
              onClick={() => {
                setMobileMenuOpen(false);
                setLanguageOpen(open => !open);
              }}
            >
              {locale.toUpperCase()} <ChevronRightIcon size={14} className="rotate-90" />
            </button>
            <div id={languageId} hidden={!languageOpen} role="group" aria-label={copy.nav.languageAriaLabel}>
              {(['vi', 'en'] as const).map(code => (
                <button
                  key={code}
                  type="button"
                  lang={code}
                  aria-pressed={locale === code}
                  onClick={() => {
                    onLocaleChange(code);
                    setLanguageOpen(false);
                    languageButton.current?.focus();
                  }}
                >
                  {code === 'vi' ? 'Tiếng Việt' : 'English'}
                  {locale === code && <CheckIcon size={16} />}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => { setMobileMenuOpen(false); onOpenCart(); }}
            aria-label={`${copy.nav.cart} (${cartCount})`}
            className="btn-tactile btn-tactile-compact btn-secondary-light inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[3px] px-2.5 text-xs font-semibold md:px-3"
          >
            <ShoppingBagIcon size={20} />
            <span className="sr-only">{copy.nav.cart}</span>
            <span
              aria-hidden="true" hidden={cartCount === 0}
              className={`tabular inline-flex h-5 min-w-[20px] items-center justify-center rounded-[2px] px-1 text-[11px] font-bold ${
                cartCount > 0
                  ? 'bg-[var(--accent-luminous)] text-[var(--ink-primary)]'
                  : 'bg-[var(--bg-sage-soft)] text-[var(--ink-secondary)]'
              }`}
            >
              {cartCount}
            </span>
            {cartCount > 0 && (
              <span className="hidden xl:inline tabular text-sm">{formatVnd(subtotal)}</span>
            )}
          </button>

          <a
            href="#dat-ban"
            onClick={() => setMobileMenuOpen(false)}
            data-primary-cta="true"
            className="garden-book min-h-11 items-center whitespace-nowrap text-sm"
          >
            <span>{copy.nav.bookTable}</span>
          </a>

          <button
            ref={menuButtonRef}
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls={drawerId}
            aria-label={mobileMenuOpen ? copy.nav.closeMenu : copy.nav.openMenu}
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="btn-tactile btn-tactile-compact btn-secondary-light inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[3px] p-0 lg:hidden"
          >
            {mobileMenuOpen ? <CloseIcon size={18} /> : <MenuIcon size={18} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen ? (
        <nav
          id={drawerId}
          aria-label={locale === 'vi' ? 'Điều hướng di động' : 'Mobile navigation'}
          className="border-b border-[var(--border-hairline)] bg-[var(--bg-ground)] px-4 py-3 shadow-sm lg:hidden"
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

          <div className="mt-2 space-y-2 border-t border-[var(--border-hairline)] pt-2">
            <a
              href="#dat-ban"
              onClick={() => setMobileMenuOpen(false)}
              className="btn-tactile btn-primary-light flex min-h-[44px] w-full text-sm"
            >
              <span>{copy.nav.bookTable}</span>
            </a>

            <div className="grid grid-cols-1 gap-1.5 pt-1">
              <a
                href={`tel:${phuongCacPhone.tel}`}
                onClick={() => setMobileMenuOpen(false)}
                className="btn-tactile btn-secondary-light flex min-h-[44px] w-full items-center justify-between gap-3 px-3 text-xs font-semibold"
              >
                <span className="inline-flex items-center gap-1.5">
                  <PhoneIcon size={15} />
                  <span>Phượng Các</span>
                </span>
                <span className="tabular font-semibold">
                  {phuongCacPhone.display}
                </span>
              </a>

              <a
                href={`tel:${papaxotBranchTel}`}
                onClick={() => setMobileMenuOpen(false)}
                className="btn-tactile btn-secondary-light flex min-h-[44px] w-full items-center justify-between gap-3 px-3 text-xs font-semibold"
              >
                <span className="inline-flex items-center gap-1.5">
                  <PhoneIcon size={15} />
                  <span>Papaxốt 213A</span>
                </span>
                <span className="tabular font-semibold">
                  {papaxotBranchDisplay}
                </span>
              </a>
            </div>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
