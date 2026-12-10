import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Coffee,
  Cookie,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  ScanBarcode,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type {
  DailyLog,
  DayNutritionOverride,
  FoodEntry,
  FoodTemplate,
  MealCategory,
  TrackerData,
} from '../types/tracker';
import {
  generateId,
  getDayCalories,
  getRollingAverageCalories,
} from '../utils/dateAndStats';
import { parseFatSecretCsv } from '../utils/fatsecretCsv';
import {
  lookupProductByBarcode,
  type OffProduct,
  searchOpenFoodFacts,
} from '../utils/openFoodFacts';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface FoodTabProps {
  data: TrackerData;
  selectedDate: string;
  onAddFood: (entry: FoodEntry) => void;
  onUpdateFood: (entry: FoodEntry) => void;
  onDeleteFood: (id: string) => void;
  onAddTemplate: (tpl: FoodTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onUpdateDailyLog: (date: string, patch: Partial<DailyLog>) => void;
  onImportFoodEntries: (entries: FoodEntry[]) => void;
}

type FoodMode = 'manual' | 'barcode' | 'fatsecret';

const CATEGORIES: { id: MealCategory; label: string }[] = [
  { id: 'breakfast', label: 'Завтрак' },
  { id: 'lunch', label: 'Обед' },
  { id: 'dinner', label: 'Ужин' },
  { id: 'snack', label: 'Перекус' },
  { id: 'drink', label: 'Напитки' },
];

const HOME_HELPERS = [
  { label: '+45 масло (1 ч.л.)', namePart: '1 ч.л. масла', kcal: 45, fat: 5, carbs: 0 },
  { label: '+90 масло (1 ст.л.)', namePart: '1 ст.л. масла', kcal: 90, fat: 10, carbs: 0 },
  { label: '+60 сладкий чай/кофе', namePart: 'сладкий чай/кофе', kcal: 60, fat: 0, carbs: 15 },
];

function sanitizeDecimalInput(raw: string): string {
  const replaced = raw.replace(/[^\d.,]/g, '');
  const parts = replaced.split(/[.,]/);
  if (parts.length <= 1) return replaced;
  const sep = replaced.includes(',') ? ',' : '.';
  return `${parts[0]}${sep}${parts.slice(1).join('').slice(0, 1)}`;
}

function parseOptionalDecimal(raw: string): number | undefined {
  const normalized = raw.replace(',', '.').trim();
  if (!normalized) return undefined;
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.round(n * 10) / 10;
}

function formatDecimalForInput(val: number | undefined): string {
  if (val === undefined) return '';
  return String(val).replace('.', ',');
}

export function FoodTab({
  data,
  selectedDate,
  onAddFood,
  onUpdateFood,
  onDeleteFood,
  onAddTemplate,
  onDeleteTemplate,
  onUpdateDailyLog,
  onImportFoodEntries,
}: FoodTabProps) {
  const dayLog = data.dailyLogs[selectedDate];
  const isTastyDay = Boolean(dayLog?.tastyDay);
  const existingOverride = dayLog?.dayNutritionOverride;

  const [mode, setMode] = useState<FoodMode>('manual');
  const [category, setCategory] = useState<MealCategory>('breakfast');
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
  const [carbs, setCarbs] = useState('');
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [showExtras, setShowExtras] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [quickSearch, setQuickSearch] = useState('');

  // Open Food Facts search & barcode scanner
  const [offQuery, setOffQuery] = useState('');
  const [offResults, setOffResults] = useState<OffProduct[]>([]);
  const [offLoading, setOffLoading] = useState(false);
  const [offError, setOffError] = useState<string | null>(null);
  const [selectedOff, setSelectedOff] = useState<OffProduct | null>(null);
  const [gramsInput, setGramsInput] = useState('100');
  const [scannerOpen, setScannerOpen] = useState(false);
  const searchAbortRef = useRef<AbortController | null>(null);

  // Day summary / FatSecret override (does NOT add duplicate calories!)
  const [fsCalories, setFsCalories] = useState(
    existingOverride?.calories !== undefined ? String(existingOverride.calories) : '',
  );
  const [fsProtein, setFsProtein] = useState(
    formatDecimalForInput(existingOverride?.protein),
  );
  const [fsFat, setFsFat] = useState(formatDecimalForInput(existingOverride?.fat));
  const [fsCarbs, setFsCarbs] = useState(formatDecimalForInput(existingOverride?.carbs));
  const [toast, setToast] = useState<string | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const dayEntries = useMemo(
    () =>
      data.foodEntries
        .filter((e) => e.date === selectedDate)
        .sort((a, b) => a.createdAt - b.createdAt),
    [data.foodEntries, selectedDate],
  );

  const {
    calories: todayCalories,
    protein: todayProtein,
    fat: todayFat,
    carbs: todayCarbs,
  } = getDayCalories(data.foodEntries, selectedDate, dayLog);
  const { avg: avg7d } = getRollingAverageCalories(
    data.foodEntries,
    selectedDate,
    7,
    data.dailyLogs,
  );

  const recentFoods = useMemo(() => {
    const seen = new Set<string>();
    const list: FoodEntry[] = [];
    const sorted = [...data.foodEntries].sort((a, b) => b.createdAt - a.createdAt);
    for (const item of sorted) {
      const key = `${item.name.toLowerCase()}|${item.calories}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(item);
      }
      if (list.length >= 8) break;
    }
    return list;
  }, [data.foodEntries]);

  const filteredTemplates = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    if (!q) return data.foodTemplates;
    return data.foodTemplates.filter((t) => t.name.toLowerCase().includes(q));
  }, [data.foodTemplates, quickSearch]);

  const filteredRecent = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    if (!q) return recentFoods;
    return recentFoods.filter((r) => r.name.toLowerCase().includes(q));
  }, [recentFoods, quickSearch]);

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 5000);
  };

  const resetForm = () => {
    setName('');
    setCalories('');
    setProtein('');
    setFat('');
    setCarbs('');
    setSaveAsTemplate(false);
    setEditingId(null);
  };

  const handleHelperChip = (chip: (typeof HOME_HELPERS)[number]) => {
    const currentKcal = parseInt(calories, 10) || 0;
    setCalories(String(currentKcal + chip.kcal));
    if (chip.fat > 0) {
      const curFat = parseOptionalDecimal(fat) ?? 0;
      setFat(formatDecimalForInput(Math.round((curFat + chip.fat) * 10) / 10));
    }
    if (chip.carbs > 0) {
      const curCarbs = parseOptionalDecimal(carbs) ?? 0;
      setCarbs(formatDecimalForInput(Math.round((curCarbs + chip.carbs) * 10) / 10));
    }
    if (!name.trim()) {
      setName(chip.namePart);
      if (chip.namePart.includes('чай')) setCategory('drink');
    } else if (!name.toLowerCase().includes(chip.namePart.toLowerCase())) {
      setName(`${name.trim()} (+ ${chip.namePart})`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const kcalNum = parseInt(calories, 10);
    if (!name.trim() || Number.isNaN(kcalNum) || kcalNum <= 0) return;

    const cleanProtein = parseOptionalDecimal(protein);
    const cleanFat = parseOptionalDecimal(fat);
    const cleanCarbs = parseOptionalDecimal(carbs);

    if (editingId) {
      const existing = data.foodEntries.find((item) => item.id === editingId);
      if (existing) {
        onUpdateFood({
          ...existing,
          category,
          name: name.trim(),
          calories: kcalNum,
          protein: cleanProtein,
          fat: cleanFat,
          carbs: cleanCarbs,
        });
      }
    } else {
      onAddFood({
        id: generateId('food'),
        date: selectedDate,
        category,
        name: name.trim(),
        calories: kcalNum,
        protein: cleanProtein,
        fat: cleanFat,
        carbs: cleanCarbs,
        createdAt: Date.now(),
      });

      if (saveAsTemplate) {
        onAddTemplate({
          id: generateId('tpl'),
          name: name.trim(),
          calories: kcalNum,
          protein: cleanProtein,
          fat: cleanFat,
          carbs: cleanCarbs,
          category,
        });
      }
    }
    resetForm();
  };

  const handleQuickAdd = (item: {
    name: string;
    calories: number;
    protein?: number;
    fat?: number;
    carbs?: number;
    category: MealCategory;
  }) => {
    onAddFood({
      id: generateId('food'),
      date: selectedDate,
      category: item.category,
      name: item.name,
      calories: item.calories,
      protein: item.protein,
      fat: item.fat,
      carbs: item.carbs,
      createdAt: Date.now(),
    });
    showNotice(`Добавлено: ${item.name}`);
  };

  const startEdit = (entry: FoodEntry) => {
    setMode('manual');
    setEditingId(entry.id);
    setCategory(entry.category);
    setName(entry.name);
    setCalories(String(entry.calories));
    setProtein(formatDecimalForInput(entry.protein));
    setFat(formatDecimalForInput(entry.fat));
    setCarbs(formatDecimalForInput(entry.carbs));
    if (
      entry.protein !== undefined ||
      entry.fat !== undefined ||
      entry.carbs !== undefined
    ) {
      setShowExtras(true);
    }
    setSaveAsTemplate(false);
  };

  const handleOffSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = offQuery.trim();
    if (q.length < 2) return;

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setOffLoading(true);
    setOffError(null);
    setSelectedOff(null);
    try {
      const found = await searchOpenFoodFacts(q, controller.signal);
      setOffResults(found);
      if (found.length === 0) {
        setOffError('В базе не нашлось совпадений — попробуй другое слово или штрихкод.');
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setOffError('Не получилось загрузить список (проверь интернет).');
      }
    } finally {
      setOffLoading(false);
    }
  };

  const handleBarcodeDetected = async (barcode: string) => {
    setScannerOpen(false);
    setMode('barcode');
    setOffLoading(true);
    setOffError(null);
    setOffResults([]);
    setSelectedOff(null);
    try {
      const product = await lookupProductByBarcode(barcode);
      if (product) {
        setSelectedOff(product);
        setGramsInput('100');
      } else {
        setOffError(`Товар со штрихкодом ${barcode} не найден в Open Food Facts.`);
      }
    } catch {
      setOffError('Ошибка при поиске штрихкода — проверь подключение к сети.');
    } finally {
      setOffLoading(false);
    }
  };

  const gramsNum = Math.max(0, parseInt(gramsInput.replace(/\D/g, ''), 10) || 0);
  const computedKcal = selectedOff
    ? Math.round((selectedOff.kcalPer100g * gramsNum) / 100)
    : 0;
  const computedProtein =
    selectedOff?.proteinPer100g !== undefined
      ? Math.round((selectedOff.proteinPer100g * gramsNum) / 10) / 10
      : undefined;
  const computedFat =
    selectedOff?.fatPer100g !== undefined
      ? Math.round((selectedOff.fatPer100g * gramsNum) / 10) / 10
      : undefined;
  const computedCarbs =
    selectedOff?.carbsPer100g !== undefined
      ? Math.round((selectedOff.carbsPer100g * gramsNum) / 10) / 10
      : undefined;

  const handleAddSelectedOff = () => {
    if (!selectedOff || gramsNum <= 0 || computedKcal <= 0) return;
    const label = selectedOff.brand
      ? `${selectedOff.name} (${selectedOff.brand}, ${gramsNum} г)`
      : `${selectedOff.name} (${gramsNum} г)`;
    onAddFood({
      id: generateId('food'),
      date: selectedDate,
      category,
      name: label,
      calories: computedKcal,
      protein: computedProtein,
      fat: computedFat,
      carbs: computedCarbs,
      createdAt: Date.now(),
    });
    setSelectedOff(null);
    setOffResults([]);
    setOffQuery('');
    showNotice(`Добавлено: ${label}`);
  };

  const handleSaveDayOverride = (e: React.FormEvent) => {
    e.preventDefault();
    const kcal = fsCalories.trim() ? parseInt(fsCalories.replace(/\D/g, ''), 10) : undefined;
    const prot = parseOptionalDecimal(fsProtein);
    const f = parseOptionalDecimal(fsFat);
    const c = parseOptionalDecimal(fsCarbs);

    const nextOverride: DayNutritionOverride = {};
    if (kcal !== undefined && !Number.isNaN(kcal) && kcal >= 0) {
      nextOverride.calories = kcal;
    }
    if (prot !== undefined) nextOverride.protein = prot;
    if (f !== undefined) nextOverride.fat = f;
    if (c !== undefined) nextOverride.carbs = c;

    if (Object.keys(nextOverride).length === 0) {
      onUpdateDailyLog(selectedDate, { dayNutritionOverride: undefined });
      showNotice('Итог дня сброшен — считаются блюда');
      return;
    }

    onUpdateDailyLog(selectedDate, { dayNutritionOverride: nextOverride });
    showNotice('Итог КБЖУ за день сохранён (без дублирования блюд)');
  };

  const handleClearDayOverride = () => {
    onUpdateDailyLog(selectedDate, { dayNutritionOverride: undefined });
    setFsCalories('');
    setFsProtein('');
    setFsFat('');
    setFsCarbs('');
    showNotice('Итог дня удалён — считаются записи блюд');
  };

  const handleImportCsvFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      let runningExisting = [...data.foodEntries];
      const allNew: FoodEntry[] = [];
      let totalSkipped = 0;

      for (const file of Array.from(files)) {
        const text = await file.text();
        const res = parseFatSecretCsv(text, runningExisting);
        allNew.push(...res.entries);
        runningExisting = [...runningExisting, ...res.entries];
        totalSkipped += res.skippedDuplicates;
      }

      if (allNew.length > 0) {
        onImportFoodEntries(allNew);
        const uniqueDays = new Set(allNew.map((entry) => entry.date)).size;
        showNotice(
          `Загружено ${allNew.length} блюд за ${uniqueDays} дн.` +
            (totalSkipped > 0 ? ` (дублей: ${totalSkipped})` : ''),
        );
      } else if (totalSkipped > 0) {
        showNotice('Все записи из выбранных CSV уже есть в дневнике');
      } else {
        showNotice('Не нашлись блюда с калориями — проверь файл экспорта FatSecret');
      }
    } catch {
      showNotice('Ошибка чтения CSV-файла');
    } finally {
      e.target.value = '';
    }
  };

  const totalQuickChips = data.foodTemplates.length + recentFoods.length;
  const hasOverride =
    existingOverride &&
    (existingOverride.calories !== undefined ||
      existingOverride.protein !== undefined ||
      existingOverride.fat !== undefined ||
      existingOverride.carbs !== undefined);

  return (
    <div className="space-y-3.5">
      {toast && (
        <div
          className="animate-tab-enter app-card rounded-2xl px-4 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--accent-mint-soft)',
            color: 'var(--accent-mint)',
          }}
        >
          {toast}
        </div>
      )}

      {/* Top Summary + Tasty Day (hides ALL calories & macros when active!) */}
      <div className="app-card rounded-3xl p-4 space-y-3">
        {isTastyDay ? (
          <div className="py-1 text-center space-y-1">
            <div className="text-base font-bold" style={{ color: 'var(--accent-peach)' }}>
              Вкусный день 🍰
            </div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              сегодня вообще без подсчёта калорий и КБЖУ — просто вкусная еда и уют
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Сегодня
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                    {todayCalories} ккал
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    / {data.settings.calorieGoalMin ?? Math.max(1000, data.settings.calorieGoal - 150)}–
                    {data.settings.calorieGoal}
                  </span>
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  Б {todayProtein} г · Ж {todayFat} г · У {todayCarbs} г
                </div>
              </div>

              <div className="text-right">
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Среднее 7 дн
                </div>
                <div className="text-lg font-bold" style={{ color: 'var(--accent-mint)' }}>
                  {avg7d !== null ? `${avg7d} ккал` : '—'}
                </div>
              </div>
            </div>

            {hasOverride && (
              <div
                className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[11px]"
                style={{
                  backgroundColor: 'var(--accent-lavender-soft)',
                  color: 'var(--accent-lavender)',
                }}
              >
                <span>Итог дня задан вручную</span>
                <div className="flex items-center gap-2 font-semibold">
                  <button type="button" onClick={() => setMode('fatsecret')}>
                    Изменить
                  </button>
                  <button
                    type="button"
                    onClick={handleClearDayOverride}
                    style={{ color: 'var(--accent-peach)' }}
                  >
                    Удалить
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div
          className="flex items-center justify-between gap-3 rounded-2xl px-3 py-2"
          style={{
            backgroundColor: isTastyDay ? 'var(--accent-peach-soft)' : 'var(--bg-elevated)',
          }}
        >
          <div className="flex items-center gap-2">
            <Cookie
              className="h-4 w-4 shrink-0"
              style={{ color: isTastyDay ? 'var(--accent-peach)' : 'var(--text-muted)' }}
            />
            <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              Вкусный день (скрывает калории)
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isTastyDay}
            onClick={() => onUpdateDailyLog(selectedDate, { tastyDay: !isTastyDay })}
            className="relative h-7 w-12 shrink-0 rounded-full transition-colors"
            style={{
              backgroundColor: isTastyDay ? 'var(--accent-peach)' : 'var(--bg-input)',
            }}
          >
            <span
              className="block h-5 w-5 rounded-full bg-white shadow transition-transform"
              style={{
                transform: isTastyDay ? 'translateX(24px)' : 'translateX(4px)',
              }}
            />
          </button>
        </div>
      </div>

      {/* Unified Add-Food Card */}
      <div data-tour="tour-food-add" className="app-card rounded-3xl p-4 space-y-3.5">
        <div
          className="grid grid-cols-3 rounded-2xl p-1"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          {(
            [
              { id: 'manual', label: 'Записать' },
              { id: 'barcode', label: 'Штрихкод' },
              { id: 'fatsecret', label: 'Итог / FS' },
            ] as const
          ).map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className="rounded-xl py-2 text-xs font-semibold transition"
                style={{
                  backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Mode 1: Manual */}
        {mode === 'manual' && (
          <div className="animate-tab-enter space-y-3">
            <form onSubmit={handleSubmit} className="space-y-2.5">
              {editingId && (
                <div className="flex items-center justify-between text-xs" style={{ color: 'var(--accent-lavender)' }}>
                  <span>Редактирование записи</span>
                  <button type="button" onClick={resetForm} className="flex items-center gap-1">
                    <X className="h-3.5 w-3.5" /> Отмена
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className="rounded-xl px-2.5 py-1 text-xs font-medium transition active:scale-95"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-lavender-soft)'
                          : 'var(--bg-elevated)',
                        color: active ? 'var(--accent-lavender)' : 'var(--text-secondary)',
                      }}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Блюдо (напр. сырники)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="app-input min-w-0 flex-1 rounded-xl px-3 py-2"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ккал"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value.replace(/\D/g, ''))}
                  className="app-input w-24 rounded-xl px-3 py-2 text-center"
                />
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowExtras((v) => !v)}
                  className="flex items-center gap-1 text-xs"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {showExtras ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                  + БЖУ / масло / шаблон
                </button>

                <button
                  type="submit"
                  disabled={!name.trim() || !calories.trim()}
                  className="flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--accent-mint)',
                    color: '#15131b',
                  }}
                >
                  <Plus className="h-4 w-4" />
                  {editingId ? 'Сохранить' : 'Добавить'}
                </button>
              </div>

              {showExtras && (
                <div className="animate-tab-enter app-elevated space-y-2.5 rounded-2xl p-3">
                  <div className="flex flex-wrap gap-1.5">
                    {HOME_HELPERS.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => handleHelperChip(chip)}
                        className="rounded-xl px-2.5 py-1 text-[11px] font-medium transition active:scale-95"
                        style={{
                          backgroundColor: 'var(--accent-peach-soft)',
                          color: 'var(--accent-peach)',
                        }}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Б (г)"
                      value={protein}
                      onChange={(e) => setProtein(sanitizeDecimalInput(e.target.value))}
                      className="app-input rounded-xl px-2.5 py-1.5 text-center"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Ж (г)"
                      value={fat}
                      onChange={(e) => setFat(sanitizeDecimalInput(e.target.value))}
                      className="app-input rounded-xl px-2.5 py-1.5 text-center"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="У (г)"
                      value={carbs}
                      onChange={(e) => setCarbs(sanitizeDecimalInput(e.target.value))}
                      className="app-input rounded-xl px-2.5 py-1.5 text-center"
                    />
                  </div>

                  {!editingId && (
                    <button
                      type="button"
                      onClick={() => setSaveAsTemplate((v) => !v)}
                      className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs transition"
                      style={{
                        backgroundColor: saveAsTemplate
                          ? 'var(--accent-mint-soft)'
                          : 'var(--bg-input)',
                        color: saveAsTemplate
                          ? 'var(--accent-mint)'
                          : 'var(--text-secondary)',
                      }}
                    >
                      {saveAsTemplate ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <BookmarkPlus className="h-3.5 w-3.5" />
                      )}
                      Сохранить в шаблоны
                    </button>
                  )}
                </div>
              )}
            </form>

            {totalQuickChips > 0 && (
              <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    Быстро в 1 тап:
                  </span>
                  {totalQuickChips > 4 && (
                    <input
                      type="text"
                      placeholder="Фильтр..."
                      value={quickSearch}
                      onChange={(e) => setQuickSearch(e.target.value)}
                      className="app-input w-32 rounded-lg px-2.5 py-1 text-xs"
                    />
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {filteredTemplates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="app-elevated flex items-center gap-1 rounded-xl pl-2.5 pr-1 py-1"
                    >
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(tpl)}
                        className="text-left text-xs transition active:scale-95"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {tpl.name}
                        {!isTastyDay && (
                          <span style={{ color: 'var(--accent-mint)' }}> · {tpl.calories}</span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTemplate(tpl.id)}
                        aria-label="Удалить шаблон"
                        className="rounded-lg p-0.5 hover:bg-white/5"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  {filteredRecent.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleQuickAdd(item)}
                      className="app-elevated rounded-xl px-2.5 py-1 text-left text-xs transition active:scale-95"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      + {item.name}
                      {!isTastyDay && (
                        <span style={{ color: 'var(--accent-lavender)' }}> ({item.calories})</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mode 2: Barcode & Open Food Facts */}
        {mode === 'barcode' && (
          <div className="animate-tab-enter space-y-3">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold transition active:scale-95"
              style={{
                backgroundColor: 'var(--accent-mint)',
                color: '#15131b',
              }}
            >
              <ScanBarcode className="h-4 w-4" />
              Сканировать штрихкод камерой
            </button>

            <form onSubmit={handleOffSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  placeholder="Или поиск: творог, банан..."
                  value={offQuery}
                  onChange={(e) => setOffQuery(e.target.value)}
                  className="app-input w-full rounded-xl py-2 pl-9 pr-3"
                />
              </div>
              <button
                type="submit"
                disabled={offLoading || offQuery.trim().length < 2}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--accent-lavender-soft)',
                  color: 'var(--accent-lavender)',
                }}
              >
                {offLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Найти'}
              </button>
            </form>

            {offError && (
              <div
                className="rounded-2xl px-3 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--accent-peach-soft)',
                  color: 'var(--accent-peach)',
                }}
              >
                {offError}
              </div>
            )}

            {selectedOff && (
              <div className="app-elevated rounded-2xl p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {selectedOff.name}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {selectedOff.brand ? `${selectedOff.brand} · ` : ''}
                      {selectedOff.kcalPer100g} ккал / 100 г
                      {selectedOff.proteinPer100g !== undefined
                        ? ` · Б ${selectedOff.proteinPer100g}`
                        : ''}
                      {selectedOff.fatPer100g !== undefined ? ` Ж ${selectedOff.fatPer100g}` : ''}
                      {selectedOff.carbsPer100g !== undefined
                        ? ` У ${selectedOff.carbsPer100g}`
                        : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedOff(null)}
                    aria-label="Закрыть продукт"
                    className="p-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[50, 100, 150, 200].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGramsInput(String(g))}
                      className="rounded-xl px-2.5 py-1 text-xs font-medium transition"
                      style={{
                        backgroundColor:
                          gramsNum === g ? 'var(--accent-mint-soft)' : 'var(--bg-input)',
                        color: gramsNum === g ? 'var(--accent-mint)' : 'var(--text-secondary)',
                      }}
                    >
                      {g} г
                    </button>
                  ))}
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={gramsInput}
                      onChange={(e) => setGramsInput(e.target.value.replace(/\D/g, ''))}
                      className="app-input w-20 rounded-xl px-2.5 py-1 text-center"
                    />
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      г
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs" style={{ color: 'var(--text-primary)' }}>
                    Итого: <strong style={{ color: 'var(--accent-mint)' }}>{computedKcal} ккал</strong>
                    {(computedProtein !== undefined ||
                      computedFat !== undefined ||
                      computedCarbs !== undefined) && (
                      <span style={{ color: 'var(--text-secondary)' }}>
                        {' '}
                        · Б {computedProtein ?? 0} Ж {computedFat ?? 0} У {computedCarbs ?? 0}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSelectedOff}
                    disabled={gramsNum <= 0 || computedKcal <= 0}
                    className="flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--accent-mint)',
                      color: '#15131b',
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> В дневник
                  </button>
                </div>
              </div>
            )}

            {!selectedOff && offResults.length > 0 && (
              <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                {offResults.map((item, idx) => (
                  <button
                    key={`${item.code}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedOff(item);
                      setGramsInput('100');
                    }}
                    className="app-elevated flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left transition active:scale-[0.99]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                        {item.name}
                      </div>
                      <div className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {item.brand ? `${item.brand} · ` : ''}
                        {item.kcalPer100g} ккал / 100 г
                      </div>
                    </div>
                    <span
                      className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--accent-lavender-soft)',
                        color: 'var(--accent-lavender)',
                      }}
                    >
                      Выбрать
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Mode 3: Day Summary Override + FatSecret CSV Import */}
        {mode === 'fatsecret' && (
          <div className="animate-tab-enter space-y-3">
            <form onSubmit={handleSaveDayOverride} className="space-y-2.5">
              <div className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Запиши итог КБЖУ за день — калории <strong>не плюсуются</strong> к блюдам, а заменяют итог. Если оставить Ккал пустым, возьмётся сумма из твоих блюд.
              </div>
              <input
                type="text"
                inputMode="numeric"
                placeholder="Ккал за день (опц., если уже есть в блюдах)"
                value={fsCalories}
                onChange={(e) => setFsCalories(e.target.value.replace(/\D/g, ''))}
                className="app-input w-full rounded-xl px-3 py-2"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Б (г)"
                  value={fsProtein}
                  onChange={(e) => setFsProtein(sanitizeDecimalInput(e.target.value))}
                  className="app-input rounded-xl px-2.5 py-1.5 text-center"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Ж (г)"
                  value={fsFat}
                  onChange={(e) => setFsFat(sanitizeDecimalInput(e.target.value))}
                  className="app-input rounded-xl px-2.5 py-1.5 text-center"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="У (г)"
                  value={fsCarbs}
                  onChange={(e) => setFsCarbs(sanitizeDecimalInput(e.target.value))}
                  className="app-input rounded-xl px-2.5 py-1.5 text-center"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-xl py-2.5 text-xs font-semibold transition active:scale-95"
                  style={{
                    backgroundColor: 'var(--accent-peach)',
                    color: '#15131b',
                  }}
                >
                  Сохранить итог дня
                </button>
                {hasOverride && (
                  <button
                    type="button"
                    onClick={handleClearDayOverride}
                    className="app-elevated rounded-xl px-3.5 py-2.5 text-xs font-medium"
                    style={{ color: 'var(--accent-peach)' }}
                  >
                    Удалить
                  </button>
                )}
              </div>
            </form>

            <div className="space-y-1.5 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-lavender-soft)',
                  color: 'var(--accent-lavender)',
                }}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Загрузить CSV-файлы из FatSecret
              </button>
              <p className="text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Можно выбрать один или сразу несколько файлов формата `FoodDiary_*_foods.csv`
              </p>
              <input
                ref={csvInputRef}
                type="file"
                multiple
                accept=".csv,text/csv"
                onChange={handleImportCsvFiles}
                className="hidden"
              />
            </div>
          </div>
        )}
      </div>

      {/* Logged meals list */}
      <div className="app-card rounded-3xl p-4 space-y-3">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          Записи за день ({dayEntries.length})
        </h3>

        {dayEntries.length === 0 ? (
          <div className="py-5 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            <Coffee className="mx-auto mb-2 h-6 w-6 opacity-60" />
            Пока пусто — добавь блюдо или загрузи из FatSecret выше
          </div>
        ) : (
          <div className="space-y-2">
            {CATEGORIES.map((cat) => {
              const items = dayEntries.filter((e) => e.category === cat.id);
              if (items.length === 0) return null;
              const catSum = items.reduce((s, i) => s + i.calories, 0);
              return (
                <div key={cat.id} className="space-y-1.5">
                  <div
                    className="flex items-center justify-between px-1 text-xs"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span>{cat.label}</span>
                    {!isTastyDay && <span>{catSum} ккал</span>}
                  </div>
                  {items.map((item) => {
                    const macroParts = [
                      item.protein !== undefined ? `Б ${item.protein}` : null,
                      item.fat !== undefined ? `Ж ${item.fat}` : null,
                      item.carbs !== undefined ? `У ${item.carbs}` : null,
                    ].filter(Boolean);

                    return (
                      <div
                        key={item.id}
                        className="app-elevated flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div
                            className="truncate text-sm font-medium"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {item.name}
                          </div>
                          {!isTastyDay && (
                            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                              {item.calories} ккал
                              {macroParts.length > 0 ? ` · ${macroParts.join(' · ')}` : ''}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            aria-label="Редактировать"
                            className="rounded-xl p-1.5 transition hover:bg-white/5"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteFood(item.id)}
                            aria-label="Удалить"
                            className="rounded-xl p-1.5 transition hover:bg-white/5"
                            style={{ color: 'var(--accent-peach)' }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeDetected}
      />
    </div>
  );
}
