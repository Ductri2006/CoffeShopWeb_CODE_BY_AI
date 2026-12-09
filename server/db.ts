import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import type {
  AdminBookingPatch,
  AdminOrderPatch,
  AdminSessionRecord,
  BackendMode,
  BookingFilter,
  BookingRecord,
  BookingStatus,
  BookingZone,
  BrandId,
  DeliveryFeeStatus,
  FulfillmentMode,
  KitchenTicketRecord,
  OrderFilter,
  OrderItemSnapshot,
  OrderRecord,
  OrderStatus,
  StaffRole,
  StaffUserInternalRecord,
  StaffUserRecord,
} from './types.ts';

export class BackendUnconfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackendUnconfiguredError';
  }
}

export class DbValidationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'DbValidationError';
    this.code = code;
  }
}

type SqlParam = string | number | null;
type DbRow = Record<string, unknown>;

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function generateCode(prefix: 'PC-B' | 'PC-O'): string {
  const bytes = randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `${prefix}-${suffix}`;
}

function ticketSuffixForBrand(brandId: BrandId): string {
  return brandId === 'phuong_cac' ? 'PC' : 'PX';
}

function toIsoString(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value);
}

function toNullableIsoString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return toIsoString(value);
}

function toNullableString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return String(value);
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return Number(value);
}

const PG_DDL_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    booking_code TEXT NOT NULL UNIQUE,
    idempotency_key TEXT UNIQUE,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    zone_or_brand TEXT NOT NULL CHECK (
      zone_or_brand IN ('garden_courtyard', 'koi_pond_deck', 'indoor_ac', 'papaxot_garden', 'no_preference')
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_status_created ON bookings (status, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_zone_created ON bookings (zone_or_brand, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_date_time ON bookings (booking_date, booking_time)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_code TEXT NOT NULL UNIQUE,
    idempotency_key TEXT UNIQUE,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    fulfillment_mode TEXT NOT NULL CHECK (fulfillment_mode IN ('dine_in', 'takeaway', 'delivery')),
    table_code TEXT,
    pickup_time TEXT,
    delivery_address TEXT,
    note TEXT,
    status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK (
      status IN ('pending_confirmation', 'confirmed', 'preparing', 'ready', 'completed', 'declined', 'cancelled')
    ),
    staff_note TEXT,
    subtotal_vnd INTEGER NOT NULL CHECK (subtotal_vnd >= 0),
    delivery_fee_vnd INTEGER CHECK (delivery_fee_vnd IS NULL OR delivery_fee_vnd >= 0),
    delivery_fee_status TEXT NOT NULL CHECK (delivery_fee_status IN ('not_applicable', 'pending_confirmation', 'confirmed')),
    total_vnd INTEGER CHECK (total_vnd IS NULL OR total_vnd >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders (status, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_mode_created ON orders (fulfillment_mode, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS order_kitchen_tickets (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    ticket_code TEXT NOT NULL UNIQUE,
    brand_id TEXT NOT NULL CHECK (brand_id IN ('phuong_cac', 'papaxot_garden')),
    status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK (
      status IN ('pending_confirmation', 'confirmed', 'preparing', 'ready', 'completed', 'declined', 'cancelled')
    ),
    subtotal_vnd INTEGER NOT NULL CHECK (subtotal_vnd >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (order_id, brand_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_order_id ON order_kitchen_tickets (order_id)`,
  `CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_brand_status ON order_kitchen_tickets (brand_id, status)`,
  `CREATE TABLE IF NOT EXISTS order_items (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id)`,
  `CREATE INDEX IF NOT EXISTS idx_order_items_ticket_id ON order_items (ticket_id)`,
  `CREATE TABLE IF NOT EXISTS admin_sessions (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_admin_sessions_token_hash ON admin_sessions (token_hash)`,
  `CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions (expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_admin_sessions_username ON admin_sessions (username)`,
  `CREATE TABLE IF NOT EXISTS staff_users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_staff_users_username ON staff_users (username)`,
];

type SQLInputValue = string | number | null | Uint8Array;

interface SqliteStatementLike {
  all: (...params: SQLInputValue[]) => unknown[];
  run: (...params: SQLInputValue[]) => unknown;
}

interface SqliteDatabaseLike {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatementLike;
  close: () => void;
}

const require = createRequire(import.meta.url);

let cachedSql: NeonQueryFunction<false, false> | null = null;
let cachedDatabaseUrl: string | null = null;
let pgSchemaReadyPromise: Promise<void> | null = null;

let cachedSqliteDb: SqliteDatabaseLike | null = null;
let cachedSqlitePath: string | null = null;

export function getBackendMode(): BackendMode {
  if (process.env.DATABASE_URL?.trim()) {
    return 'postgres';
  }
  if (process.env.ALLOW_LOCAL_DEV_STORE === '1' && !process.env.VERCEL) {
    return 'sqlite';
  }
  return 'unconfigured';
}

export function getSql(): NeonQueryFunction<false, false> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new BackendUnconfiguredError(
      'Database is not configured. Set DATABASE_URL or enable ALLOW_LOCAL_DEV_STORE=1 locally.',
    );
  }
  if (!cachedSql || cachedDatabaseUrl !== databaseUrl) {
    cachedSql = neon(databaseUrl);
    cachedDatabaseUrl = databaseUrl;
    pgSchemaReadyPromise = null;
  }
  return cachedSql;
}

async function getReadyPgSql(): Promise<NeonQueryFunction<false, false>> {
  const sql = getSql();
  if (!pgSchemaReadyPromise) {
    pgSchemaReadyPromise = sql
      .transaction((txn) => PG_DDL_STATEMENTS.map((ddl) => txn.query(ddl)))
      .then(() => undefined)
      .catch((err) => {
        pgSchemaReadyPromise = null;
        throw err;
      });
  }
  await pgSchemaReadyPromise;
  return sql;
}

function getSqliteDb(): SqliteDatabaseLike {
  const rawPath = process.env.LOCAL_DB_PATH?.trim() || '.local-db/phuongcac.sqlite';
  const resolvedPath = path.resolve(rawPath);

  if (!cachedSqliteDb || cachedSqlitePath !== resolvedPath) {
    if (cachedSqliteDb) {
      try {
        cachedSqliteDb.close();
      } catch {
        // Ignore close errors when switching local DB path in tests.
      }
    }
    mkdirSync(path.dirname(resolvedPath), { recursive: true });
    const sqliteMod = require('node:sqlite') as {
      DatabaseSync: new (
        filePath: string,
        options?: { timeout?: number },
      ) => SqliteDatabaseLike;
    };
    const db = new sqliteMod.DatabaseSync(resolvedPath, { timeout: 5000 });
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec('PRAGMA journal_mode = WAL;');
    for (const ddl of PG_DDL_STATEMENTS) {
      const sqliteDdl = ddl
        .replace(/\bTIMESTAMPTZ\b/g, 'TEXT')
        .replace(/DEFAULT NOW\(\)/g, '');
      db.exec(sqliteDdl);
    }
    cachedSqliteDb = db;
    cachedSqlitePath = resolvedPath;
  }

  return cachedSqliteDb;
}

function convertPgToSqlite(
  pgSql: string,
  params: readonly SqlParam[],
): { sql: string; params: SQLInputValue[] } {
  const sqliteParams: SQLInputValue[] = [];
  const sqliteSql = pgSql.replace(/\$(\d+)/g, (_match, rawIndex: string) => {
    const index = Number(rawIndex) - 1;
    sqliteParams.push(params[index] ?? null);
    return '?';
  });
  return { sql: sqliteSql, params: sqliteParams };
}

interface QueryStatement {
  sql: string;
  params?: readonly SqlParam[];
}

async function queryRows(sqlText: string, params: readonly SqlParam[] = []): Promise<DbRow[]> {
  const mode = getBackendMode();
  if (mode === 'unconfigured') {
    throw new BackendUnconfiguredError(
      'Database is not configured. Set DATABASE_URL or enable ALLOW_LOCAL_DEV_STORE=1 locally.',
    );
  }
  if (mode === 'postgres') {
    const sql = await getReadyPgSql();
    const rows = await sql.query(sqlText, [...params]);
    return rows as DbRow[];
  }
  const db = getSqliteDb();
  const converted = convertPgToSqlite(sqlText, params);
  return db.prepare(converted.sql).all(...converted.params) as DbRow[];
}

async function executeStatements(statements: readonly QueryStatement[]): Promise<void> {
  const mode = getBackendMode();
  if (mode === 'unconfigured') {
    throw new BackendUnconfiguredError(
      'Database is not configured. Set DATABASE_URL or enable ALLOW_LOCAL_DEV_STORE=1 locally.',
    );
  }
  if (mode === 'postgres') {
    const sql = await getReadyPgSql();
    await sql.transaction((txn) =>
      statements.map((stmt) => txn.query(stmt.sql, [...(stmt.params ?? [])])),
    );
    return;
  }

  const db = getSqliteDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const stmt of statements) {
      const converted = convertPgToSqlite(stmt.sql, stmt.params ?? []);
      db.prepare(converted.sql).run(...converted.params);
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors if transaction already aborted.
    }
    throw err;
  }
}

function isUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    return false;
  }
  const record = err as Record<string, unknown>;
  if (record.code === '23505') {
    return true;
  }
  if (record.errcode === 2067 || record.errcode === 1555) {
    return true;
  }
  const message = typeof record.message === 'string' ? record.message : '';
  return (
    message.includes('UNIQUE constraint failed') ||
    message.includes('duplicate key value violates unique constraint')
  );
}

function mapBookingRow(row: DbRow): BookingRecord {
  return {
    id: String(row.id),
    bookingCode: String(row.booking_code),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    zoneOrBrand: String(row.zone_or_brand) as BookingZone,
    bookingDate: String(row.booking_date),
    bookingTime: String(row.booking_time),
    guestCount: Number(row.guest_count),
    note: toNullableString(row.note),
    status: String(row.status) as BookingStatus,
    staffNote: toNullableString(row.staff_note),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

function mapOrderItemRow(row: DbRow): OrderItemSnapshot {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    ticketId: String(row.ticket_id),
    itemId: String(row.item_id),
    brandId: String(row.brand_id) as BrandId,
    categoryId: String(row.category_id),
    itemNameVi: String(row.item_name_vi),
    itemNameEn: String(row.item_name_en),
    unitPriceVnd: Number(row.unit_price_vnd),
    quantity: Number(row.quantity),
    lineTotalVnd: Number(row.line_total_vnd),
    note: toNullableString(row.note),
  };
}

function mapKitchenTicketRow(
  row: DbRow,
  itemsByTicketId: ReadonlyMap<string, OrderItemSnapshot[]>,
): KitchenTicketRecord {
  const id = String(row.id);
  return {
    id,
    orderId: String(row.order_id),
    ticketCode: String(row.ticket_code),
    brandId: String(row.brand_id) as BrandId,
    status: String(row.status) as OrderStatus,
    subtotalVnd: Number(row.subtotal_vnd),
    items: itemsByTicketId.get(id) ?? [],
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

function mapOrderRow(
  row: DbRow,
  ticketsByOrderId: ReadonlyMap<string, KitchenTicketRecord[]>,
  itemsByOrderId: ReadonlyMap<string, OrderItemSnapshot[]>,
): OrderRecord {
  const id = String(row.id);
  return {
    id,
    orderCode: String(row.order_code),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    fulfillmentMode: String(row.fulfillment_mode) as FulfillmentMode,
    tableCode: toNullableString(row.table_code),
    pickupTime: toNullableString(row.pickup_time),
    deliveryAddress: toNullableString(row.delivery_address),
    note: toNullableString(row.note),
    status: String(row.status) as OrderStatus,
    staffNote: toNullableString(row.staff_note),
    subtotalVnd: Number(row.subtotal_vnd),
    deliveryFeeVnd: toNullableNumber(row.delivery_fee_vnd),
    deliveryFeeStatus: String(row.delivery_fee_status) as DeliveryFeeStatus,
    totalVnd: toNullableNumber(row.total_vnd),
    kitchenTickets: ticketsByOrderId.get(id) ?? [],
    items: itemsByOrderId.get(id) ?? [],
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

async function hydrateOrders(orderRows: readonly DbRow[]): Promise<OrderRecord[]> {
  if (orderRows.length === 0) {
    return [];
  }

  const orderIds = orderRows.map((row) => String(row.id));
  const placeholders = orderIds.map((_, idx) => `$${idx + 1}`).join(', ');

  const [ticketRows, itemRows] = await Promise.all([
    queryRows(
      `SELECT * FROM order_kitchen_tickets WHERE order_id IN (${placeholders}) ORDER BY brand_id ASC`,
      orderIds,
    ),
    queryRows(
      `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`,
      orderIds,
    ),
  ]);

  const itemsByTicketId = new Map<string, OrderItemSnapshot[]>();
  const itemsByOrderId = new Map<string, OrderItemSnapshot[]>();
  for (const row of itemRows) {
    const item = mapOrderItemRow(row);
    const ticketItems = itemsByTicketId.get(item.ticketId) ?? [];
    ticketItems.push(item);
    itemsByTicketId.set(item.ticketId, ticketItems);

    const orderItems = itemsByOrderId.get(item.orderId) ?? [];
    orderItems.push(item);
    itemsByOrderId.set(item.orderId, orderItems);
  }

  const ticketsByOrderId = new Map<string, KitchenTicketRecord[]>();
  for (const row of ticketRows) {
    const ticket = mapKitchenTicketRow(row, itemsByTicketId);
    const list = ticketsByOrderId.get(ticket.orderId) ?? [];
    list.push(ticket);
    ticketsByOrderId.set(ticket.orderId, list);
  }

  return orderRows.map((row) => mapOrderRow(row, ticketsByOrderId, itemsByOrderId));
}

export async function checkHealth(): Promise<{ mode: BackendMode }> {
  const mode = getBackendMode();
  if (mode === 'unconfigured') {
    throw new BackendUnconfiguredError(
      'Database is not configured. Set DATABASE_URL or enable ALLOW_LOCAL_DEV_STORE=1 locally.',
    );
  }
  await queryRows('SELECT 1 AS ok');
  return { mode };
}

export interface CreateBookingDbInput {
  idempotencyKey: string | null;
  customerName: string;
  customerPhone: string;
  zoneOrBrand: BookingZone;
  bookingDate: string;
  bookingTime: string;
  guestCount: number;
  note: string | null;
}

export async function createBooking(
  input: CreateBookingDbInput,
): Promise<{ booking: BookingRecord; deduplicated: boolean }> {
  if (input.idempotencyKey) {
    const existing = await queryRows(
      'SELECT * FROM bookings WHERE idempotency_key = $1 LIMIT 1',
      [input.idempotencyKey],
    );
    if (existing.length > 0) {
      return { booking: mapBookingRow(existing[0]), deduplicated: true };
    }
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const id = randomUUID();
    const bookingCode = generateCode('PC-B');
    const nowIso = new Date().toISOString();

    try {
      await executeStatements([
        {
          sql: `INSERT INTO bookings (
            id, booking_code, idempotency_key, customer_name, customer_phone,
            zone_or_brand, booking_date, booking_time, guest_count, note,
            status, staff_note, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          params: [
            id,
            bookingCode,
            input.idempotencyKey,
            input.customerName,
            input.customerPhone,
            input.zoneOrBrand,
            input.bookingDate,
            input.bookingTime,
            input.guestCount,
            input.note,
            'pending_confirmation',
            null,
            nowIso,
            nowIso,
          ],
        },
      ]);

      return {
        booking: {
          id,
          bookingCode,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          zoneOrBrand: input.zoneOrBrand,
          bookingDate: input.bookingDate,
          bookingTime: input.bookingTime,
          guestCount: input.guestCount,
          note: input.note,
          status: 'pending_confirmation',
          staffNote: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        deduplicated: false,
      };
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        if (input.idempotencyKey) {
          const existing = await queryRows(
            'SELECT * FROM bookings WHERE idempotency_key = $1 LIMIT 1',
            [input.idempotencyKey],
          );
          if (existing.length > 0) {
            return { booking: mapBookingRow(existing[0]), deduplicated: true };
          }
        }
        continue;
      }
      throw err;
    }
  }

  throw new Error('Failed to generate a unique booking code.');
}

export async function listBookings(filter: BookingFilter): Promise<BookingRecord[]> {
  const conditions: string[] = [];
  const params: SqlParam[] = [];

  if (filter.status) {
    params.push(filter.status);
    conditions.push(`status = $${params.length}`);
  }
  if (filter.zone) {
    params.push(filter.zone);
    conditions.push(`zone_or_brand = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await queryRows(
    `SELECT * FROM bookings ${whereClause} ORDER BY created_at DESC`,
    params,
  );
  return rows.map(mapBookingRow);
}

export async function updateBooking(
  id: string,
  patch: AdminBookingPatch,
): Promise<BookingRecord | null> {
  const existing = await queryRows('SELECT * FROM bookings WHERE id = $1 LIMIT 1', [id]);
  if (existing.length === 0) {
    return null;
  }

  const current = mapBookingRow(existing[0]);
  const nextStatus = patch.status ?? current.status;
  const nextStaffNote =
    patch.staffNote !== undefined ? patch.staffNote : current.staffNote;
  const nowIso = new Date().toISOString();

  await executeStatements([
    {
      sql: 'UPDATE bookings SET status = $1, staff_note = $2, updated_at = $3 WHERE id = $4',
      params: [nextStatus, nextStaffNote, nowIso, id],
    },
  ]);

  return {
    ...current,
    status: nextStatus,
    staffNote: nextStaffNote,
    updatedAt: nowIso,
  };
}

export interface OrderItemDraft {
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

export interface CreateOrderDbInput {
  idempotencyKey: string | null;
  customerName: string;
  customerPhone: string;
  fulfillmentMode: FulfillmentMode;
  tableCode: string | null;
  pickupTime: string | null;
  deliveryAddress: string | null;
  note: string | null;
  subtotalVnd: number;
  deliveryFeeVnd: number | null;
  deliveryFeeStatus: DeliveryFeeStatus;
  totalVnd: number | null;
  items: readonly OrderItemDraft[];
}

export async function createOrder(
  input: CreateOrderDbInput,
): Promise<{ order: OrderRecord; deduplicated: boolean }> {
  if (input.idempotencyKey) {
    const existingRows = await queryRows(
      'SELECT * FROM orders WHERE idempotency_key = $1 LIMIT 1',
      [input.idempotencyKey],
    );
    if (existingRows.length > 0) {
      const hydrated = await hydrateOrders(existingRows);
      return { order: hydrated[0], deduplicated: true };
    }
  }

  const groupedByBrand = new Map<BrandId, OrderItemDraft[]>();
  for (const item of input.items) {
    const list = groupedByBrand.get(item.brandId) ?? [];
    list.push(item);
    groupedByBrand.set(item.brandId, list);
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const orderId = randomUUID();
    const orderCode = generateCode('PC-O');
    const nowIso = new Date().toISOString();

    const statements: QueryStatement[] = [
      {
        sql: `INSERT INTO orders (
          id, order_code, idempotency_key, customer_name, customer_phone,
          fulfillment_mode, table_code, pickup_time, delivery_address, note,
          status, staff_note, subtotal_vnd, delivery_fee_vnd, delivery_fee_status,
          total_vnd, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
        params: [
          orderId,
          orderCode,
          input.idempotencyKey,
          input.customerName,
          input.customerPhone,
          input.fulfillmentMode,
          input.tableCode,
          input.pickupTime,
          input.deliveryAddress,
          input.note,
          'pending_confirmation',
          null,
          input.subtotalVnd,
          input.deliveryFeeVnd,
          input.deliveryFeeStatus,
          input.totalVnd,
          nowIso,
          nowIso,
        ],
      },
    ];

    const kitchenTickets: KitchenTicketRecord[] = [];
    const allOrderItems: OrderItemSnapshot[] = [];

    for (const [brandId, brandItems] of groupedByBrand.entries()) {
      const ticketId = randomUUID();
      const ticketCode = `${orderCode}-${ticketSuffixForBrand(brandId)}`;
      const ticketSubtotal = brandItems.reduce(
        (sum, item) => sum + item.lineTotalVnd,
        0,
      );

      statements.push({
        sql: `INSERT INTO order_kitchen_tickets (
          id, order_id, ticket_code, brand_id, status, subtotal_vnd, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        params: [
          ticketId,
          orderId,
          ticketCode,
          brandId,
          'pending_confirmation',
          ticketSubtotal,
          nowIso,
          nowIso,
        ],
      });

      const ticketItems: OrderItemSnapshot[] = [];
      for (const draft of brandItems) {
        const itemRowId = randomUUID();
        statements.push({
          sql: `INSERT INTO order_items (
            id, order_id, ticket_id, item_id, brand_id, category_id,
            item_name_vi, item_name_en, unit_price_vnd, quantity, line_total_vnd, note
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          params: [
            itemRowId,
            orderId,
            ticketId,
            draft.itemId,
            draft.brandId,
            draft.categoryId,
            draft.itemNameVi,
            draft.itemNameEn,
            draft.unitPriceVnd,
            draft.quantity,
            draft.lineTotalVnd,
            draft.note,
          ],
        });

        const snapshot: OrderItemSnapshot = {
          id: itemRowId,
          orderId,
          ticketId,
          itemId: draft.itemId,
          brandId: draft.brandId,
          categoryId: draft.categoryId,
          itemNameVi: draft.itemNameVi,
          itemNameEn: draft.itemNameEn,
          unitPriceVnd: draft.unitPriceVnd,
          quantity: draft.quantity,
          lineTotalVnd: draft.lineTotalVnd,
          note: draft.note,
        };
        ticketItems.push(snapshot);
        allOrderItems.push(snapshot);
      }

      kitchenTickets.push({
        id: ticketId,
        orderId,
        ticketCode,
        brandId,
        status: 'pending_confirmation',
        subtotalVnd: ticketSubtotal,
        items: ticketItems,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    kitchenTickets.sort((a, b) => a.brandId.localeCompare(b.brandId));

    try {
      await executeStatements(statements);
      return {
        order: {
          id: orderId,
          orderCode,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          fulfillmentMode: input.fulfillmentMode,
          tableCode: input.tableCode,
          pickupTime: input.pickupTime,
          deliveryAddress: input.deliveryAddress,
          note: input.note,
          status: 'pending_confirmation',
          staffNote: null,
          subtotalVnd: input.subtotalVnd,
          deliveryFeeVnd: input.deliveryFeeVnd,
          deliveryFeeStatus: input.deliveryFeeStatus,
          totalVnd: input.totalVnd,
          kitchenTickets,
          items: allOrderItems,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        deduplicated: false,
      };
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        if (input.idempotencyKey) {
          const existingRows = await queryRows(
            'SELECT * FROM orders WHERE idempotency_key = $1 LIMIT 1',
            [input.idempotencyKey],
          );
          if (existingRows.length > 0) {
            const hydrated = await hydrateOrders(existingRows);
            return { order: hydrated[0], deduplicated: true };
          }
        }
        continue;
      }
      throw err;
    }
  }

  throw new Error('Failed to generate a unique order code.');
}

export async function listOrders(filter: OrderFilter): Promise<OrderRecord[]> {
  const conditions: string[] = [];
  const params: SqlParam[] = [];

  if (filter.status) {
    params.push(filter.status);
    conditions.push(`o.status = $${params.length}`);
  }
  if (filter.mode) {
    params.push(filter.mode);
    conditions.push(`o.fulfillment_mode = $${params.length}`);
  }
  if (filter.kitchen) {
    params.push(filter.kitchen);
    conditions.push(
      `EXISTS (SELECT 1 FROM order_kitchen_tickets t WHERE t.order_id = o.id AND t.brand_id = $${params.length})`,
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await queryRows(
    `SELECT o.* FROM orders o ${whereClause} ORDER BY o.created_at DESC`,
    params,
  );
  return hydrateOrders(rows);
}

export async function getOrderById(id: string): Promise<OrderRecord | null> {
  const rows = await queryRows('SELECT * FROM orders WHERE id = $1 LIMIT 1', [id]);
  if (rows.length === 0) {
    return null;
  }
  const hydrated = await hydrateOrders(rows);
  return hydrated[0] ?? null;
}

export async function updateOrder(
  id: string,
  patch: AdminOrderPatch,
): Promise<OrderRecord | null> {
  const current = await getOrderById(id);
  if (!current) {
    return null;
  }

  if (patch.deliveryFeeVnd !== undefined && current.fulfillmentMode !== 'delivery') {
    throw new DbValidationError(
      'DELIVERY_FEE_NOT_APPLICABLE',
      'Delivery fee can only be updated for delivery orders.',
    );
  }

  const existingBrands = new Set(current.kitchenTickets.map((t) => t.brandId));
  if (patch.kitchenTicketUpdates) {
    for (const ticketPatch of patch.kitchenTicketUpdates) {
      if (!existingBrands.has(ticketPatch.brandId)) {
        throw new DbValidationError(
          'KITCHEN_TICKET_NOT_FOUND',
          `Order does not have a kitchen ticket for ${ticketPatch.brandId}.`,
        );
      }
    }
  }

  const nowIso = new Date().toISOString();
  const nextStatus = patch.status ?? current.status;
  const nextStaffNote =
    patch.staffNote !== undefined ? patch.staffNote : current.staffNote;

  let nextDeliveryFeeVnd = current.deliveryFeeVnd;
  let nextDeliveryFeeStatus = current.deliveryFeeStatus;
  let nextTotalVnd = current.totalVnd;

  if (patch.deliveryFeeVnd !== undefined) {
    nextDeliveryFeeVnd = patch.deliveryFeeVnd;
    nextDeliveryFeeStatus = 'confirmed';
    nextTotalVnd = current.subtotalVnd + patch.deliveryFeeVnd;
  }

  const statements: QueryStatement[] = [
    {
      sql: `UPDATE orders
        SET status = $1,
            staff_note = $2,
            delivery_fee_vnd = $3,
            delivery_fee_status = $4,
            total_vnd = $5,
            updated_at = $6
        WHERE id = $7`,
      params: [
        nextStatus,
        nextStaffNote,
        nextDeliveryFeeVnd,
        nextDeliveryFeeStatus,
        nextTotalVnd,
        nowIso,
        id,
      ],
    },
  ];

  if (patch.kitchenTicketUpdates) {
    for (const ticketPatch of patch.kitchenTicketUpdates) {
      statements.push({
        sql: `UPDATE order_kitchen_tickets
          SET status = $1, updated_at = $2
          WHERE order_id = $3 AND brand_id = $4`,
        params: [ticketPatch.status, nowIso, id, ticketPatch.brandId],
      });
    }
  }

  await executeStatements(statements);
  return getOrderById(id);
}

export async function createAdminSession(input: {
  id: string;
  username: string;
  tokenHash: string;
  expiresAt: string;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  await executeStatements([
    {
      sql: `INSERT INTO admin_sessions (
        id, username, token_hash, expires_at, revoked_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6)`,
      params: [input.id, input.username, input.tokenHash, input.expiresAt, null, nowIso],
    },
  ]);
}

export async function findValidAdminSession(
  tokenHash: string,
): Promise<AdminSessionRecord | null> {
  const nowIso = new Date().toISOString();
  const rows = await queryRows(
    `SELECT * FROM admin_sessions
     WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > $2
     LIMIT 1`,
    [tokenHash, nowIso],
  );
  if (rows.length === 0) {
    return null;
  }
  const row = rows[0];
  return {
    id: String(row.id),
    username: String(row.username),
    tokenHash: String(row.token_hash),
    expiresAt: toIsoString(row.expires_at),
    revokedAt: toNullableIsoString(row.revoked_at),
    createdAt: toIsoString(row.created_at),
  };
}

export function closeLocalDbForTests(): void {
  if (cachedSqliteDb) {
    try {
      cachedSqliteDb.close();
    } catch {
      // Ignore close errors.
    }
    cachedSqliteDb = null;
    cachedSqlitePath = null;
  }
}

export async function revokeAdminSession(tokenHash: string): Promise<void> {
  const nowIso = new Date().toISOString();
  await executeStatements([
    {
      sql: 'UPDATE admin_sessions SET revoked_at = $1 WHERE token_hash = $2 AND revoked_at IS NULL',
      params: [nowIso, tokenHash],
    },
  ]);
}

export async function revokeAdminSessionsByUsername(username: string): Promise<void> {
  const nowIso = new Date().toISOString();
  await executeStatements([
    {
      sql: 'UPDATE admin_sessions SET revoked_at = $1 WHERE LOWER(username) = LOWER($2) AND revoked_at IS NULL',
      params: [nowIso, username],
    },
  ]);
}

function mapStaffUserPublicRow(row: DbRow): StaffUserRecord {
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    role: String(row.role) as StaffRole,
    isActive: Number(row.is_active) === 1,
    createdBy: String(row.created_by),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

function mapStaffUserInternalRow(row: DbRow): StaffUserInternalRecord {
  return {
    ...mapStaffUserPublicRow(row),
    passwordHash: String(row.password_hash),
  };
}

export async function listStaffUsers(): Promise<StaffUserRecord[]> {
  const rows = await queryRows(
    `SELECT id, username, display_name, role, is_active, created_by, created_at, updated_at
     FROM staff_users
     ORDER BY created_at DESC`,
  );
  return rows.map(mapStaffUserPublicRow);
}

export async function findStaffUserById(
  id: string,
): Promise<StaffUserInternalRecord | null> {
  const rows = await queryRows(
    `SELECT id, username, display_name, role, password_hash, is_active, created_by, created_at, updated_at
     FROM staff_users
     WHERE id = $1
     LIMIT 1`,
    [id],
  );
  if (rows.length === 0) {
    return null;
  }
  return mapStaffUserInternalRow(rows[0]);
}

export async function findStaffUserByUsername(
  username: string,
): Promise<StaffUserInternalRecord | null> {
  const normalized = username.trim().toLowerCase();
  if (!normalized) {
    return null;
  }
  const rows = await queryRows(
    `SELECT id, username, display_name, role, password_hash, is_active, created_by, created_at, updated_at
     FROM staff_users
     WHERE LOWER(username) = LOWER($1)
     LIMIT 1`,
    [normalized],
  );
  if (rows.length === 0) {
    return null;
  }
  return mapStaffUserInternalRow(rows[0]);
}

export async function createStaffUser(input: {
  username: string;
  displayName: string;
  role: StaffRole;
  passwordHash: string;
  createdBy: string;
}): Promise<StaffUserRecord> {
  const normalizedUsername = input.username.trim().toLowerCase();
  const existing = await findStaffUserByUsername(normalizedUsername);
  if (existing) {
    throw new DbValidationError(
      'USERNAME_TAKEN',
      `Staff username "${normalizedUsername}" is already in use.`,
    );
  }

  const id = randomUUID();
  const nowIso = new Date().toISOString();
  try {
    await executeStatements([
      {
        sql: `INSERT INTO staff_users (
          id, username, display_name, role, password_hash, is_active, created_by, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        params: [
          id,
          normalizedUsername,
          input.displayName.trim(),
          input.role,
          input.passwordHash,
          1,
          input.createdBy,
          nowIso,
          nowIso,
        ],
      },
    ]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/unique|constraint/i.test(msg)) {
      throw new DbValidationError(
        'USERNAME_TAKEN',
        `Staff username "${normalizedUsername}" is already in use.`,
      );
    }
    throw err;
  }

  const created = await findStaffUserById(id);
  if (!created) {
    throw new Error('Failed to load created staff user.');
  }
  const { passwordHash: _omitted, ...publicRecord } = created;
  return publicRecord;
}

export async function updateStaffUser(
  id: string,
  patch: {
    displayName?: string;
    role?: StaffRole;
    isActive?: boolean;
    passwordHash?: string;
  },
): Promise<StaffUserRecord | null> {
  const current = await findStaffUserById(id);
  if (!current) {
    return null;
  }

  const nextDisplayName =
    patch.displayName !== undefined ? patch.displayName.trim() : current.displayName;
  const nextRole = patch.role ?? current.role;
  const nextIsActive =
    patch.isActive !== undefined ? patch.isActive : current.isActive;
  const nextPasswordHash = patch.passwordHash ?? current.passwordHash;
  const nowIso = new Date().toISOString();

  await executeStatements([
    {
      sql: `UPDATE staff_users
        SET display_name = $1,
            role = $2,
            is_active = $3,
            password_hash = $4,
            updated_at = $5
        WHERE id = $6`,
      params: [
        nextDisplayName,
        nextRole,
        nextIsActive ? 1 : 0,
        nextPasswordHash,
        nowIso,
        id,
      ],
    },
  ]);

  const updated = await findStaffUserById(id);
  if (!updated) {
    return null;
  }
  const { passwordHash: _omitted, ...publicRecord } = updated;
  return publicRecord;
}
