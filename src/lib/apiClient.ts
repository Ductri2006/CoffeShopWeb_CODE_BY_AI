import type {
  AdminBookingPatch,
  AdminBookingsFilter,
  AdminLoginPayload,
  AdminOrderPatch,
  AdminOrdersFilter,
  AdminSessionInfo,
  ApiErrorPayload,
  BookingPayload,
  BookingRecord,
  CreateStaffUserPayload,
  OrderPayload,
  OrderRecord,
  StaffListResponse,
  StaffUserRecord,
  UpdateStaffUserPatch,
} from '../types/commerce.ts';
import { createIdempotencyKey } from './cartStore.ts';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.error === 'string' && typeof record.message === 'string'
  );
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(init.headers ?? {}),
      },
    });
  } catch (err) {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      err instanceof Error ? err.message : 'Network request failed',
    );
  }

  const parsed = await parseJsonSafe(response);

  if (!response.ok) {
    if (isApiErrorPayload(parsed)) {
      throw new ApiClientError(
        response.status,
        parsed.error,
        parsed.message,
        parsed.details,
      );
    }

    const fallbackMessage =
      response.statusText || `Request failed with status ${response.status}`;
    throw new ApiClientError(
      response.status,
      `HTTP_${response.status}`,
      fallbackMessage,
    );
  }

  if (parsed === null) {
    throw new ApiClientError(
      response.status,
      'INVALID_RESPONSE',
      'Empty or invalid JSON response from server',
    );
  }

  return parsed as T;
}

function buildQueryString(
  params: Record<string, string | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && value !== 'all') {
      search.set(key, value);
    }
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : '';
}

function unwrapSingle<T>(raw: unknown, key: string): T {
  if (raw && typeof raw === 'object' && key in raw) {
    return (raw as Record<string, unknown>)[key] as T;
  }
  return raw as T;
}

function unwrapList<T>(raw: unknown, key: string): T[] {
  if (Array.isArray(raw)) {
    return raw as T[];
  }
  if (raw && typeof raw === 'object' && key in raw) {
    const candidate = (raw as Record<string, unknown>)[key];
    if (Array.isArray(candidate)) {
      return candidate as T[];
    }
  }
  return [];
}

export async function createBooking(
  payload: BookingPayload,
  idempotencyKey?: string,
): Promise<BookingRecord> {
  const data = await requestJson<unknown>('/api/bookings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey ?? createIdempotencyKey(),
    },
    body: JSON.stringify(payload),
  });
  return unwrapSingle<BookingRecord>(data, 'booking');
}

export async function createOrder(
  payload: OrderPayload,
  idempotencyKey?: string,
): Promise<OrderRecord> {
  const data = await requestJson<unknown>('/api/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey ?? createIdempotencyKey(),
    },
    body: JSON.stringify(payload),
  });
  return unwrapSingle<OrderRecord>(data, 'order');
}

export async function adminLogin(
  payload: AdminLoginPayload,
): Promise<AdminSessionInfo> {
  return requestJson<AdminSessionInfo>('/api/admin/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': createIdempotencyKey(),
    },
    body: JSON.stringify(payload),
  });
}

export async function adminLogout(): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/admin/logout', {
    method: 'POST',
    headers: {
      'Idempotency-Key': createIdempotencyKey(),
    },
  });
}

export async function adminGetMe(): Promise<AdminSessionInfo> {
  return requestJson<AdminSessionInfo>('/api/admin/me', {
    method: 'GET',
  });
}

export async function adminListBookings(
  filter?: AdminBookingsFilter,
): Promise<BookingRecord[]> {
  const qs = buildQueryString({
    status: filter?.status,
    zone: filter?.zone,
  });
  const data = await requestJson<unknown>(`/api/admin/bookings${qs}`, {
    method: 'GET',
  });
  return unwrapList<BookingRecord>(data, 'bookings');
}

export async function adminUpdateBooking(
  id: string,
  patch: AdminBookingPatch,
): Promise<BookingRecord> {
  const data = await requestJson<unknown>(
    `/api/admin/bookings/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(patch),
    },
  );
  return unwrapSingle<BookingRecord>(data, 'booking');
}

export async function adminListOrders(
  filter?: AdminOrdersFilter,
): Promise<OrderRecord[]> {
  const qs = buildQueryString({
    status: filter?.status,
    kitchen: filter?.kitchen,
    mode: filter?.mode,
  });
  const data = await requestJson<unknown>(`/api/admin/orders${qs}`, {
    method: 'GET',
  });
  return unwrapList<OrderRecord>(data, 'orders');
}

export async function adminUpdateOrder(
  id: string,
  patch: AdminOrderPatch,
): Promise<OrderRecord> {
  const data = await requestJson<unknown>(
    `/api/admin/orders/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(patch),
    },
  );
  return unwrapSingle<OrderRecord>(data, 'order');
}

export async function adminListStaff(): Promise<StaffListResponse> {
  return requestJson<StaffListResponse>('/api/admin/staff', {
    method: 'GET',
  });
}

export async function adminCreateStaff(
  payload: CreateStaffUserPayload,
): Promise<StaffUserRecord> {
  const data = await requestJson<unknown>('/api/admin/staff', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': createIdempotencyKey(),
    },
    body: JSON.stringify(payload),
  });
  return unwrapSingle<StaffUserRecord>(data, 'staffUser');
}

export async function adminUpdateStaff(
  id: string,
  patch: UpdateStaffUserPatch,
): Promise<StaffUserRecord> {
  const data = await requestJson<unknown>(
    `/api/admin/staff/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(patch),
    },
  );
  return unwrapSingle<StaffUserRecord>(data, 'staffUser');
}
