import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { BrandId, CatalogItem } from './types.ts';

interface RawMenuItem {
  name: { vi: string; en: string };
  price: number;
  image?: string;
}

interface RawMenuCategory {
  id: string;
  items: RawMenuItem[];
}

interface RawMenuBrand {
  id: string;
  categories: RawMenuCategory[];
}

interface RawMenuData {
  brands: RawMenuBrand[];
}

let cachedCatalog: ReadonlyMap<string, CatalogItem> | null = null;

function toBrandId(id: string): BrandId {
  if (id === 'phuong_cac' || id === 'papaxot_garden') {
    return id;
  }
  throw new Error(`Unknown brand id in menu.json: ${id}`);
}

function resolveMenuJsonPath(): string | URL {
  const relativeUrl = new URL('../data/menu.json', import.meta.url);
  if (existsSync(relativeUrl)) {
    return relativeUrl;
  }
  const cwdPath = path.resolve(process.cwd(), 'data/menu.json');
  if (existsSync(cwdPath)) {
    return cwdPath;
  }
  throw new Error('Could not locate data/menu.json');
}

function loadCatalog(): ReadonlyMap<string, CatalogItem> {
  if (cachedCatalog) {
    return cachedCatalog;
  }

  const rawText = readFileSync(resolveMenuJsonPath(), 'utf8');
  const parsed = JSON.parse(rawText) as RawMenuData;
  const map = new Map<string, CatalogItem>();

  for (const brand of parsed.brands) {
    const brandId = toBrandId(brand.id);
    for (const category of brand.categories) {
      category.items.forEach((item, index) => {
        const itemId = `${brandId}:${category.id}:${index}`;
        map.set(itemId, {
          itemId,
          brandId,
          categoryId: category.id,
          itemNameVi: item.name.vi,
          itemNameEn: item.name.en,
          unitPriceVnd: item.price,
          ...(item.image ? { image: item.image } : {}),
        });
      });
    }
  }

  cachedCatalog = map;
  return map;
}

export function getCatalogMap(): ReadonlyMap<string, CatalogItem> {
  return loadCatalog();
}

export function getCatalogItem(itemId: string): CatalogItem | undefined {
  return loadCatalog().get(itemId);
}

export function getCatalogCount(): number {
  return loadCatalog().size;
}
