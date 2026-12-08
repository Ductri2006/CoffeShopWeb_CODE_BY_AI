import venueJson from '@data/venue.json';
import { getCopy } from '../i18n/copy.ts';
import { formatHourRange } from '../lib/formatters.ts';
import type { Locale, StatusCopy } from '../types/content.ts';
import type { BrandLiveStatus, ComplexLiveStatus, VenueData } from '../types/data.ts';
import { ArrowRightIcon, ClockIcon, MapPinIcon, NavigationIcon } from './Icons.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

const venueData: VenueData = venueJson;

function getDotClassName(state: BrandLiveStatus['state']): string {
  if (state === 'open') {
    return 'bg-[var(--accent-luminous)]';
  }
  if (state === 'opening_soon' || state === 'closing_soon') {
    return 'bg-[#E8B84B]';
  }
  return 'bg-[rgba(244,247,242,0.35)]';
}

function getStatusDetail(brandStatus: BrandLiveStatus, statusCopy: StatusCopy): {
  label: string;
  detail: string;
} {
  switch (brandStatus.state) {
    case 'open':
      return {
        label: statusCopy.open,
        detail: formatHourRange(brandStatus.open, brandStatus.close),
      };
    case 'opening_soon':
      return {
        label: statusCopy.openingSoon,
        detail: `${statusCopy.opensAtPrefix} ${brandStatus.open} (${brandStatus.minutesUntilChange} ${statusCopy.minutesUnit})`,
      };
    case 'closing_soon':
      return {
        label: statusCopy.closingSoon,
        detail: `${statusCopy.closesInPrefix} ${brandStatus.minutesUntilChange} ${statusCopy.minutesUnit}`,
      };
    case 'closed':
      return {
        label: statusCopy.closed,
        detail: `${statusCopy.opensAtPrefix} ${brandStatus.open}`,
      };
  }
}

export function Hero({
  locale,
  status,
}: {
  locale: Locale;
  status: ComplexLiveStatus;
}) {
  const copy = getCopy(locale);
  const kitchens: Array<{
    key: 'phuong_cac' | 'papaxot_garden';
    name: string;
    live: BrandLiveStatus;
  }> = [
    {
      key: 'phuong_cac',
      name: "Phượng Các & FOOD '54",
      live: status.phuong_cac,
    },
    {
      key: 'papaxot_garden',
      name: 'Papaxốt Garden',
      live: status.papaxot_garden,
    },
  ];

  return (
    <section
      id="top"
      data-hero="true"
      aria-labelledby="hero-heading"
      className="bg-[var(--bg-ground)]"
    >
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 md:py-12 lg:py-14">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="lg:col-span-5">
            <h1
              id="hero-heading"
              className="hero-enter font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold text-[var(--ink-primary)]"
            >
              {copy.hero.headline}
            </h1>

            <p className="mt-4 inline-flex items-center gap-2 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] px-3 py-1.5 text-[13px] font-medium text-[var(--ink-primary)]">
              <MapPinIcon size={15} className="shrink-0 text-[var(--ink-secondary)]" />
              <span>{copy.hero.addressLabel}</span>
            </p>

            <p className="mt-4 max-w-[65ch] text-base leading-relaxed text-[var(--ink-secondary)] sm:text-[17px]">
              {copy.hero.lead}
            </p>

            <div className="surface-deep mt-6 rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] p-4 text-[var(--ink-on-deep)]">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-deep-hairline)] pb-2.5 text-xs text-[var(--ink-on-deep-muted)]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ClockIcon size={14} className="text-[var(--accent-luminous)]" />
                  <span>{copy.status.localClockPrefix}</span>
                </span>
                <span className="tabular font-semibold text-[var(--ink-on-deep)]">
                  {status.hcmTimeLabel}
                </span>
              </div>

              <ul className="mt-3 space-y-2.5">
                {kitchens.map((kitchen) => {
                  const info = getStatusDetail(kitchen.live, copy.status);
                  const hoursRange = formatHourRange(
                    kitchen.live.open,
                    kitchen.live.close,
                  );

                  return (
                    <li
                      key={kitchen.key}
                      className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm"
                    >
                      <span className="inline-flex items-center gap-2 font-semibold text-[var(--ink-on-deep)]">
                        <span
                          aria-hidden="true"
                          className={`inline-block h-2 w-2 shrink-0 rounded-full ${getDotClassName(
                            kitchen.live.state,
                          )}`}
                        />
                        <span>{kitchen.name}</span>
                      </span>

                      <span className="tabular text-xs text-[var(--ink-on-deep-muted)]">
                        <span
                          className={
                            kitchen.live.state === 'open'
                              ? 'font-semibold text-[var(--accent-luminous)]'
                              : kitchen.live.state === 'closed'
                                ? 'font-medium text-[var(--ink-on-deep-muted)]'
                                : 'font-semibold text-[#E8B84B]'
                          }
                        >
                          {info.label}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>
                          {kitchen.live.state === 'open' ||
                          kitchen.live.state === 'closed'
                            ? hoursRange
                            : `${hoursRange} · ${info.detail}`}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>

              {status.isTuesday && (
                <div className="mt-3 border-t border-[var(--border-deep-hairline)] pt-3 text-xs leading-relaxed">
                  <p className="font-semibold text-[var(--accent-luminous)]">
                    {copy.status.tuesdayBannerTitle}
                  </p>
                  <p className="mt-0.5 text-[var(--ink-on-deep-muted)]">
                    {copy.status.tuesdayBannerBody}
                  </p>
                </div>
              )}
            </div>

            <div id="hero-cta" className="mt-6 flex flex-wrap gap-3">
              <a
                href={venueData.complex.directions.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-primary-cta="true"
                className="btn-tactile btn-primary-light btn-arrow text-sm"
              >
                <NavigationIcon size={16} />
                <span>{copy.hero.secondaryCta}</span>
                <ArrowRightIcon size={16} className="btn-arrow__icon" />
              </a>

              <a
                href="#thuc-don"
                className="btn-tactile btn-secondary-light btn-arrow text-sm"
              >
                <span>{copy.hero.primaryCta}</span>
                <ArrowRightIcon size={16} className="btn-arrow__icon" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="photo-frame hero-photo-settle aspect-[4/3]">
              <ResponsiveImage
                src="/images/koi-pond-deck.jpg"
                sizes="(min-width: 1280px) 640px, (min-width: 1024px) 55vw, calc(100vw - 2rem)"
                alt={copy.hero.photoAlt}
                loading="eager"
                fetchPriority="high"
                decoding="sync"
                pictureClassName="block h-full w-full"
                className="photo-frame__img"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
