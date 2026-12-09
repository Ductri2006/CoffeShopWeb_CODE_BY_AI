import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { GET as vercelGet, POST as vercelPost } from '../api/index.ts';
import { hashScryptPassword } from '../server/auth.ts';
import { closeLocalDbForTests } from '../server/db.ts';
import { handleApiRequest } from '../server/router.ts';
import type {
  BookingCreateResponse,
  BookingRecord,
  HealthResponse,
  OrderCreateResponse,
  OrderRecord,
} from '../server/types.ts';

const TEST_ADMIN_USER = 'staff-tester';
const TEST_ADMIN_PASS = 'PhuongCac-Test-Pass-2026!';
const TEST_SESSION_SECRET = 'test-session-secret-0123456789abcdef0123456789abcdef';

let tempDir = '';
let tempDbPath = '';

function futureHcmDate(daysAhead = 2): string {
  const target = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000 + 7 * 60 * 60 * 1000);
  const yyyy = target.getUTCFullYear();
  const mm = String(target.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(target.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function extractSessionCookie(setCookieHeader: string | null): string {
  assert.ok(setCookieHeader, 'Expected Set-Cookie header');
  const firstPair = setCookieHeader.split(';')[0];
  assert.ok(firstPair.startsWith('pc_admin_session='));
  return firstPair;
}

async function apiFetch(
  pathname: string,
  init: RequestInit = {},
): Promise<{ status: number; headers: Headers; body: Record<string, unknown> }> {
  const req = new Request(`http://127.0.0.1:4174${pathname}`, init);
  const res = await handleApiRequest(req);
  const text = await res.text();
  const body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  return { status: res.status, headers: res.headers, body };
}

describe('Phuong Cac API (local SQLite store + Vercel handler)', () => {
  before(() => {
    tempDir = mkdtempSync(path.join(os.tmpdir(), 'pc-api-test-'));
    tempDbPath = path.join(tempDir, 'test.sqlite');

    delete process.env.DATABASE_URL;
    delete process.env.VERCEL;
    process.env.ALLOW_LOCAL_DEV_STORE = '1';
    process.env.LOCAL_DB_PATH = tempDbPath;
    process.env.ADMIN_USERNAME = TEST_ADMIN_USER;
    process.env.ADMIN_PASSWORD_HASH = hashScryptPassword(TEST_ADMIN_PASS);
    process.env.SESSION_SECRET = TEST_SESSION_SECRET;
  });

  after(() => {
    closeLocalDbForTests();
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('returns 503 BACKEND_UNCONFIGURED when unconfigured or on Vercel without DATABASE_URL', async () => {
    const prevAllow = process.env.ALLOW_LOCAL_DEV_STORE;
    const prevVercel = process.env.VERCEL;

    try {
      process.env.ALLOW_LOCAL_DEV_STORE = '0';
      const unconf = await apiFetch('/api/health');
      assert.equal(unconf.status, 503);
      assert.equal(unconf.body.error, 'BACKEND_UNCONFIGURED');
      assert.equal(unconf.body.mode, 'unconfigured');
      assert.equal(unconf.body.menuItems, 143);

      // Even if ALLOW_LOCAL_DEV_STORE=1, VERCEL=1 must disallow SQLite fallback.
      process.env.ALLOW_LOCAL_DEV_STORE = '1';
      process.env.VERCEL = '1';
      const vercelUnconf = await apiFetch('/api/health');
      assert.equal(vercelUnconf.status, 503);
      assert.equal(vercelUnconf.body.error, 'BACKEND_UNCONFIGURED');

      const bookingAttempt = await apiFetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: 'Nguyễn Minh',
          customerPhone: '0901234567',
          zoneOrBrand: 'garden_courtyard',
          bookingDate: futureHcmDate(2),
          bookingTime: '09:30',
          guestCount: 2,
        }),
      });
      assert.equal(bookingAttempt.status, 503);
      assert.equal(bookingAttempt.body.error, 'BACKEND_UNCONFIGURED');
    } finally {
      process.env.ALLOW_LOCAL_DEV_STORE = prevAllow;
      if (prevVercel === undefined) {
        delete process.env.VERCEL;
      } else {
        process.env.VERCEL = prevVercel;
      }
    }
  });

  it('reports healthy sqlite mode with 143 menu items and no-store cache header', async () => {
    const res = await apiFetch('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const health = res.body as unknown as HealthResponse;
    assert.equal(health.ok, true);
    assert.equal(health.mode, 'sqlite');
    assert.equal(health.menuItems, 143);

    // Also verify Vercel single-function GET and __path rewrite forwarding work directly.
    const vercelRes = await vercelGet(new Request('https://phuongcac.me/api/health'));
    assert.equal(vercelRes.status, 200);
    assert.equal(vercelRes.headers.get('cache-control'), 'no-store');

    const rewrittenRes = await vercelGet(
      new Request('https://phuongcac.me/api/index?__path=health'),
    );
    assert.equal(rewrittenRes.status, 200);
    assert.equal(rewrittenRes.headers.get('cache-control'), 'no-store');
    const rewrittenBody = (await rewrittenRes.json()) as HealthResponse;
    assert.equal(rewrittenBody.ok, true);
    assert.equal(rewrittenBody.menuItems, 143);
  });

  it('validates bookings, rejects past Asia/Ho_Chi_Minh times, and enforces idempotency', async () => {
    const badPast = await apiFetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Trần An',
        customerPhone: '0901234567',
        zoneOrBrand: 'koi_pond_deck',
        bookingDate: '2020-01-15',
        bookingTime: '09:00',
        guestCount: 4,
      }),
    });
    assert.equal(badPast.status, 400);
    assert.equal(badPast.body.error, 'INVALID_BOOKING_TIME');

    const badPhone = await apiFetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Trần An',
        customerPhone: '123',
        zoneOrBrand: 'koi_pond_deck',
        bookingDate: futureHcmDate(2),
        bookingTime: '10:00',
        guestCount: 2,
      }),
    });
    assert.equal(badPhone.status, 400);

    const idemKey = 'booking-idem-001';
    const payload = {
      customerName: 'Lê Thanh Hà',
      customerPhone: '0909 112 233',
      zoneOrBrand: 'garden_courtyard',
      bookingDate: futureHcmDate(3),
      bookingTime: '08:30',
      guestCount: 4,
      note: 'Ngồi gần tán cây mát',
    };

    const first = await apiFetch('/api/bookings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idemKey,
      },
      body: JSON.stringify(payload),
    });
    assert.equal(first.status, 201);
    const firstBody = first.body as unknown as BookingCreateResponse;
    assert.equal(firstBody.deduplicated, false);
    assert.match(firstBody.booking.bookingCode, /^PC-B-[A-Z0-9]{6}$/);
    assert.equal(firstBody.booking.status, 'pending_confirmation');
    assert.equal(firstBody.booking.customerPhone, '0909112233');

    const duplicate = await apiFetch('/api/bookings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idemKey,
      },
      body: JSON.stringify(payload),
    });
    assert.equal(duplicate.status, 200);
    const dupBody = duplicate.body as unknown as BookingCreateResponse;
    assert.equal(dupBody.deduplicated, true);
    assert.equal(dupBody.booking.id, firstBody.booking.id);
    assert.equal(dupBody.booking.bookingCode, firstBody.booking.bookingCode);
  });

  it('defends against client price tampering, splits dual-kitchen tickets, and enforces order idempotency', async () => {
    // Reject unknown itemId
    const unknownItem = await apiFetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Phạm Bảo',
        customerPhone: '0912345678',
        fulfillmentMode: 'dine_in',
        tableCode: 'B12',
        items: [{ itemId: 'phuong_cac:missing:99', quantity: 1 }],
      }),
    });
    assert.equal(unknownItem.status, 400);
    assert.equal(unknownItem.body.error, 'UNKNOWN_ITEM');

    // Reject card/payment fields
    const paymentField = await apiFetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Phạm Bảo',
        customerPhone: '0912345678',
        fulfillmentMode: 'dine_in',
        tableCode: 'B12',
        cardNumber: '4111111111111111',
        items: [{ itemId: 'phuong_cac:ca-phe-viet:0', quantity: 1 }],
      }),
    });
    assert.equal(paymentField.status, 400);
    assert.equal(paymentField.body.error, 'UNSUPPORTED_PAYMENT_FIELDS');

    // Mixed cart with tampered prices/names -> server must compute 2 * 47000 + 1 * 99000 = 193000
    const orderIdemKey = 'order-idem-mixed-001';
    const mixedOrderReq = {
      customerName: 'Phạm Bảo',
      customerPhone: '0912345678',
      fulfillmentMode: 'dine_in',
      tableCode: 'Sân 04',
      subtotalVnd: 1,
      totalVnd: 1,
      items: [
        {
          itemId: 'phuong_cac:ca-phe-viet:0', // Đen đá = 47,000đ
          quantity: 2,
          note: 'Ít đường',
          unitPriceVnd: 1,
          itemNameVi: 'Món giả',
          brandId: 'papaxot_garden',
        },
        {
          itemId: 'papaxot_garden:sizzlin-plates:11', // Cơm xèo bò đặc biệt = 99,000đ
          quantity: 1,
          price: 1,
        },
      ],
    };

    const created = await apiFetch('/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': orderIdemKey,
      },
      body: JSON.stringify(mixedOrderReq),
    });
    assert.equal(created.status, 201);
    const createdBody = created.body as unknown as OrderCreateResponse;
    assert.equal(createdBody.deduplicated, false);
    assert.match(createdBody.order.orderCode, /^PC-O-[A-Z0-9]{6}$/);
    assert.equal(createdBody.order.subtotalVnd, 193000);
    assert.equal(createdBody.order.deliveryFeeVnd, 0);
    assert.equal(createdBody.order.deliveryFeeStatus, 'not_applicable');
    assert.equal(createdBody.order.totalVnd, 193000);
    assert.equal(createdBody.order.kitchenTickets.length, 2);

    const pcTicket = createdBody.order.kitchenTickets.find((t) => t.brandId === 'phuong_cac');
    const pxTicket = createdBody.order.kitchenTickets.find((t) => t.brandId === 'papaxot_garden');
    assert.ok(pcTicket);
    assert.ok(pxTicket);
    assert.equal(pcTicket.subtotalVnd, 94000);
    assert.equal(pxTicket.subtotalVnd, 99000);
    assert.equal(pcTicket.items[0].itemNameVi, 'Đen đá');
    assert.equal(pcTicket.items[0].unitPriceVnd, 47000);

    // Duplicate Idempotency-Key returns same order
    const dupOrder = await apiFetch('/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': orderIdemKey,
      },
      body: JSON.stringify(mixedOrderReq),
    });
    assert.equal(dupOrder.status, 200);
    const dupBody = dupOrder.body as unknown as OrderCreateResponse;
    assert.equal(dupBody.deduplicated, true);
    assert.equal(dupBody.order.id, createdBody.order.id);
  });

  it('supports takeaway and delivery fulfillment modes with pending delivery fee', async () => {
    const takeaway = await apiFetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Ngô Lan',
        customerPhone: '0988776655',
        fulfillmentMode: 'takeaway',
        pickupTime: '11:45',
        items: [{ itemId: 'phuong_cac:ca-phe-viet:1', quantity: 1 }], // Sữa đá 52,000đ
      }),
    });
    assert.equal(takeaway.status, 201);
    const takeawayOrder = (takeaway.body as unknown as OrderCreateResponse).order;
    assert.equal(takeawayOrder.pickupTime, '11:45');
    assert.equal(takeawayOrder.deliveryFeeVnd, 0);
    assert.equal(takeawayOrder.deliveryFeeStatus, 'not_applicable');
    assert.equal(takeawayOrder.totalVnd, 52000);

    // Delivery requires address and sets deliveryFeeVnd=null, totalVnd=null
    const missingAddress = await apiFetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Ngô Lan',
        customerPhone: '0988776655',
        fulfillmentMode: 'delivery',
        items: [{ itemId: 'phuong_cac:ca-phe-viet:1', quantity: 1 }],
      }),
    });
    assert.equal(missingAddress.status, 400);

    // Test via Vercel POST export as well
    const vercelDeliveryRes = await vercelPost(
      new Request('https://phuongcac.vn/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: 'Ngô Lan',
          customerPhone: '0988776655',
          fulfillmentMode: 'delivery',
          deliveryAddress: '120 Pasteur, Phường Bến Nghé, Quận 1',
          items: [{ itemId: 'papaxot_garden:sizzlin-plates:0', quantity: 2 }], // 2 * 59,000 = 118,000
        }),
      }),
    );
    assert.equal(vercelDeliveryRes.status, 201);
    const deliveryBody = (await vercelDeliveryRes.json()) as OrderCreateResponse;
    assert.equal(deliveryBody.order.subtotalVnd, 118000);
    assert.equal(deliveryBody.order.deliveryFeeVnd, null);
    assert.equal(deliveryBody.order.deliveryFeeStatus, 'pending_confirmation');
    assert.equal(deliveryBody.order.totalVnd, null);
  });

  it('protects admin routes with 401 and supports login, updates, delivery fee confirmation, and logout', async () => {
    const protectedEndpoints: Array<[string, string]> = [
      ['POST', '/api/admin/logout'],
      ['GET', '/api/admin/me'],
      ['GET', '/api/admin/bookings'],
      ['PATCH', '/api/admin/bookings/some-id'],
      ['GET', '/api/admin/orders'],
      ['PATCH', '/api/admin/orders/some-id'],
    ];
    for (const [method, endpoint] of protectedEndpoints) {
      const res = await apiFetch(endpoint, { method });
      assert.equal(res.status, 401, `${method} ${endpoint} must return 401 without session`);
    }

    // Wrong password returns 401
    const badLogin = await apiFetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: TEST_ADMIN_USER, password: 'wrong-password' }),
    });
    assert.equal(badLogin.status, 401);

    // Valid login
    const login = await apiFetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: TEST_ADMIN_USER, password: TEST_ADMIN_PASS }),
    });
    assert.equal(login.status, 200);
    assert.equal(login.body.authenticated, true);
    assert.equal(login.body.username, TEST_ADMIN_USER);
    const sessionCookie = extractSessionCookie(login.headers.get('set-cookie'));

    const me = await apiFetch('/api/admin/me', {
      headers: { Cookie: sessionCookie },
    });
    assert.equal(me.status, 200);
    assert.equal(me.body.authenticated, true);
    assert.equal(me.body.username, TEST_ADMIN_USER);
    assert.equal(me.body.role, 'admin');
    assert.equal(me.body.isRootAdmin, true);
    assert.deepEqual(me.body.user, {
      username: TEST_ADMIN_USER,
      displayName: TEST_ADMIN_USER,
      role: 'admin',
      isRootAdmin: true,
    });

    // List and update booking
    const listBookingsRes = await apiFetch('/api/admin/bookings?status=pending_confirmation&zone=garden_courtyard', {
      headers: { Cookie: sessionCookie },
    });
    assert.equal(listBookingsRes.status, 200);
    const bookings = listBookingsRes.body.bookings as BookingRecord[];
    assert.ok(bookings.length >= 1);

    const updatedBookingRes = await apiFetch(`/api/admin/bookings/${bookings[0].id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
      },
      body: JSON.stringify({ status: 'confirmed', staffNote: 'Đã giữ bàn G4' }),
    });
    assert.equal(updatedBookingRes.status, 200);
    const updatedBooking = updatedBookingRes.body.booking as BookingRecord;
    assert.equal(updatedBooking.status, 'confirmed');
    assert.equal(updatedBooking.staffNote, 'Đã giữ bàn G4');

    // List orders filtered by mode=delivery and update delivery fee
    const listDeliveryRes = await apiFetch('/api/admin/orders?mode=delivery', {
      headers: { Cookie: sessionCookie },
    });
    assert.equal(listDeliveryRes.status, 200);
    const deliveryOrders = listDeliveryRes.body.orders as OrderRecord[];
    assert.equal(deliveryOrders.length, 1);

    const patchedDelivery = await apiFetch(`/api/admin/orders/${deliveryOrders[0].id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        status: 'confirmed',
        deliveryFeeVnd: 25000,
        staffNote: 'Đã gọi báo phí ship 25k',
        kitchenTicketUpdates: [{ brandId: 'papaxot_garden', status: 'preparing' }],
      }),
    });
    assert.equal(patchedDelivery.status, 200);
    const updatedOrder = patchedDelivery.body.order as OrderRecord;
    assert.equal(updatedOrder.status, 'confirmed');
    assert.equal(updatedOrder.deliveryFeeVnd, 25000);
    assert.equal(updatedOrder.deliveryFeeStatus, 'confirmed');
    assert.equal(updatedOrder.totalVnd, 118000 + 25000);
    assert.equal(updatedOrder.kitchenTickets[0].status, 'preparing');

    // Non-delivery order cannot receive deliveryFeeVnd
    const listDineInRes = await apiFetch('/api/admin/orders?mode=dine_in&kitchen=phuong_cac', {
      headers: { Cookie: sessionCookie },
    });
    assert.equal(listDineInRes.status, 200);
    const dineInOrders = listDineInRes.body.orders as OrderRecord[];
    assert.ok(dineInOrders.length >= 1);

    const invalidFeePatch = await apiFetch(`/api/admin/orders/${dineInOrders[0].id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie,
      },
      body: JSON.stringify({ deliveryFeeVnd: 15000 }),
    });
    assert.equal(invalidFeePatch.status, 400);

    // Logout revokes session
    const logout = await apiFetch('/api/admin/logout', {
      method: 'POST',
      headers: { Cookie: sessionCookie },
    });
    assert.equal(logout.status, 200);

    const afterLogout = await apiFetch('/api/admin/me', {
      headers: { Cookie: sessionCookie },
    });
    assert.equal(afterLogout.status, 401);
  });

  it('supports admin-only staff account creation, RBAC 403 enforcement, locking, and password resets', async () => {
    const adminLogin = await apiFetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: TEST_ADMIN_USER, password: TEST_ADMIN_PASS }),
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = extractSessionCookie(adminLogin.headers.get('set-cookie'));

    // Create a staff account
    const createStaff = await apiFetch('/api/admin/staff', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        username: 'quay_a.staff',
        displayName: 'Thu ngân Quầy A',
        role: 'staff',
        password: 'StaffInitial#2026',
      }),
    });
    assert.equal(createStaff.status, 201);
    const staffUser = createStaff.body.staffUser as {
      id: string;
      username: string;
      displayName: string;
      role: string;
      isActive: boolean;
      passwordHash?: string;
    };
    assert.equal(staffUser.username, 'quay_a.staff');
    assert.equal(staffUser.displayName, 'Thu ngân Quầy A');
    assert.equal(staffUser.role, 'staff');
    assert.equal(staffUser.isActive, true);
    assert.equal('passwordHash' in staffUser, false);

    // Duplicate username returns 409 USERNAME_TAKEN (including conflict with root admin)
    const dupStaff = await apiFetch('/api/admin/staff', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        username: 'quay_a.staff',
        displayName: 'Duplicate',
        role: 'staff',
        password: 'StaffInitial#2026',
      }),
    });
    assert.equal(dupStaff.status, 409);

    const rootConflict = await apiFetch('/api/admin/staff', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        username: TEST_ADMIN_USER,
        displayName: 'Root Clone',
        role: 'admin',
        password: 'StaffInitial#2026',
      }),
    });
    assert.equal(rootConflict.status, 409);

    // List staff returns created account without passwordHash
    const listStaff = await apiFetch('/api/admin/staff', {
      headers: { Cookie: adminCookie },
    });
    assert.equal(listStaff.status, 200);
    assert.equal(listStaff.body.rootAdminUsername, TEST_ADMIN_USER);
    const listed = listStaff.body.staff as Array<Record<string, unknown>>;
    assert.equal(listed.length, 1);
    assert.equal('passwordHash' in listed[0], false);

    // Staff logs in -> gets role='staff', can view orders/bookings, gets 403 on /api/admin/staff*
    const staffLogin = await apiFetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'quay_a.staff', password: 'StaffInitial#2026' }),
    });
    assert.equal(staffLogin.status, 200);
    assert.equal(staffLogin.body.role, 'staff');
    assert.equal(staffLogin.body.isRootAdmin, false);
    const staffCookie = extractSessionCookie(staffLogin.headers.get('set-cookie'));

    const staffOrders = await apiFetch('/api/admin/orders', {
      headers: { Cookie: staffCookie },
    });
    assert.equal(staffOrders.status, 200);

    const staffForbiddenList = await apiFetch('/api/admin/staff', {
      headers: { Cookie: staffCookie },
    });
    assert.equal(staffForbiddenList.status, 403);

    const staffForbiddenCreate = await apiFetch('/api/admin/staff', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staffCookie,
      },
      body: JSON.stringify({
        username: 'unauthorized_add',
        displayName: 'Nope',
        role: 'staff',
        password: 'SomePassword#123',
      }),
    });
    assert.equal(staffForbiddenCreate.status, 403);

    // Admin disables staff -> active staff session revoked (401) and login rejected (401)
    const lockStaff = await apiFetch(`/api/admin/staff/${staffUser.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(lockStaff.status, 200);
    assert.equal((lockStaff.body.staffUser as { isActive: boolean }).isActive, false);

    const lockedMe = await apiFetch('/api/admin/me', {
      headers: { Cookie: staffCookie },
    });
    assert.equal(lockedMe.status, 401);

    const lockedLogin = await apiFetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'quay_a.staff', password: 'StaffInitial#2026' }),
    });
    assert.equal(lockedLogin.status, 401);

    // Admin unlocks staff & resets password -> old password fails, new password succeeds
    const resetStaff = await apiFetch(`/api/admin/staff/${staffUser.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        isActive: true,
        newPassword: 'StaffReset!New2026',
      }),
    });
    assert.equal(resetStaff.status, 200);

    const oldPwLogin = await apiFetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'quay_a.staff', password: 'StaffInitial#2026' }),
    });
    assert.equal(oldPwLogin.status, 401);

    const newPwLogin = await apiFetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'quay_a.staff', password: 'StaffReset!New2026' }),
    });
    assert.equal(newPwLogin.status, 200);
    assert.equal(newPwLogin.body.displayName, 'Thu ngân Quầy A');
  });
});
