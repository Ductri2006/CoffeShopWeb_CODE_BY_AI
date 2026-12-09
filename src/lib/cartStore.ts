import type {
  CartLine,
  CartSummary,
  KitchenCartGroup,
} from '../types/commerce.ts';
import type { BrandKey, LocalizedText } from '../types/content.ts';

export const CART_STORAGE_KEY = 'pc_cart_v1';
export const MAX_CART_ITEM_QTY = 50;
export const MAX_CART_NOTE_LENGTH = 200;

const KITCHEN_ORDER: readonly BrandKey[] = ['phuong_cac', 'papaxot_garden'];

export type CartAddableItem =
  | {
      itemId: string;
      brandId: BrandKey;
      categoryId: string;
      name: LocalizedText;
      unitPriceVnd: number;
      image?: string;
      note?: string;
    }
  | {
      itemId: string;
      brandId: BrandKey;
      categoryId: string;
      name: LocalizedText;
      price: number;
      image?: string;
      note?: string;
    };

function resolveUnitPrice(item: CartAddableItem): number {
  const raw = 'unitPriceVnd' in item ? item.unitPriceVnd : item.price;
  if (!Number.isFinite(raw) || raw < 0) {
    throw new Error(`Invalid item price for "${item.itemId}": ${raw}`);
  }
  return Math.round(raw);
}

function clampQty(qty: number): number {
  if (!Number.isFinite(qty)) {
    return 0;
  }
  const floored = Math.floor(qty);
  if (floored <= 0) {
    return 0;
  }
  return Math.min(MAX_CART_ITEM_QTY, floored);
}

function normalizeNote(note: string | undefined): string | undefined {
  if (typeof note !== 'string') {
    return undefined;
  }
  const trimmed = note.trim().slice(0, MAX_CART_NOTE_LENGTH);
  return trimmed.length > 0 ? trimmed : undefined;
}

export function createEmptyCart(): CartLine[] {
  return [];
}

export function addToCart(
  lines: readonly CartLine[],
  item: CartAddableItem,
  qty = 1,
): CartLine[] {
  const addQty = clampQty(qty);
  if (addQty <= 0) {
    return [...lines];
  }

  const unitPriceVnd = resolveUnitPrice(item);
  const incomingNote = normalizeNote(item.note);
  const existingIndex = lines.findIndex(
    (entry) => entry.itemId === item.itemId,
  );

  if (existingIndex === -1) {
    const newLine: CartLine = {
      itemId: item.itemId,
      brandId: item.brandId,
      categoryId: item.categoryId,
      name: { ...item.name },
      unitPriceVnd,
      quantity: addQty,
      ...(item.image ? { image: item.image } : {}),
      ...(incomingNote ? { note: incomingNote } : {}),
    };
    return [...lines, newLine];
  }

  return lines.map((entry, idx) => {
    if (idx !== existingIndex) {
      return entry;
    }
    const nextQty = clampQty(entry.quantity + addQty);
    return {
      ...entry,
      unitPriceVnd,
      quantity: nextQty,
      ...(incomingNote !== undefined ? { note: incomingNote } : {}),
    };
  });
}

export function updateCartQty(
  lines: readonly CartLine[],
  itemId: string,
  qty: number,
): CartLine[] {
  const nextQty = clampQty(qty);
  if (nextQty <= 0) {
    return removeFromCart(lines, itemId);
  }

  return lines.map((entry) =>
    entry.itemId === itemId ? { ...entry, quantity: nextQty } : entry,
  );
}

export function updateCartItemNote(
  lines: readonly CartLine[],
  itemId: string,
  note: string,
): CartLine[] {
  const cleaned = normalizeNote(note);
  return lines.map((entry) => {
    if (entry.itemId !== itemId) {
      return entry;
    }
    if (cleaned === undefined) {
      const { note: _removed, ...rest } = entry;
      return rest;
    }
    return { ...entry, note: cleaned };
  });
}

export function removeFromCart(
  lines: readonly CartLine[],
  itemId: string,
): CartLine[] {
  return lines.filter((entry) => entry.itemId !== itemId);
}

export function clearCart(): CartLine[] {
  return [];
}

export function groupCartByKitchen(
  lines: readonly CartLine[],
): KitchenCartGroup[] {
  const groups: KitchenCartGroup[] = [];

  for (const brandId of KITCHEN_ORDER) {
    const brandLines = lines.filter((entry) => entry.brandId === brandId);
    if (brandLines.length === 0) {
      continue;
    }

    const itemCount = brandLines.reduce(
      (sum, entry) => sum + entry.quantity,
      0,
    );
    const subtotalVnd = brandLines.reduce(
      (sum, entry) => sum + entry.unitPriceVnd * entry.quantity,
      0,
    );

    groups.push({
      brandId,
      lines: brandLines,
      itemCount,
      subtotalVnd,
    });
  }

  return groups;
}

export function getCartSummary(lines: readonly CartLine[]): CartSummary {
  const groups = groupCartByKitchen(lines);
  let totalCount = 0;
  let subtotalVnd = 0;

  for (const group of groups) {
    totalCount += group.itemCount;
    subtotalVnd += group.subtotalVnd;
  }

  return {
    totalCount,
    subtotalVnd,
    kitchenCount: groups.length,
  };
}

function isValidCartLine(raw: unknown): raw is CartLine {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.itemId !== 'string' ||
    obj.itemId.length === 0 ||
    (obj.brandId !== 'phuong_cac' && obj.brandId !== 'papaxot_garden') ||
    typeof obj.categoryId !== 'string' ||
    obj.categoryId.length === 0 ||
    !obj.name ||
    typeof obj.name !== 'object'
  ) {
    return false;
  }

  const name = obj.name as Record<string, unknown>;
  if (typeof name.vi !== 'string' || typeof name.en !== 'string') {
    return false;
  }

  if (
    typeof obj.unitPriceVnd !== 'number' ||
    !Number.isFinite(obj.unitPriceVnd) ||
    obj.unitPriceVnd < 0
  ) {
    return false;
  }

  if (
    typeof obj.quantity !== 'number' ||
    !Number.isInteger(obj.quantity) ||
    obj.quantity < 1 ||
    obj.quantity > MAX_CART_ITEM_QTY
  ) {
    return false;
  }

  if (obj.image !== undefined && typeof obj.image !== 'string') {
    return false;
  }

  if (obj.note !== undefined && typeof obj.note !== 'string') {
    return false;
  }

  return true;
}

export function loadCartFromStorage(): CartLine[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = window.localStorage?.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isValidCartLine).map((line) => ({
      itemId: line.itemId,
      brandId: line.brandId,
      categoryId: line.categoryId,
      name: { vi: line.name.vi, en: line.name.en },
      unitPriceVnd: Math.round(line.unitPriceVnd),
      quantity: line.quantity,
      ...(line.image ? { image: line.image } : {}),
      ...(normalizeNote(line.note) ? { note: normalizeNote(line.note) } : {}),
    }));
  } catch {
    return [];
  }
}

export function saveCartToStorage(lines: readonly CartLine[]): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    if (lines.length === 0) {
      window.localStorage?.removeItem(CART_STORAGE_KEY);
    } else {
      window.localStorage?.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
    }
  } catch {
    // Ignore storage quota or private-mode access errors.
  }
}

export function createIdempotencyKey(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }

  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
    return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
  }

  const timePart = Date.now().toString(16).padStart(12, '0');
  const randPart = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  const randPart2 = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  return `${timePart.slice(0, 8)}-${timePart.slice(8, 12)}-4000-8000-${randPart}${randPart2.slice(0, 4)}`;
}
