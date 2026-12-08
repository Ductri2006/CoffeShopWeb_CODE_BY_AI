import type { Locale, LocalizedText } from '../types/content.ts';

/**
 * Formats a VND integer amount as e.g. "47.000đ" (never space or "₫").
 */
export function formatVnd(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const digits = Math.abs(rounded).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${grouped}đ`;
}

/**
 * Selects the localized string matching the active locale.
 */
export function pickLocale(text: LocalizedText, locale: Locale): string {
  return text[locale];
}

/**
 * Formats an opening–closing hour range using an en-dash.
 */
export function formatHourRange(open: string, close: string): string {
  return `${open} – ${close}`;
}

/**
 * Formats a Google Maps rating score with one decimal digit (e.g. "4.0", "4.2").
 */
export function formatRatingScore(score: number): string {
  return score.toFixed(1);
}
