import { zoneKeys } from '../lib/bookingZones.ts';
import { useState } from 'react';
import type { BookingZone } from '../types/commerce.ts';
import venueJson from '@data/venue.json';
import { getCopy } from '../i18n/copy.ts';
import { pickLocale } from '../lib/formatters.ts';
import type { Locale } from '../types/content.ts';
import type { VenueData } from '../types/data.ts';
import { ArrowRightIcon } from './Icons.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

const venueData: VenueData = venueJson;

interface SpaceSectionProps {
  locale: Locale;
  onChoose: (zone: BookingZone) => void;
}

export function SpaceSection({ locale, onChoose }: SpaceSectionProps) {
  const copy = getCopy(locale);
  const { zones, heritageYear, parking, sharedModelNote } = venueData.complex;
  const [selected, setSelected] = useState(0);
  const zone = zones[selected];
  const vi = locale === 'vi';
  return (
    <section id="khong-gian" aria-labelledby="space-heading" data-surface="deep" className="tour">
      <div className="tour-photo">
        <ResponsiveImage src={zone.image} alt={pickLocale(zone.title, locale)} sizes="(min-width: 1024px) max(55vw, 1060px), 100vw"
          loading="lazy" pictureClassName="block h-full" className="h-full w-full object-cover" />
        <span>0{selected + 1} / 0{zones.length}</span>
      </div>
      <div className="tour-copy">
        <p className="tour-kicker">Phượng Các &nbsp; / &nbsp; {vi ? 'Từ' : 'Since'} {heritageYear}</p>
        <h2 id="space-heading">{vi ? 'Một vòng ' : 'Around the '}<em>{vi ? 'khu vườn' : 'garden'}</em></h2>
        <div className="tour-list" role="group" aria-label={copy.nav.space}>
          {zones.map((item, i) => (
            <button key={item.id} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)}>
              <span>0{i+1}</span>{copy.bookingForm.zones[zoneKeys[item.id]].label}
              <ArrowRightIcon size={19} />
            </button>
          ))}
        </div>
        <p aria-live="polite">{pickLocale(zone.summary, locale)}</p>
        <a href="#dat-ban" className="btn-tactile btn-primary-deep" onClick={() => onChoose(zoneKeys[zone.id])}>
          {vi ? 'Đặt bàn ở đây' : 'Request this area'} <ArrowRightIcon size={18} />
        </a>
        <details>
          <summary>{vi ? 'Gọi món và gửi xe' : 'Ordering and parking'}</summary>
          <p>{pickLocale(sharedModelNote, locale)}</p>
          <p>{pickLocale(parking, locale)}</p>
        </details>
      </div>
    </section>
  );
}
