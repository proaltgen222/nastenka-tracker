export interface OffProduct {
  code: string;
  name: string;
  brand?: string;
  kcalPer100g: number;
  proteinPer100g?: number;
  fatPer100g?: number;
  carbsPer100g?: number;
  servingSize?: string;
}

interface RawOffProduct {
  code?: string;
  product_name?: string;
  product_name_ru?: string;
  brands?: string;
  serving_size?: string;
  nutriments?: Record<string, unknown>;
}

function parseNum(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const n = Number(val.replace(',', '.'));
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function normalizeOffProduct(raw: RawOffProduct): OffProduct | null {
  const name = (raw.product_name_ru || raw.product_name || '').trim();
  if (!name) return null;

  const nutriments = raw.nutriments ?? {};
  let kcal = parseNum(nutriments['energy-kcal_100g']);
  if (kcal === undefined) {
    const kj = parseNum(nutriments['energy-kj_100g']) ?? parseNum(nutriments['energy_100g']);
    if (kj !== undefined) {
      kcal = Math.round(kj / 4.184);
    }
  }
  if (kcal === undefined || kcal < 0) return null;

  const protein = parseNum(nutriments['proteins_100g']);
  const fat = parseNum(nutriments['fat_100g']);
  const carbs = parseNum(nutriments['carbohydrates_100g']);
  const brand = raw.brands?.split(',')[0]?.trim() || undefined;

  return {
    code: String(raw.code ?? ''),
    name,
    brand,
    kcalPer100g: Math.round(kcal),
    proteinPer100g: protein !== undefined ? Number(protein.toFixed(1)) : undefined,
    fatPer100g: fat !== undefined ? Number(fat.toFixed(1)) : undefined,
    carbsPer100g: carbs !== undefined ? Number(carbs.toFixed(1)) : undefined,
    servingSize: raw.serving_size?.trim() || undefined,
  };
}

export async function lookupProductByBarcode(barcode: string): Promise<OffProduct | null> {
  const clean = barcode.replace(/\D/g, '');
  if (!clean) return null;

  const url = `https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=code,product_name,product_name_ru,brands,nutriments,serving_size`;
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Open Food Facts error: ${resp.status}`);
  }
  const json = (await resp.json()) as { status?: number; product?: RawOffProduct };
  if (json.status !== 1 || !json.product) return null;

  return normalizeOffProduct({ ...json.product, code: clean });
}

export async function searchOpenFoodFacts(
  query: string,
  signal?: AbortSignal,
): Promise<OffProduct[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const url = `https://ru.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
    q,
  )}&search_simple=1&action=process&json=1&page_size=12&fields=code,product_name,product_name_ru,brands,nutriments,serving_size`;

  const resp = await fetch(url, { signal });
  if (!resp.ok) {
    throw new Error(`Search error: ${resp.status}`);
  }

  const json = (await resp.json()) as { products?: RawOffProduct[] };
  const list = json.products ?? [];

  const normalized: OffProduct[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const p = normalizeOffProduct(item);
    if (!p) continue;
    const key = `${p.name.toLowerCase()}|${p.kcalPer100g}`;
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(p);
  }
  return normalized;
}
