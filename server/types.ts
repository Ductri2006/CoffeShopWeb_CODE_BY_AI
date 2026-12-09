export const BRAND_IDS = ['phuong_cac', 'papaxot_garden'] as const;
export type BrandId = (typeof BRAND_IDS)[number];

export const BOOKING_ZONES = [
  'garden_courtyard',
  'koi_pond_deck',
  'indoor_ac',
  'papaxot_garden',
  'no_preference',
] as const;
export type BookingZone = (typeof BOOKING_ZONES)[number];

export const BOOKING_STATUSES = [
  'pending_confirmation',
  'confirmed',
  'declined',
  'cancelled',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const FULFILLMENT_MODES = ['dine_in', 'takeaway', 'delivery'] as const;
export type FulfillmentMode = (typeof FULFILLMENT_MODES)[number];

export const ORDER_STATUSES = [
  'pending_confirmation',
  'confirmed',
  'preparing',
  'ready',
  'completed',
  'declined',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const DELIVERY_FEE_STATUSES = [
  'not_applicable',
  'pending_confirmation',
  'confirmed',
] as const;
export type DeliveryFeeStatus = (typeof DELIVERY_FEE_STATUSES)[number];

export type BackendMode = 'postgres' | 'sqlite' | 'unconfigured';

export interface HealthResponse {
  ok: boolean;
  mode: BackendMode;
  menuItems: number;
  error?: string;
  message?: string;
}

export interface ApiErrorPayload {
  error: string;
  message: string;
  details?: Record<string, string>;
}

export interface CatalogItem {
  itemId: string;
  brandId: BrandId;
  categoryId: string;
  itemNameVi: string;
  itemNameEn: string;
  unitPriceVnd: number;
  image?: string;
}

export interface BookingPayload {
  customerName: string;
  customerPhone: string;
  zoneOrBrand: BookingZone;
  bookingDate: string;
  bookingTime: string;
  guestCount: number;
  note?: string;
}

export interface BookingRecord {
  id: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  zoneOrBrand: BookingZone;
  bookingDate: string;
  bookingTime: string;
  guestCount: number;
  note: string | null;
  status: BookingStatus;
  staffNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BookingCreateResponse {
  booking: BookingRecord;
  deduplicated: boolean;
}

export interface OrderItemInput {
  itemId: string;
  quantity: number;
  note?: string;
}

export interface OrderPayload {
  customerName: string;
  customerPhone: string;
  fulfillmentMode: FulfillmentMode;
  tableCode?: string;
  pickupTime?: string;
  deliveryAddress?: string;
  note?: string;
  items: OrderItemInput[];
}

export interface OrderItemSnapshot {
  id: string;
  orderId: string;
  ticketId: string;
  itemId: string;
  brandId: BrandId;
  categoryId: string;
  itemNameVi: string;
  itemNameEn: string;
  unitPriceVnd: number;
  quantity: number;
  lineTotalVnd: number;
  note: string | null;
}

export interface KitchenTicketRecord {
  id: string;
  orderId: string;
  ticketCode: string;
  brandId: BrandId;
  status: OrderStatus;
  subtotalVnd: number;
  items: OrderItemSnapshot[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  fulfillmentMode: FulfillmentMode;
  tableCode: string | null;
  pickupTime: string | null;
  deliveryAddress: string | null;
  note: string | null;
  status: OrderStatus;
  staffNote: string | null;
  subtotalVnd: number;
  deliveryFeeVnd: number | null;
  deliveryFeeStatus: DeliveryFeeStatus;
  totalVnd: number | null;
  kitchenTickets: KitchenTicketRecord[];
  items: OrderItemSnapshot[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderCreateResponse {
  order: OrderRecord;
  deduplicated: boolean;
}

export const STAFF_ROLES = ['admin', 'staff'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export interface AdminUser {
  username: string;
  displayName: string;
  role: StaffRole;
  isRootAdmin: boolean;
}

export interface StaffUserRecord {
  id: string;
  username: string;
  displayName: string;
  role: StaffRole;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffUserInternalRecord extends StaffUserRecord {
  passwordHash: string;
}

export interface CreateStaffUserPayload {
  username: string;
  displayName: string;
  role: StaffRole;
  password: string;
}

export interface UpdateStaffUserPatch {
  displayName?: string;
  role?: StaffRole;
  isActive?: boolean;
  newPassword?: string;
}

export interface AdminSessionRecord {
  id: string;
  username: string;
  tokenHash: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface AdminBookingPatch {
  status?: BookingStatus;
  staffNote?: string | null;
}

export interface KitchenTicketUpdateInput {
  brandId: BrandId;
  status: OrderStatus;
}

export interface AdminOrderPatch {
  status?: OrderStatus;
  staffNote?: string | null;
  deliveryFeeVnd?: number;
  kitchenTicketUpdates?: KitchenTicketUpdateInput[];
}

export interface BookingFilter {
  status?: BookingStatus;
  zone?: BookingZone;
}

export interface OrderFilter {
  status?: OrderStatus;
  kitchen?: BrandId;
  mode?: FulfillmentMode;
}
