import { getCopy } from '../i18n/copy.ts';
import type { FulfillmentMode } from '../types/commerce.ts';
import type { Locale } from '../types/content.ts';
import {
  ArrowRightIcon,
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

  const active = copy.serviceModes.modes[fulfillmentMode];
  return (
    <section id="hinh-thuc" aria-labelledby="service-modes-heading">
      <div>
        <h2 id="service-modes-heading">{copy.serviceModes.heading}</h2>
        <p aria-live="polite">{active.summary}</p>
      </div>
      <div>
        <div className="mode-options" role="group" aria-label={copy.serviceModes.eyebrow}>
          {MODE_ORDER.map(mode => (
            <button type="button" key={mode} aria-pressed={mode === fulfillmentMode} onClick={() => onSelectMode(mode)}>
              <ModeIcon mode={mode} selected={mode === fulfillmentMode} />
              {copy.serviceModes.modes[mode].title}
            </button>
          ))}
        </div>
        <button className="mt-3 inline-flex min-h-11 items-center gap-3" type="button" onClick={onJumpToMenu}>
          {copy.hero.primaryCta} <ArrowRightIcon size={18} />
        </button>
      </div>
    </section>
  );
}
