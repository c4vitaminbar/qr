import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Category, Product } from '@/types';
import { getSheetsClient } from './googleSheets';

type SheetRecord = Record<string, string>;

type MenuData = {
  categories: Category[];
};

const DEFAULT_CATEGORY_RANGE =
  process.env.GOOGLE_SHEET_CATEGORIES_RANGE ?? 'Categories!A:Z';
const DEFAULT_PRODUCT_RANGE =
  process.env.GOOGLE_SHEET_PRODUCTS_RANGE ?? 'Products!A:Z';
const MENU_CACHE_PATH = path.join(process.cwd(), 'data', 'menu-cache.json');

const FALLBACK_CATEGORIES: Category[] = [
  {
    id: 'commandos',
    name: 'Komandolar',
    description: 'Özel görev içecekleri',
    image: '/categories/commandos.jpg',
    products: [
      {
        id: 'delta-force',
        category: 'commandos',
        name: 'Delta Force',
        description:
          'Yeşil çay, guarana ve B vitaminleri ile güçlendirilmiş enerji içeceği',
        price: 45,
        image: '/products/delta-force.jpg',
        energy: '180 kcal',
        ingredients: ['Yeşil çay', 'Guarana', 'B Vitaminleri', 'Taurin'],
      },
    ],
  },
  {
    id: 'fruit-bombs',
    name: 'Meyve Bombaları',
    description: 'Doğal meyvelerle patlayan aromalar',
    image: '/categories/fruit-bombs.jpg',
    products: [
      {
        id: 'tropical-blast',
        category: 'fruit-bombs',
        name: 'Tropikal Patlama',
        description:
          'Ananas, mango, portakal ve hindistan cevizi ile enerji yüklemesi',
        price: 55,
        image: '/products/tropical-blast.jpg',
        energy: '210 kcal',
        ingredients: ['Ananas', 'Mango', 'Portakal', 'Hindistan cevizi suyu'],
      },
    ],
  },
  {
    id: 'nuclear-energy',
    name: 'Nükleer Enerji',
    description: 'Adrenalin pompalayan güç karışımları',
    image: '/categories/nuclear.jpg',
    products: [
      {
        id: 'core-reactor',
        category: 'nuclear-energy',
        name: 'Çekirdek Reaktörü',
        description: 'Nitro karışımı ve ekstra kafein ile ultra enerji',
        price: 65,
        image: '/products/core-reactor.jpg',
        energy: '240 kcal',
        ingredients: ['Nitro karışımı', 'Kafein', 'BCAA', 'Elektrolit'],
      },
    ],
  },
];

function getSpreadsheetId(): string {
  const id =
    process.env.GOOGLE_SPREADSHEET_ID ?? process.env.NEXT_PUBLIC_GOOGLE_SPREADSHEET_ID;

  if (!id) {
    throw new Error('Missing spreadsheet id. Set GOOGLE_SPREADSHEET_ID env variable.');
  }

  return id;
}

function normalizeHeaderKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function ensureArray<T>(value: T[] | undefined): T[] {
  return value ?? [];
}

function parseBoolean(value: string | undefined, defaultValue = true): boolean {
  if (value === undefined || value === '') {
    return defaultValue;
  }

  const normalized = value.trim().toLowerCase();

  if (['false', '0', 'no', 'off', 'hayir', 'hayır', 'inactive'].includes(normalized)) {
    return false;
  }

  if (['true', '1', 'yes', 'on', 'evet', 'active'].includes(normalized)) {
    return true;
  }

  return defaultValue;
}

function parseNumber(value: string | undefined): number | null {
  if (value === undefined || value === '') {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
}

function splitList(value: string | undefined): string[] {
  if (!value) {
    return [];
  }

  return value
    .split(/[;,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function resolveImage(record: SheetRecord): string {
  const local =
    record.image_local_path ?? record.image_path ?? record.image_local ?? record.image;
  if (local) {
    return local;
  }

  const url = record.image_url ?? record.image_link;
  if (url) {
    return url;
  }

  const driveId = record.image_drive_id ?? record.drive_id ?? record.google_drive_id;

  if (driveId) {
    return `https://drive.google.com/uc?export=view&id=${driveId}`;
  }

  return '';
}

async function fetchSheetRecords(range: string): Promise<SheetRecord[]> {
  const sheets = await getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range,
    valueRenderOption: 'UNFORMATTED_VALUE',
  });

  const rows = response.data.values;

  if (!rows || rows.length === 0) {
    return [];
  }

  const [headerRow, ...dataRows] = rows;
  const headers = headerRow.map(normalizeHeaderKey);

  return dataRows
    .map((row) => {
      const record: SheetRecord = {};
      let hasValue = false;

      headers.forEach((header, index) => {
        if (!header) {
          return;
        }

        const rawValue = row[index];
        if (rawValue === undefined || rawValue === null) {
          record[header] = '';
          return;
        }

        const value = typeof rawValue === 'string' ? rawValue.trim() : String(rawValue);

        if (value !== '') {
          hasValue = true;
        }

        record[header] = value;
      });

      return hasValue ? record : null;
    })
    .filter((record): record is SheetRecord => Boolean(record));
}

interface SheetCategory {
  sortOrder: number | null;
  category: Category;
}

interface SheetProduct {
  sortOrder: number | null;
  categoryId: string;
  product: Product;
}

function buildCategories(records: SheetRecord[]): SheetCategory[] {
  return records
    .map((record) => {
      const id = record.category_id ?? record.id ?? record.slug;

      if (!id) {
        return null;
      }

      const isActive = parseBoolean(record.is_active, true);

      if (!isActive) {
        return null;
      }

      const sortOrder = parseNumber(record.sort_order);
      const name = record.name_tr ?? record.name ?? id;
      const description = record.description ?? '';
      const image = resolveImage(record);

      const category: Category = {
        id,
        name,
        description,
        image,
        products: [],
      };

      return {
        sortOrder,
        category,
      };
    })
    .filter((category): category is SheetCategory => Boolean(category));
}

function buildProducts(records: SheetRecord[]): SheetProduct[] {
  return records
    .map((record) => {
      const categoryId = record.category_id ?? record.category;

      if (!categoryId) {
        return null;
      }

      const isActive = parseBoolean(record.is_active, true);

      if (!isActive) {
        return null;
      }

      const id = record.product_id ?? record.id;

      if (!id) {
        return null;
      }

      const sortOrder = parseNumber(record.sort_order);
      const price =
        parseNumber(record.price_try ?? record.price ?? record.unit_price) ?? 0;

      const ingredients = splitList(record.ingredients);
      const energy =
        record.energy ??
        (record.energy_kcal ? `${record.energy_kcal} kcal` : undefined);

      const tags = splitList(record.tags);

      const product: Product = {
        id,
        category: categoryId,
        name: record.name_tr ?? record.name ?? id,
        description: record.description ?? '',
        price,
        image: resolveImage(record),
        ingredients: ingredients.length > 0 ? ingredients : undefined,
        energy,
        tags: tags.length > 0 ? tags : undefined,
      };

      return {
        sortOrder,
        categoryId,
        product,
      };
    })
    .filter((product): product is SheetProduct => Boolean(product));
}

function assignProductsToCategories(
  categories: SheetCategory[],
  products: SheetProduct[],
): SheetCategory[] {
  const productsByCategory = new Map<string, SheetProduct[]>();

  products.forEach((entry) => {
    const current = productsByCategory.get(entry.categoryId) ?? [];
    current.push(entry);
    productsByCategory.set(entry.categoryId, current);
  });

  return categories.map((entry) => {
    const categoryProducts = ensureArray(productsByCategory.get(entry.category.id));

    const sortedProducts = categoryProducts
      .slice()
      .sort((a, b) => {
        const orderA = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
        const orderB = b.sortOrder ?? Number.MAX_SAFE_INTEGER;

        if (orderA !== orderB) {
          return orderA - orderB;
        }

        return a.product.name.localeCompare(b.product.name, 'tr');
      })
      .map((item) => item.product);

    return {
      ...entry,
      category: {
        ...entry.category,
        products: sortedProducts,
      },
    };
  });
}

async function fetchMenuFromSheets(): Promise<MenuData> {
  const [categoryRecords, productRecords] = await Promise.all([
    fetchSheetRecords(DEFAULT_CATEGORY_RANGE),
    fetchSheetRecords(DEFAULT_PRODUCT_RANGE),
  ]);

  const categories = buildCategories(categoryRecords);
  const products = buildProducts(productRecords);
  const categoriesWithProducts = assignProductsToCategories(categories, products);

  const sortedCategories = categoriesWithProducts
    .slice()
    .sort((a, b) => {
      const orderA = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.sortOrder ?? Number.MAX_SAFE_INTEGER;

      if (orderA !== orderB) {
        return orderA - orderB;
      }

      return a.category.name.localeCompare(b.category.name, 'tr');
    })
    .map((item) => item.category);

  if (sortedCategories.length > 0) {
    return {
      categories: sortedCategories,
    };
  }

  return {
    categories: FALLBACK_CATEGORIES,
  };
}

async function ensureCacheDir() {
  await fs.mkdir(path.dirname(MENU_CACHE_PATH), { recursive: true });
}

async function readMenuCache(): Promise<MenuData | null> {
  try {
    const raw = await fs.readFile(MENU_CACHE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as MenuData;

    if (!Array.isArray(parsed?.categories)) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

async function writeMenuCache(data: MenuData) {
  await ensureCacheDir();
  await fs.writeFile(MENU_CACHE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

export async function refreshMenuCache(): Promise<MenuData> {
  try {
    const menu = await fetchMenuFromSheets();
    await writeMenuCache(menu);
    return menu;
  } catch (error) {
    console.warn('Menu cache refresh failed:', error);

    const cached = await readMenuCache();
    if (cached) {
      return cached;
    }

    return { categories: FALLBACK_CATEGORIES };
  }
}

export async function getMenuData(): Promise<MenuData> {
  const cached = await readMenuCache();

  if (cached) {
    return cached;
  }

  return { categories: FALLBACK_CATEGORIES };
}

export async function getCategories(): Promise<Category[]> {
  const { categories } = await getMenuData();
  return categories;
}

export async function getCategoryById(id: string): Promise<Category | undefined> {
  const categories = await getCategories();
  return categories.find((category) => category.id === id);
}
