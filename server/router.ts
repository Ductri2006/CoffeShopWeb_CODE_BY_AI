import {
  AuthConfigError,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  getRootAdminUsername,
  hashScryptPassword,
  mintAdminSession,
  parseSessionCookieFromRequest,
  verifyAdminCredentials,
  verifyScryptPassword,
  verifySignedCookieToken,
} from './auth.ts';
import { getCatalogCount, getCatalogItem } from './catalog.ts';
import {
  BackendUnconfiguredError,
  checkHealth,
  createAdminSession,
  createBooking,
  createOrder,
  createStaffUser,
  DbValidationError,
  findStaffUserById,
  findStaffUserByUsername,
  findValidAdminSession,
  listBookings,
  listOrders,
  listStaffUsers,
  revokeAdminSession,
  revokeAdminSessionsByUsername,
  updateBooking,
  updateOrder,
  updateStaffUser,
  type OrderItemDraft,
} from './db.ts';
import {
  BOOKING_STATUSES,
  BOOKING_ZONES,
  BRAND_IDS,
  FULFILLMENT_MODES,
  ORDER_STATUSES,
  STAFF_ROLES,
  type AdminBookingPatch,
  type AdminOrderPatch,
  type BookingFilter,
  type BookingStatus,
  type BookingZone,
  type BrandId,
  type FulfillmentMode,
  type KitchenTicketUpdateInput,
  type OrderFilter,
  type OrderStatus,
  type StaffRole,
} from './types.ts';

class HttpValidationError extends Error {
  readonly code: string;
  readonly details?: Record<string, string>;

  constructor(code: string, message: string, details?: Record<string, string>) {
    super(message);
    this.name = 'HttpValidationError';
    this.code = code;
    this.details = details;
  }
}

const FORBIDDEN_PAYMENT_KEY_PATTERN =
  /^(?:card|card_?number|credit_?card|debit_?card|cvv|cvc|pan|expiry|exp_?month|exp_?year|card_?holder|payment_?token|stripe_?token|payment_?method|vnpay|momo_?token)$/i;

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, value);
    }
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function errorResponse(
  status: number,
  error: string,
  message: string,
  details?: Record<string, string>,
): Response {
  return jsonResponse(
    details ? { error, message, details } : { error, message },
    status,
  );
}

async function parseJsonObject(request: Request): Promise<Record<string, unknown>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new HttpValidationError('INVALID_JSON', 'Request body must be valid JSON.');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new HttpValidationError('INVALID_BODY', 'Request body must be a JSON object.');
  }
  return raw as Record<string, unknown>;
}

function findForbiddenPaymentKey(value: unknown, depth = 0): string | null {
  if (depth > 5 || !value || typeof value !== 'object') {
    return null;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = findForbiddenPaymentKey(entry, depth + 1);
      if (found) return found;
    }
    return null;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_PAYMENT_KEY_PATTERN.test(key)) {
      return key;
    }
    const found = findForbiddenPaymentKey(nested, depth + 1);
    if (found) return found;
  }
  return null;
}

function readIdempotencyKey(request: Request): string | null {
  const raw = request.headers.get('idempotency-key');
  if (raw === null) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 128 || /[\r\n\0]/.test(trimmed)) {
    throw new HttpValidationError(
      'INVALID_IDEMPOTENCY_KEY',
      'Idempotency-Key header must be 1 to 128 printable characters.',
    );
  }
  return trimmed;
}

function requireNonEmptyString(
  value: unknown,
  field: string,
  maxLength: number,
  minLength = 1,
): string {
  if (typeof value !== 'string') {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      `${field} must be a string.`,
      { [field]: 'Required' },
    );
  }
  const trimmed = value.trim();
  if (trimmed.length < minLength || trimmed.length > maxLength) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      `${field} must be between ${minLength} and ${maxLength} characters.`,
      { [field]: `Length must be ${minLength}..${maxLength}` },
    );
  }
  return trimmed;
}

function readOptionalNote(
  value: unknown,
  field: string,
  maxLength: number,
): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      `${field} must be a string.`,
      { [field]: 'Invalid type' },
    );
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > maxLength) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      `${field} must be at most ${maxLength} characters.`,
      { [field]: `Max ${maxLength} characters` },
    );
  }
  return trimmed;
}

function normalizeAndValidatePhone(value: unknown): string {
  if (typeof value !== 'string') {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'customerPhone must be a string.',
      { customerPhone: 'Required' },
    );
  }
  const cleaned = value.trim().replace(/[\s.\-()]+/g, '');
  const digitsOnly = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  if (!/^\d{8,15}$/.test(digitsOnly)) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'customerPhone must contain 8 to 15 digits.',
      { customerPhone: 'Invalid phone number' },
    );
  }
  return cleaned;
}

function isEnumValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function validateFutureHcmDateTime(bookingDate: unknown, bookingTime: unknown): {
  bookingDate: string;
  bookingTime: string;
} {
  if (typeof bookingDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'bookingDate must use YYYY-MM-DD format.',
      { bookingDate: 'Expected YYYY-MM-DD' },
    );
  }
  if (typeof bookingTime !== 'string' || !/^\d{2}:\d{2}$/.test(bookingTime)) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'bookingTime must use HH:MM format.',
      { bookingTime: 'Expected HH:MM' },
    );
  }

  const [yearStr, monthStr, dayStr] = bookingDate.split('-');
  const [hourStr, minuteStr] = bookingTime.split(':');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const hour = Number(hourStr);
  const minute = Number(minuteStr);

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    year < 2000 ||
    year > 2100 ||
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'bookingDate is not a valid calendar date.',
      { bookingDate: 'Invalid date' },
    );
  }

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'bookingTime is not a valid 24-hour time.',
      { bookingTime: 'Invalid time' },
    );
  }

  // Asia/Ho_Chi_Minh is fixed UTC+7 (no DST).
  const bookingUtcMs = Date.UTC(year, month - 1, day, hour - 7, minute, 0, 0);
  if (bookingUtcMs <= Date.now()) {
    throw new HttpValidationError(
      'INVALID_BOOKING_TIME',
      'Booking date and time must be in the future (Asia/Ho_Chi_Minh).',
      { bookingDate: 'Must be in the future', bookingTime: 'Must be in the future' },
    );
  }

  return { bookingDate, bookingTime };
}

function validatePickupTime(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'pickupTime must be a string.',
      { pickupTime: 'Invalid type' },
    );
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (/^asap$/i.test(trimmed)) {
    return 'asap';
  }
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
    return trimmed;
  }
  throw new HttpValidationError(
    'VALIDATION_ERROR',
    'pickupTime must be HH:MM (24-hour) or asap.',
    { pickupTime: 'Expected HH:MM or asap' },
  );
}

interface AuthenticatedAdmin {
  sessionId: string;
  username: string;
  displayName: string;
  role: StaffRole;
  isRootAdmin: boolean;
  tokenHash: string;
}

async function authenticateAdmin(request: Request): Promise<AuthenticatedAdmin | null> {
  const cookieVal = parseSessionCookieFromRequest(request);
  if (!cookieVal) {
    return null;
  }
  const verified = verifySignedCookieToken(cookieVal);
  if (!verified) {
    return null;
  }
  const session = await findValidAdminSession(verified.tokenHash);
  if (!session || session.id !== verified.sessionId) {
    return null;
  }

  const rootUsername = getRootAdminUsername();
  if (session.username.toLowerCase() === rootUsername.toLowerCase()) {
    return {
      sessionId: session.id,
      username: rootUsername,
      displayName: rootUsername,
      role: 'admin',
      isRootAdmin: true,
      tokenHash: verified.tokenHash,
    };
  }

  const staff = await findStaffUserByUsername(session.username);
  if (!staff || !staff.isActive) {
    return null;
  }

  return {
    sessionId: session.id,
    username: staff.username,
    displayName: staff.displayName,
    role: staff.role,
    isRootAdmin: false,
    tokenHash: verified.tokenHash,
  };
}

async function handleHealth(): Promise<Response> {
  const menuItems = getCatalogCount();
  try {
    const { mode } = await checkHealth();
    return jsonResponse({ ok: true, mode, menuItems }, 200);
  } catch (err) {
    if (err instanceof BackendUnconfiguredError) {
      return jsonResponse(
        {
          ok: false,
          mode: 'unconfigured',
          menuItems,
          error: 'BACKEND_UNCONFIGURED',
          message: err.message,
        },
        503,
      );
    }
    throw err;
  }
}

async function handleCreateBooking(request: Request): Promise<Response> {
  const idempotencyKey = readIdempotencyKey(request);
  const body = await parseJsonObject(request);

  const customerName = requireNonEmptyString(body.customerName, 'customerName', 120);
  const customerPhone = normalizeAndValidatePhone(body.customerPhone);

  if (!isEnumValue<BookingZone>(body.zoneOrBrand, BOOKING_ZONES)) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'zoneOrBrand is invalid.',
      { zoneOrBrand: `Expected one of: ${BOOKING_ZONES.join(', ')}` },
    );
  }

  const { bookingDate, bookingTime } = validateFutureHcmDateTime(
    body.bookingDate,
    body.bookingTime,
  );

  if (
    typeof body.guestCount !== 'number' ||
    !Number.isInteger(body.guestCount) ||
    body.guestCount < 1 ||
    body.guestCount > 50
  ) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'guestCount must be an integer between 1 and 50.',
      { guestCount: 'Expected integer 1..50' },
    );
  }

  const note = readOptionalNote(body.note, 'note', 500);

  const result = await createBooking({
    idempotencyKey,
    customerName,
    customerPhone,
    zoneOrBrand: body.zoneOrBrand,
    bookingDate,
    bookingTime,
    guestCount: body.guestCount,
    note,
  });

  return jsonResponse(result, result.deduplicated ? 200 : 201);
}

async function handleCreateOrder(request: Request): Promise<Response> {
  const idempotencyKey = readIdempotencyKey(request);
  const body = await parseJsonObject(request);

  const forbiddenKey = findForbiddenPaymentKey(body);
  if (forbiddenKey) {
    throw new HttpValidationError(
      'UNSUPPORTED_PAYMENT_FIELDS',
      `Card or online payment field "${forbiddenKey}" is not accepted by this endpoint.`,
      { [forbiddenKey]: 'Online payment is not supported' },
    );
  }

  const customerName = requireNonEmptyString(body.customerName, 'customerName', 120);
  const customerPhone = normalizeAndValidatePhone(body.customerPhone);

  if (!isEnumValue<FulfillmentMode>(body.fulfillmentMode, FULFILLMENT_MODES)) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'fulfillmentMode is invalid.',
      { fulfillmentMode: `Expected one of: ${FULFILLMENT_MODES.join(', ')}` },
    );
  }

  let tableCode: string | null = null;
  let pickupTime: string | null = null;
  let deliveryAddress: string | null = null;

  if (body.fulfillmentMode === 'dine_in') {
    tableCode = requireNonEmptyString(body.tableCode, 'tableCode', 40);
  } else if (body.fulfillmentMode === 'takeaway') {
    pickupTime = validatePickupTime(body.pickupTime);
  } else if (body.fulfillmentMode === 'delivery') {
    deliveryAddress = requireNonEmptyString(
      body.deliveryAddress,
      'deliveryAddress',
      300,
      4,
    );
  }

  const note = readOptionalNote(body.note, 'note', 500);

  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'items must be a non-empty array of at most 100 items.',
      { items: 'Required non-empty array' },
    );
  }

  const itemDrafts: OrderItemDraft[] = [];
  let subtotalVnd = 0;

  for (let i = 0; i < body.items.length; i += 1) {
    const rawItem = body.items[i];
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      throw new HttpValidationError(
        'VALIDATION_ERROR',
        `items[${i}] must be an object.`,
        { [`items.${i}`]: 'Invalid item entry' },
      );
    }
    const entry = rawItem as Record<string, unknown>;
    const itemId = requireNonEmptyString(entry.itemId, `items[${i}].itemId`, 120);
    const catalogItem = getCatalogItem(itemId);
    if (!catalogItem) {
      throw new HttpValidationError(
        'UNKNOWN_ITEM',
        `Unknown menu itemId: ${itemId}`,
        { [`items.${i}.itemId`]: 'Unknown itemId' },
      );
    }

    if (
      typeof entry.quantity !== 'number' ||
      !Number.isInteger(entry.quantity) ||
      entry.quantity < 1 ||
      entry.quantity > 50
    ) {
      throw new HttpValidationError(
        'VALIDATION_ERROR',
        `items[${i}].quantity must be an integer between 1 and 50.`,
        { [`items.${i}.quantity`]: 'Expected integer 1..50' },
      );
    }

    const itemNote = readOptionalNote(entry.note, `items[${i}].note`, 250);
    const lineTotalVnd = catalogItem.unitPriceVnd * entry.quantity;
    subtotalVnd += lineTotalVnd;

    // Strictly use server catalog values; ignore any client-supplied price/name/brand fields.
    itemDrafts.push({
      itemId: catalogItem.itemId,
      brandId: catalogItem.brandId,
      categoryId: catalogItem.categoryId,
      itemNameVi: catalogItem.itemNameVi,
      itemNameEn: catalogItem.itemNameEn,
      unitPriceVnd: catalogItem.unitPriceVnd,
      quantity: entry.quantity,
      lineTotalVnd,
      note: itemNote,
    });
  }

  const isDelivery = body.fulfillmentMode === 'delivery';
  const result = await createOrder({
    idempotencyKey,
    customerName,
    customerPhone,
    fulfillmentMode: body.fulfillmentMode,
    tableCode,
    pickupTime,
    deliveryAddress,
    note,
    subtotalVnd,
    deliveryFeeVnd: isDelivery ? null : 0,
    deliveryFeeStatus: isDelivery ? 'pending_confirmation' : 'not_applicable',
    totalVnd: isDelivery ? null : subtotalVnd,
    items: itemDrafts,
  });

  return jsonResponse(result, result.deduplicated ? 200 : 201);
}

async function handleAdminLogin(request: Request): Promise<Response> {
  const body = await parseJsonObject(request);
  const username = requireNonEmptyString(body.username, 'username', 120);
  const password = requireNonEmptyString(body.password, 'password', 200);

  let user = verifyAdminCredentials(username, password);
  if (!user) {
    const normalized = username.trim().toLowerCase();
    const staff = await findStaffUserByUsername(normalized);
    if (!staff || !staff.isActive || !verifyScryptPassword(password, staff.passwordHash)) {
      return errorResponse(401, 'INVALID_CREDENTIALS', 'Invalid username or password.');
    }
    user = {
      username: staff.username,
      displayName: staff.displayName,
      role: staff.role,
      isRootAdmin: false,
    };
  }

  const session = mintAdminSession();
  await createAdminSession({
    id: session.sessionId,
    username: user.username,
    tokenHash: session.tokenHash,
    expiresAt: session.expiresAt,
  });

  return jsonResponse(
    {
      authenticated: true,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      isRootAdmin: user.isRootAdmin,
      user,
    },
    200,
    { 'Set-Cookie': buildSessionCookieHeader(session.cookieValue, request) },
  );
}

async function handleAdminLogout(
  request: Request,
  admin: AuthenticatedAdmin,
): Promise<Response> {
  await revokeAdminSession(admin.tokenHash);
  return jsonResponse(
    { ok: true },
    200,
    { 'Set-Cookie': buildClearSessionCookieHeader(request) },
  );
}

async function handleAdminListBookings(url: URL): Promise<Response> {
  const filter: BookingFilter = {};
  const statusParam = url.searchParams.get('status')?.trim();
  if (statusParam && statusParam !== 'all') {
    if (!isEnumValue<BookingStatus>(statusParam, BOOKING_STATUSES)) {
      throw new HttpValidationError('VALIDATION_ERROR', 'Invalid booking status filter.');
    }
    filter.status = statusParam;
  }

  const zoneParam = url.searchParams.get('zone')?.trim();
  if (zoneParam && zoneParam !== 'all') {
    if (!isEnumValue<BookingZone>(zoneParam, BOOKING_ZONES)) {
      throw new HttpValidationError('VALIDATION_ERROR', 'Invalid booking zone filter.');
    }
    filter.zone = zoneParam;
  }

  const bookings = await listBookings(filter);
  return jsonResponse({ bookings }, 200);
}

async function handleAdminUpdateBooking(
  id: string,
  request: Request,
): Promise<Response> {
  const body = await parseJsonObject(request);
  const patch: AdminBookingPatch = {};

  if (body.status !== undefined) {
    if (!isEnumValue<BookingStatus>(body.status, BOOKING_STATUSES)) {
      throw new HttpValidationError(
        'VALIDATION_ERROR',
        'Invalid booking status.',
        { status: `Expected one of: ${BOOKING_STATUSES.join(', ')}` },
      );
    }
    patch.status = body.status;
  }

  if (body.staffNote !== undefined) {
    patch.staffNote = readOptionalNote(body.staffNote, 'staffNote', 500);
  }

  if (patch.status === undefined && patch.staffNote === undefined) {
    throw new HttpValidationError(
      'EMPTY_UPDATE',
      'Provide at least one updatable field (status or staffNote).',
    );
  }

  const booking = await updateBooking(id, patch);
  if (!booking) {
    return errorResponse(404, 'NOT_FOUND', 'Booking not found.');
  }
  return jsonResponse({ booking }, 200);
}

async function handleAdminListOrders(url: URL): Promise<Response> {
  const filter: OrderFilter = {};

  const statusParam = url.searchParams.get('status')?.trim();
  if (statusParam && statusParam !== 'all') {
    if (!isEnumValue<OrderStatus>(statusParam, ORDER_STATUSES)) {
      throw new HttpValidationError('VALIDATION_ERROR', 'Invalid order status filter.');
    }
    filter.status = statusParam;
  }

  const kitchenParam = url.searchParams.get('kitchen')?.trim();
  if (kitchenParam && kitchenParam !== 'all') {
    if (!isEnumValue<BrandId>(kitchenParam, BRAND_IDS)) {
      throw new HttpValidationError('VALIDATION_ERROR', 'Invalid kitchen filter.');
    }
    filter.kitchen = kitchenParam;
  }

  const modeParam = url.searchParams.get('mode')?.trim();
  if (modeParam && modeParam !== 'all') {
    if (!isEnumValue<FulfillmentMode>(modeParam, FULFILLMENT_MODES)) {
      throw new HttpValidationError('VALIDATION_ERROR', 'Invalid fulfillmentMode filter.');
    }
    filter.mode = modeParam;
  }

  const orders = await listOrders(filter);
  return jsonResponse({ orders }, 200);
}

async function handleAdminUpdateOrder(
  id: string,
  request: Request,
): Promise<Response> {
  const body = await parseJsonObject(request);
  const patch: AdminOrderPatch = {};

  if (body.status !== undefined) {
    if (!isEnumValue<OrderStatus>(body.status, ORDER_STATUSES)) {
      throw new HttpValidationError(
        'VALIDATION_ERROR',
        'Invalid order status.',
        { status: `Expected one of: ${ORDER_STATUSES.join(', ')}` },
      );
    }
    patch.status = body.status;
  }

  if (body.staffNote !== undefined) {
    patch.staffNote = readOptionalNote(body.staffNote, 'staffNote', 500);
  }

  if (body.deliveryFeeVnd !== undefined) {
    if (
      typeof body.deliveryFeeVnd !== 'number' ||
      !Number.isInteger(body.deliveryFeeVnd) ||
      body.deliveryFeeVnd < 0 ||
      body.deliveryFeeVnd > 50_000_000
    ) {
      throw new HttpValidationError(
        'VALIDATION_ERROR',
        'deliveryFeeVnd must be a non-negative integer.',
        { deliveryFeeVnd: 'Expected integer >= 0' },
      );
    }
    patch.deliveryFeeVnd = body.deliveryFeeVnd;
  }

  if (body.kitchenTicketUpdates !== undefined) {
    if (!Array.isArray(body.kitchenTicketUpdates) || body.kitchenTicketUpdates.length === 0) {
      throw new HttpValidationError(
        'VALIDATION_ERROR',
        'kitchenTicketUpdates must be a non-empty array.',
      );
    }
    const updates: KitchenTicketUpdateInput[] = [];
    for (let i = 0; i < body.kitchenTicketUpdates.length; i += 1) {
      const entry = body.kitchenTicketUpdates[i];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        throw new HttpValidationError(
          'VALIDATION_ERROR',
          `kitchenTicketUpdates[${i}] must be an object.`,
        );
      }
      const record = entry as Record<string, unknown>;
      if (!isEnumValue<BrandId>(record.brandId, BRAND_IDS)) {
        throw new HttpValidationError(
          'VALIDATION_ERROR',
          `kitchenTicketUpdates[${i}].brandId is invalid.`,
        );
      }
      if (!isEnumValue<OrderStatus>(record.status, ORDER_STATUSES)) {
        throw new HttpValidationError(
          'VALIDATION_ERROR',
          `kitchenTicketUpdates[${i}].status is invalid.`,
        );
      }
      updates.push({ brandId: record.brandId, status: record.status });
    }
    patch.kitchenTicketUpdates = updates;
  }

  if (
    patch.status === undefined &&
    patch.staffNote === undefined &&
    patch.deliveryFeeVnd === undefined &&
    patch.kitchenTicketUpdates === undefined
  ) {
    throw new HttpValidationError(
      'EMPTY_UPDATE',
      'Provide at least one updatable field.',
    );
  }

  const order = await updateOrder(id, patch);
  if (!order) {
    return errorResponse(404, 'NOT_FOUND', 'Order not found.');
  }
  return jsonResponse({ order }, 200);
}

const STAFF_USERNAME_RE = /^[a-z0-9._-]{3,32}$/;

async function handleAdminListStaff(): Promise<Response> {
  const staff = await listStaffUsers();
  return jsonResponse(
    {
      rootAdminUsername: getRootAdminUsername(),
      staff,
    },
    200,
  );
}

async function handleAdminCreateStaff(
  request: Request,
  admin: AuthenticatedAdmin,
): Promise<Response> {
  const body = await parseJsonObject(request);
  const rawUsername = requireNonEmptyString(body.username, 'username', 32, 3);
  const username = rawUsername.toLowerCase();
  if (!STAFF_USERNAME_RE.test(username)) {
    throw new HttpValidationError(
      'VALIDATION_ERROR',
      'username must be 3 to 32 lowercase characters (a-z, 0-9, ., _, -).',
      { username: 'Expected 3-32 lowercase characters (a-z, 0-9, ., _, -)' },
    );
  }

  const rootUsername = getRootAdminUsername();
  if (username === rootUsername.toLowerCase()) {
    return errorResponse(
      409,
      'USERNAME_TAKEN',
      `Staff username "${username}" conflicts with the root admin account.`,
    );
  }

  const displayName = requireNonEmptyString(body.displayName, 'displayName', 80, 1);
  const password = requireNonEmptyString(body.password, 'password', 128, 8);

  let role: StaffRole = 'staff';
  if (body.role !== undefined) {
    if (!isEnumValue<StaffRole>(body.role, STAFF_ROLES)) {
      throw new HttpValidationError(
        'VALIDATION_ERROR',
        'Invalid staff role.',
        { role: `Expected one of: ${STAFF_ROLES.join(', ')}` },
      );
    }
    role = body.role;
  }

  const passwordHash = hashScryptPassword(password);
  const staffUser = await createStaffUser({
    username,
    displayName,
    role,
    passwordHash,
    createdBy: admin.username,
  });

  return jsonResponse({ staffUser }, 201);
}

async function handleAdminUpdateStaff(
  id: string,
  request: Request,
  admin: AuthenticatedAdmin,
): Promise<Response> {
  const existing = await findStaffUserById(id);
  if (!existing) {
    return errorResponse(404, 'NOT_FOUND', 'Staff account not found.');
  }

  const body = await parseJsonObject(request);
  const patch: {
    displayName?: string;
    role?: StaffRole;
    isActive?: boolean;
    passwordHash?: string;
  } = {};

  if (body.displayName !== undefined) {
    patch.displayName = requireNonEmptyString(body.displayName, 'displayName', 80, 1);
  }

  if (body.role !== undefined) {
    if (!isEnumValue<StaffRole>(body.role, STAFF_ROLES)) {
      throw new HttpValidationError(
        'VALIDATION_ERROR',
        'Invalid staff role.',
        { role: `Expected one of: ${STAFF_ROLES.join(', ')}` },
      );
    }
    patch.role = body.role;
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') {
      throw new HttpValidationError(
        'VALIDATION_ERROR',
        'isActive must be a boolean.',
        { isActive: 'Expected boolean' },
      );
    }
    patch.isActive = body.isActive;
  }

  let passwordReset = false;
  if (body.newPassword !== undefined) {
    const newPassword = requireNonEmptyString(body.newPassword, 'newPassword', 128, 8);
    patch.passwordHash = hashScryptPassword(newPassword);
    passwordReset = true;
  }

  if (
    patch.displayName === undefined &&
    patch.role === undefined &&
    patch.isActive === undefined &&
    patch.passwordHash === undefined
  ) {
    throw new HttpValidationError(
      'EMPTY_UPDATE',
      'Provide at least one updatable field (displayName, role, isActive, newPassword).',
    );
  }

  const isSelf = existing.username.toLowerCase() === admin.username.toLowerCase();
  if (isSelf && (patch.isActive === false || patch.role === 'staff')) {
    throw new HttpValidationError(
      'SELF_LOCKOUT_FORBIDDEN',
      'You cannot lock or demote your own active admin account.',
    );
  }

  const staffUser = await updateStaffUser(id, patch);
  if (!staffUser) {
    return errorResponse(404, 'NOT_FOUND', 'Staff account not found.');
  }

  if (patch.isActive === false || passwordReset) {
    await revokeAdminSessionsByUsername(staffUser.username);
  }

  return jsonResponse({ staffUser }, 200);
}

export async function handleApiRequest(request: Request): Promise<Response> {
  const method = request.method.toUpperCase();
  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        Allow: 'GET, POST, PATCH, DELETE, OPTIONS',
        'Cache-Control': 'no-store',
      },
    });
  }

  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';

  try {
    if (pathname === '/api/health') {
      if (method !== 'GET') {
        return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET for /api/health.');
      }
      return await handleHealth();
    }

    if (pathname === '/api/bookings') {
      if (method !== 'POST') {
        return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST for /api/bookings.');
      }
      return await handleCreateBooking(request);
    }

    if (pathname === '/api/orders') {
      if (method !== 'POST') {
        return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST for /api/orders.');
      }
      return await handleCreateOrder(request);
    }

    if (pathname === '/api/admin/login') {
      if (method !== 'POST') {
        return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST for /api/admin/login.');
      }
      return await handleAdminLogin(request);
    }

    if (pathname === '/api/admin' || pathname.startsWith('/api/admin/')) {
      const admin = await authenticateAdmin(request);
      if (!admin) {
        return errorResponse(401, 'UNAUTHORIZED', 'Staff authentication required.');
      }

      if (pathname === '/api/admin/logout') {
        if (method !== 'POST') {
          return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST for /api/admin/logout.');
        }
        return await handleAdminLogout(request, admin);
      }

      if (pathname === '/api/admin/me') {
        if (method !== 'GET') {
          return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET for /api/admin/me.');
        }
        return jsonResponse(
          {
            authenticated: true,
            username: admin.username,
            displayName: admin.displayName,
            role: admin.role,
            isRootAdmin: admin.isRootAdmin,
            user: {
              username: admin.username,
              displayName: admin.displayName,
              role: admin.role,
              isRootAdmin: admin.isRootAdmin,
            },
          },
          200,
        );
      }

      if (pathname === '/api/admin/staff') {
        if (admin.role !== 'admin') {
          return errorResponse(403, 'FORBIDDEN', 'Admin role required.');
        }
        if (method === 'GET') {
          return await handleAdminListStaff();
        }
        if (method === 'POST') {
          return await handleAdminCreateStaff(request, admin);
        }
        return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET or POST for /api/admin/staff.');
      }

      const staffMatch = pathname.match(/^\/api\/admin\/staff\/([^/]+)$/);
      if (staffMatch) {
        if (admin.role !== 'admin') {
          return errorResponse(403, 'FORBIDDEN', 'Admin role required.');
        }
        if (method !== 'PATCH') {
          return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use PATCH for /api/admin/staff/:id.');
        }
        return await handleAdminUpdateStaff(
          decodeURIComponent(staffMatch[1]),
          request,
          admin,
        );
      }

      if (pathname === '/api/admin/bookings') {
        if (method !== 'GET') {
          return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET for /api/admin/bookings.');
        }
        return await handleAdminListBookings(url);
      }

      const bookingMatch = pathname.match(/^\/api\/admin\/bookings\/([^/]+)$/);
      if (bookingMatch) {
        if (method !== 'PATCH') {
          return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use PATCH for /api/admin/bookings/:id.');
        }
        return await handleAdminUpdateBooking(decodeURIComponent(bookingMatch[1]), request);
      }

      if (pathname === '/api/admin/orders') {
        if (method !== 'GET') {
          return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET for /api/admin/orders.');
        }
        return await handleAdminListOrders(url);
      }

      const orderMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)$/);
      if (orderMatch) {
        if (method !== 'PATCH') {
          return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use PATCH for /api/admin/orders/:id.');
        }
        return await handleAdminUpdateOrder(decodeURIComponent(orderMatch[1]), request);
      }

      return errorResponse(404, 'NOT_FOUND', 'Admin endpoint not found.');
    }

    return errorResponse(404, 'NOT_FOUND', 'API route not found.');
  } catch (err) {
    if (err instanceof HttpValidationError) {
      return errorResponse(400, err.code, err.message, err.details);
    }
    if (err instanceof DbValidationError) {
      const status = err.code === 'USERNAME_TAKEN' ? 409 : 400;
      return errorResponse(status, err.code, err.message);
    }
    if (err instanceof BackendUnconfiguredError || err instanceof AuthConfigError) {
      return errorResponse(503, 'BACKEND_UNCONFIGURED', err.message);
    }
    console.error('[api] Unexpected error:', err);
    return errorResponse(500, 'INTERNAL_SERVER_ERROR', 'Unexpected server error.');
  }
}
