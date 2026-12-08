import venueJson from '@data/venue.json';
import { getCopy } from '../i18n/copy.ts';
import { pickLocale } from '../lib/formatters.ts';
import type { Locale } from '../types/content.ts';
import type { VenueData } from '../types/data.ts';
import { ResponsiveImage } from './ResponsiveImage.tsx';

const venueData: VenueData = venueJson;

export function SpaceSection({ locale }: { locale: Locale }) {
  const copy = getCopy(locale);
  const zones = venueData.complex.zones;

  const gardenZone = zones[0];
  const entryAndKoiZone = zones[1];
  const indoorAcZone = zones[2];
  const papaxotZone = zones[3];

  return (
    <section
      id="khong-gian"
      aria-labelledby="space-heading"
      className="border-t border-[var(--border-hairline)] bg-[var(--bg-ground)] py-14 md:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <h2
              id="space-heading"
              className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.18] tracking-[-0.015em] text-[var(--ink-primary)]"
            >
              {copy.space.heading}
            </h2>
          </div>

          <div className="space-y-3 lg:col-span-6">
            <p className="max-w-[65ch] text-base leading-relaxed text-[var(--ink-secondary)]">
              {pickLocale(venueData.complex.sharedModelNote, locale)}
            </p>
            <p className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              <span className="font-semibold text-[var(--ink-primary)]">
                {copy.space.parkingLabel}:{' '}
              </span>
              {pickLocale(venueData.complex.parking, locale)}
            </p>
          </div>
        </div>

        {/* Row 1: 7/5 asymmetric split (4:3 garden + 3:4 entrance courtyard) */}
        <div className="mt-10 grid grid-cols-1 gap-8 lg:mt-12 lg:grid-cols-12 lg:items-start">
          {gardenZone && (
            <article className="group lg:col-span-7">
              <div className="mb-3.5 max-w-[58ch]">
                <h3 className="text-lg font-semibold text-[var(--ink-primary)]">
                  {pickLocale(gardenZone.title, locale)}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {pickLocale(gardenZone.summary, locale)}
                </p>
              </div>
              <div className="photo-frame aspect-[4/3]">
                <ResponsiveImage
                  src="/images/garden-seating.jpg"
                  sizes="(min-width: 1280px) 630px, (min-width: 1024px) 56vw, calc(100vw - 2rem)"
                  alt={pickLocale(gardenZone.title, locale)}
                  loading="eager"
                  decoding="async"
                  pictureClassName="block h-full w-full"
                  className="photo-frame__img picture-develops"
                />
              </div>
            </article>
          )}

          {entryAndKoiZone && (
            <article className="group lg:col-span-5">
              <div className="mb-3.5 max-w-[48ch]">
                <h3 className="text-lg font-semibold text-[var(--ink-primary)]">
                  {pickLocale(entryAndKoiZone.title, locale)}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {pickLocale(entryAndKoiZone.summary, locale)}
                </p>
              </div>
              <div className="photo-frame aspect-[4/5] lg:aspect-[3/4]">
                <ResponsiveImage
                  src="/images/entrance-courtyard.jpg"
                  sizes="(min-width: 1280px) 440px, (min-width: 1024px) 40vw, calc(100vw - 2rem)"
                  alt={
                    locale === 'vi'
                      ? 'Lối vào 213A Nam Kỳ Khởi Nghĩa dẫn tới sân vườn và hồ cá Koi'
                      : 'Entrance at 213A Nam Ky Khoi Nghia leading toward the garden and koi pond'
                  }
                  loading="lazy"
                  decoding="async"
                  pictureClassName="block h-full w-full"
                  className="photo-frame__img"
                />
              </div>
            </article>
          )}
        </div>

        {/* Row 2: 5/7 inverted rhythm (4:3 indoor AC + 4:3 Papaxốt courtyard) */}
        <div className="mt-10 grid grid-cols-1 gap-8 lg:mt-14 lg:grid-cols-12 lg:items-start">
          {indoorAcZone && (
            <article className="group lg:col-span-5">
              <div className="mb-3.5 max-w-[48ch]">
                <h3 className="text-lg font-semibold text-[var(--ink-primary)]">
                  {pickLocale(indoorAcZone.title, locale)}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {pickLocale(indoorAcZone.summary, locale)}
                </p>
              </div>
              <div className="photo-frame aspect-[4/3]">
                <ResponsiveImage
                  src="/images/indoor-ac-room.jpg"
                  sizes="(min-width: 1280px) 440px, (min-width: 1024px) 40vw, calc(100vw - 2rem)"
                  alt={pickLocale(indoorAcZone.title, locale)}
                  loading="lazy"
                  decoding="async"
                  pictureClassName="block h-full w-full"
                  className="photo-frame__img"
                />
              </div>
            </article>
          )}

          {papaxotZone && (
            <article className="group lg:col-span-7">
              <div className="mb-3.5 max-w-[58ch]">
                <h3 className="text-lg font-semibold text-[var(--ink-primary)]">
                  {pickLocale(papaxotZone.title, locale)}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {pickLocale(papaxotZone.summary, locale)}
                </p>
              </div>
              <div className="photo-frame aspect-[4/3]">
                <ResponsiveImage
                  src="/images/papaxot-courtyard.jpg"
                  sizes="(min-width: 1280px) 630px, (min-width: 1024px) 56vw, calc(100vw - 2rem)"
                  alt={pickLocale(papaxotZone.title, locale)}
                  loading="lazy"
                  decoding="async"
                  pictureClassName="block h-full w-full"
                  className="photo-frame__img"
                />
              </div>
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
