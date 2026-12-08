import { useEffect, useRef, useState } from 'react';
import { getCopy } from '../i18n/copy.ts';
import {
  formatHourRange,
  formatRatingScore,
  pickLocale,
} from '../lib/formatters.ts';
import type { Locale } from '../types/content.ts';
import type {
  BrandLiveStatus,
  BrandOpenState,
  ComplexLiveStatus,
  VenueData,
} from '../types/data.ts';
import {
  ArrowUpRightIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  MapPinIcon,
  NavigationIcon,
  PhoneIcon,
  StarIcon,
} from './Icons.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

type VisitMediaTab = 'entrance' | 'map';

const COPY_RESET_MS = 1800;

function getStatusPresentation(
  brandStatus: BrandLiveStatus,
  locale: Locale,
): { label: string; dotClass: string; textClass: string } {
  const copy = getCopy(locale);
  const labels: Record<BrandOpenState, string> = {
    open: copy.status.open,
    opening_soon: copy.status.openingSoon,
    closing_soon: copy.status.closingSoon,
    closed: copy.status.closed,
  };

  if (brandStatus.state === 'open') {
    return {
      label: labels[brandStatus.state],
      dotClass: 'bg-[var(--accent-luminous)]',
      textClass: 'text-[var(--accent-luminous)]',
    };
  }

  if (brandStatus.state === 'opening_soon' || brandStatus.state === 'closing_soon') {
    return {
      label: labels[brandStatus.state],
      dotClass: 'bg-[var(--ink-on-deep)]',
      textClass: 'text-[var(--ink-on-deep)]',
    };
  }

  return {
    label: labels.closed,
    dotClass: 'bg-[var(--ink-on-deep-muted)]/60',
    textClass: 'text-[var(--ink-on-deep-muted)]',
  };
}

function fallbackCopyText(text: string): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

export function VisitSection({
  locale,
  status,
  venue,
}: {
  locale: Locale;
  status: ComplexLiveStatus;
  venue: VenueData;
}) {
  const copy = getCopy(locale);
  const [copied, setCopied] = useState(false);
  const [activeMedia, setActiveMedia] = useState<VisitMediaTab>('entrance');
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const phuongCac = venue.brands.phuong_cac;
  const papaxot = venue.brands.papaxot_garden;
  const fullAddress = `${venue.complex.address.street}, ${pickLocale(venue.complex.address.wardCurrent, locale)}`;

  const phuongCacStatus = getStatusPresentation(status.phuong_cac, locale);
  const papaxotStatus = getStatusPresentation(status.papaxot_garden, locale);

  const mapEmbedUrl = `https://maps.google.com/maps?q=${venue.complex.coordinates.lat},${venue.complex.coordinates.lng}&z=17&output=embed`;

  const phoneRows: Array<{ label: string; display: string; tel: string }> = [
    {
      label: phuongCac.name,
      display: phuongCac.phone.display,
      tel: phuongCac.phone.tel,
    },
    ...(papaxot.phone.branchDisplay && papaxot.phone.branchTel
      ? [
          {
            label: 'Papaxốt Garden 213A',
            display: papaxot.phone.branchDisplay,
            tel: papaxot.phone.branchTel,
          },
        ]
      : []),
    {
      label: copy.visit.hotlineLabel,
      display: papaxot.phone.display,
      tel: papaxot.phone.tel,
    },
  ];

  const ratingEntries = [
    {
      brandName: phuongCac.name,
      rating: phuongCac.rating,
      url: venue.complex.directions.googleMapsPlacePhuongCac,
    },
    {
      brandName: papaxot.name,
      rating: papaxot.rating,
      url: venue.complex.directions.googleMapsPlacePapaxot,
    },
  ];

  async function handleCopyAddress() {
    let success = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullAddress);
        success = true;
      } else {
        success = fallbackCopyText(fullAddress);
      }
    } catch {
      success = fallbackCopyText(fullAddress);
    }

    if (!success) {
      return;
    }

    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, COPY_RESET_MS);
  }

  return (
    <section
      id="chi-duong"
      data-surface="deep"
      aria-labelledby="visit-heading"
      className="surface-deep bg-[var(--surface-deep)] text-[var(--ink-on-deep)] py-16 md:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2
          id="visit-heading"
          className="text-lg sm:text-xl font-medium tracking-[-0.01em] text-[var(--ink-on-deep-muted)]"
        >
          {copy.visit.heading}
        </h2>

        <a
          href={venue.complex.directions.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-display mt-3 block w-fit pb-1 text-[clamp(2.25rem,5.4vw,5rem)] leading-[1.06] tracking-[-0.02em] text-[var(--ink-on-deep)] border-b border-[var(--accent-luminous)]/50 hover:text-[var(--accent-luminous)] hover:border-[var(--accent-luminous)] transition-colors duration-150"
        >
          {venue.complex.address.street}
        </a>

        <div className="mt-10 grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left column: Address, 1-tap actions, dual hours, direct phones, parking & ratings */}
          <div className="lg:col-span-7 space-y-7">
            <div className="space-y-2">
              <p className="text-base sm:text-lg font-medium text-[var(--ink-on-deep)]">
                {pickLocale(venue.complex.address.wardCurrent, locale)}
              </p>
              <p className="text-sm text-[var(--ink-on-deep-muted)]">
                {pickLocale(venue.complex.address.wardLegacyNote, locale)}
              </p>
              <p className="text-xs sm:text-sm text-[var(--ink-on-deep-muted)] tabular">
                {copy.visit.plusCodeLabel}: {venue.complex.address.plusCode}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href={venue.complex.directions.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-tactile btn-primary-deep btn-arrow min-h-[48px]"
              >
                <NavigationIcon size={18} />
                <span>{copy.visit.googleMapsBtn}</span>
                <ArrowUpRightIcon size={16} className="btn-arrow__icon" />
              </a>

              <a
                href={venue.complex.directions.appleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-tactile btn-secondary-deep min-h-[48px]"
              >
                <MapPinIcon size={18} />
                <span>{copy.visit.appleMapsBtn}</span>
              </a>

              <button
                type="button"
                onClick={handleCopyAddress}
                aria-pressed={copied}
                className="btn-tactile btn-secondary-deep min-h-[48px]"
              >
                <span className="copy-swap-stack grid items-center">
                  <span
                    aria-hidden={copied}
                    className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-2 transition-[opacity,filter] duration-150 motion-reduce:transition-none ${
                      copied
                        ? 'opacity-0 blur-[2px] pointer-events-none select-none'
                        : 'opacity-100 blur-0'
                    }`}
                  >
                    <CopyIcon size={17} />
                    <span>{copy.visit.copyAddress}</span>
                  </span>
                  <span
                    aria-hidden={!copied}
                    className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-2 text-[var(--accent-luminous)] transition-[opacity,filter] duration-150 motion-reduce:transition-none ${
                      copied
                        ? 'opacity-100 blur-0'
                        : 'opacity-0 blur-[2px] pointer-events-none select-none'
                    }`}
                  >
                    <CheckIcon size={17} />
                    <span>{copy.visit.copiedAddress}</span>
                  </span>
                </span>
              </button>

              <span role="status" aria-live="polite" className="sr-only">
                {copied ? `${copy.visit.copiedAddress}: ${fullAddress}` : ''}
              </span>
            </div>

            {/* 2-col Fact Block: Hours + Direct Phones */}
            <div className="border-t border-[var(--border-deep-hairline)] pt-6 grid sm:grid-cols-2 gap-6">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-on-deep-muted)]">
                  <ClockIcon size={16} />
                  <span>{copy.visit.hoursHeading}</span>
                </h3>

                <div className="mt-3 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[var(--ink-on-deep)]">
                        {phuongCac.name}
                      </p>
                      <p className="text-sm text-[var(--ink-on-deep-muted)] tabular">
                        {formatHourRange(phuongCac.hours.open, phuongCac.hours.close)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep-raised)] px-2.5 py-1 text-xs font-medium shrink-0 ${phuongCacStatus.textClass}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${phuongCacStatus.dotClass}`}
                      />
                      <span>{phuongCacStatus.label}</span>
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[var(--ink-on-deep)]">
                        {papaxot.name}
                      </p>
                      <p className="text-sm text-[var(--ink-on-deep-muted)] tabular">
                        {formatHourRange(papaxot.hours.open, papaxot.hours.close)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep-raised)] px-2.5 py-1 text-xs font-medium shrink-0 ${papaxotStatus.textClass}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${papaxotStatus.dotClass}`}
                      />
                      <span>{papaxotStatus.label}</span>
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-on-deep-muted)]">
                  <PhoneIcon size={16} />
                  <span>{copy.visit.phoneHeading}</span>
                </h3>

                <ul className="mt-2 space-y-2">
                  {phoneRows.map((row) => (
                    <li key={row.tel}>
                      <a
                        href={`tel:${row.tel}`}
                        className="group flex min-h-[48px] items-center justify-between gap-3 border-b border-[var(--border-deep-hairline)] text-sm text-[var(--ink-on-deep)] hover:text-[var(--accent-luminous)] transition-colors duration-150"
                      >
                        <span className="text-[var(--ink-on-deep-muted)] group-hover:text-[var(--ink-on-deep)] transition-colors duration-150">
                          {row.label}
                        </span>
                        <span className="font-semibold tabular shrink-0">
                          {row.display}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Parking & Verified Public Ratings */}
            <div className="border-t border-[var(--border-deep-hairline)] pt-5 space-y-3">
              <p className="text-sm text-[var(--ink-on-deep-muted)]">
                <span className="font-semibold text-[var(--ink-on-deep)]">
                  {copy.space.parkingLabel}:{' '}
                </span>
                {pickLocale(venue.complex.parking, locale)}
              </p>

              <div className="space-y-1.5 text-sm text-[var(--ink-on-deep-muted)]">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-on-deep-muted)]">
                  <StarIcon size={14} className="text-[var(--accent-luminous)]" />
                  <span>{copy.visit.ratingLabel}</span>
                </span>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  {ratingEntries.map((entry) => (
                    <a
                      key={entry.brandName}
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[48px] items-center gap-1.5 text-[var(--ink-on-deep)] hover:text-[var(--accent-luminous)] transition-colors duration-150 tabular"
                    >
                      <span>{entry.brandName}</span>
                      <span className="font-semibold text-[var(--accent-luminous)]">
                        {formatRatingScore(entry.rating.score)}/5
                      </span>
                      <span className="text-[var(--ink-on-deep-muted)]">
                        · {entry.rating.count} {copy.visit.reviewsUnit}
                      </span>
                      <ArrowUpRightIcon size={14} className="text-[var(--ink-on-deep-muted)]" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right column: 2-tab Entrance Photo vs lazy Google Maps embed */}
          <div className="lg:col-span-5">
            <div
              role="tablist"
              aria-label={locale === 'vi' ? 'Chế độ xem vị trí' : 'Location view'}
              className="mb-4 flex flex-wrap gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeMedia === 'entrance'}
                onClick={() => setActiveMedia('entrance')}
                className={`btn-tactile btn-tactile-compact min-h-[44px] text-sm ${
                  activeMedia === 'entrance'
                    ? 'btn-primary-deep'
                    : 'btn-secondary-deep'
                }`}
              >
                {locale === 'vi' ? 'Mặt tiền 213A' : '213A entrance'}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeMedia === 'map'}
                onClick={() => setActiveMedia('map')}
                className={`btn-tactile btn-tactile-compact min-h-[44px] text-sm ${
                  activeMedia === 'map'
                    ? 'btn-primary-deep'
                    : 'btn-secondary-deep'
                }`}
              >
                {locale === 'vi' ? 'Bản đồ' : 'Map'}
              </button>
            </div>

            {activeMedia === 'entrance' ? (
              <figure>
                <div className="photo-frame aspect-[3/4] border-[var(--border-deep-hairline)] bg-[var(--surface-deep-raised)]">
                  <ResponsiveImage
                    src="/images/papaxot-exterior.jpg"
                    sizes="(min-width: 1024px) 440px, calc(100vw - 2rem)"
                    alt={
                      locale === 'vi'
                        ? 'Mặt tiền cổng 213A Nam Kỳ Khởi Nghĩa dẫn vào khuôn viên Cafe Phượng Các và Papaxốt Garden'
                        : 'Entrance gate at 213A Nam Ky Khoi Nghia leading into Cafe Phượng Các and Papaxốt Garden'
                    }
                    loading="lazy"
                    decoding="async"
                    pictureClassName="block h-full w-full"
                    className="photo-frame__img"
                  />
                </div>
                <figcaption className="mt-3 text-xs sm:text-sm text-[var(--ink-on-deep-muted)]">
                  {locale === 'vi'
                    ? 'Lối vào 213A Nam Kỳ Khởi Nghĩa dùng chung cho cả Phượng Các và Papaxốt Garden.'
                    : 'Shared 213A Nam Ky Khoi Nghia gate leading to both Phượng Các and Papaxốt Garden.'}
                </figcaption>
              </figure>
            ) : (
              <div>
                <div className="aspect-[3/4] sm:aspect-[4/3] lg:aspect-[3/4] w-full overflow-hidden rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep-raised)]">
                  <iframe
                    title={copy.visit.mapTitle}
                    src={mapEmbedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full w-full border-0"
                  />
                </div>
                <a
                  href={venue.complex.directions.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-sm text-[var(--ink-on-deep-muted)] hover:text-[var(--accent-luminous)] underline underline-offset-4 transition-colors duration-150"
                >
                  <span>{copy.visit.mapFallbackLink}</span>
                  <ArrowUpRightIcon size={15} />
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
