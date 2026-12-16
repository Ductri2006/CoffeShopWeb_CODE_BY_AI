import { kitchenNotice } from '../lib/venueStatus.ts';
import type { ComplexLiveStatus } from '../types/data.ts';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { getCopy } from '../i18n/copy.ts';
import { ApiClientError, createOrder } from '../lib/apiClient.ts';
import {
  MAX_CART_ITEM_QTY,
  MAX_CART_NOTE_LENGTH,
  createIdempotencyKey,
  getCartSummary,
  groupCartByKitchen,
} from '../lib/cartStore.ts';
import { formatVnd, pickLocale } from '../lib/formatters.ts';
import type {
  CartLine,
  FulfillmentMode,
  OrderPayload,
  OrderRecord,
} from '../types/commerce.ts';
import type { BrandKey, Locale } from '../types/content.ts';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CloseIcon,
  DeliveryBikeIcon,
  MinusIcon,
  PhoneIcon,
  PlusIcon,
  ShoppingBagIcon,
  TakeawayBagIcon,
  TrashIcon,
  UtensilsIcon,
} from './Icons.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

export interface CartDrawerProps {
  status: ComplexLiveStatus | null;
  locale: Locale;
  isOpen: boolean;
  onClose: () => void;
  cartLines: readonly CartLine[];
  fulfillmentMode: FulfillmentMode;
  onFulfillmentModeChange: (mode: FulfillmentMode) => void;
  onUpdateQty: (itemId: string, qty: number) => void;
  onUpdateNote: (itemId: string, note: string) => void;
  onRemoveLine: (itemId: string) => void;
  onClearCart: () => void;
  onOrderSubmitted?: (order: OrderRecord) => void;
}

interface FormErrors {
  customerName?: string;
  customerPhone?: string;
  tableCode?: string;
  pickupTime?: string;
  deliveryAddress?: string;
  note?: string;
}

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'a[href]',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const FALLBACK_PHONES = [
  {
    label: 'Phượng Các 213A',
    display: '028 3932 7484',
    tel: '+842839327484',
  },
  {
    label: 'Papaxốt 213A',
    display: '0377 977 213',
    tel: '+84377977213',
  },
] as const;

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
}

function isValidPhone(raw: string): boolean {
  const cleaned = raw.trim().replace(/[\s.\-()]+/g, '');
  const digits = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  return /^\d{8,15}$/.test(digits);
}

function isValidPickupTime(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/^asap$/i.test(trimmed)) return true;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed);
}

function resolveKitchenLabel(brandId: BrandKey): string {
  return brandId === 'papaxot_garden' ? 'Papaxốt Garden' : 'Phượng Các 1989';
}

function getTicketCode(
  ticket: OrderRecord['kitchenTickets'][number],
): string {
  const candidate = (ticket as { ticketCode?: unknown }).ticketCode;
  return typeof candidate === 'string' && candidate.length > 0
    ? candidate
    : ticket.id;
}

export function CartDrawer({
  status,
  locale,
  isOpen,
  onClose,
  cartLines,
  fulfillmentMode,
  onFulfillmentModeChange,
  onUpdateQty,
  onUpdateNote,
  onRemoveLine,
  onClearCart,
  onOrderSubmitted,
}: CartDrawerProps) {
  const copy = getCopy(locale);
  const notice = kitchenNotice(status, locale, cartLines.map(line => line.brandId));
  const titleId = useId();
  const nameInputId = useId();
  const phoneInputId = useId();
  const tableCodeInputId = useId();
  const pickupTimeInputId = useId();
  const addressInputId = useId();
  const orderNoteInputId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const submittingRef = useRef(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [tableCode, setTableCode] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedOrder, setSubmittedOrder] = useState<OrderRecord | null>(
    null,
  );

  // Hold idempotency key for current draft; rotate ONLY when draft payload changes or starting a new order.
  const idempotencyDraftRef = useRef<{ signature: string; key: string }>({
    signature: '',
    key: createIdempotencyKey(),
  });

  const kitchenGroups = useMemo(
    () => groupCartByKitchen(cartLines),
    [cartLines],
  );
  const summary = useMemo(() => getCartSummary(cartLines), [cartLines]);

  // Clear stale receipt if the user adds new items or closes the drawer.
  useEffect(() => {
    if (cartLines.length > 0 && submittedOrder) {
      setSubmittedOrder(null);
    }
  }, [cartLines.length, submittedOrder]);

  useEffect(() => {
    if (!isOpen && submittedOrder) {
      setSubmittedOrder(null);
    }
  }, [isOpen, submittedOrder]);

  // Prune note drafts for items removed from cart.
  useEffect(() => {
    const activeIds = new Set(cartLines.map((line) => line.itemId));
    setNoteDrafts((prev) => {
      let changed = false;
      const next: Record<string, string> = {};
      for (const [id, val] of Object.entries(prev)) {
        if (activeIds.has(id)) {
          next[id] = val;
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [cartLines]);

  // Body scroll lock, initial focus, and focus restoration on close.
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    if (document.activeElement instanceof HTMLElement) {
      previousFocusRef.current = document.activeElement;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = requestAnimationFrame(() => {
      const closeBtn = closeBtnRef.current;
      if (closeBtn) {
        closeBtn.focus();
      }
      if (!closeBtn || document.activeElement !== closeBtn) {
        dialogRef.current?.focus();
      }
    });

    return () => {
      cancelAnimationFrame(focusTimer);
      document.body.style.overflow = previousOverflow;

      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && typeof prev.focus === 'function' && prev.isConnected) {
        prev.focus();
      }
    };
  }, [isOpen]);

  // Keyboard Escape + Tab focus trap + focusin containment.
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const current = document.activeElement;
        const isInside =
          current instanceof Node && dialogRef.current.contains(current);

        if (!isInside) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
          return;
        }

        if (event.shiftKey) {
          if (current === first || current === dialogRef.current) {
            event.preventDefault();
            last.focus();
          }
        } else if (current === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (!dialogRef.current) return;
      const target = event.target;
      if (target instanceof Node && !dialogRef.current.contains(target)) {
        const focusables = getFocusableElements(dialogRef.current);
        (focusables[0] ?? dialogRef.current).focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
    };
  }, [isOpen, onClose]);

  const buildValidatedPayload = useCallback((): {
    payload: OrderPayload | null;
    errors: FormErrors;
  } => {
    const errors: FormErrors = {};
    const trimmedName = customerName.trim();
    const trimmedPhone = customerPhone.trim();
    const trimmedTable = tableCode.trim();
    const trimmedPickup = pickupTime.trim();
    const trimmedAddress = deliveryAddress.trim();
    const trimmedNote = orderNote.trim();

    if (!trimmedName) {
      errors.customerName = copy.cart.validation.nameRequired;
    } else if (trimmedName.length > 120) {
      errors.customerName =
        locale === 'vi'
          ? 'Tên người đặt tối đa 120 ký tự.'
          : 'Name must be 120 characters or fewer.';
    }

    if (!isValidPhone(trimmedPhone)) {
      errors.customerPhone = copy.cart.validation.phoneInvalid;
    }

    if (fulfillmentMode === 'dine_in') {
      if (!trimmedTable) {
        errors.tableCode = copy.cart.validation.tableCodeRequired;
      } else if (trimmedTable.length > 40) {
        errors.tableCode =
          locale === 'vi'
            ? 'Số bàn tối đa 40 ký tự.'
            : 'Table code must be 40 characters or fewer.';
      }
    } else if (fulfillmentMode === 'takeaway') {
      if (!isValidPickupTime(trimmedPickup)) {
        errors.pickupTime =
          locale === 'vi'
            ? 'Giờ ghé lấy dùng định dạng 24 giờ HH:MM (ví dụ 12:15) hoặc để trống.'
            : 'Use 24-hour HH:MM format (e.g. 12:15) or leave blank.';
      }
    } else if (fulfillmentMode === 'delivery') {
      if (!trimmedAddress) {
        errors.deliveryAddress = copy.cart.validation.deliveryAddressRequired;
      } else if (trimmedAddress.length < 4 || trimmedAddress.length > 300) {
        errors.deliveryAddress =
          locale === 'vi'
            ? 'Địa chỉ giao hàng từ 4 đến 300 ký tự.'
            : 'Delivery address must be between 4 and 300 characters.';
      }
    }

    if (trimmedNote.length > 500) {
      errors.note =
        locale === 'vi'
          ? 'Ghi chú đơn tối đa 500 ký tự.'
          : 'Order note must be 500 characters or fewer.';
    }

    if (Object.keys(errors).length > 0 || cartLines.length === 0) {
      return { payload: null, errors };
    }

    const items = cartLines.map((line) => {
      const rawNote = noteDrafts[line.itemId] ?? line.note ?? '';
      const cleanedNote = rawNote.trim().slice(0, MAX_CART_NOTE_LENGTH);
      return {
        itemId: line.itemId,
        quantity: line.quantity,
        ...(cleanedNote ? { note: cleanedNote } : {}),
      };
    });

    const payload: OrderPayload = {
      customerName: trimmedName,
      customerPhone: trimmedPhone,
      fulfillmentMode,
      ...(fulfillmentMode === 'dine_in' ? { tableCode: trimmedTable } : {}),
      ...(fulfillmentMode === 'takeaway' && trimmedPickup
        ? { pickupTime: trimmedPickup }
        : {}),
      ...(fulfillmentMode === 'delivery'
        ? { deliveryAddress: trimmedAddress }
        : {}),
      ...(trimmedNote ? { note: trimmedNote } : {}),
      items,
    };

    return { payload, errors };
  }, [
    cartLines,
    copy.cart.validation,
    customerName,
    customerPhone,
    deliveryAddress,
    fulfillmentMode,
    locale,
    noteDrafts,
    orderNote,
    pickupTime,
    tableCode,
  ]);

  const submitOrder = async () => {
    if (submittingRef.current) {
      return;
    }

    setSubmitError(null);

    if (cartLines.length === 0) {
      setSubmitError(copy.cart.validation.cartEmpty);
      return;
    }

    // Commit any active draft notes into cart state cleanly before submitting.
    for (const [itemId, draftValue] of Object.entries(noteDrafts)) {
      const line = cartLines.find((entry) => entry.itemId === itemId);
      if (line && draftValue.trim() !== (line.note ?? '')) {
        onUpdateNote(itemId, draftValue);
      }
    }

    const { payload, errors } = buildValidatedPayload();
    setFieldErrors(errors);
    if (!payload) {
      requestAnimationFrame(() => {
        const invalid = dialogRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        invalid?.focus({ preventScroll: true });
        invalid?.scrollIntoView({ block: 'center' });
      });
      return;
    }

    const signature = JSON.stringify(payload);
    if (idempotencyDraftRef.current.signature !== signature) {
      idempotencyDraftRef.current = {
        signature,
        key: createIdempotencyKey(),
      };
    }

    const idempotencyKey = idempotencyDraftRef.current.key;

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const order = await createOrder(payload, idempotencyKey);
      idempotencyDraftRef.current = {
        signature: '',
        key: createIdempotencyKey(),
      };
      setFieldErrors({});
      setSubmitError(null);
      setNoteDrafts({});
      onClearCart();
      setSubmittedOrder(order);
      dialogRef.current?.querySelector('.order-scroll')?.scrollTo(0, 0);
      closeBtnRef.current?.focus();
      onOrderSubmitted?.(order);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === 'NETWORK_ERROR' || err.status === 503) {
          setSubmitError(copy.cart.errorGeneric);
        } else {
          setSubmitError(err.message || copy.cart.errorGeneric);
        }
      } else {
        setSubmitError(copy.cart.errorGeneric);
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitOrder();
  };

  const handleBrowseMenu = () => {
    onClose();
    requestAnimationFrame(() => {
      const el = document.getElementById('thuc-don');
      if (el) {
        const reduced =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });
  };

  const handleStartNewOrder = () => {
    idempotencyDraftRef.current = {
      signature: '',
      key: createIdempotencyKey(),
    };
    setSubmittedOrder(null);
    setSubmitError(null);
    setFieldErrors({});
    handleBrowseMenu();
  };

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const noPaymentNoticeText =
    locale === 'vi'
      ? 'Không thanh toán trực tuyến trên trang. Không nhập thông tin thẻ; nhân viên gọi xác nhận trước khi bếp chuẩn bị.'
      : 'No online payment or card details are collected here. Staff call to confirm before kitchen prep.';

  const pickupStaffNote =
    locale === 'vi'
      ? 'Nhân viên gọi lại xác nhận giờ nhận món tại quầy 213A.'
      : 'Staff call to confirm counter pickup time at 213A.';

  const deliveryFeeBadgeText =
    locale === 'vi'
      ? 'Phí giao: Chờ nhân viên gọi xác nhận'
      : 'Delivery fee: Pending staff confirmation';

  const receiptPendingStatus =
    locale === 'vi' ? 'Chờ quán xác nhận' : copy.cart.statusPendingValue;

  const fulfillmentOptions: readonly {
    mode: FulfillmentMode;
    icon: React.ReactNode;
  }[] = [
    { mode: 'dine_in', icon: <UtensilsIcon size={16} /> },
    { mode: 'takeaway', icon: <TakeawayBagIcon size={16} /> },
    { mode: 'delivery', icon: <DeliveryBikeIcon size={16} /> },
  ];

  const content = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      className="order-overlay fixed inset-0 z-50 flex justify-end outline-none"
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[#0B2522]/75 transition-opacity duration-200"
      />

      {/* Drawer panel */}
      <div className="order-panel relative z-10 flex h-full w-full flex-col bg-[var(--bg-ground)] text-[var(--ink-primary)] border-l border-[var(--border-hairline)] shadow-2xl">
        {/* Sticky header */}
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-ground)] px-4 sm:px-6 py-3.5 shrink-0">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink-primary)] leading-tight"
            >
              {copy.cart.drawerTitle}
            </h2>
            {!submittedOrder && summary.totalCount > 0 ? (
              <p className="mt-0.5 text-xs sm:text-sm text-[var(--ink-secondary)] tabular">
                {summary.totalCount} {locale === 'en' && summary.totalCount === 1 ? 'item' : copy.cart.itemCountLabel} ·{' '}
                {formatVnd(summary.subtotalVnd)}
              </p>
            ) : null}
          </div>

          {!submittedOrder && cartLines.length > 0 && (
            <button type="button" className="order-jump" onClick={() => {
              const mode = document.getElementById('order-mode');
              mode?.scrollIntoView({ block: 'start' });
              mode?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
            }}>
              {locale === 'vi' ? 'Nhận món' : 'Order details'} ↓
            </button>
          )}
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={copy.cart.closeDrawerLabel}
            className="btn-tactile btn-tactile-compact btn-secondary-light min-w-[44px] min-h-[44px] p-0 shrink-0"
          >
            <CloseIcon size={18} />
          </button>
        </header>

        {/* Scrollable body */}
        <div className="order-scroll flex-1 overflow-y-auto">
          {submittedOrder ? (
            /* Confirmation Receipt */
            <div className="space-y-5">
              <div className="rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-sage-soft)] p-4 sm:p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <CheckCircleIcon
                    size={22}
                    className="mt-0.5 shrink-0 text-[var(--ink-primary)]"
                  />
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-display text-lg sm:text-xl font-semibold text-[var(--ink-primary)] leading-snug">
                      {copy.cart.successHeading}
                    </h3>
                    <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                      {copy.cart.successBody}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-hairline)]">
                  <div>
                    <span className="block text-xs text-[var(--ink-secondary)]">
                      {copy.cart.orderCodeLabel}
                    </span>
                    <span className="tabular text-base font-bold text-[var(--ink-primary)]">
                      {submittedOrder.orderCode}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs text-[var(--ink-secondary)]">
                      {copy.bookingForm.statusLabel}
                    </span>
                    <span className="inline-flex items-center rounded-[2px] bg-[var(--surface-deep)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-luminous)]">
                      {receiptPendingStatus}
                    </span>
                  </div>
                </div>

                {submittedOrder.deduplicated ? (
                  <p className="text-xs text-[var(--ink-secondary)] border-t border-[var(--border-hairline)] pt-2">
                    {copy.cart.idempotentRetryMessage}
                  </p>
                ) : null}
              </div>

              {/* Fulfillment metadata summary */}
              <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] p-4 text-xs sm:text-sm space-y-1.5">
                <p className="font-semibold text-[var(--ink-primary)]">
                  {copy.cart.fulfillmentOptions[submittedOrder.fulfillmentMode].label}
                </p>
                <p className="text-[var(--ink-secondary)]">
                  {submittedOrder.customerName} ·{' '}
                  <span className="tabular">{submittedOrder.customerPhone}</span>
                </p>
                {submittedOrder.tableCode ? (
                  <p className="text-[var(--ink-secondary)]">
                    {copy.cart.fields.tableCode.label}: {submittedOrder.tableCode}
                  </p>
                ) : null}
                {submittedOrder.pickupTime ? (
                  <p className="text-[var(--ink-secondary)] tabular">
                    {copy.cart.fields.pickupTime.label}:{' '}
                    {submittedOrder.pickupTime}
                  </p>
                ) : null}
                {submittedOrder.deliveryAddress ? (
                  <p className="text-[var(--ink-secondary)]">
                    {copy.cart.fields.deliveryAddress.label}:{' '}
                    {submittedOrder.deliveryAddress}
                  </p>
                ) : null}
                {submittedOrder.note ? (
                  <p className="text-[var(--ink-secondary)]">
                    {copy.cart.fields.note.label}: {submittedOrder.note}
                  </p>
                ) : null}
              </div>

              {/* Separated kitchen ticket blocks */}
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-[var(--ink-primary)]">
                  {copy.cart.kitchenTicketsHeading} (
                  {submittedOrder.kitchenTickets.length})
                </h4>

                {submittedOrder.kitchenTickets.map((ticket) => {
                  const ticketCode = getTicketCode(ticket);
                  const ticketItems =
                    ticket.items && ticket.items.length > 0
                      ? ticket.items
                      : submittedOrder.items.filter(
                          (item) => item.brandId === ticket.brandId,
                        );

                  return (
                    <section
                      key={ticket.id}
                      className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-sage-soft)] p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
                        <div>
                          <p className="text-sm font-semibold text-[var(--ink-primary)]">
                            {copy.cart.kitchenNames[ticket.brandId]}
                          </p>
                          <p className="text-xs text-[var(--ink-secondary)] tabular">
                            {ticketCode}
                          </p>
                        </div>
                        <span className="tabular text-sm font-semibold text-[var(--ink-primary)]">
                          {formatVnd(ticket.subtotalVnd)}
                        </span>
                      </div>

                      <ul className="space-y-1.5">
                        {ticketItems.map((item, idx) => (
                          <li
                            key={`${ticket.id}-${item.itemId}-${idx}`}
                            className="flex items-start justify-between gap-3 text-xs sm:text-sm"
                          >
                            <div className="min-w-0">
                              <span className="font-medium text-[var(--ink-primary)]">
                                <span className="tabular font-semibold">
                                  {item.quantity}×
                                </span>{' '}
                                {locale === 'en'
                                  ? item.itemNameEn
                                  : item.itemNameVi}
                              </span>
                              {item.note ? (
                                <span className="block text-xs text-[var(--ink-secondary)]">
                                  {item.note}
                                </span>
                              ) : null}
                            </div>
                            <span className="tabular shrink-0 font-medium text-[var(--ink-primary)]">
                              {formatVnd(item.lineTotalVnd)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>

              {/* Receipt Totals */}
              <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--ink-secondary)]">
                    {copy.cart.subtotalLabel}
                  </span>
                  <span className="tabular font-semibold text-[var(--ink-primary)]">
                    {formatVnd(submittedOrder.subtotalVnd)}
                  </span>
                </div>

                {submittedOrder.fulfillmentMode === 'delivery' ||
                submittedOrder.deliveryFeeStatus === 'pending_confirmation' ? (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[var(--ink-secondary)]">
                        {copy.cart.deliveryFeeLabel}
                      </span>
                      <span className="font-semibold text-[var(--accent-skillet-ink)]">
                        {copy.cart.deliveryFeePendingValue}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {copy.cart.deliveryFeePendingExplanation}
                    </p>
                  </>
                ) : (
                  <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-[var(--border-hairline)]">
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {copy.cart.totalLabel}
                    </span>
                    <span className="tabular text-base font-bold text-[var(--ink-primary)]">
                      {formatVnd(
                        submittedOrder.totalVnd ?? submittedOrder.subtotalVnd,
                      )}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleStartNewOrder}
                className="btn-tactile btn-primary-light w-full min-h-[44px]"
              >
                {copy.cart.startNewOrderLabel}
              </button>
            </div>
          ) : cartLines.length === 0 ? (
            /* Empty Cart State */
            <div className="empty-order text-center space-y-5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] text-[var(--ink-primary)]">
                <ShoppingBagIcon size={22} />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                  {copy.cart.emptyTitle}
                </h3>
                <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                  {copy.cart.emptyBody}
                </p>
              </div>
              <button
                type="button"
                onClick={handleBrowseMenu}
                className="btn-tactile btn-primary-light min-h-[44px] w-full sm:w-auto"
              >
                {copy.cart.browseMenuLabel}
              </button>
            </div>
          ) : (
            /* Active Cart + Checkout Form */
            <form
              id="cart-checkout-form"
              onSubmit={handleFormSubmit}
              noValidate
              className="space-y-6"
            >
              {/* Dual-kitchen explainer when items come from both kitchens */}
              {kitchenGroups.length > 1 ? (
                <div className="rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-sage-soft)] px-3.5 py-3 text-xs sm:text-sm space-y-1">
                  <p className="font-semibold text-[var(--ink-primary)]">
                    {copy.cart.dualKitchenHeading}
                  </p>
                  <p className="text-[var(--ink-secondary)] leading-relaxed">
                    {copy.cart.dualKitchenSummary}
                  </p>
                </div>
              ) : null}

              {/* Cart Items grouped by kitchen */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                    {summary.totalCount} {locale === 'en' && summary.totalCount === 1 ? 'item' : copy.cart.itemCountLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNoteDrafts({});
                      onClearCart();
                    }}
                    className="btn-tactile btn-tactile-compact btn-secondary-light min-h-[44px] px-3 text-xs"
                  >
                    <TrashIcon size={14} />
                    <span>{copy.cart.clearCartLabel}</span>
                  </button>
                </div>

                {kitchenGroups.map((group) => (
                  <section
                    key={group.brandId}
                    aria-label={copy.cart.kitchenNames[group.brandId]}
                    className="order-kitchen"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-sage-soft)] px-3.5 py-2.5 border-b border-[var(--border-hairline)]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={
                            group.brandId === 'papaxot_garden'
                              ? 'inline-flex items-center rounded-[2px] border border-[var(--accent-skillet)]/30 bg-[var(--bg-ground)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-skillet-ink)]'
                              : 'inline-flex items-center rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)]'
                          }
                        >
                          {resolveKitchenLabel(group.brandId)}
                        </span>
                        <span className="text-xs font-medium text-[var(--ink-secondary)]">
                          {copy.cart.kitchenNames[group.brandId]}
                        </span>
                      </div>

                      <span className="tabular text-xs sm:text-sm font-semibold text-[var(--ink-primary)]">
                        {copy.cart.kitchenSubtotalPrefix}:{' '}
                        {formatVnd(group.subtotalVnd)}
                      </span>
                    </div>

                    <ul className="divide-y divide-[var(--border-hairline)] px-3.5">
                      {group.lines.map((line) => {
                        const itemName = pickLocale(line.name, locale);
                        const noteVal =
                          noteDrafts[line.itemId] ?? line.note ?? '';
                        const lineTotal = line.unitPriceVnd * line.quantity;

                        return (
                          <li key={line.itemId} className="py-3 space-y-2.5">
                            <div className="flex items-start gap-3">
                              {line.image ? (
                                <div className="photo-frame size-16 shrink-0">
                                  <ResponsiveImage
                                    src={line.image}
                                    variant="thumb"
                                    sizes="64px"
                                    alt={itemName}
                                    width={52}
                                    height={52}
                                    loading="lazy"
                                    decoding="async"
                                    pictureClassName="block h-full w-full"
                                    className="photo-frame__img"
                                  />
                                </div>
                              ) : null}

                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-sm font-semibold text-[var(--ink-primary)] leading-snug">
                                    {itemName}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => onRemoveLine(line.itemId)}
                                    aria-label={`${copy.cart.removeItemLabel}: ${itemName}`}
                                    className="btn-tactile btn-tactile-compact min-w-[44px] min-h-[44px] -mr-2 -mt-2 p-0 bg-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-sage-soft)]"
                                  >
                                    <TrashIcon size={16} />
                                  </button>
                                </div>

                                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                                  <span className="tabular text-xs text-[var(--ink-secondary)]">
                                    {formatVnd(line.unitPriceVnd)} ×{' '}
                                    {line.quantity} ={' '}
                                    <strong className="font-semibold text-[var(--ink-primary)]">
                                      {formatVnd(lineTotal)}
                                    </strong>
                                  </span>

                                  <div
                                    role="group"
                                    aria-label={`${itemName} — ${line.quantity}`}
                                    className="inline-flex items-center rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-sage-soft)]"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateQty(
                                          line.itemId,
                                          line.quantity - 1,
                                        )
                                      }
                                      aria-label={`${copy.cart.decreaseQtyLabel}: ${itemName}`}
                                      className="btn-tactile btn-tactile-compact min-h-[44px] min-w-[44px] p-0 border-0 rounded-none rounded-l-[2px] bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-sage-mid)]"
                                    >
                                      <MinusIcon size={15} />
                                    </button>
                                    <span className="tabular min-w-[26px] px-1 text-center text-sm font-semibold text-[var(--ink-primary)]">
                                      {line.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateQty(
                                          line.itemId,
                                          line.quantity + 1,
                                        )
                                      }
                                      disabled={
                                        line.quantity >= MAX_CART_ITEM_QTY
                                      }
                                      aria-label={`${copy.cart.increaseQtyLabel}: ${itemName}`}
                                      className="btn-tactile btn-tactile-compact min-h-[44px] min-w-[44px] p-0 border-0 rounded-none rounded-r-[2px] bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-sage-mid)]"
                                    >
                                      <PlusIcon size={15} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <input
                              type="text"
                              maxLength={MAX_CART_NOTE_LENGTH}
                              value={noteVal}
                              onChange={(e) => {
                                const val = e.target.value;
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [line.itemId]: val,
                                }));
                              }}
                              onBlur={(e) =>
                                onUpdateNote(line.itemId, e.target.value)
                              }
                              aria-label={`${copy.cart.itemNotePlaceholder} (${itemName})`}
                              placeholder={copy.cart.itemNotePlaceholder}
                              className="w-full min-h-[44px] rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/75"
                            />
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>

              {/* Fulfillment Mode Selector */}
              <fieldset className="space-y-2.5" id="order-mode">
                <legend className="text-sm font-semibold text-[var(--ink-primary)]">
                  {copy.cart.fulfillmentHeading}
                </legend>
                <div className="grid grid-cols-3 gap-2">
                  {fulfillmentOptions.map(({ mode, icon }) => {
                    const isSelected = fulfillmentMode === mode;
                    const optCopy = copy.cart.fulfillmentOptions[mode];
                    return (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          onFulfillmentModeChange(mode);
                          setFieldErrors((prev) => ({
                            ...prev,
                            tableCode: undefined,
                            pickupTime: undefined,
                            deliveryAddress: undefined,
                          }));
                        }}
                        className="btn-tactile btn-chip min-h-[44px] flex-col sm:flex-row gap-1.5 px-2 py-2 text-xs sm:text-sm"
                      >
                        {icon}
                        <span>{optCopy.label}</span>
                      </button>
                    );
                  })}
                </div>
                {notice && <p role="status" className="kitchen-notice">{notice}</p>}
                <p className="text-xs text-[var(--ink-secondary)]">
                  {copy.cart.fulfillmentOptions[fulfillmentMode].hint}
                </p>
              </fieldset>

              {/* Conditional Fulfillment Inputs */}
              {fulfillmentMode === 'dine_in' ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor={tableCodeInputId}
                    className="block text-sm font-medium text-[var(--ink-primary)]"
                  >
                    {copy.cart.fields.tableCode.label}{' '}
                    <span aria-hidden="true" className="text-[var(--accent-skillet-ink)]">
                      *
                    </span>
                  </label>
                  <input
                    id={tableCodeInputId}
                    type="text"
                    required
                    maxLength={40}
                    value={tableCode}
                    onChange={(e) => {
                      setTableCode(e.target.value);
                      if (fieldErrors.tableCode) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          tableCode: undefined,
                        }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.tableCode)}
                    placeholder={copy.cart.fields.tableCode.placeholder}
                    className="w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/75"
                  />
                  {fieldErrors.tableCode ? (
                    <p className="text-xs font-medium text-[var(--accent-skillet-ink)]">
                      {fieldErrors.tableCode}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {fulfillmentMode === 'takeaway' ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor={pickupTimeInputId}
                    className="block text-sm font-medium text-[var(--ink-primary)]"
                  >
                    {copy.cart.fields.pickupTime.label}
                  </label>
                  <input
                    id={pickupTimeInputId}
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    value={pickupTime}
                    onChange={(e) => {
                      setPickupTime(e.target.value);
                      if (fieldErrors.pickupTime) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          pickupTime: undefined,
                        }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.pickupTime)}
                    placeholder={copy.cart.fields.pickupTime.placeholder}
                    className="w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)] tabular placeholder:text-[var(--ink-secondary)]/75"
                  />
                  <p className="text-xs text-[var(--ink-secondary)]">
                    {pickupStaffNote}
                  </p>
                  {fieldErrors.pickupTime ? (
                    <p className="text-xs font-medium text-[var(--accent-skillet-ink)]">
                      {fieldErrors.pickupTime}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {fulfillmentMode === 'delivery' ? (
                <div className="space-y-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor={addressInputId}
                      className="block text-sm font-medium text-[var(--ink-primary)]"
                    >
                      {copy.cart.fields.deliveryAddress.label}{' '}
                      <span aria-hidden="true" className="text-[var(--accent-skillet-ink)]">
                        *
                      </span>
                    </label>
                    <input
                      id={addressInputId}
                      type="text"
                      required
                      maxLength={300}
                      autoComplete="street-address"
                      value={deliveryAddress}
                      onChange={(e) => {
                        setDeliveryAddress(e.target.value);
                        if (fieldErrors.deliveryAddress) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            deliveryAddress: undefined,
                          }));
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.deliveryAddress)}
                      placeholder={copy.cart.fields.deliveryAddress.placeholder}
                      className="w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/75"
                    />
                    {fieldErrors.deliveryAddress ? (
                      <p className="text-xs font-medium text-[var(--accent-skillet-ink)]">
                        {fieldErrors.deliveryAddress}
                      </p>
                    ) : null}
                  </div>

                  <div className="rounded-[3px] border border-[var(--accent-skillet)]/30 bg-[var(--bg-sage-soft)] px-3 py-2.5 text-xs space-y-1">
                    <p className="font-semibold text-[var(--accent-skillet-ink)]">
                      {deliveryFeeBadgeText}
                    </p>
                    <p className="text-[var(--ink-secondary)] leading-relaxed">
                      {copy.cart.deliveryFeePendingExplanation}
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Customer Contact Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor={nameInputId}
                    className="block text-sm font-medium text-[var(--ink-primary)]"
                  >
                    {copy.cart.fields.customerName.label}{' '}
                    <span aria-hidden="true" className="text-[var(--accent-skillet-ink)]">
                      *
                    </span>
                  </label>
                  <input
                    id={nameInputId}
                    type="text"
                    required
                    maxLength={120}
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (fieldErrors.customerName) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          customerName: undefined,
                        }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.customerName)}
                    placeholder={copy.cart.fields.customerName.placeholder}
                    className="w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/75"
                  />
                  {fieldErrors.customerName ? (
                    <p className="text-xs font-medium text-[var(--accent-skillet-ink)]">
                      {fieldErrors.customerName}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor={phoneInputId}
                    className="block text-sm font-medium text-[var(--ink-primary)]"
                  >
                    {copy.cart.fields.customerPhone.label}{' '}
                    <span aria-hidden="true" className="text-[var(--accent-skillet-ink)]">
                      *
                    </span>
                  </label>
                  <input
                    id={phoneInputId}
                    type="tel"
                    inputMode="tel"
                    required
                    maxLength={24}
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      if (fieldErrors.customerPhone) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          customerPhone: undefined,
                        }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.customerPhone)}
                    placeholder={copy.cart.fields.customerPhone.placeholder}
                    className="w-full min-h-[44px] rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)] tabular placeholder:text-[var(--ink-secondary)]/75"
                  />
                  {fieldErrors.customerPhone ? (
                    <p className="text-xs font-medium text-[var(--accent-skillet-ink)]">
                      {fieldErrors.customerPhone}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Order Note */}
              <div className="space-y-1.5">
                <label
                  htmlFor={orderNoteInputId}
                  className="block text-sm font-medium text-[var(--ink-primary)]"
                >
                  {copy.cart.fields.note.label}
                </label>
                <textarea
                  id={orderNoteInputId}
                  rows={2}
                  maxLength={500}
                  value={orderNote}
                  onChange={(e) => {
                    setOrderNote(e.target.value);
                    if (fieldErrors.note) {
                      setFieldErrors((prev) => ({ ...prev, note: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.note)}
                  placeholder={copy.cart.fields.note.placeholder}
                  className="w-full rounded-[3px] border border-[var(--border-control)] bg-[var(--bg-ground)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/75"
                />
                {fieldErrors.note ? (
                  <p className="text-xs font-medium text-[var(--accent-skillet-ink)]">
                    {fieldErrors.note}
                  </p>
                ) : null}
              </div>

              {/* Subtotal & Delivery Fee Summary */}
              <div className="order-summary space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--ink-secondary)]">
                    {copy.cart.subtotalLabel}
                  </span>
                  <span className="tabular font-semibold text-[var(--ink-primary)]">
                    {formatVnd(summary.subtotalVnd)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--ink-secondary)]">
                    {copy.cart.deliveryFeeLabel}
                  </span>
                  <span
                    className={
                      fulfillmentMode === 'delivery'
                        ? 'font-semibold text-[var(--accent-skillet-ink)]'
                        : 'text-[var(--ink-secondary)]'
                    }
                  >
                    {fulfillmentMode === 'delivery'
                      ? copy.cart.deliveryFeePendingValue
                      : copy.cart.deliveryFeeNotApplicable}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border-hairline)]">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {copy.cart.totalLabel}
                  </span>
                  <span className="tabular text-base font-bold text-[var(--ink-primary)]">
                    {fulfillmentMode === 'delivery'
                      ? copy.cart.totalPendingText
                      : formatVnd(summary.subtotalVnd)}
                  </span>
                </div>
              </div>

              {/* Error Alert with Retry + 1-tap tel: fallback */}
              {submitError ? (
                <div
                  role="alert"
                  className="rounded-[3px] border border-[var(--accent-skillet)] bg-[#F9EFEA] p-4 space-y-3 text-xs sm:text-sm"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircleIcon
                      size={18}
                      className="mt-0.5 shrink-0 text-[var(--accent-skillet-ink)]"
                    />
                    <div className="space-y-1 min-w-0">
                      <p className="font-semibold text-[var(--accent-skillet-ink)]">
                        {copy.cart.errorHeading}
                      </p>
                      <p className="text-[var(--ink-primary)]">{submitError}</p>
                      <p className="text-[var(--ink-secondary)]">
                        {copy.cart.fallbackPhoneGuidance}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void submitOrder()}
                      className="btn-tactile btn-tactile-compact btn-primary-light min-h-[44px] text-xs sm:text-sm"
                    >
                      {locale === 'vi' ? 'Thử gửi lại' : 'Retry order'}
                    </button>

                    {FALLBACK_PHONES.map((phone) => (
                      <a
                        key={phone.tel}
                        href={`tel:${phone.tel}`}
                        className="btn-tactile btn-tactile-compact btn-secondary-light min-h-[44px] text-xs sm:text-sm tabular"
                      >
                        <PhoneIcon size={14} />
                        <span>{phone.display}</span>
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* No online payment & privacy notice */}
              <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-ground)] px-3.5 py-2.5 text-xs text-[var(--ink-secondary)] space-y-1 leading-relaxed">
                <p className="font-medium text-[var(--ink-primary)]">
                  {noPaymentNoticeText}
                </p>
                <p>{copy.cart.privacyNotice}</p>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-tactile btn-primary-light w-full min-h-[48px] text-sm sm:text-base"
              >
                {isSubmitting ? copy.cart.submittingLabel : copy.cart.submitLabel}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
