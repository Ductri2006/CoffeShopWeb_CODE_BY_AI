import type { PairingId } from '../types/content.ts';
import type {
  BrandHours,
  BrandLiveStatus,
  BrandOpenState,
  ComplexLiveStatus,
  VenueData,
} from '../types/data.ts';

const HCM_TIMEZONE = 'Asia/Ho_Chi_Minh';
const MINUTES_PER_DAY = 24 * 60;

const hcmClockFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: HCM_TIMEZONE,
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export interface HcmClockParts {
  weekday: string;
  hour: number;
  minute: number;
  totalMinutes: number;
  timeLabel: string;
  isTuesday: boolean;
}

/**
 * Extracts weekday, hour, minute, and HH:MM label in Asia/Ho_Chi_Minh timezone.
 */
export function getHcmClockParts(date: Date = new Date()): HcmClockParts {
  const parts = hcmClockFormatter.formatToParts(date);
  let weekday = '';
  let hour = 0;
  let minute = 0;

  for (const part of parts) {
    if (part.type === 'weekday') {
      weekday = part.value;
    } else if (part.type === 'hour') {
      hour = Number.parseInt(part.value, 10) % 24;
    } else if (part.type === 'minute') {
      minute = Number.parseInt(part.value, 10);
    }
  }

  const timeLabel = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  return {
    weekday,
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
    timeLabel,
    isTuesday: weekday === 'Tue',
  };
}

function parseClockMinutes(hhmm: string): number {
  const [hourStr, minuteStr] = hhmm.split(':');
  const hour = Number.parseInt(hourStr ?? '0', 10);
  const minute = Number.parseInt(minuteStr ?? '0', 10);
  return hour * 60 + minute;
}

/**
 * Evaluates live opening state for a single brand schedule in Asia/Ho_Chi_Minh.
 */
export function evaluateBrandStatus(
  hours: Pick<BrandHours, 'open' | 'close'>,
  date: Date = new Date(),
): BrandLiveStatus {
  const { totalMinutes } = getHcmClockParts(date);
  const openMinutes = parseClockMinutes(hours.open);
  const closeMinutes = parseClockMinutes(hours.close);

  let state: BrandOpenState;
  let minutesUntilChange: number;

  if (totalMinutes >= openMinutes && totalMinutes < closeMinutes) {
    const remaining = closeMinutes - totalMinutes;
    state = remaining <= 30 ? 'closing_soon' : 'open';
    minutesUntilChange = remaining;
  } else {
    const untilOpen =
      totalMinutes < openMinutes
        ? openMinutes - totalMinutes
        : MINUTES_PER_DAY - totalMinutes + openMinutes;
    state = untilOpen < 60 ? 'opening_soon' : 'closed';
    minutesUntilChange = untilOpen;
  }

  return {
    state,
    open: hours.open,
    close: hours.close,
    minutesUntilChange,
  };
}

/**
 * Chooses the default shared-table pairing matching the local HCMC hour.
 */
export function defaultPairingForClock(date: Date = new Date()): PairingId {
  const { hour } = getHcmClockParts(date);
  if (hour >= 5 && hour < 11) {
    return 'morning-garden';
  }
  if (hour >= 11 && hour < 14) {
    return 'sizzling-lunch';
  }
  if (hour >= 14 && hour < 17) {
    return 'laptop-afternoon';
  }
  return 'evening-table';
}

/**
 * Computes synchronized live status for both kitchens at 213A Nam Ky Khoi Nghia.
 */
export function getComplexLiveStatus(
  venue: VenueData,
  date: Date = new Date(),
): ComplexLiveStatus {
  const clock = getHcmClockParts(date);

  return {
    phuong_cac: evaluateBrandStatus(venue.brands.phuong_cac.hours, date),
    papaxot_garden: evaluateBrandStatus(venue.brands.papaxot_garden.hours, date),
    isTuesday: clock.isTuesday,
    hcmTimeLabel: clock.timeLabel,
    hcmMinutes: clock.totalMinutes,
    defaultPairingId: defaultPairingForClock(date),
  };
}
