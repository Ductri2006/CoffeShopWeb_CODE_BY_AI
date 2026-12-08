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
  const [callSheetOpen, setCallSheetOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLElement>(null);
  const callButtonRef = useRef<HTMLButtonElement>(null);
  const copyTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (!callSheetOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCallSheetOpen(false);
        callButtonRef.current?.focus();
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
    <aside
      ref={containerRef}
      aria-label={
        locale === 'vi'
          ? 'Chỉ đường và gọi điện nhanh'
          : 'Quick directions and phone contacts'
      }
      className="surface-deep md:hidden border-y border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] text-[var(--ink-on-deep)] py-4"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <a
            href={venueData.complex.directions.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-tactile btn-primary-deep min-h-[48px] flex-1 text-sm"
          >
            <NavigationIcon size={16} />
            <span>{copy.nav.openMaps}</span>
          </a>

          <button
            ref={callButtonRef}
            type="button"
            onClick={() => setCallSheetOpen((prev) => !prev)}
            aria-expanded={callSheetOpen}
            aria-controls="mobile-call-sheet"
            className="btn-tactile btn-secondary-deep min-h-[48px] min-w-[120px] text-sm"
          >
            <PhoneIcon size={16} />
            <span>{locale === 'vi' ? 'Gọi quán' : 'Call'}</span>
          </button>
        </div>

        {callSheetOpen ? (
          <div
            id="mobile-call-sheet"
            role="region"
            aria-label={copy.visit.phoneHeading}
            className="mt-3 rounded-[3px] border border-[var(--border-deep-control)] bg-[var(--surface-deep-raised)] p-3 text-[var(--ink-on-deep)]"
          >
            <div className="space-y-2">
              <a
                href={`tel:${phuongCacPhone.tel}`}
                className="btn-tactile flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] px-3 py-2 text-sm text-[var(--ink-on-deep)] hover:border-[var(--border-deep-control)]"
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
                className="btn-tactile flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] px-3 py-2 text-sm text-[var(--ink-on-deep)] hover:border-[var(--border-deep-control)]"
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
                onClick={handleCopyAddress}
                aria-pressed={copied}
                className="btn-tactile flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] px-3 py-2 text-left text-xs font-semibold text-[var(--ink-on-deep)] hover:border-[var(--border-deep-control)]"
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
        ) : null}

        <span role="status" aria-live="polite" className="sr-only">
          {copied ? `${copy.visit.copiedAddress}: ${fullAddress}` : ''}
        </span>
      </div>
    </aside>
  );
}
