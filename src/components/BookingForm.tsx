import { useEffect, useId, useRef, useState } from 'react';
import { getCopy } from '../i18n/copy.ts';
import { createBooking, ApiClientError } from '../lib/apiClient.ts';
import { createIdempotencyKey } from '../lib/cartStore.ts';
import type { BookingRecord, BookingZone } from '../types/commerce.ts';
import type { Locale } from '../types/content.ts';
import type { VenueData } from '../types/data.ts';
import {
  AlertCircleIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  PhoneIcon,
  UsersIcon,
} from './Icons.tsx';

export interface BookingFormProps {
  locale: Locale;
  venue: VenueData;
  zoneRequest?: { zone: BookingZone };
  zoneOrBrand: BookingZone;
  setZoneOrBrand: (zone: BookingZone) => void;
}

const BOOKING_ZONE_ORDER: readonly BookingZone[] = [
  'garden_courtyard',
  'koi_pond_deck',
  'indoor_ac',
  'papaxot_garden',
  'no_preference',
];

const HCM_OFFSET_MS = 7 * 60 * 60 * 1000;

function getHcmTodayDateString(nowMs: number = Date.now()): string {
  const hcmDate = new Date(nowMs + HCM_OFFSET_MS);
  const year = hcmDate.getUTCFullYear();
  const month = String(hcmDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(hcmDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDefaultHcmSlot(nowMs: number = Date.now()): {
  date: string;
  time: string;
} {
  const hcmNow = new Date(nowMs + HCM_OFFSET_MS);
  const hour = hcmNow.getUTCHours();

  if (hour < 21) {
    const nextHour = Math.max(8, hour + 1);
    return {
      date: getHcmTodayDateString(nowMs),
      time: `${String(nextHour).padStart(2, '0')}:00`,
    };
  }

  const tomorrowMs = nowMs + 24 * 60 * 60 * 1000;
  return {
    date: getHcmTodayDateString(tomorrowMs),
    time: '09:00',
  };
}

function isFutureHcmDateTime(dateStr: string, timeStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  if (!/^\d{2}:\d{2}$/.test(timeStr)) {
    return false;
  }

  const [yStr, mStr, dStr] = dateStr.split('-');
  const [hStr, minStr] = timeStr.split(':');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const hour = Number(hStr);
  const minute = Number(minStr);

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    year < 2000 ||
    year > 2100 ||
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return false;
  }

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return false;
  }

  const bookingUtcMs = Date.UTC(year, month - 1, day, hour - 7, minute, 0, 0);
  return bookingUtcMs > Date.now();
}

function normalizePhoneInput(raw: string): string {
  return raw.trim().replace(/[\s.\-()]+/g, '');
}

function isValidPhone(raw: string): boolean {
  const cleaned = normalizePhoneInput(raw);
  const digits = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  return /^\d{8,15}$/.test(digits);
}

export function BookingForm({
  locale,
  venue,
  zoneRequest,
  zoneOrBrand,
  setZoneOrBrand,
}: BookingFormProps) {
  const copy = getCopy(locale);
  const headingId = useId();
  const nameId = useId();
  const phoneId = useId();
  const zoneId = useId();
  const dateId = useId();
  const timeId = useId();
  const guestsId = useId();
  const noteId = useId();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('');
  const [minDateHcm, setMinDateHcm] = useState('');
  const [guestCountInput, setGuestCountInput] = useState('2');
  const [note, setNote] = useState('');

  const errorId = useId();
  const [validationError, setValidationError] = useState<{ field: string; message: string } | null>(null);
  const errorProps = (field: string) => validationError?.field === field
    ? { 'aria-invalid': true, 'aria-describedby': errorId }
    : {};
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] =
    useState<BookingRecord | null>(null);

  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());


  useEffect(() => {
    const today = getHcmTodayDateString();
    const slot = getDefaultHcmSlot();
    setMinDateHcm(today);
    setBookingDate((prev) => prev || slot.date);
    setBookingTime((prev) => prev || slot.time);
  }, []);

  useEffect(() => {
    if (zoneRequest) {
      setZoneOrBrand(zoneRequest.zone);
      setConfirmedBooking(null);
      setValidationError(null);
      setSubmitError(null);
      idempotencyKeyRef.current = createIdempotencyKey();
    }
  }, [zoneRequest, setZoneOrBrand]);

  function rotateIdempotencyKey() {
    idempotencyKeyRef.current = createIdempotencyKey();
  }

  function handleFieldChange<T>(setter: (value: T) => void, value: T) {
    setter(value);
    rotateIdempotencyKey();
    if (validationError) {
      setValidationError(null);
    }
    if (submitError) {
      setSubmitError(null);
    }
  }

  function validateForm(): {
    ok: true;
    guestCount: number;
    cleanedPhone: string;
    trimmedName: string;
    trimmedNote?: string;
  } | {
    ok: false;
    field: string;
    message: string;
  } {
    const trimmedName = customerName.trim();
    if (!trimmedName) {
      return { ok: false, field: 'customerName', message: copy.bookingForm.validation.nameRequired };
    }
    if (trimmedName.length > 120) {
      return { ok: false, field: 'customerName', message: copy.bookingForm.validation.nameTooLong };
    }

    if (!isValidPhone(customerPhone)) {
      return { ok: false, field: 'customerPhone', message: copy.bookingForm.validation.phoneInvalid };
    }

    if (!bookingDate.trim()) {
      return { ok: false, field: 'bookingDate', message: copy.bookingForm.validation.dateRequired };
    }
    if (!bookingTime.trim()) {
      return { ok: false, field: 'bookingTime', message: copy.bookingForm.validation.timeRequired };
    }
    if (!isFutureHcmDateTime(bookingDate, bookingTime)) {
      return { ok: false, field: 'bookingDate', message: copy.bookingForm.validation.pastDateTime };
    }

    const parsedGuests = Number(guestCountInput);
    if (
      !Number.isInteger(parsedGuests) ||
      parsedGuests < 1 ||
      parsedGuests > 50
    ) {
      return {
        ok: false,
        field: 'guestCount', message: copy.bookingForm.validation.guestCountInvalid,
      };
    }

    const trimmedNote = note.trim();
    if (trimmedNote.length > 500) {
      return { ok: false, field: 'note', message: copy.bookingForm.validation.noteTooLong };
    }

    return {
      ok: true,
      guestCount: parsedGuests,
      cleanedPhone: normalizePhoneInput(customerPhone),
      trimmedName,
      ...(trimmedNote ? { trimmedNote } : {}),
    };
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const check = validateForm();
    if (!check.ok) {
      setValidationError(check);
      const input = event.currentTarget.elements.namedItem(check.field);
      if (input instanceof HTMLElement) {
        requestAnimationFrame(() => {
          input.focus({ preventScroll: true });
          input.scrollIntoView({ block: 'center' });
        });
      }
      setSubmitError(null);
      return;
    }

    setValidationError(null);
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const booking = await createBooking(
        {
          customerName: check.trimmedName,
          customerPhone: check.cleanedPhone,
          zoneOrBrand,
          bookingDate,
          bookingTime,
          guestCount: check.guestCount,
          ...(check.trimmedNote ? { note: check.trimmedNote } : {}),
        },
        idempotencyKeyRef.current,
      );
      setConfirmedBooking(booking);
    } catch (err) {
      if (err instanceof ApiClientError && err.message) {
        setSubmitError(
          err.status === 400
            ? `${copy.bookingForm.errorGeneric} (${err.message})`
            : copy.bookingForm.errorGeneric,
        );
      } else {
        setSubmitError(copy.bookingForm.errorGeneric);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleResetForNewBooking() {
    const slot = getDefaultHcmSlot();
    setConfirmedBooking(null);
    setValidationError(null);
    setSubmitError(null);
    setBookingDate(slot.date);
    setBookingTime(slot.time);
    setNote('');
    rotateIdempotencyKey();
  }

  const phuongCacPhone = venue.brands.phuong_cac.phone;
  const papaxotBranchDisplay =
    venue.brands.papaxot_garden.phone.branchDisplay ?? '0377 977 213';
  const papaxotBranchTel =
    venue.brands.papaxot_garden.phone.branchTel ?? '+84377977213';

  if (confirmedBooking) {
    const zoneCopy = copy.bookingForm.zones[confirmedBooking.zoneOrBrand];
    return (
      <div
        aria-labelledby={headingId}
        className="booking-sheet"
      >
        <div className="flex items-start gap-3 border-b border-[var(--border-deep-hairline)] pb-5">
          <CheckCircleIcon
            size={24}
            className="mt-0.5 shrink-0 text-[var(--accent-luminous)]"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent-luminous)]">
              {copy.bookingForm.eyebrow}
            </p>
            <h3
              id={headingId}
              className="mt-1 font-display text-xl font-semibold text-[var(--ink-on-deep)] sm:text-2xl"
            >
              {copy.bookingForm.pendingTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-on-deep-muted)]">
              {locale === 'vi'
                ? 'Chờ quán xác nhận — nhân viên sẽ gọi lại qua số bạn đã nhập.'
                : copy.bookingForm.pendingBody}
            </p>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] px-3.5 py-2.5">
            <dt className="text-xs text-[var(--ink-on-deep-muted)]">
              {copy.bookingForm.bookingCodeLabel}
            </dt>
            <dd className="mt-1 tabular text-base font-semibold text-[var(--accent-luminous)]">
              {confirmedBooking.bookingCode}
            </dd>
          </div>

          <div className="rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] px-3.5 py-2.5">
            <dt className="text-xs text-[var(--ink-on-deep-muted)]">
              {copy.bookingForm.statusLabel}
            </dt>
            <dd className="mt-1 text-base font-semibold text-[var(--ink-on-deep)]">
              {copy.bookingForm.statusPendingValue}
            </dd>
          </div>

          <div className="rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] px-3.5 py-2.5">
            <dt className="text-xs text-[var(--ink-on-deep-muted)]">
              {copy.bookingForm.fields.zoneOrBrand.label}
            </dt>
            <dd className="mt-1 font-medium text-[var(--ink-on-deep)]">
              {zoneCopy.label}
            </dd>
          </div>

          <div className="rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] px-3.5 py-2.5">
            <dt className="text-xs text-[var(--ink-on-deep-muted)]">
              {copy.bookingForm.fields.bookingDate.label} ·{' '}
              {copy.bookingForm.fields.bookingTime.label}
            </dt>
            <dd className="mt-1 tabular font-medium text-[var(--ink-on-deep)]">
              {confirmedBooking.bookingDate} · {confirmedBooking.bookingTime} (
              {confirmedBooking.guestCount}{' '}
              {copy.bookingForm.fields.guestCount.unit})
            </dd>
          </div>
        </dl>

        {confirmedBooking.deduplicated && (
          <p className="mt-4 rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-on-deep-muted)]">
            {copy.bookingForm.deduplicatedNote}
          </p>
        )}

        <p className="mt-4 text-xs leading-relaxed text-[var(--ink-on-deep-muted)]">
          {copy.bookingForm.privacyNotice}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleResetForNewBooking}
            className="btn-tactile btn-secondary-deep min-h-[44px] text-sm"
          >
            {copy.bookingForm.newBookingLabel}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-labelledby={headingId}
      className="booking-sheet"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent-luminous)]">
        Phượng Các &nbsp; / &nbsp; 213A
      </p>
      <h3
        id={headingId}
        className="mt-2 font-display text-[clamp(1.4rem,2.4vw,1.9rem)] font-semibold leading-[1.2] text-[var(--ink-on-deep)]"
      >
        {copy.bookingForm.heading}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-[var(--ink-on-deep-muted)]">
        {copy.bookingForm.subheading}
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <fieldset className="booking-group">
          <legend>{locale === 'vi' ? 'Thông tin liên hệ' : 'Contact details'}</legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor={nameId}
                className="block text-xs font-semibold text-[var(--ink-on-deep)]"
              >
                {copy.bookingForm.fields.customerName.label}
              </label>
              <input
                id={nameId}
                name="customerName"
                {...errorProps('customerName')}
                type="text"
                required
                maxLength={120}
                autoComplete="name"
                value={customerName}
                onChange={(e) => handleFieldChange(setCustomerName, e.target.value)}
                placeholder={copy.bookingForm.fields.customerName.placeholder}
                className="mt-1.5 w-full min-h-[44px] rounded-[3px] border border-[var(--border-deep-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
              />
              {validationError?.field === 'customerName' && (
                <p role="alert" id={errorId} className="mt-2 text-sm text-[#ffcebe]">{validationError.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor={phoneId}
                className="block text-xs font-semibold text-[var(--ink-on-deep)]"
              >
                {copy.bookingForm.fields.customerPhone.label}
              </label>
              <input
                id={phoneId}
                name="customerPhone"
                {...errorProps('customerPhone')}
                type="tel"
                inputMode="tel"
                required
                autoComplete="tel"
                value={customerPhone}
                onChange={(e) =>
                  handleFieldChange(setCustomerPhone, e.target.value)
                }
                placeholder={copy.bookingForm.fields.customerPhone.placeholder}
                className="mt-1.5 w-full min-h-[44px] rounded-[3px] border border-[var(--border-deep-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm tabular text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
              />
              {validationError?.field === 'customerPhone' && (
                <p role="alert" id={errorId} className="mt-2 text-sm text-[#ffcebe]">{validationError.message}</p>
              )}
            </div>
          </div>
        </fieldset>

        <fieldset className="booking-group">
          <legend>{locale === 'vi' ? 'Chỗ ngồi và thời gian' : 'Seating and time'}</legend>
          <div>
            <label
              htmlFor={zoneId}
              className="block text-xs font-semibold text-[var(--ink-on-deep)]"
            >
              {copy.bookingForm.fields.zoneOrBrand.label}
            </label>
            <select
              id={zoneId}
              name="zoneOrBrand"
              value={zoneOrBrand}
              onChange={(e) => {
                handleFieldChange(
                  setZoneOrBrand,
                  e.target.value as BookingZone,
                );
              }}
              className="mt-1.5 w-full min-h-[44px] rounded-[3px] border border-[var(--border-deep-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm font-medium text-[var(--ink-primary)]"
            >
              {BOOKING_ZONE_ORDER.map((zoneKey) => (
                <option key={zoneKey} value={zoneKey}>
                  {copy.bookingForm.zones[zoneKey].label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-[var(--ink-on-deep-muted)]">
              {copy.bookingForm.zones[zoneOrBrand].detail}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor={dateId}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-on-deep)]"
              >
                <CalendarIcon size={14} className="text-[var(--accent-luminous)]" />
                <span>{copy.bookingForm.fields.bookingDate.label}</span>
              </label>
              <input
                id={dateId}
                name="bookingDate"
                {...errorProps('bookingDate')}
                type="date"
                required
                min={minDateHcm || undefined}
                value={bookingDate}
                onChange={(e) => handleFieldChange(setBookingDate, e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-[3px] border border-[var(--border-deep-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm tabular text-[var(--ink-primary)]"
              />
              {validationError?.field === 'bookingDate' && (
                <p role="alert" id={errorId} className="mt-2 text-sm text-[#ffcebe]">{validationError.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor={timeId}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-on-deep)]"
              >
                <ClockIcon size={14} className="text-[var(--accent-luminous)]" />
                <span>{copy.bookingForm.fields.bookingTime.label}</span>
              </label>
              <input
                id={timeId}
                name="bookingTime"
                {...errorProps('bookingTime')}
                type="time"
                required
                value={bookingTime}
                onChange={(e) => handleFieldChange(setBookingTime, e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-[3px] border border-[var(--border-deep-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm tabular text-[var(--ink-primary)]"
              />
              {validationError?.field === 'bookingTime' && (
                <p role="alert" id={errorId} className="mt-2 text-sm text-[#ffcebe]">{validationError.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor={guestsId}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-on-deep)]"
              >
                <UsersIcon size={14} className="text-[var(--accent-luminous)]" />
                <span>{copy.bookingForm.fields.guestCount.label}</span>
              </label>
              <input
                id={guestsId}
                name="guestCount"
                {...errorProps('guestCount')}
                type="number"
                inputMode="numeric"
                min={1}
                max={50}
                step={1}
                required
                value={guestCountInput}
                onChange={(e) =>
                  handleFieldChange(setGuestCountInput, e.target.value)
                }
                className="mt-1.5 w-full min-h-[44px] rounded-[3px] border border-[var(--border-deep-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm tabular text-[var(--ink-primary)]"
              />
              {validationError?.field === 'guestCount' && (
                <p role="alert" id={errorId} className="mt-2 text-sm text-[#ffcebe]">{validationError.message}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor={noteId}
              className="block text-xs font-semibold text-[var(--ink-on-deep)]"
            >
              {copy.bookingForm.fields.note.label}
            </label>
            <textarea
              id={noteId}
              name="note"
              {...errorProps('note')}
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => handleFieldChange(setNote, e.target.value)}
              placeholder={copy.bookingForm.fields.note.placeholder}
              className="mt-1.5 w-full rounded-[3px] border border-[var(--border-deep-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
            />
            {validationError?.field === 'note' && (
              <p role="alert" id={errorId} className="mt-2 text-sm text-[#ffcebe]">{validationError.message}</p>
            )}
          </div>
        </fieldset>

        {submitError && (
          <div
            role="alert"
            className="space-y-2.5 rounded-[3px] border border-[#F2B8B5]/70 bg-[var(--surface-deep)] px-4 py-3.5 text-sm text-[#FADCD9]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircleIcon size={18} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">{copy.bookingForm.errorHeading}</p>
                <p className="mt-1 text-xs leading-relaxed opacity-90">
                  {submitError}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={`tel:${phuongCacPhone.tel}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[3px] border border-[#FADCD9]/45 bg-[var(--surface-deep-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-on-deep)] tabular transition-colors hover:border-[var(--accent-luminous)] hover:text-[var(--accent-luminous)]"
              >
                <PhoneIcon size={14} />
                <span>
                  {venue.brands.phuong_cac.name}: {phuongCacPhone.display}
                </span>
              </a>
              <a
                href={`tel:${papaxotBranchTel}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[3px] border border-[#FADCD9]/45 bg-[var(--surface-deep-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-on-deep)] tabular transition-colors hover:border-[var(--accent-luminous)] hover:text-[var(--accent-luminous)]"
              >
                <PhoneIcon size={14} />
                <span>Papaxốt 213A: {papaxotBranchDisplay}</span>
              </a>
            </div>
          </div>
        )}

        <p className="text-xs leading-relaxed text-[var(--ink-on-deep-muted)]">
          {copy.bookingForm.privacyNotice}
        </p>

        <button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="btn-tactile btn-primary-deep min-h-[48px] w-full text-sm sm:w-auto"
        >
          {isSubmitting
            ? copy.bookingForm.submittingLabel
            : copy.bookingForm.submitLabel}
        </button>
      </form>
    </div>
  );
}
