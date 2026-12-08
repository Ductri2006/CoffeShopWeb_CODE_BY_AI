import { getCopy } from '../i18n/copy.ts';
import type { Locale } from '../types/content.ts';
import type { VenueData } from '../types/data.ts';
import { ArrowUpIcon, ArrowUpRightIcon } from './Icons.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

interface SocialLinkItem {
  label: string;
  href: string;
}

function collectVerifiedSocials(venue: VenueData): SocialLinkItem[] {
  const pcSocials = venue.brands.phuong_cac.socials;
  const pxSocials = venue.brands.papaxot_garden.socials;
  const links: SocialLinkItem[] = [];

  if (pcSocials.facebook) {
    links.push({ label: 'Facebook Phượng Các', href: pcSocials.facebook });
  }
  if (pcSocials.foody) {
    links.push({ label: 'Foody', href: pcSocials.foody });
  }
  if (pxSocials.facebook) {
    links.push({ label: 'Facebook Papaxốt', href: pxSocials.facebook });
  }
  if (pxSocials.tiktok) {
    links.push({ label: 'TikTok @papaxot_official', href: pxSocials.tiktok });
  }
  if (pxSocials.instagram) {
    links.push({ label: 'Instagram @papaxotofficial', href: pxSocials.instagram });
  }
  if (pxSocials.grabDineOut) {
    links.push({ label: 'Grab Dine Out', href: pxSocials.grabDineOut });
  }

  return links;
}

export function Footer({
  locale,
  venue,
}: {
  locale: Locale;
  venue: VenueData;
}) {
  const copy = getCopy(locale);
  const socialLinks = collectVerifiedSocials(venue);

  const navLinks = [
    { href: '#khong-gian', label: copy.nav.space },
    { href: '#thuc-don', label: copy.nav.menu },
    { href: '#chi-duong', label: copy.nav.directions },
  ];

  return (
    <footer
      data-surface="deep"
      className="surface-deep bg-[var(--surface-deep)] text-[var(--ink-on-deep)] border-t border-[var(--border-deep-hairline)] pt-12 pb-[max(3rem,env(safe-area-inset-bottom))]"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12 md:items-start">
          {/* Left: Light logo, heritage note & copyright */}
          <div className="md:col-span-5 space-y-4">
            <ResponsiveImage
              src="/images/logo-phuong-cac-light.png"
              sizes="104px"
              alt={venue.complex.name[locale]}
              loading="lazy"
              decoding="async"
              pictureClassName="contents"
              className="h-9 w-auto"
            />
            <p className="max-w-md text-sm leading-relaxed text-[var(--ink-on-deep-muted)]">
              {copy.footer.heritageNote}
            </p>
            <p className="text-xs text-[var(--ink-on-deep-muted)] tabular">
              © {venue.complex.heritageYear}–2026 {copy.footer.complexLabel}
            </p>
          </div>

          {/* Center: 3 internal anchors + back-to-top button */}
          <div className="md:col-span-3 space-y-4">
            <nav
              aria-label={locale === 'vi' ? 'Điều hướng chân trang' : 'Footer navigation'}
              className="flex flex-col items-start gap-1"
            >
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center text-sm font-medium text-[var(--ink-on-deep)] hover:text-[var(--accent-luminous)] transition-colors duration-150"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <a
              href="#top"
              className="btn-tactile btn-secondary-deep btn-tactile-compact min-h-[44px] text-sm"
            >
              <ArrowUpIcon size={16} />
              <span>{copy.footer.backToTop}</span>
            </a>
          </div>

          {/* Right: Verified official social links */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--ink-on-deep-muted)]">
              {copy.visit.socialHeading}
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-x-4 gap-y-1">
              {socialLinks.map((social) => (
                <li key={social.href}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 text-sm text-[var(--ink-on-deep)] hover:text-[var(--accent-luminous)] transition-colors duration-150"
                  >
                    <span>{social.label}</span>
                    <ArrowUpRightIcon size={14} className="text-[var(--ink-on-deep-muted)]" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
