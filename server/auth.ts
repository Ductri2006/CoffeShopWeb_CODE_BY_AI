import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import type { AdminUser } from './types.ts';

export const ADMIN_SESSION_COOKIE_NAME = 'pc_admin_session';
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60;

export class AuthConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthConfigError';
  }
}

interface AuthEnvConfig {
  username: string;
  passwordHash: string;
  sessionSecret: string;
}

function getAuthEnvConfig(): AuthEnvConfig {
  const username = process.env.ADMIN_USERNAME?.trim() ?? '';
  const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim() ?? '';
  const sessionSecret = process.env.SESSION_SECRET?.trim() ?? '';

  if (!username || !passwordHash || !sessionSecret) {
    throw new AuthConfigError(
      'Staff authentication is not configured (missing ADMIN_USERNAME, ADMIN_PASSWORD_HASH, or SESSION_SECRET).',
    );
  }

  return { username, passwordHash, sessionSecret };
}

function sha256Buffer(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

function timingSafeStringEqual(left: string, right: string): boolean {
  return timingSafeEqual(sha256Buffer(left), sha256Buffer(right));
}

export function hashScryptPassword(password: string): string {
  const saltHex = randomBytes(16).toString('hex');
  const hashHex = scryptSync(
    password,
    Buffer.from(saltHex, 'hex'),
    64,
  ).toString('hex');
  return `scrypt$${saltHex}$${hashHex}`;
}

export function verifyScryptPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.trim().split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }

  const saltHex = parts[1];
  const expectedHex = parts[2];
  if (
    !/^[0-9a-f]+$/i.test(saltHex) ||
    !/^[0-9a-f]+$/i.test(expectedHex) ||
    saltHex.length % 2 !== 0 ||
    expectedHex.length % 2 !== 0
  ) {
    return false;
  }

  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  if (salt.length === 0 || expected.length === 0) {
    return false;
  }

  const derived = scryptSync(password, salt, expected.length);
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

export function getRootAdminUsername(): string {
  return getAuthEnvConfig().username;
}

export function verifyAdminCredentials(username: string, password: string): AdminUser | null {
  const config = getAuthEnvConfig();
  const usernameOk = timingSafeStringEqual(username, config.username);
  const passwordOk = verifyScryptPassword(password, config.passwordHash);
  if (!usernameOk || !passwordOk) {
    return null;
  }
  return {
    username: config.username,
    displayName: config.username,
    role: 'admin',
    isRootAdmin: true,
  };
}

function signTokenPayload(payload: string, sessionSecret: string): string {
  return createHmac('sha256', sessionSecret)
    .update(payload, 'utf8')
    .digest('base64url');
}

export interface MintedSession {
  sessionId: string;
  cookieValue: string;
  tokenHash: string;
  expiresAt: string;
}

export function mintAdminSession(): MintedSession {
  const config = getAuthEnvConfig();
  const sessionId = randomUUID();
  const rawSecret = randomBytes(32).toString('base64url');
  const payload = `${sessionId}.${rawSecret}`;
  const sig = signTokenPayload(payload, config.sessionSecret);
  const cookieValue = `${payload}.${sig}`;
  const expiresAt = new Date(
    Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000,
  ).toISOString();

  return {
    sessionId,
    cookieValue,
    tokenHash: hashToken(cookieValue),
    expiresAt,
  };
}

export function verifySignedCookieToken(cookieValue: string): {
  sessionId: string;
  tokenHash: string;
} | null {
  const sessionSecret = process.env.SESSION_SECRET?.trim();
  if (!sessionSecret) {
    return null;
  }

  const parts = cookieValue.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [sessionId, rawSecret, providedSig] = parts;
  if (!sessionId || !rawSecret || !providedSig) {
    return null;
  }

  const expectedSig = signTokenPayload(`${sessionId}.${rawSecret}`, sessionSecret);
  if (!timingSafeStringEqual(providedSig, expectedSig)) {
    return null;
  }

  return {
    sessionId,
    tokenHash: hashToken(cookieValue),
  };
}

export function parseSessionCookieFromRequest(request: Request): string | null {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) {
    return null;
  }

  for (const segment of cookieHeader.split(';')) {
    const trimmed = segment.trim();
    if (!trimmed) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const name = trimmed.slice(0, eqIndex).trim();
    if (name !== ADMIN_SESSION_COOKIE_NAME) continue;
    const rawVal = trimmed.slice(eqIndex + 1).trim();
    try {
      return decodeURIComponent(rawVal);
    } catch {
      return null;
    }
  }

  return null;
}

function isHttpsRequest(request: Request): boolean {
  const forwardedProto = request.headers
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto === 'https') {
    return true;
  }
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildSessionCookieHeader(
  cookieValue: string,
  request: Request,
  maxAgeSeconds = ADMIN_SESSION_TTL_SECONDS,
): string {
  const secureFlag = isHttpsRequest(request) ? '; Secure' : '';
  return `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent(cookieValue)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}${secureFlag}`;
}

export function buildClearSessionCookieHeader(request: Request): string {
  const secureFlag = isHttpsRequest(request) ? '; Secure' : '';
  return `${ADMIN_SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureFlag}`;
}
