import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { getCopy } from '../i18n/copy.ts';
import {
  adminGetMe,
  adminListBookings,
  adminListOrders,
  adminLogin,
  adminLogout,
  adminUpdateBooking,
  adminUpdateOrder,
  ApiClientError,
} from '../lib/apiClient.ts';
import { formatVnd } from '../lib/formatters.ts';
import type {
  AdminBookingsFilter,
  AdminOrdersFilter,
  AdminSessionInfo,
  BookingRecord,
  BookingStatus,
  BookingZone,
  FulfillmentMode,
  OrderItemSnapshot,
  OrderRecord,
  OrderStatus,
} from '../types/commerce.ts';
import type { BrandKey, Locale } from '../types/content.ts';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  LockIcon,
  PhoneIcon,
  RefreshIcon,
  UsersIcon,
} from './Icons.tsx';

export interface AdminDashboardProps {
  locale: Locale;
  onLocaleChange: (next: Locale) => void;
}

type AdminTab = 'orders' | 'bookings';

const POLL_INTERVAL_MS = 15_000;

const BOOKING_STATUS_OPTIONS: readonly BookingStatus[] = [
  'pending_confirmation',
  'confirmed',
  'declined',
  'cancelled',
];

const BOOKING_ZONE_OPTIONS: readonly BookingZone[] = [
  'garden_courtyard',
  'koi_pond_deck',
  'indoor_ac',
  'papaxot_garden',
  'no_preference',
];

const ORDER_STATUS_OPTIONS: readonly OrderStatus[] = [
  'pending_confirmation',
  'confirmed',
  'preparing',
  'ready',
  'completed',
  'declined',
  'cancelled',
];

const KITCHEN_OPTIONS: readonly BrandKey[] = ['phuong_cac', 'papaxot_garden'];
const MODE_OPTIONS: readonly FulfillmentMode[] = [
  'dine_in',
  'takeaway',
  'delivery',
];

const hcmDateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const hcmClockFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function formatHcmDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return hcmDateTimeFormatter.format(date);
}

function formatHcmClock(date: Date): string {
  return hcmClockFormatter.format(date);
}

function getStatusBadgeClass(status: OrderStatus | BookingStatus): string {
  switch (status) {
    case 'confirmed':
    case 'ready':
    case 'completed':
      return 'border-[var(--ink-primary)]/25 bg-[var(--bg-sage-mid)] text-[var(--ink-primary)]';
    case 'preparing':
      return 'border-[var(--border-control)] bg-[var(--accent-luminous)] text-[var(--ink-primary)]';
    case 'declined':
    case 'cancelled':
      return 'border-[#9A3F1B]/30 bg-[#F9ECE8] text-[#9A3F1B]';
    case 'pending_confirmation':
    default:
      return 'border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] text-[var(--ink-primary)]';
  }
}

function getKitchenPanelName(brandId: BrandKey): string {
  return brandId === 'phuong_cac' ? 'Phượng Các 1989' : 'Papaxốt Garden';
}

function getKitchenItems(
  order: OrderRecord,
  brandId: BrandKey,
  ticketItems?: OrderItemSnapshot[],
): OrderItemSnapshot[] {
  if (ticketItems && ticketItems.length > 0) {
    return ticketItems;
  }
  return order.items.filter((item) => item.brandId === brandId);
}

export function AdminDashboard({
  locale,
  onLocaleChange,
}: AdminDashboardProps) {
  const copy = getCopy(locale);
  const usernameInputId = useId();
  const passwordInputId = useId();

  const [checkingSession, setCheckingSession] = useState(true);
  const [session, setSession] = useState<AdminSessionInfo | null>(null);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [ordersFilter, setOrdersFilter] = useState<AdminOrdersFilter>({
    status: 'all',
    kitchen: 'all',
    mode: 'all',
  });
  const [bookingsFilter, setBookingsFilter] = useState<AdminBookingsFilter>({
    status: 'all',
    zone: 'all',
  });

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  const [orderNoteDrafts, setOrderNoteDrafts] = useState<
    Record<string, string>
  >({});
  const [deliveryFeeDrafts, setDeliveryFeeDrafts] = useState<
    Record<string, string>
  >({});
  const [bookingNoteDrafts, setBookingNoteDrafts] = useState<
    Record<string, string>
  >({});
  const [savingKeys, setSavingKeys] = useState<Record<string, boolean>>({});
  const [savedNoticeKeys, setSavedNoticeKeys] = useState<
    Record<string, boolean>
  >({});
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  const fetchInFlightRef = useRef(false);
  const isAuthenticatedRef = useRef(false);

  const ordersFilterRef = useRef(ordersFilter);
  ordersFilterRef.current = ordersFilter;

  const bookingsFilterRef = useRef(bookingsFilter);
  bookingsFilterRef.current = bookingsFilter;

  const handleUnauthorized = useCallback(
    (message?: string) => {
      isAuthenticatedRef.current = false;
      setSession(null);
      setOrders([]);
      setBookings([]);
      setSessionMessage(message ?? copy.admin.login.sessionExpired);
    },
    [copy.admin.login.sessionExpired],
  );

  const syncDraftsFromOrders = useCallback((rows: OrderRecord[]) => {
    setOrderNoteDrafts((prev) => {
      const next = { ...prev };
      for (const order of rows) {
        if (!(order.id in next)) {
          next[order.id] = order.staffNote ?? '';
        }
      }
      return next;
    });
    setDeliveryFeeDrafts((prev) => {
      const next = { ...prev };
      for (const order of rows) {
        if (!(order.id in next)) {
          next[order.id] =
            order.deliveryFeeVnd !== null ? String(order.deliveryFeeVnd) : '';
        }
      }
      return next;
    });
  }, []);

  const syncDraftsFromBookings = useCallback((rows: BookingRecord[]) => {
    setBookingNoteDrafts((prev) => {
      const next = { ...prev };
      for (const booking of rows) {
        if (!(booking.id in next)) {
          next[booking.id] = booking.staffNote ?? '';
        }
      }
      return next;
    });
  }, []);

  const fetchDashboardData = useCallback(
    async (options?: {
      orderFilter?: AdminOrdersFilter;
      bookingFilter?: AdminBookingsFilter;
    }) => {
      if (!isAuthenticatedRef.current || fetchInFlightRef.current) {
        return;
      }
      fetchInFlightRef.current = true;
      setIsRefreshing(true);

      try {
        const [nextOrders, nextBookings] = await Promise.all([
          adminListOrders(options?.orderFilter ?? ordersFilterRef.current),
          adminListBookings(
            options?.bookingFilter ?? bookingsFilterRef.current,
          ),
        ]);
        if (!isAuthenticatedRef.current) {
          return;
        }
        setOrders(nextOrders);
        setBookings(nextBookings);
        syncDraftsFromOrders(nextOrders);
        syncDraftsFromBookings(nextBookings);
        setDataError(null);
        setLastUpdatedAt(formatHcmClock(new Date()));
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setDataError(
          locale === 'vi'
            ? 'Không thể tải danh sách mới nhất từ máy chủ. Vui lòng thử lại.'
            : 'Unable to fetch latest dispatch records from server.',
        );
      } finally {
        fetchInFlightRef.current = false;
        setIsRefreshing(false);
      }
    },
    [
      handleUnauthorized,
      locale,
      syncDraftsFromBookings,
      syncDraftsFromOrders,
    ],
  );

  // Check authentication on mount
  useEffect(() => {
    let cancelled = false;
    async function checkAuth() {
      try {
        const info = await adminGetMe();
        if (cancelled) return;
        if (info.authenticated) {
          isAuthenticatedRef.current = true;
          setSession(info);
          setSessionMessage(null);
          await fetchDashboardData();
        } else {
          isAuthenticatedRef.current = false;
          setSession(null);
        }
      } catch (err) {
        if (cancelled) return;
        isAuthenticatedRef.current = false;
        setSession(null);
        if (err instanceof ApiClientError && err.status === 503) {
          setLoginError(copy.admin.login.errorUnavailable);
        }
      } finally {
        if (!cancelled) {
          setCheckingSession(false);
        }
      }
    }
    void checkAuth();
    return () => {
      cancelled = true;
    };
  }, [copy.admin.login.errorUnavailable, fetchDashboardData]);

  // 15-second automatic polling while authenticated
  useEffect(() => {
    if (!session?.authenticated) {
      return undefined;
    }
    isAuthenticatedRef.current = true;
    const intervalId = window.setInterval(() => {
      void fetchDashboardData();
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [session?.authenticated, fetchDashboardData]);

  // Refetch when filters change while authenticated
  useEffect(() => {
    if (!session?.authenticated) {
      return;
    }
    void fetchDashboardData({
      orderFilter: ordersFilter,
      bookingFilter: bookingsFilter,
    });
  }, [session?.authenticated, ordersFilter, bookingsFilter, fetchDashboardData]);

  function markSavedNotice(key: string) {
    setSavedNoticeKeys((prev) => ({ ...prev, [key]: true }));
    window.setTimeout(() => {
      setSavedNoticeKeys((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }, 1800);
  }

  async function handleLoginSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoggingIn) return;

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setLoginError(copy.admin.login.errorInvalid);
      return;
    }

    setLoginError(null);
    setSessionMessage(null);
    setIsLoggingIn(true);

    try {
      const info = await adminLogin({
        username: trimmedUser,
        password,
      });
      setPassword('');
      isAuthenticatedRef.current = true;
      setSession(info);
      await fetchDashboardData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 401) {
          setLoginError(copy.admin.login.errorInvalid);
        } else if (err.status === 503) {
          setLoginError(copy.admin.login.errorUnavailable);
        } else {
          setLoginError(err.message || copy.admin.login.errorInvalid);
        }
      } else {
        setLoginError(copy.admin.login.errorInvalid);
      }
    } finally {
      setIsLoggingIn(false);
    }
  }

  async function handleLogout() {
    isAuthenticatedRef.current = false;
    try {
      await adminLogout();
    } catch {
      // Clear local session regardless of transport errors
    } finally {
      setSession(null);
      setOrders([]);
      setBookings([]);
      setPassword('');
      setSessionMessage(null);
    }
  }

  async function runOrderPatch(
    orderId: string,
    savingKey: string,
    patch: Parameters<typeof adminUpdateOrder>[1],
  ) {
    setSavingKeys((prev) => ({ ...prev, [savingKey]: true }));
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[orderId];
      return next;
    });

    try {
      const updated = await adminUpdateOrder(orderId, patch);
      setOrders((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      if (patch.staffNote !== undefined) {
        setOrderNoteDrafts((prev) => ({
          ...prev,
          [updated.id]: updated.staffNote ?? '',
        }));
      }
      if (patch.deliveryFeeVnd !== undefined) {
        setDeliveryFeeDrafts((prev) => ({
          ...prev,
          [updated.id]:
            updated.deliveryFeeVnd !== null
              ? String(updated.deliveryFeeVnd)
              : '',
        }));
      }
      markSavedNotice(savingKey);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setRowErrors((prev) => ({
        ...prev,
        [orderId]:
          err instanceof Error
            ? err.message
            : locale === 'vi'
              ? 'Không thể lưu thay đổi cho đơn này.'
              : 'Failed to save changes for this order.',
      }));
    } finally {
      setSavingKeys((prev) => ({ ...prev, [savingKey]: false }));
    }
  }

  async function runBookingPatch(
    bookingId: string,
    savingKey: string,
    patch: Parameters<typeof adminUpdateBooking>[1],
  ) {
    setSavingKeys((prev) => ({ ...prev, [savingKey]: true }));
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[bookingId];
      return next;
    });

    try {
      const updated = await adminUpdateBooking(bookingId, patch);
      setBookings((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      if (patch.staffNote !== undefined) {
        setBookingNoteDrafts((prev) => ({
          ...prev,
          [updated.id]: updated.staffNote ?? '',
        }));
      }
      markSavedNotice(savingKey);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setRowErrors((prev) => ({
        ...prev,
        [bookingId]:
          err instanceof Error
            ? err.message
            : locale === 'vi'
              ? 'Không thể cập nhật yêu cầu đặt bàn.'
              : 'Failed to update this booking.',
      }));
    } finally {
      setSavingKeys((prev) => ({ ...prev, [savingKey]: false }));
    }
  }

  function handleSaveDeliveryFee(order: OrderRecord) {
    const raw = (deliveryFeeDrafts[order.id] ?? '').trim();
    const parsed = Number(raw);
    if (!raw || !Number.isInteger(parsed) || parsed < 0) {
      setRowErrors((prev) => ({
        ...prev,
        [order.id]:
          locale === 'vi'
            ? 'Phí giao hàng phải là số nguyên không âm (VNĐ).'
            : 'Delivery fee must be a non-negative integer (VND).',
      }));
      return;
    }
    void runOrderPatch(order.id, `fee:${order.id}`, {
      deliveryFeeVnd: parsed,
    });
  }

  const pollingLabel =
    locale === 'vi'
      ? 'Tự động cập nhật mỗi 15 giây'
      : copy.admin.header.pollingActive;

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[var(--bg-ground)] px-4 py-16 text-[var(--ink-primary)]">
        <div className="mx-auto max-w-md rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-6 text-center">
          <p className="text-sm font-medium text-[var(--ink-secondary)]">
            {locale === 'vi'
              ? 'Đang kiểm tra phiên đăng nhập nhân viên...'
              : 'Checking staff session...'}
          </p>
        </div>
      </div>
    );
  }

  if (!session?.authenticated) {
    return (
      <div className="min-h-screen bg-[var(--bg-ground)] text-[var(--ink-primary)]">
        <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-ground)]">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
            <a
              href="/"
              className="btn-tactile btn-secondary-light btn-tactile-compact min-h-[44px] text-sm"
            >
              <span>{copy.admin.backToSiteLabel}</span>
            </a>

            <div
              role="group"
              aria-label={copy.nav.languageAriaLabel}
              className="inline-grid grid-cols-2 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-[2px]"
            >
              {(['vi', 'en'] as const).map((code) => {
                const active = locale === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onLocaleChange(code)}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-[2px] px-3 text-xs font-semibold uppercase transition-colors ${
                      active
                        ? 'bg-[var(--surface-deep)] text-[var(--ink-on-deep)]'
                        : 'text-[var(--ink-primary)] hover:bg-[var(--bg-sage-mid)]'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-md px-4 py-12 sm:py-16">
          <section
            aria-labelledby="admin-login-heading"
            className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-6 sm:p-8"
          >
            <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
              <LockIcon size={15} />
              <span>{copy.admin.pageTitle}</span>
            </div>

            <h1
              id="admin-login-heading"
              className="mt-2 font-display text-2xl font-semibold text-[var(--ink-primary)]"
            >
              {copy.admin.login.heading}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {copy.admin.login.subheading}
            </p>

            {sessionMessage && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
              >
                <AlertCircleIcon size={17} className="mt-0.5 shrink-0" />
                <span>{sessionMessage}</span>
              </div>
            )}

            <form
              onSubmit={handleLoginSubmit}
              noValidate
              className="mt-6 space-y-4"
            >
              <div>
                <label
                  htmlFor={usernameInputId}
                  className="block text-xs font-semibold text-[var(--ink-primary)]"
                >
                  {copy.admin.login.usernameLabel}
                </label>
                <input
                  id={usernameInputId}
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor={passwordInputId}
                  className="block text-xs font-semibold text-[var(--ink-primary)]"
                >
                  {copy.admin.login.passwordLabel}
                </label>
                <input
                  id={passwordInputId}
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[3px] border border-[#9A3F1B]/40 bg-[#F9ECE8] px-3.5 py-2.5 text-sm text-[#9A3F1B]"
                >
                  <AlertCircleIcon size={17} className="mt-0.5 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                aria-busy={isLoggingIn}
                className="btn-tactile btn-primary-light min-h-[44px] w-full text-sm"
              >
                {isLoggingIn
                  ? copy.admin.login.submittingLabel
                  : copy.admin.login.submitLabel}
              </button>
            </form>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-ground)] text-[var(--ink-primary)]">
      {/* Staff Console Header */}
      <header
        data-surface="deep"
        className="surface-deep border-b border-[var(--border-deep-hairline)] bg-[var(--surface-deep)] text-[var(--ink-on-deep)]"
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-on-deep-muted)]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--accent-luminous)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-[var(--accent-luminous)]"
                />
                <span>{pollingLabel}</span>
              </span>
              {lastUpdatedAt && (
                <span className="tabular">
                  · {copy.admin.header.lastUpdatedLabel}: {lastUpdatedAt}
                </span>
              )}
            </div>
            <h1 className="mt-1 font-display text-xl font-semibold text-[var(--ink-on-deep)] sm:text-2xl">
              {copy.admin.pageTitle}
            </h1>
            <p className="mt-0.5 text-xs text-[var(--ink-on-deep-muted)]">
              {copy.admin.header.signedInAs}:{' '}
              <span className="font-semibold text-[var(--ink-on-deep)]">
                {session.username}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label={copy.nav.languageAriaLabel}
              className="inline-grid grid-cols-2 rounded-[3px] border border-[var(--border-deep-control)] bg-[var(--surface-deep-raised)] p-[2px]"
            >
              {(['vi', 'en'] as const).map((code) => {
                const active = locale === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onLocaleChange(code)}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-[2px] px-3 text-xs font-semibold uppercase transition-colors ${
                      active
                        ? 'bg-[var(--accent-luminous)] text-[var(--surface-deep)]'
                        : 'text-[var(--ink-on-deep)] hover:bg-[var(--surface-deep)]'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void fetchDashboardData()}
              disabled={isRefreshing}
              aria-busy={isRefreshing}
              className="btn-tactile btn-secondary-deep btn-tactile-compact min-h-[44px] text-sm"
            >
              <RefreshIcon size={15} />
              <span>{copy.admin.header.refreshLabel}</span>
            </button>

            <a
              href="/"
              className="btn-tactile btn-secondary-deep btn-tactile-compact min-h-[44px] text-sm"
            >
              <span>{copy.admin.backToSiteLabel}</span>
              <ArrowRightIcon size={15} />
            </a>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="btn-tactile btn-secondary-deep btn-tactile-compact min-h-[44px] text-sm"
            >
              {copy.admin.header.logoutLabel}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {dataError && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-[3px] border border-[#9A3F1B]/40 bg-[#F9ECE8] px-4 py-3 text-sm text-[#9A3F1B]"
          >
            <AlertCircleIcon size={18} className="mt-0.5 shrink-0" />
            <span>{dataError}</span>
          </div>
        )}

        {/* Primary Tabs: Orders | Bookings */}
        <div
          role="tablist"
          aria-label={copy.admin.pageTitle}
          className="flex flex-wrap gap-2 border-b border-[var(--border-hairline)] pb-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'orders'}
            onClick={() => setActiveTab('orders')}
            className="btn-tactile btn-chip min-h-[44px] text-sm"
          >
            <span>{copy.admin.tabs.orders}</span>
            <span className="tabular ml-1 rounded-[2px] bg-[var(--bg-sage-mid)] px-1.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
              {orders.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bookings'}
            onClick={() => setActiveTab('bookings')}
            className="btn-tactile btn-chip min-h-[44px] text-sm"
          >
            <span>{copy.admin.tabs.bookings}</span>
            <span className="tabular ml-1 rounded-[2px] bg-[var(--bg-sage-mid)] px-1.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
              {bookings.length}
            </span>
          </button>
        </div>

        {/* TAB 1: ORDERS */}
        {activeTab === 'orders' ? (
          <section aria-label={copy.admin.tabs.orders} className="mt-6 space-y-6">
            <div className="grid grid-cols-1 gap-3 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="admin-order-status-filter"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  {locale === 'vi' ? 'Trạng thái đơn' : 'Order status'}
                </label>
                <select
                  id="admin-order-status-filter"
                  value={ordersFilter.status ?? 'all'}
                  onChange={(e) =>
                    setOrdersFilter((prev) => ({
                      ...prev,
                      status: e.target.value as OrderStatus | 'all',
                    }))
                  }
                  className="mt-1 w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                >
                  <option value="all">{copy.admin.filters.allStatuses}</option>
                  {ORDER_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {copy.admin.orderStatuses[status]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-order-kitchen-filter"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  {locale === 'vi' ? 'Bếp' : 'Kitchen'}
                </label>
                <select
                  id="admin-order-kitchen-filter"
                  value={ordersFilter.kitchen ?? 'all'}
                  onChange={(e) =>
                    setOrdersFilter((prev) => ({
                      ...prev,
                      kitchen: e.target.value as BrandKey | 'all',
                    }))
                  }
                  className="mt-1 w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                >
                  <option value="all">{copy.admin.filters.allKitchens}</option>
                  {KITCHEN_OPTIONS.map((kitchen) => (
                    <option key={kitchen} value={kitchen}>
                      {getKitchenPanelName(kitchen)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-order-mode-filter"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  {locale === 'vi' ? 'Hình thức' : 'Fulfillment mode'}
                </label>
                <select
                  id="admin-order-mode-filter"
                  value={ordersFilter.mode ?? 'all'}
                  onChange={(e) =>
                    setOrdersFilter((prev) => ({
                      ...prev,
                      mode: e.target.value as FulfillmentMode | 'all',
                    }))
                  }
                  className="mt-1 w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                >
                  <option value="all">{copy.admin.filters.allModes}</option>
                  {MODE_OPTIONS.map((mode) => (
                    <option key={mode} value={mode}>
                      {copy.admin.fulfillmentLabels[mode]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {orders.length === 0 ? (
              <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-8 text-center text-sm text-[var(--ink-secondary)]">
                {copy.admin.actions.emptyOrders}
              </div>
            ) : (
              <div className="space-y-5">
                {orders.map((order) => {
                  const isDelivery = order.fulfillmentMode === 'delivery';
                  const feeConfirmed =
                    order.deliveryFeeStatus === 'confirmed' &&
                    order.deliveryFeeVnd !== null;
                  const noteDraft = orderNoteDrafts[order.id] ?? '';
                  const feeDraft = deliveryFeeDrafts[order.id] ?? '';

                  return (
                    <article
                      key={order.id}
                      className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-4 sm:p-6"
                    >
                      {/* Top header: orderCode, timestamp, mode, status selector */}
                      <div className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="tabular text-lg font-semibold text-[var(--ink-primary)]">
                              {order.orderCode}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-[3px] border px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClass(order.status)}`}
                            >
                              {copy.admin.orderStatuses[order.status]}
                            </span>
                            <span className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-primary)]">
                              {copy.admin.fulfillmentLabels[order.fulfillmentMode]}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)]">
                            <span className="inline-flex items-center gap-1 tabular">
                              <ClockIcon size={13} />
                              <span>{formatHcmDateTime(order.createdAt)}</span>
                            </span>
                            <span className="font-medium text-[var(--ink-primary)]">
                              {order.customerName}
                            </span>
                          </div>

                          <div className="pt-1 text-sm text-[var(--ink-primary)]">
                            {order.fulfillmentMode === 'dine_in' && (
                              <p>
                                <span className="font-semibold">
                                  {copy.cart.fields.tableCode.label}:{' '}
                                </span>
                                {order.tableCode ?? '—'}
                              </p>
                            )}
                            {order.fulfillmentMode === 'takeaway' && (
                              <p>
                                <span className="font-semibold">
                                  {copy.cart.fields.pickupTime.label}:{' '}
                                </span>
                                <span className="tabular">
                                  {order.pickupTime ??
                                    (locale === 'vi' ? 'Sớm nhất' : 'ASAP')}
                                </span>
                              </p>
                            )}
                            {order.fulfillmentMode === 'delivery' && (
                              <p>
                                <span className="font-semibold">
                                  {copy.cart.fields.deliveryAddress.label}:{' '}
                                </span>
                                {order.deliveryAddress ?? '—'}
                              </p>
                            )}
                            {order.note && (
                              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                                <span className="font-semibold text-[var(--ink-primary)]">
                                  {locale === 'vi' ? 'Ghi chú khách' : 'Guest note'}:{' '}
                                </span>
                                {order.note}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                          <a
                            href={`tel:${order.customerPhone}`}
                            className="btn-tactile btn-secondary-light min-h-[44px] text-sm tabular"
                          >
                            <PhoneIcon size={15} />
                            <span>
                              {copy.admin.actions.callCustomerLabel}:{' '}
                              {order.customerPhone}
                            </span>
                          </a>

                          <div className="min-w-[190px]">
                            <label
                              htmlFor={`order-status-${order.id}`}
                              className="block text-xs font-semibold text-[var(--ink-secondary)]"
                            >
                              {locale === 'vi'
                                ? 'Trạng thái chung'
                                : 'Overall status'}
                            </label>
                            <select
                              id={`order-status-${order.id}`}
                              value={order.status}
                              disabled={Boolean(savingKeys[`status:${order.id}`])}
                              onChange={(e) =>
                                void runOrderPatch(
                                  order.id,
                                  `status:${order.id}`,
                                  { status: e.target.value as OrderStatus },
                                )
                              }
                              className="mt-1 w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm font-medium text-[var(--ink-primary)]"
                            >
                              {ORDER_STATUS_OPTIONS.map((status) => (
                                <option key={status} value={status}>
                                  {copy.admin.orderStatuses[status]}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Separated per-kitchen ticket panels */}
                      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                        {order.kitchenTickets.map((ticket) => {
                          const ticketItems = getKitchenItems(
                            order,
                            ticket.brandId,
                            ticket.items,
                          );
                          const ticketSaveKey = `ticket:${order.id}:${ticket.brandId}`;
                          return (
                            <div
                              key={ticket.id || ticket.brandId}
                              className="flex flex-col justify-between rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] p-4"
                            >
                              <div>
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
                                  <div>
                                    <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                                      {getKitchenPanelName(ticket.brandId)}
                                    </h3>
                                    <p className="tabular text-xs text-[var(--ink-secondary)]">
                                      {formatVnd(ticket.subtotalVnd)}
                                    </p>
                                  </div>
                                  <span
                                    className={`inline-flex items-center rounded-[3px] border px-2 py-0.5 text-xs font-semibold ${getStatusBadgeClass(ticket.status)}`}
                                  >
                                    {copy.admin.orderStatuses[ticket.status]}
                                  </span>
                                </div>

                                <ul className="mt-3 space-y-2 text-sm">
                                  {ticketItems.map((item, idx) => (
                                    <li
                                      key={item.id ?? `${item.itemId}-${idx}`}
                                      className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)]/60 pb-2 last:border-b-0 last:pb-0"
                                    >
                                      <div className="min-w-0">
                                        <p className="text-[var(--ink-primary)]">
                                          <span className="tabular font-semibold">
                                            {item.quantity}×{' '}
                                          </span>
                                          <span>
                                            {locale === 'vi'
                                              ? item.itemNameVi
                                              : item.itemNameEn}
                                          </span>
                                        </p>
                                        {item.note && (
                                          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                                            {item.note}
                                          </p>
                                        )}
                                      </div>
                                      <span className="tabular shrink-0 font-medium text-[var(--ink-primary)]">
                                        {formatVnd(item.lineTotalVnd)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </div>

                              <div className="mt-4 border-t border-[var(--border-hairline)] pt-3">
                                <label
                                  htmlFor={`ticket-${order.id}-${ticket.brandId}`}
                                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                                >
                                  {copy.admin.actions.kitchenTicketLabel}
                                </label>
                                <select
                                  id={`ticket-${order.id}-${ticket.brandId}`}
                                  value={ticket.status}
                                  disabled={Boolean(savingKeys[ticketSaveKey])}
                                  onChange={(e) =>
                                    void runOrderPatch(order.id, ticketSaveKey, {
                                      kitchenTicketUpdates: [
                                        {
                                          brandId: ticket.brandId,
                                          status: e.target.value as OrderStatus,
                                        },
                                      ],
                                    })
                                  }
                                  className="mt-1 w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-sage-soft)] px-3 py-2 text-sm font-medium text-[var(--ink-primary)]"
                                >
                                  {ORDER_STATUS_OPTIONS.map((status) => (
                                    <option key={status} value={status}>
                                      {copy.admin.orderStatuses[status]}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Totals + Delivery Fee Control + Staff Note */}
                      <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-4 lg:grid-cols-12">
                        <div className="space-y-3 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] p-4 lg:col-span-6">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-[var(--ink-secondary)]">
                              {copy.cart.subtotalLabel}
                            </span>
                            <span className="tabular font-semibold text-[var(--ink-primary)]">
                              {formatVnd(order.subtotalVnd)}
                            </span>
                          </div>

                          {isDelivery ? (
                            <>
                              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                <span className="text-[var(--ink-secondary)]">
                                  {copy.cart.deliveryFeeLabel}
                                </span>
                                {feeConfirmed && order.deliveryFeeVnd !== null ? (
                                  <span className="tabular font-semibold text-[var(--ink-primary)]">
                                    {locale === 'vi'
                                      ? `Đã báo phí: ${formatVnd(order.deliveryFeeVnd)}`
                                      : `Fee confirmed: ${formatVnd(order.deliveryFeeVnd)}`}
                                  </span>
                                ) : (
                                  <span className="font-semibold text-[var(--accent-skillet-ink)]">
                                    {locale === 'vi'
                                      ? 'Chờ xác nhận phí giao'
                                      : 'Pending delivery fee confirmation'}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-2 text-sm font-semibold">
                                <span className="text-[var(--ink-primary)]">
                                  {copy.cart.totalLabel}
                                </span>
                                <span className="tabular text-[var(--ink-primary)]">
                                  {feeConfirmed && order.totalVnd !== null
                                    ? formatVnd(order.totalVnd)
                                    : locale === 'vi'
                                      ? `${formatVnd(order.subtotalVnd)} + phí giao`
                                      : `${formatVnd(order.subtotalVnd)} + fee`}
                                </span>
                              </div>

                              <div className="pt-1">
                                <label
                                  htmlFor={`delivery-fee-${order.id}`}
                                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                                >
                                  {copy.admin.actions.deliveryFeeLabel}
                                </label>
                                <div className="mt-1.5 flex flex-wrap gap-2">
                                  <input
                                    id={`delivery-fee-${order.id}`}
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    step={1000}
                                    value={feeDraft}
                                    onChange={(e) =>
                                      setDeliveryFeeDrafts((prev) => ({
                                        ...prev,
                                        [order.id]: e.target.value,
                                      }))
                                    }
                                    placeholder={
                                      copy.admin.actions.deliveryFeePlaceholder
                                    }
                                    className="min-w-0 flex-1 min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-sage-soft)] px-3 py-2 text-sm tabular text-[var(--ink-primary)]"
                                  />
                                  <button
                                    type="button"
                                    disabled={Boolean(
                                      savingKeys[`fee:${order.id}`],
                                    )}
                                    onClick={() => handleSaveDeliveryFee(order)}
                                    className="btn-tactile btn-primary-light min-h-[44px] shrink-0 text-sm"
                                  >
                                    {savedNoticeKeys[`fee:${order.id}`] ? (
                                      <>
                                        <CheckIcon size={15} />
                                        <span>{copy.admin.actions.savedLabel}</span>
                                      </>
                                    ) : savingKeys[`fee:${order.id}`] ? (
                                      <span>{copy.admin.actions.savingLabel}</span>
                                    ) : (
                                      <span>
                                        {copy.admin.actions.confirmDeliveryFeeLabel}
                                      </span>
                                    )}
                                  </button>
                                </div>
                              </div>
                            </>
                          ) : (
                            <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-2 text-sm font-semibold">
                              <span className="text-[var(--ink-primary)]">
                                {copy.cart.totalLabel}
                              </span>
                              <span className="tabular text-[var(--ink-primary)]">
                                {formatVnd(order.totalVnd ?? order.subtotalVnd)}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] p-4 lg:col-span-6">
                          <label
                            htmlFor={`order-staff-note-${order.id}`}
                            className="block text-xs font-semibold text-[var(--ink-secondary)]"
                          >
                            {copy.admin.actions.staffNoteLabel}
                          </label>
                          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-start">
                            <input
                              id={`order-staff-note-${order.id}`}
                              type="text"
                              maxLength={500}
                              value={noteDraft}
                              onChange={(e) =>
                                setOrderNoteDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }))
                              }
                              placeholder={copy.admin.actions.staffNotePlaceholder}
                              className="min-w-0 flex-1 min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-sage-soft)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                            />
                            <button
                              type="button"
                              disabled={Boolean(savingKeys[`note:${order.id}`])}
                              onClick={() =>
                                void runOrderPatch(
                                  order.id,
                                  `note:${order.id}`,
                                  { staffNote: noteDraft },
                                )
                              }
                              className="btn-tactile btn-secondary-light min-h-[44px] shrink-0 text-sm"
                            >
                              {savedNoticeKeys[`note:${order.id}`] ? (
                                <>
                                  <CheckIcon size={15} />
                                  <span>{copy.admin.actions.savedLabel}</span>
                                </>
                              ) : savingKeys[`note:${order.id}`] ? (
                                <span>{copy.admin.actions.savingLabel}</span>
                              ) : (
                                <span>{copy.admin.actions.saveLabel}</span>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      {rowErrors[order.id] && (
                        <p
                          role="alert"
                          className="mt-3 rounded-[3px] border border-[#9A3F1B]/30 bg-[#F9ECE8] px-3 py-2 text-xs text-[#9A3F1B]"
                        >
                          {rowErrors[order.id]}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          /* TAB 2: BOOKINGS */
          <section aria-label={copy.admin.tabs.bookings} className="mt-6 space-y-6">
            <div className="grid grid-cols-1 gap-3 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-booking-status-filter"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  {locale === 'vi' ? 'Trạng thái đặt bàn' : 'Booking status'}
                </label>
                <select
                  id="admin-booking-status-filter"
                  value={bookingsFilter.status ?? 'all'}
                  onChange={(e) =>
                    setBookingsFilter((prev) => ({
                      ...prev,
                      status: e.target.value as BookingStatus | 'all',
                    }))
                  }
                  className="mt-1 w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                >
                  <option value="all">{copy.admin.filters.allStatuses}</option>
                  {BOOKING_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {copy.admin.bookingStatuses[status]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-booking-zone-filter"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  {locale === 'vi' ? 'Khu vực' : 'Zone'}
                </label>
                <select
                  id="admin-booking-zone-filter"
                  value={bookingsFilter.zone ?? 'all'}
                  onChange={(e) =>
                    setBookingsFilter((prev) => ({
                      ...prev,
                      zone: e.target.value as BookingZone | 'all',
                    }))
                  }
                  className="mt-1 w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                >
                  <option value="all">{copy.admin.filters.allZones}</option>
                  {BOOKING_ZONE_OPTIONS.map((zone) => (
                    <option key={zone} value={zone}>
                      {copy.admin.zoneLabels[zone]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {bookings.length === 0 ? (
              <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-8 text-center text-sm text-[var(--ink-secondary)]">
                {copy.admin.actions.emptyBookings}
              </div>
            ) : (
              <div className="space-y-4">
                {bookings.map((booking) => {
                  const noteDraft = bookingNoteDrafts[booking.id] ?? '';
                  const quickActions: Array<{
                    status: BookingStatus;
                    label: string;
                    className: string;
                  }> = [
                    {
                      status: 'confirmed',
                      label: locale === 'vi' ? 'Xác nhận' : 'Confirm',
                      className: 'btn-primary-light',
                    },
                    {
                      status: 'declined',
                      label: locale === 'vi' ? 'Từ chối' : 'Decline',
                      className: 'btn-secondary-light',
                    },
                    {
                      status: 'cancelled',
                      label: locale === 'vi' ? 'Hủy' : 'Cancel',
                      className: 'btn-secondary-light',
                    },
                  ];

                  return (
                    <article
                      key={booking.id}
                      className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-4 sm:p-6"
                    >
                      <div className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="tabular text-lg font-semibold text-[var(--ink-primary)]">
                              {booking.bookingCode}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-[3px] border px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClass(booking.status)}`}
                            >
                              {copy.admin.bookingStatuses[booking.status]}
                            </span>
                            <span className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-primary)]">
                              {copy.admin.zoneLabels[booking.zoneOrBrand]}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--ink-primary)]">
                            <span className="font-semibold">
                              {booking.customerName}
                            </span>
                            <span className="inline-flex items-center gap-1 tabular text-xs text-[var(--ink-secondary)]">
                              <CalendarIcon size={13} />
                              <span>
                                {booking.bookingDate} · {booking.bookingTime}
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1 tabular text-xs text-[var(--ink-secondary)]">
                              <UsersIcon size={13} />
                              <span>
                                {booking.guestCount}{' '}
                                {copy.bookingForm.fields.guestCount.unit}
                              </span>
                            </span>
                          </div>

                          {booking.note && (
                            <p className="text-xs text-[var(--ink-secondary)]">
                              <span className="font-semibold text-[var(--ink-primary)]">
                                {locale === 'vi' ? 'Ghi chú khách' : 'Guest note'}:{' '}
                              </span>
                              {booking.note}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={`tel:${booking.customerPhone}`}
                            className="btn-tactile btn-secondary-light min-h-[44px] text-sm tabular"
                          >
                            <PhoneIcon size={15} />
                            <span>
                              {copy.admin.actions.callCustomerLabel}:{' '}
                              {booking.customerPhone}
                            </span>
                          </a>

                          {quickActions.map((action) => (
                            <button
                              key={action.status}
                              type="button"
                              disabled={
                                booking.status === action.status ||
                                Boolean(savingKeys[`bstatus:${booking.id}`])
                              }
                              onClick={() =>
                                void runBookingPatch(
                                  booking.id,
                                  `bstatus:${booking.id}`,
                                  { status: action.status },
                                )
                              }
                              className={`btn-tactile ${action.className} min-h-[44px] text-sm`}
                            >
                              {action.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
                        <div className="min-w-0 flex-1">
                          <label
                            htmlFor={`booking-staff-note-${booking.id}`}
                            className="block text-xs font-semibold text-[var(--ink-secondary)]"
                          >
                            {copy.admin.actions.staffNoteLabel}
                          </label>
                          <input
                            id={`booking-staff-note-${booking.id}`}
                            type="text"
                            maxLength={500}
                            value={noteDraft}
                            onChange={(e) =>
                              setBookingNoteDrafts((prev) => ({
                                ...prev,
                                [booking.id]: e.target.value,
                              }))
                            }
                            placeholder={copy.admin.actions.staffNotePlaceholder}
                            className="mt-1 w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                          />
                        </div>

                        <button
                          type="button"
                          disabled={Boolean(savingKeys[`bnote:${booking.id}`])}
                          onClick={() =>
                            void runBookingPatch(
                              booking.id,
                              `bnote:${booking.id}`,
                              { staffNote: noteDraft },
                            )
                          }
                          className="btn-tactile btn-secondary-light min-h-[44px] shrink-0 text-sm"
                        >
                          {savedNoticeKeys[`bnote:${booking.id}`] ? (
                            <>
                              <CheckIcon size={15} />
                              <span>{copy.admin.actions.savedLabel}</span>
                            </>
                          ) : savingKeys[`bnote:${booking.id}`] ? (
                            <span>{copy.admin.actions.savingLabel}</span>
                          ) : (
                            <span>{copy.admin.actions.saveLabel}</span>
                          )}
                        </button>
                      </div>

                      {rowErrors[booking.id] && (
                        <p
                          role="alert"
                          className="mt-3 rounded-[3px] border border-[#9A3F1B]/30 bg-[#F9ECE8] px-3 py-2 text-xs text-[#9A3F1B]"
                        >
                          {rowErrors[booking.id]}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

export default AdminDashboard;
