import { useRef, useState } from 'react';
import { IMAGE_MANIFEST } from '../generated/imageManifest.ts';
import venueJson from '@data/venue.json';
import { getServiceSummary } from '../lib/venueStatus.ts';
import { getCopy } from '../i18n/copy.ts';
import { formatHourRange } from '../lib/formatters.ts';
import type { Locale, StatusCopy } from '../types/content.ts';
import type {
  BrandLiveStatus,
  ComplexLiveStatus,
  VenueData,
} from '../types/data.ts';
import {
  ArrowRightIcon,
  ChevronRightIcon,
  ClockIcon,
  CloseIcon,
  NavigationIcon,
  PhoneIcon,
} from './Icons.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

const venueData: VenueData = venueJson;

export interface HeroProps {
  locale: Locale;
  status: ComplexLiveStatus | null;
}

function getDotClassName(state: BrandLiveStatus['state']): string {
  if (state === 'open') {
    return 'bg-[var(--accent-luminous)]';
  }
  if (state === 'opening_soon' || state === 'closing_soon') {
    return 'bg-[#E8B84B]';
  }
  return 'bg-[rgba(244,247,242,0.35)]';
}

function getStatusDetail(
  brandStatus: BrandLiveStatus,
  statusCopy: StatusCopy,
): {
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

export function Hero({ locale, status }: HeroProps) {
  const copy = getCopy(locale);
  const kitchens: Array<{
    key: 'phuong_cac' | 'papaxot_garden';
    name: string;
    live: BrandLiveStatus;
  }> = status ? [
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
  ] : [];
  const service = getServiceSummary(status, locale);

  const phuongCacPhone = venueData.brands.phuong_cac.phone;
  const papaxotPhone = venueData.brands.papaxot_garden.phone;
  const papaxotBranchDisplay =
    papaxotPhone.branchDisplay ?? papaxotPhone.display;
  const papaxotBranchTel = papaxotPhone.branchTel ?? papaxotPhone.tel;


  const hours = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const vi = locale === 'vi';
  const scenes = [
    { file: 'papaxot-courtyard', label: vi ? 'Sân Papaxốt' : 'Papaxốt courtyard' },
    { file: 'koi-pond-deck', label: vi ? 'Bên hồ cá Koi' : 'By the koi pond' },
    { file: 'garden-seating', label: vi ? 'Dưới tán cây' : 'Under the trees' },
    { file: 'indoor-ac-room', label: vi ? 'Phòng máy lạnh' : 'Indoor lounge' },
  ];
  const scene = scenes[index];
  const src = `/images/${scene.file}.jpg`;
  const image = IMAGE_MANIFEST[src];
  const step = (delta: number) => setIndex(i => (i + delta + scenes.length) % scenes.length);

  return (
    <>
      <section id="top" data-hero="true" data-surface="deep" aria-labelledby="hero-heading" className="garden-hero">
        <ResponsiveImage
          src={src}
          width={image.width}
          height={image.height}
          sizes="max(100vw, min(104svh, 1387px), 544px)"
          alt={scene.label}
          loading="eager"
          fetchPriority="high"
          pictureClassName="garden-scene"
          className="h-full w-full object-cover"
        />
        <div className="garden-intro">
          <p>Phượng Các &nbsp; / &nbsp; {vi ? 'Sài Gòn' : 'Saigon'}, {venueData.complex.heritageYear}</p>
          <h1 id="hero-heading">
            {vi ? 'Hẹn nhau' : 'Meet me'}<br />
            <em>{vi ? 'trong vườn.' : 'in the garden.'}</em>
          </h1>
          <a id="hero-cta" href="#thuc-don" data-primary-cta="true">
            {copy.hero.primaryCta} <ArrowRightIcon size={21} />
          </a>
        </div>
        <div className="garden-strip">
          <i aria-live="polite">{scene.label}</i>
          <div className="garden-arrows">
            <button type="button" onClick={() => step(-1)} aria-label={vi ? 'Ảnh trước' : 'Previous photo'}>
              <ArrowRightIcon size={21} className="rotate-180" />
            </button>
            <span>0{index+1} / 0{scenes.length}</span>
            <button type="button" onClick={() => step(1)} aria-label={vi ? 'Ảnh sau' : 'Next photo'}>
              <ArrowRightIcon size={21} />
            </button>
          </div>
        </div>
      </section>
      <div className="service-band" data-surface="deep">
        <div className="service-message" data-state={service.state} role="status" aria-atomic="true">
          <strong>{service.title}</strong>
          {service.detail && <span>{service.detail}</span>}
        </div>
        <button type="button" className="garden-hours" aria-haspopup="dialog"
          onClick={() => hours.current?.showModal()}>
          {vi ? 'Xem giờ phục vụ' : 'View opening hours'} <ChevronRightIcon size={18} />
        </button>
        <dialog ref={hours} aria-label={vi ? 'Giờ mở cửa' : 'Opening hours'} className="hours-dialog">
          <button type="button" className="ml-auto grid size-11 place-items-center" onClick={() => hours.current?.close()} aria-label={vi ? 'Đóng' : 'Close'}>
            <CloseIcon size={20} />
          </button>
          <a className="mx-4 flex items-center gap-2 text-sm" href={venueData.complex.directions.googleMapsUrl} target="_blank" rel="noreferrer">
            <NavigationIcon size={16} /> {copy.hero.addressLabel}
          </a>
        <div className="surface-deep mt-3 rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] p-4 text-[var(--ink-on-deep)]">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-deep-hairline)] pb-2.5 text-xs text-[var(--ink-on-deep-muted)]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ClockIcon
                size={14}
                className="text-[var(--accent-luminous)]"
              />
              <span>{copy.status.localClockPrefix}</span>
            </span>
            <span className="tabular font-semibold text-[var(--ink-on-deep)]">
              {status?.hcmTimeLabel ?? '–'}
            </span>
          </div>

          <ul className="mt-3 space-y-2">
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

          {status?.isTuesday ? (
            <div className="mt-3 border-t border-[var(--border-deep-hairline)] pt-2.5 text-xs leading-relaxed">
              <p className="font-semibold text-[var(--accent-luminous)]">
                {copy.status.tuesdayBannerTitle}
              </p>
              <p className="mt-0.5 text-[var(--ink-on-deep-muted)]">
                {copy.status.tuesdayBannerBody}
              </p>
            </div>
          ) : null}

          <div className="mt-3 border-t border-[var(--border-deep-hairline)] pt-3">
            <p className="text-[11px] font-medium tracking-wide text-[var(--ink-on-deep-muted)] uppercase">
              {copy.hero.phoneBarLabel}
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <a
                href={`tel:${phuongCacPhone.tel}`}
                className="btn-tactile btn-secondary-deep min-h-[44px] w-full justify-between px-3 text-xs font-semibold"
              >
                <span className="inline-flex items-center gap-1.5">
                  <PhoneIcon
                    size={14}
                    className="text-[var(--accent-luminous)]"
                  />
                  <span>Phượng Các</span>
                </span>
                <span className="tabular">{phuongCacPhone.display}</span>
              </a>

              <a
                href={`tel:${papaxotBranchTel}`}
                className="btn-tactile btn-secondary-deep min-h-[44px] w-full justify-between px-3 text-xs font-semibold"
              >
                <span className="inline-flex items-center gap-1.5">
                  <PhoneIcon
                    size={14}
                    className="text-[var(--accent-luminous)]"
                  />
                  <span>Papaxốt 213A</span>
                </span>
                <span className="tabular">{papaxotBranchDisplay}</span>
              </a>
            </div>
          </div>
        </div>
        </dialog>
      </div>
    </>
  );
}
