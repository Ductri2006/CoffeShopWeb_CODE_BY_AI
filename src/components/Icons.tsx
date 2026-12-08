import type { SVGProps } from 'react';

export interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

function createIconProps(size = 18, props: IconProps): SVGProps<SVGSVGElement> {
  const { size: _ignored, ...rest } = props;
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    ...rest,
  };
}

export function MapPinIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <path d="M12 21s-6-5.35-6-10.5a6 6 0 1 1 12 0C18 15.65 12 21 12 21Z" />
      <circle cx="12" cy="10.5" r="2.25" />
    </svg>
  );
}

export function NavigationIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <polygon points="3 11 22 2 13 21 11 13 3 11" />
    </svg>
  );
}

export function PhoneIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92Z" />
    </svg>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15.5 14" />
    </svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16.2" y2="16.2" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

export function ZoomInIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16.2" y2="16.2" />
      <line x1="11" y1="8" x2="11" y2="14" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </svg>
  );
}

export function ZoomOutIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16.2" y2="16.2" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </svg>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="13 6 19 12 13 18" />
    </svg>
  );
}

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="8 7 17 7 17 16" />
    </svg>
  );
}

export function ArrowUpIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <line x1="12" y1="19" x2="12" y2="5" />
      <polyline points="6 11 12 5 18 11" />
    </svg>
  );
}

export function FlameIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <path d="M12 2.5c1.5 3 4.5 4.8 4.5 9.2a4.5 4.5 0 1 1-9 0c0-2.1.9-3.9 2.2-5.3.2 1.4 1.1 2.2 2.1 2.4-.5-1.9-.4-4.1.2-6.3Z" />
    </svg>
  );
}

export function CoffeeIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <path d="M17 8h1.5a3 3 0 0 1 0 6H17" />
      <path d="M3 8h14v7a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8Z" />
      <line x1="6" y1="3" x2="6" y2="5" />
      <line x1="10" y1="2" x2="10" y2="5" />
      <line x1="14" y1="3" x2="14" y2="5" />
    </svg>
  );
}

export function UtensilsIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <path d="M4 3v7a3 3 0 0 0 6 0V3" />
      <line x1="7" y1="3" x2="7" y2="21" />
      <path d="M16 3v18" />
      <path d="M16 3c2.5 0 4 2.2 4 5.5S18.5 14 16 14" />
    </svg>
  );
}

export function ExternalLinkIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  );
}

export function ImageIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m21 16-5-5-6 6-3-3-4 4" />
    </svg>
  );
}

export function StarIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <polygon points="12 3 14.8 8.7 21 9.6 16.5 14 17.6 20.2 12 17.2 6.4 20.2 7.5 14 3 9.6 9.2 8.7 12 3" />
    </svg>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <svg {...createIconProps(props.size, props)}>
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17" x2="20" y2="17" />
    </svg>
  );
}
