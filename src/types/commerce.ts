import type { BrandKey, LocalizedText } from './content.ts';

export type FulfillmentMode = 'dine_in' | 'takeaway' | 'delivery';

export type BookingZone =
  | 'garden_courtyard'
  | 'koi_pond_deck'
  | 'indoor_ac'
  | 'papaxot_garden'
  | 'no_preference';

export type BookingStatus =
  | 'pending_confirmation'
  | 'confirmed'
  | 'declined'
  | 'cancelled';

export type OrderStatus =
  | 'pending_confirmation'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'declined'
  | 'cancelled';

export type DeliveryFeeStatus =
  | 'not_applicable'
  | 'pending_confirmation'
  | 'confirmed';

export interface CartLine {
  itemId: string;
  brandId: BrandKey;
  categoryId: string;
  name: LocalizedText;
  unitPriceVnd: number;
  quantity: number;
  image?: string;
  note?: string;
}

export interface KitchenCartGroup {
  brandId: BrandKey;
  lines: CartLine[];
  itemCount: number;
  subtotalVnd: number;
}

export interface CartSummary {
  totalCount: number;
  subtotalVnd: number;
  kitchenCount: number;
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
  deduplicated?: boolean;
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
  id?: string;
  itemId: string;
  brandId: BrandKey;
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
  orderId?: string;
  brandId: BrandKey;
  status: OrderStatus;
  subtotalVnd: number;
  itemCount?: number;
  items?: OrderItemSnapshot[];
  createdAt?: string;
  updatedAt?: string;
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
  subtotalVnd: number;
  deliveryFeeVnd: number | null;
  deliveryFeeStatus: DeliveryFeeStatus;
  totalVnd: number | null;
  staffNote: string | null;
  kitchenTickets: KitchenTicketRecord[];
  items: OrderItemSnapshot[];
  createdAt: string;
  updatedAt: string;
  deduplicated?: boolean;
}

export interface AdminBookingPatch {
  status?: BookingStatus;
  staffNote?: string | null;
}

export interface AdminKitchenTicketPatch {
  brandId: BrandKey;
  status: OrderStatus;
}

export interface AdminOrderPatch {
  status?: OrderStatus;
  kitchenTicketUpdates?: AdminKitchenTicketPatch[];
  staffNote?: string | null;
  deliveryFeeVnd?: number;
}

export type StaffRole = 'admin' | 'staff';

export interface AdminLoginPayload {
  username: string;
  password: string;
}

export interface AdminSessionInfo {
  authenticated: boolean;
  username: string;
  displayName?: string;
  role?: StaffRole;
  isRootAdmin?: boolean;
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

export interface StaffListResponse {
  rootAdminUsername: string;
  staff: StaffUserRecord[];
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

export interface AdminBookingsFilter {
  status?: BookingStatus | 'all';
  zone?: BookingZone | 'all';
}

export interface AdminOrdersFilter {
  status?: OrderStatus | 'all';
  kitchen?: BrandKey | 'all';
  mode?: FulfillmentMode | 'all';
}

export interface ApiErrorPayload {
  error: string;
  message: string;
  details?: Record<string, unknown>;
}
