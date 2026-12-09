-- Phượng Các Cafe & Food x Papaxốt Garden
-- PostgreSQL relational schema (Neon Serverless Postgres)

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  booking_code TEXT NOT NULL UNIQUE,
  idempotency_key TEXT UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  zone_or_brand TEXT NOT NULL CHECK (
    zone_or_brand IN (
      'garden_courtyard',
      'koi_pond_deck',
      'indoor_ac',
      'papaxot_garden',
      'no_preference'
    )
  ),
  booking_date TEXT NOT NULL,
  booking_time TEXT NOT NULL,
  guest_count INTEGER NOT NULL CHECK (guest_count >= 1 AND guest_count <= 50),
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK (
    status IN ('pending_confirmation', 'confirmed', 'declined', 'cancelled')
  ),
  staff_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_status_created
  ON bookings (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_zone_created
  ON bookings (zone_or_brand, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_date_time
  ON bookings (booking_date, booking_time);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  idempotency_key TEXT UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  fulfillment_mode TEXT NOT NULL CHECK (
    fulfillment_mode IN ('dine_in', 'takeaway', 'delivery')
  ),
  table_code TEXT,
  pickup_time TEXT,
  delivery_address TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK (
    status IN (
      'pending_confirmation',
      'confirmed',
      'preparing',
      'ready',
      'completed',
      'declined',
      'cancelled'
    )
  ),
  staff_note TEXT,
  subtotal_vnd INTEGER NOT NULL CHECK (subtotal_vnd >= 0),
  delivery_fee_vnd INTEGER CHECK (delivery_fee_vnd IS NULL OR delivery_fee_vnd >= 0),
  delivery_fee_status TEXT NOT NULL CHECK (
    delivery_fee_status IN ('not_applicable', 'pending_confirmation', 'confirmed')
  ),
  total_vnd INTEGER CHECK (total_vnd IS NULL OR total_vnd >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_status_created
  ON orders (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_mode_created
  ON orders (fulfillment_mode, created_at DESC);

CREATE TABLE IF NOT EXISTS order_kitchen_tickets (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  ticket_code TEXT NOT NULL UNIQUE,
  brand_id TEXT NOT NULL CHECK (brand_id IN ('phuong_cac', 'papaxot_garden')),
  status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK (
    status IN (
      'pending_confirmation',
      'confirmed',
      'preparing',
      'ready',
      'completed',
      'declined',
      'cancelled'
    )
  ),
  subtotal_vnd INTEGER NOT NULL CHECK (subtotal_vnd >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (order_id, brand_id)
);

CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_order_id
  ON order_kitchen_tickets (order_id);

CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_brand_status
  ON order_kitchen_tickets (brand_id, status);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  ticket_id TEXT NOT NULL REFERENCES order_kitchen_tickets(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  brand_id TEXT NOT NULL CHECK (brand_id IN ('phuong_cac', 'papaxot_garden')),
  category_id TEXT NOT NULL,
  item_name_vi TEXT NOT NULL,
  item_name_en TEXT NOT NULL,
  unit_price_vnd INTEGER NOT NULL CHECK (unit_price_vnd >= 0),
  quantity INTEGER NOT NULL CHECK (quantity >= 1 AND quantity <= 50),
  line_total_vnd INTEGER NOT NULL CHECK (line_total_vnd >= 0),
  note TEXT
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id
  ON order_items (order_id);

CREATE INDEX IF NOT EXISTS idx_order_items_ticket_id
  ON order_items (ticket_id);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_token_hash
  ON admin_sessions (token_hash);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at
  ON admin_sessions (expires_at);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_username
  ON admin_sessions (username);

CREATE TABLE IF NOT EXISTS staff_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
  password_hash TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_users_username
  ON staff_users (username);
