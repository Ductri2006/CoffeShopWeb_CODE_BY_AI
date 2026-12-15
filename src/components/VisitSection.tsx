import { zoneKeys } from '../lib/bookingZones.ts';
import type { BookingZone } from '../types/commerce.ts';
import { useEffect, useRef, useState } from 'react';
import { getCopy } from '../i18n/copy.ts';
import {
  formatHourRange,
  pickLocale,
} from '../lib/formatters.ts';
import type { Locale } from '../types/content.ts';
import type {
  BrandLiveStatus,
  BrandOpenState,
  ComplexLiveStatus,
  VenueData,
} from '../types/data.ts';
import { BookingForm } from './BookingForm.tsx';
import {
  ArrowUpRightIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  MapPinIcon,
  NavigationIcon,
  PhoneIcon,
} from './Icons.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

export interface VisitSectionProps {
  zoneRequest?: { zone: BookingZone };
  locale: Locale;
  status: ComplexLiveStatus | null;
  venue: VenueData;
}

type VisitMediaTab = 'entrance' | 'map';

const COPY_RESET_MS = 1800;

function getStatusPresentation(
  brandStatus: BrandLiveStatus | undefined,
  locale: Locale,
): { label: string; dotClass: string; textClass: string } {
  const copy = getCopy(locale);
  if (!brandStatus) return { label: '…', dotClass: 'bg-transparent', textClass: '' };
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

  if (
    brandStatus.state === 'opening_soon' ||
    brandStatus.state === 'closing_soon'
  ) {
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

export function VisitSection({ locale, status, venue, zoneRequest }: VisitSectionProps) {
  const copy = getCopy(locale);
  const [zone, setZone] = useState<BookingZone>('garden_courtyard');
  const area = venue.complex.zones.find(item => zoneKeys[item.id] === zone) ?? venue.complex.zones[0];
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

  const phuongCacStatus = getStatusPresentation(status?.phuong_cac, locale);
  const papaxotStatus = getStatusPresentation(status?.papaxot_garden, locale);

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
            label: copy.visit.branchPhoneLabel,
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
      id="visit"
      data-surface="deep"
      aria-labelledby="visit-heading"
      className="surface-deep bg-[var(--surface-deep)] py-16 text-[var(--ink-on-deep)] md:py-24"
    >
      <div className="visit-layout">
        <div id="dat-ban" className="reservation">
          <ResponsiveImage src={area.image} alt={pickLocale(area.title, locale)}
            sizes="(min-width: 1024px) 42vw, 100vw" loading="lazy" pictureClassName="reserve-photo" className="h-full w-full object-cover" />
          <BookingForm locale={locale} venue={venue} zoneRequest={zoneRequest} zoneOrBrand={zone} setZoneOrBrand={setZone} />
        </div>
        <div id="chi-duong">
          <div className="border-b border-[var(--border-deep-hairline)] pb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent-luminous)]">
              {copy.visit.eyebrow}
            </p>
            <h2
              id="visit-heading"
              className="mt-2 font-display text-[clamp(1.75rem,3.6vw,3rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-[var(--ink-on-deep)]"
            >
              {copy.visit.heading}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-7 lg:col-span-6">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-on-deep-muted)]">
                  {copy.visit.addressHeading}
                </p>
                <a
                  href={venue.complex.directions.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-display inline-flex min-h-[44px] max-w-full items-center break-words border-b border-[var(--accent-luminous)]/50 pb-1 text-[clamp(1.65rem,3vw,2.45rem)] leading-[1.15] tracking-[-0.015em] text-[var(--ink-on-deep)] transition-colors duration-150 hover:border-[var(--accent-luminous)] hover:text-[var(--accent-luminous)]"
                >
                  {venue.complex.address.street}
                </a>
                <p className="text-base font-medium text-[var(--ink-on-deep)]">
                  {pickLocale(venue.complex.address.wardCurrent, locale)}
                </p>
                <p className="text-sm text-[var(--ink-on-deep-muted)]">
                  {pickLocale(venue.complex.address.wardLegacyNote, locale)}
                </p>
                <p className="tabular text-xs text-[var(--ink-on-deep-muted)] sm:text-sm">
                  {copy.visit.plusCodeLabel}: {venue.complex.address.plusCode}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <a
                  href={venue.complex.directions.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-tactile btn-primary-deep btn-arrow min-h-[48px] text-sm"
                >
                  <NavigationIcon size={18} />
                  <span>{copy.visit.googleMapsBtn}</span>
                  <ArrowUpRightIcon size={16} className="btn-arrow__icon" />
                </a>

                <a
                  href={venue.complex.directions.appleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-tactile btn-secondary-deep min-h-[48px] text-sm"
                >
                  <MapPinIcon size={18} />
                  <span>{copy.visit.appleMapsBtn}</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyAddress}
                  aria-pressed={copied}
                  className="btn-tactile btn-secondary-deep min-h-[48px] text-sm"
                >
                  <span className="copy-swap-stack grid items-center">
                    <span
                      aria-hidden={copied}
                      className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-2 transition-[opacity,filter] duration-150 motion-reduce:transition-none ${
                        copied
                          ? 'pointer-events-none select-none opacity-0 blur-[2px]'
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
                          : 'pointer-events-none select-none opacity-0 blur-[2px]'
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

              {/* Hours + Direct Phones */}
              <div className="grid gap-6 border-t border-[var(--border-deep-hairline)] pt-6 sm:grid-cols-2">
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
                        <p className="tabular text-sm text-[var(--ink-on-deep-muted)]">
                          {formatHourRange(
                            phuongCac.hours.open,
                            phuongCac.hours.close,
                          )}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep-raised)] px-2.5 py-1 text-xs font-medium ${phuongCacStatus.textClass}`}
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
                        <p className="tabular text-sm text-[var(--ink-on-deep-muted)]">
                          {formatHourRange(papaxot.hours.open, papaxot.hours.close)}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep-raised)] px-2.5 py-1 text-xs font-medium ${papaxotStatus.textClass}`}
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

                  <ul className="mt-2 space-y-1.5">
                    {phoneRows.map((row) => (
                      <li key={row.tel}>
                        <a
                          href={`tel:${row.tel}`}
                          className="group flex min-h-[48px] items-center justify-between gap-3 border-b border-[var(--border-deep-hairline)] text-sm text-[var(--ink-on-deep)] transition-colors duration-150 hover:text-[var(--accent-luminous)]"
                        >
                          <span className="text-[var(--ink-on-deep-muted)] transition-colors duration-150 group-hover:text-[var(--ink-on-deep)]">
                            {row.label}
                          </span>
                          <span className="tabular shrink-0 font-semibold">
                            {row.display}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="border-t border-[var(--border-deep-hairline)] pt-5">
                <p className="text-sm leading-relaxed text-[var(--ink-on-deep-muted)]">
                  <span className="font-semibold text-[var(--ink-on-deep)]">
                    {copy.space.parkingLabel}:{' '}
                  </span>
                  {pickLocale(venue.complex.parking, locale)}
                </p>
              </div>

            </div>
            <div className="visit-media lg:col-span-6">
              {/* Interactive toggle between papaxot-exterior photo & Google Maps iframe embed */}
              <div>
                <div
                  role="tablist"
                  aria-label={
                    locale === 'vi' ? 'Chế độ xem vị trí' : 'Location view'
                  }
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
                    <div className="photo-frame aspect-[4/3] border-[var(--border-deep-hairline)] bg-[var(--surface-deep-raised)]">
                      <ResponsiveImage
                        src="/images/entrance-courtyard.jpg"
                        width={1600}
                        height={2133}
                        sizes="(min-width: 1024px) 540px, calc(100vw - 2rem)"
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
                    <figcaption className="mt-2.5 text-xs text-[var(--ink-on-deep-muted)] sm:text-sm">
                      {locale === 'vi'
                        ? 'Lối vào 213A Nam Kỳ Khởi Nghĩa dùng chung cho cả Phượng Các và Papaxốt Garden.'
                        : 'Shared 213A Nam Ky Khoi Nghia gate leading to both Phượng Các and Papaxốt Garden.'}
                    </figcaption>
                  </figure>
                ) : (
                  <div>
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep-raised)]">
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
                      className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-sm text-[var(--ink-on-deep-muted)] underline underline-offset-4 transition-colors duration-150 hover:text-[var(--accent-luminous)]"
                    >
                      <span>{copy.visit.mapFallbackLink}</span>
                      <ArrowUpRightIcon size={15} />
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
