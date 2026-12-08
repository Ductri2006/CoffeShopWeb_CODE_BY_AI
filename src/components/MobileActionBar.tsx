import { useEffect, useRef, useState } from 'react';
import venueJson from '@data/venue.json';
import { getCopy } from '../i18n/copy.ts';
import { pickLocale } from '../lib/formatters.ts';
import type { Locale } from '../types/content.ts';
import type { VenueData } from '../types/data.ts';
import { CheckIcon, CopyIcon, NavigationIcon, PhoneIcon } from './Icons.tsx';

const venueData: VenueData = venueJson;

export function MobileActionBar({ locale }: { locale: Locale }) {
  const copy = getCopy(locale);
  const [isHidden, setIsHidden] = useState(false);
  const [callSheetOpen, setCallSheetOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const copyTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const heroCta = document.getElementById('hero-cta');
    const visitSection = document.getElementById('chi-duong');
    const targets = [heroCta, visitSection].filter(
      (el): el is HTMLElement => el !== null,
    );

    if (targets.length === 0 || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const intersectingIds = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const targetId = entry.target.id;
          if (!targetId) {
            continue;
          }
          if (entry.isIntersecting) {
            intersectingIds.add(targetId);
          } else {
            intersectingIds.delete(targetId);
          }
        }
        const nextHidden = intersectingIds.size > 0;
        setIsHidden(nextHidden);
        if (nextHidden) {
          setCallSheetOpen(false);
        }
      },
      { threshold: 0.05 },
    );

    for (const target of targets) {
      observer.observe(target);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!callSheetOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCallSheetOpen(false);
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setCallSheetOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [callSheetOpen]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const fullAddress = `${venueData.complex.address.street}, ${pickLocale(
    venueData.complex.address.wardCurrent,
    locale,
  )}`;

  const handleCopyAddress = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullAddress);
      } else {
        const helper = document.createElement('textarea');
        helper.value = fullAddress;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      setCopied(true);
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setCopied(false);
    }
  };

  const phuongCacPhone = venueData.brands.phuong_cac.phone;
  const papaxotPhone = venueData.brands.papaxot_garden.phone;
  const papaxotBranchDisplay = papaxotPhone.branchDisplay ?? papaxotPhone.display;
  const papaxotBranchTel = papaxotPhone.branchTel ?? papaxotPhone.tel;

  return (
    <div
      ref={containerRef}
      aria-hidden={isHidden}
      className={`surface-deep fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] text-[var(--ink-on-deep)] transition-transform duration-[240ms] ease-[var(--ease-drawer,cubic-bezier(0.22,1,0.36,1))] motion-reduce:transition-none md:hidden ${
        isHidden
          ? 'pointer-events-none translate-y-full'
          : 'pointer-events-auto translate-y-0'
      }`}
    >
      <div
        id="mobile-call-sheet"
        role="dialog"
        aria-label={copy.visit.phoneHeading}
        aria-hidden={!callSheetOpen}
        className={`absolute right-4 bottom-full mb-2.5 w-[min(320px,calc(100vw-2rem))] origin-bottom-right rounded-[3px] border border-[var(--border-deep-control)] bg-[var(--surface-deep-raised)] p-2.5 text-[var(--ink-on-deep)] shadow-[0_12px_28px_rgba(10,33,30,0.36)] transition-[opacity,transform] duration-[200ms] ease-[var(--ease-drawer,cubic-bezier(0.22,1,0.36,1))] motion-reduce:transition-none ${
          callSheetOpen && !isHidden
            ? 'pointer-events-auto scale-100 opacity-100'
            : 'pointer-events-none scale-95 opacity-0'
        }`}
      >
        <div className="space-y-1.5">
          <a
            href={`tel:${phuongCacPhone.tel}`}
            tabIndex={callSheetOpen && !isHidden ? 0 : -1}
            className="flex min-h-[44px] touch-manipulation items-center justify-between gap-3 rounded-[3px] px-3 py-2 text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-tactile)] hover:bg-[var(--surface-deep)] active:scale-[0.98]"
          >
            <span className="font-medium text-[var(--ink-on-deep)]">
              Phượng Các
            </span>
            <span className="tabular font-semibold text-[var(--accent-luminous)]">
              {phuongCacPhone.display}
            </span>
          </a>

          <a
            href={`tel:${papaxotBranchTel}`}
            tabIndex={callSheetOpen && !isHidden ? 0 : -1}
            className="flex min-h-[44px] touch-manipulation items-center justify-between gap-3 rounded-[3px] px-3 py-2 text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-tactile)] hover:bg-[var(--surface-deep)] active:scale-[0.98]"
          >
            <span className="font-medium text-[var(--ink-on-deep)]">
              Papaxốt 213A
            </span>
            <span className="tabular font-semibold text-[var(--accent-luminous)]">
              {papaxotBranchDisplay}
            </span>
          </a>

          <button
            type="button"
            tabIndex={callSheetOpen && !isHidden ? 0 : -1}
            onClick={handleCopyAddress}
            className="btn-tactile btn-tactile-compact flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] px-3 py-2 text-left text-xs font-semibold text-[var(--ink-on-deep)] hover:border-[var(--border-deep-control)]"
          >
            <span>
              {copied ? copy.visit.copiedAddress : copy.visit.copyAddress}
            </span>
            {copied ? (
              <CheckIcon size={16} className="shrink-0 text-[var(--accent-luminous)]" />
            ) : (
              <CopyIcon size={16} className="shrink-0 text-[var(--ink-on-deep-muted)]" />
            )}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <a
          href={venueData.complex.directions.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={isHidden ? -1 : undefined}
          className="btn-tactile btn-primary-deep min-h-[48px] flex-1 text-sm"
        >
          <NavigationIcon size={16} />
          <span>{copy.nav.openMaps}</span>
        </a>

        <button
          type="button"
          tabIndex={isHidden ? -1 : undefined}
          onClick={() => setCallSheetOpen((prev) => !prev)}
          aria-expanded={callSheetOpen}
          aria-controls="mobile-call-sheet"
          className="btn-tactile btn-secondary-deep min-h-[48px] min-w-[120px] text-sm"
        >
          <PhoneIcon size={16} />
          <span>{locale === 'vi' ? 'Gọi quán' : 'Call'}</span>
        </button>
      </div>
    </div>
  );
}
