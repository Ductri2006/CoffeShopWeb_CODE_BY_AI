import { getCopy } from '../i18n/copy.ts';
import type { FulfillmentMode } from '../types/commerce.ts';
import type { Locale } from '../types/content.ts';
import {
  ArrowRightIcon,
  CheckIcon,
  DeliveryBikeIcon,
  TakeawayBagIcon,
  UtensilsIcon,
} from './Icons.tsx';

export interface ServiceModeSectionProps {
  locale: Locale;
  fulfillmentMode: FulfillmentMode;
  onSelectMode: (mode: FulfillmentMode) => void;
  onJumpToMenu: () => void;
}

const MODE_ORDER: readonly FulfillmentMode[] = [
  'dine_in',
  'takeaway',
  'delivery',
];

function ModeIcon({
  mode,
  selected,
}: {
  mode: FulfillmentMode;
  selected: boolean;
}) {
  const iconClass = selected
    ? 'text-[var(--accent-luminous)]'
    : 'text-[var(--ink-primary)]';

  switch (mode) {
    case 'dine_in':
      return <UtensilsIcon size={20} className={iconClass} />;
    case 'takeaway':
      return <TakeawayBagIcon size={20} className={iconClass} />;
    case 'delivery':
      return <DeliveryBikeIcon size={20} className={iconClass} />;
  }
}

export function ServiceModeSection({
  locale,
  fulfillmentMode,
  onSelectMode,
  onJumpToMenu,
}: ServiceModeSectionProps) {
  const copy = getCopy(locale);

  return (
    <section
      id="hinh-thuc"
      aria-labelledby="service-modes-heading"
      className="border-t border-[var(--border-hairline)] bg-[var(--bg-ground)] py-12 md:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[var(--ink-secondary)] uppercase">
              {copy.serviceModes.eyebrow}
            </p>
            <h2
              id="service-modes-heading"
              className="mt-2 font-display text-[clamp(1.65rem,2.8vw,2.25rem)] font-semibold leading-[1.2] tracking-[-0.015em] text-[var(--ink-primary)]"
            >
              {copy.serviceModes.heading}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
              {copy.serviceModes.subheading}
            </p>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onJumpToMenu}
              className="btn-tactile btn-secondary-light btn-arrow min-h-[44px] w-full text-sm sm:w-auto"
            >
              <span>{copy.hero.primaryCta}</span>
              <ArrowRightIcon size={16} className="btn-arrow__icon" />
            </button>
          </div>
        </div>

        <div
          role="group"
          aria-label={copy.serviceModes.heading}
          className="mt-7 grid grid-cols-1 divide-y divide-[var(--border-hairline)] overflow-hidden rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] sm:grid-cols-3 sm:divide-x sm:divide-y-0"
        >
          {MODE_ORDER.map((modeId) => {
            const mode = copy.serviceModes.modes[modeId];
            const isSelected = fulfillmentMode === modeId;

            return (
              <button
                key={modeId}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectMode(modeId)}
                className={`group flex min-h-[44px] w-full flex-col justify-between gap-4 p-5 text-left transition-colors duration-150 sm:p-6 ${
                  isSelected
                    ? 'bg-[var(--surface-deep)] text-[var(--ink-on-deep)]'
                    : 'bg-[var(--bg-sage-soft)] text-[var(--ink-primary)] hover:bg-[var(--bg-sage-mid)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-[3px] border ${
                        isSelected
                          ? 'border-[var(--border-deep-hairline)] bg-[var(--surface-deep-raised)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-ground)]'
                      }`}
                    >
                      <ModeIcon mode={modeId} selected={isSelected} />
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-[2px] px-2 py-0.5 text-[11px] font-semibold ${
                        isSelected
                          ? 'bg-[var(--accent-luminous)] text-[var(--ink-primary)]'
                          : 'border border-[var(--border-hairline)] bg-[var(--bg-ground)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {isSelected ? <CheckIcon size={12} /> : null}
                      <span>{mode.badge}</span>
                    </span>
                  </div>

                  <h3
                    className={`mt-4 text-base font-semibold sm:text-lg ${
                      isSelected
                        ? 'text-[var(--ink-on-deep)]'
                        : 'text-[var(--ink-primary)]'
                    }`}
                  >
                    {mode.title}
                  </h3>

                  <p
                    className={`mt-1.5 text-sm leading-relaxed ${
                      isSelected
                        ? 'text-[var(--ink-on-deep-muted)]'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    {mode.summary}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
