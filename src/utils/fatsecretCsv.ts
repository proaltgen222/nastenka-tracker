import type { FoodEntry, MealCategory } from '../types/tracker';
import { generateId } from './dateAndStats';

const EN_MONTHS: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

const RU_MONTHS: Record<string, number> = {
  января: 1,
  январь: 1,
  янв: 1,
  февраля: 2,
  февраль: 2,
  фев: 2,
  марта: 3,
  март: 3,
  мар: 3,
  апреля: 4,
  апрель: 4,
  апр: 4,
  мая: 5,
  май: 5,
  июня: 6,
  июнь: 6,
  июн: 6,
  июля: 7,
  июль: 7,
  июл: 7,
  августа: 8,
  август: 8,
  авг: 8,
  сентября: 9,
  сентябрь: 9,
  сен: 9,
  сент: 9,
  октября: 10,
  октябрь: 10,
  окт: 10,
  ноября: 11,
  ноябрь: 11,
  ноя: 11,
  декабря: 12,
  декабрь: 12,
  дек: 12,
};

function toIsoDate(year: number, month: number, day: number): string | null {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseFlexibleDate(raw: string): string | null {
  const s = raw.trim().replace(/^["']|["']$/g, '');
  if (!s) return null;

  // YYYY-MM-DD
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return toIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // DD.MM.YYYY or DD/MM/YYYY
  const dmyMatch = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (dmyMatch) {
    return toIsoDate(Number(dmyMatch[3]), Number(dmyMatch[2]), Number(dmyMatch[1]));
  }

  // English text: "Saturday, January 1, 2026" or "January 1, 2026"
  const enMatch = s.match(/([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/);
  if (enMatch) {
    const m = EN_MONTHS[enMatch[1].toLowerCase()];
    if (m) return toIsoDate(Number(enMatch[3]), m, Number(enMatch[2]));
  }

  // Russian text: "суббота, 6 декабря 2026 г." or "6 декабря 2026"
  const ruMatch = s.match(/(\d{1,2})\s+([А-Яа-яЁё]+)\.?\s+(\d{4})/);
  if (ruMatch) {
    const m = RU_MONTHS[ruMatch[2].toLowerCase()];
    if (m) return toIsoDate(Number(ruMatch[3]), m, Number(ruMatch[1]));
  }

  return null;
}

function parseCsvRow(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

function mapCategory(label: string): MealCategory | null {
  const lower = label.trim().toLowerCase();
  if (lower.includes('breakfast') || lower.includes('завтрак')) return 'breakfast';
  if (lower.includes('lunch') || lower.includes('обед')) return 'lunch';
  if (lower.includes('dinner') || lower.includes('ужин')) return 'dinner';
  if (
    lower.includes('snack') ||
    lower.includes('other') ||
    lower.includes('перекус') ||
    lower.includes('другое')
  ) {
    return 'snack';
  }
  if (lower.includes('drink') || lower.includes('напит')) return 'drink';
  return null;
}

function parseNumberCell(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/\s+/g, '').replace(',', '.').replace(/[^\d.-]/g, '');
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

export interface FatSecretImportResult {
  entries: FoodEntry[];
  daysCount: number;
  skippedDuplicates: number;
}

export function parseFatSecretCsv(
  csvText: string,
  existingEntries: FoodEntry[],
): FatSecretImportResult {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return { entries: [], daysCount: 0, skippedDuplicates: 0 };
  }

  // Detect delimiter from first 5 lines
  const sample = lines.slice(0, 5).join('\n');
  const delimiter =
    (sample.match(/;/g)?.length ?? 0) > (sample.match(/,/g)?.length ?? 0) ? ';' : ',';

  let headerIdx = -1;
  let calCol = 1;
  let protCol = -1;
  let foodCol = -1;
  let mealCol = -1;

  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const row = parseCsvRow(lines[i], delimiter).map((c) => c.trim().toLowerCase());
    const foundCal = row.findIndex(
      (c) =>
        c.includes('cal') ||
        c.includes('kcal') ||
        c.includes('калор') ||
        c.includes('ккал'),
    );
    if (foundCal !== -1) {
      headerIdx = i;
      calCol = foundCal;
      protCol = row.findIndex((c) => c.includes('prot') || c.includes('белк'));
      foodCol = row.findIndex(
        (c) => c.includes('food') || c.includes('item') || c.includes('продукт') || c.includes('блюд'),
      );
      mealCol = row.findIndex((c) => c.includes('meal') || c.includes('прием') || c.includes('приём'));
      break;
    }
  }

  const startIdx = headerIdx !== -1 ? headerIdx + 1 : 0;
  const parsedEntries: FoodEntry[] = [];

  let currentDate: string | null = null;
  let currentCategory: MealCategory = 'snack';
  let pendingSummary: { date: string; calories: number; protein?: number } | null = null;
  let currentDateHasItems = false;

  const flushSummaryIfNeeded = () => {
    if (pendingSummary && !currentDateHasItems && pendingSummary.calories > 0) {
      parsedEntries.push({
        id: generateId('fs'),
        date: pendingSummary.date,
        category: 'lunch',
        name: 'итог дня (FatSecret)',
        calories: Math.round(pendingSummary.calories),
        protein:
          pendingSummary.protein !== undefined
            ? Math.round(pendingSummary.protein)
            : undefined,
        createdAt: new Date(`${pendingSummary.date}T12:00:00`).getTime(),
      });
    }
  };

  for (let i = startIdx; i < lines.length; i++) {
    const rawCells = parseCsvRow(lines[i], delimiter);
    if (rawCells.length === 0) continue;

    const firstRaw = rawCells[0] ?? '';
    const leadingSpaces = firstRaw.match(/^(\s*)/)?.[1].length ?? 0;
    const firstTrimmed = firstRaw.trim();
    if (!firstTrimmed) continue;

    const lowerFirst = firstTrimmed.toLowerCase();
    if (
      lowerFirst === 'total' ||
      lowerFirst === 'totals' ||
      lowerFirst === 'итого' ||
      lowerFirst === 'всего'
    ) {
      continue;
    }

    const kcal = parseNumberCell(rawCells[calCol]);
    const protein = protCol !== -1 ? parseNumberCell(rawCells[protCol]) : undefined;

    // Flat CSV mode: date in col 0 AND explicit food column exists
    const dateFromCol0 = parseFlexibleDate(firstTrimmed);
    if (foodCol > 0 && dateFromCol0 && rawCells[foodCol]?.trim()) {
      if (kcal !== undefined && kcal > 0) {
        const mealCat = mealCol !== -1 ? mapCategory(rawCells[mealCol] ?? '') : null;
        parsedEntries.push({
          id: generateId('fs'),
          date: dateFromCol0,
          category: mealCat ?? 'snack',
          name: rawCells[foodCol].trim(),
          calories: Math.round(kcal),
          protein: protein !== undefined ? Math.round(protein) : undefined,
          createdAt: new Date(`${dateFromCol0}T12:00:00`).getTime() + i,
        });
      }
      continue;
    }

    // Hierarchical FatSecret report mode
    if (dateFromCol0 && leadingSpaces <= 1) {
      flushSummaryIfNeeded();
      currentDate = dateFromCol0;
      currentDateHasItems = false;
      currentCategory = 'breakfast';
      pendingSummary =
        kcal !== undefined && kcal > 0
          ? { date: dateFromCol0, calories: kcal, protein }
          : null;
      continue;
    }

    if (!currentDate) continue;

    const maybeCat = mapCategory(firstTrimmed);
    if (maybeCat && leadingSpaces <= 2) {
      currentCategory = maybeCat;
      continue;
    }

    // Skip 3+ spaces (serving breakdown sub-row under a food item)
    if (leadingSpaces >= 3) {
      continue;
    }

    // Food item row
    if (kcal !== undefined && kcal > 0) {
      currentDateHasItems = true;
      parsedEntries.push({
        id: generateId('fs'),
        date: currentDate,
        category: currentCategory,
        name: firstTrimmed,
        calories: Math.round(kcal),
        protein: protein !== undefined ? Math.round(protein) : undefined,
        createdAt: new Date(`${currentDate}T12:00:00`).getTime() + i,
      });
    }
  }

  flushSummaryIfNeeded();

  // Deduplicate against existing entries
  const existingKeys = new Set(
    existingEntries.map(
      (e) => `${e.date}|${e.name.trim().toLowerCase()}|${e.calories}`,
    ),
  );

  const uniqueNew: FoodEntry[] = [];
  let skippedDuplicates = 0;
  for (const item of parsedEntries) {
    const key = `${item.date}|${item.name.trim().toLowerCase()}|${item.calories}`;
    if (existingKeys.has(key)) {
      skippedDuplicates++;
    } else {
      existingKeys.add(key);
      uniqueNew.push(item);
    }
  }

  const uniqueDays = new Set(uniqueNew.map((e) => e.date));

  return {
    entries: uniqueNew,
    daysCount: uniqueDays.size,
    skippedDuplicates,
  };
}
