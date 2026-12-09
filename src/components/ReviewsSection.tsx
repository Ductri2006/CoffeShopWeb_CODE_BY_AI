import { getCopy } from '../i18n/copy.ts';
import { formatRatingScore, pickLocale } from '../lib/formatters.ts';
import type { Locale } from '../types/content.ts';
import type { VenueData } from '../types/data.ts';
import { ArrowUpRightIcon, StarIcon } from './Icons.tsx';

export interface ReviewsSectionProps {
  locale: Locale;
  venue: VenueData;
}

export function ReviewsSection({ locale, venue }: ReviewsSectionProps) {
  const copy = getCopy(locale);
  const phuongCac = venue.brands.phuong_cac;
  const papaxot = venue.brands.papaxot_garden;

  const cards = [
    {
      key: 'phuong_cac',
      title: copy.reviews.phuongCacTitle,
      subtitle: pickLocale(phuongCac.subtitle, locale),
      rating: phuongCac.rating,
      mapsUrl: venue.complex.directions.googleMapsPlacePhuongCac,
      secondaryLink: phuongCac.socials.foody
        ? { label: copy.reviews.foodyLabel, href: phuongCac.socials.foody }
        : null,
    },
    {
      key: 'papaxot_garden',
      title: copy.reviews.papaxotTitle,
      subtitle: pickLocale(papaxot.subtitle, locale),
      rating: papaxot.rating,
      mapsUrl: venue.complex.directions.googleMapsPlacePapaxot,
      secondaryLink: papaxot.socials.grabDineOut
        ? {
            label: copy.reviews.grabDineOutLabel,
            href: papaxot.socials.grabDineOut,
          }
        : null,
    },
  ];

  return (
    <section
      id="danh-gia"
      aria-labelledby="reviews-heading"
      className="border-t border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] py-14 md:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
              {copy.reviews.eyebrow}
            </p>
            <h2
              id="reviews-heading"
              className="mt-2 font-display text-[clamp(1.65rem,2.8vw,2.25rem)] font-semibold leading-[1.18] tracking-[-0.015em] text-[var(--ink-primary)]"
            >
              {copy.reviews.heading}
            </h2>
          </div>

          <div className="lg:col-span-5">
            <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
              {copy.reviews.subheading}
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {cards.map((card) => (
            <article
              key={card.key}
              className="flex flex-col justify-between rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] p-6 sm:p-7"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
                  <div>
                    <h3 className="text-lg font-semibold text-[var(--ink-primary)]">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                      {card.subtitle}
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-2 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] px-3 py-1.5">
                    <StarIcon
                      size={18}
                      className="shrink-0 text-[var(--ink-primary)]"
                    />
                    <span className="tabular text-base font-semibold text-[var(--ink-primary)]">
                      {formatRatingScore(card.rating.score)}/5
                    </span>
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-[0.05em] text-[var(--ink-secondary)]">
                      {card.rating.source}
                    </dt>
                    <dd className="mt-1 tabular text-base font-semibold text-[var(--ink-primary)]">
                      {formatRatingScore(card.rating.score)}/5 · {card.rating.count}{' '}
                      {copy.reviews.reviewsUnit}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-medium uppercase tracking-[0.05em] text-[var(--ink-secondary)]">
                      {copy.reviews.capturedAtLabel}
                    </dt>
                    <dd className="mt-1 tabular text-base font-medium text-[var(--ink-primary)]">
                      {card.rating.capturedAt}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6 flex flex-wrap gap-3 border-t border-[var(--border-hairline)] pt-5">
                <a
                  href={card.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-tactile btn-secondary-light min-h-[44px] text-sm"
                >
                  <span>{copy.reviews.viewOnMapsLabel}</span>
                  <ArrowUpRightIcon size={15} />
                </a>

                {card.secondaryLink && (
                  <a
                    href={card.secondaryLink.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-tactile btn-secondary-light min-h-[44px] text-sm"
                  >
                    <span>{card.secondaryLink.label}</span>
                    <ArrowUpRightIcon size={15} />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>

        <p className="mt-5 text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
          {copy.reviews.sourceNote}
        </p>
      </div>
    </section>
  );
}
