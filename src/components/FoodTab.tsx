import {
  BookmarkPlus,
  Check,
  Coffee,
  Cookie,
  Droplet,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  DailyLog,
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

interface FoodTabProps {
  data: TrackerData;
  selectedDate: string;
  onAddFood: (entry: FoodEntry) => void;
  onUpdateFood: (entry: FoodEntry) => void;
  onDeleteFood: (id: string) => void;
  onAddTemplate: (tpl: FoodTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onUpdateDailyLog: (date: string, patch: Partial<DailyLog>) => void;
}

const CATEGORIES: { id: MealCategory; label: string }[] = [
  { id: 'breakfast', label: 'Завтрак' },
  { id: 'lunch', label: 'Обед' },
  { id: 'dinner', label: 'Ужин' },
  { id: 'snack', label: 'Перекус' },
  { id: 'drink', label: 'Напитки' },
];

const HOME_HELPERS = [
  { label: '+ 1 ч.л. масла (+45 ккал)', namePart: '1 ч.л. масла', kcal: 45 },
  { label: '+ 1 ст.л. масла (+90 ккал)', namePart: '1 ст.л. масла', kcal: 90 },
  { label: 'Сладкий чай/кофе (+60 ккал)', namePart: 'сладкий чай/кофе', kcal: 60 },
];

export function FoodTab({
  data,
  selectedDate,
  onAddFood,
  onUpdateFood,
  onDeleteFood,
  onAddTemplate,
  onDeleteTemplate,
  onUpdateDailyLog,
}: FoodTabProps) {
  const dayLog = data.dailyLogs[selectedDate];
  const isTastyDay = Boolean(dayLog?.tastyDay);

  const [category, setCategory] = useState<MealCategory>('breakfast');
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [quickSearch, setQuickSearch] = useState('');
  const [showQuickPanel, setShowQuickPanel] = useState(true);

  const dayEntries = useMemo(
    () =>
      data.foodEntries
        .filter((e) => e.date === selectedDate)
        .sort((a, b) => a.createdAt - b.createdAt),
    [data.foodEntries, selectedDate],
  );

  const { calories: todayCalories, protein: todayProtein } = getDayCalories(
    data.foodEntries,
    selectedDate,
  );
  const { avg: avg7d } = getRollingAverageCalories(data.foodEntries, selectedDate, 7);

  // Recent unique dishes derived from history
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
      if (list.length >= 12) break;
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

  const resetForm = () => {
    setName('');
    setCalories('');
    setProtein('');
    setSaveAsTemplate(false);
    setEditingId(null);
  };

  const handleHelperChip = (namePart: string, kcal: number) => {
    const currentKcal = parseInt(calories, 10) || 0;
    setCalories(String(currentKcal + kcal));
    if (!name.trim()) {
      setName(namePart);
      if (namePart.includes('чай')) {
        setCategory('drink');
      }
    } else if (!name.toLowerCase().includes(namePart.toLowerCase())) {
      setName(`${name.trim()} (+ ${namePart})`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const kcalNum = parseInt(calories, 10);
    if (!name.trim() || Number.isNaN(kcalNum) || kcalNum <= 0) return;

    const proteinNum = protein.trim() ? parseInt(protein, 10) : undefined;
    const cleanProtein =
      proteinNum !== undefined && !Number.isNaN(proteinNum) && proteinNum >= 0
        ? proteinNum
        : undefined;

    if (editingId) {
      const existing = data.foodEntries.find((item) => item.id === editingId);
      if (existing) {
        onUpdateFood({
          ...existing,
          category,
          name: name.trim(),
          calories: kcalNum,
          protein: cleanProtein,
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
        createdAt: Date.now(),
      });

      if (saveAsTemplate) {
        onAddTemplate({
          id: generateId('tpl'),
          name: name.trim(),
          calories: kcalNum,
          protein: cleanProtein,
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
    category: MealCategory;
  }) => {
    onAddFood({
      id: generateId('food'),
      date: selectedDate,
      category: item.category,
      name: item.name,
      calories: item.calories,
      protein: item.protein,
      createdAt: Date.now(),
    });
  };

  const startEdit = (entry: FoodEntry) => {
    setEditingId(entry.id);
    setCategory(entry.category);
    setName(entry.name);
    setCalories(String(entry.calories));
    setProtein(entry.protein !== undefined ? String(entry.protein) : '');
    setSaveAsTemplate(false);
  };

  return (
    <div className="space-y-4">
      {/* Top 2 numbers + Tasty Day Flag */}
      <div className="app-card rounded-3xl p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="app-elevated rounded-2xl p-3">
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Сегодня
            </div>
            <div className="mt-0.5 text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {todayCalories} ккал
            </div>
            {!isTastyDay ? (
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                ориентир: {data.settings.calorieGoal} ккал
              </div>
            ) : (
              <div className="text-xs" style={{ color: 'var(--accent-peach)' }}>
                цель скрыта — вкусный день
              </div>
            )}
          </div>

          <div className="app-elevated rounded-2xl p-3">
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Среднее за 7 дней
            </div>
            <div className="mt-0.5 text-xl font-bold" style={{ color: 'var(--accent-mint)' }}>
              {avg7d !== null ? `${avg7d} ккал` : '—'}
            </div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {todayProtein > 0 ? `белки сегодня: ${todayProtein} г` : 'сглаживает все дни'}
            </div>
          </div>
        </div>

        {/* Tasty Day Toggle */}
        <div
          className="flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
          style={{
            backgroundColor: isTastyDay ? 'var(--accent-peach-soft)' : 'var(--bg-elevated)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <Cookie
              className="h-4 w-4 shrink-0"
              style={{ color: isTastyDay ? 'var(--accent-peach)' : 'var(--text-muted)' }}
            />
            <div>
              <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                Вкусный день
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                отмечается на графике без ощущения перебора
              </div>
            </div>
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

      {/* Add / Edit Meal Form */}
      <form onSubmit={handleSubmit} className="app-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {editingId ? 'Редактировать запись' : 'Добавить приём пищи'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="flex items-center gap-1 text-xs"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-3.5 w-3.5" /> Отмена
            </button>
          )}
        </div>

        {/* Meal Category Pills */}
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className="rounded-xl px-3 py-1.5 text-xs font-medium transition active:scale-95"
                style={{
                  backgroundColor: active
                    ? 'var(--accent-lavender-soft)'
                    : 'var(--bg-elevated)',
                  color: active ? 'var(--accent-lavender)' : 'var(--text-secondary)',
                  border: active
                    ? '1px solid var(--accent-lavender)'
                    : '1px solid transparent',
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Inputs */}
        <div className="space-y-2.5">
          <input
            type="text"
            placeholder="Название блюда (например, сырники)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="app-input w-full rounded-xl px-3.5 py-2.5"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              inputMode="numeric"
              placeholder="Калории (ккал)"
              value={calories}
              onChange={(e) => setCalories(e.target.value.replace(/\D/g, ''))}
              className="app-input w-full rounded-xl px-3.5 py-2.5"
            />
            <input
              type="text"
              inputMode="numeric"
              placeholder="Белки г (опц.)"
              value={protein}
              onChange={(e) => setProtein(e.target.value.replace(/\D/g, ''))}
              className="app-input w-full rounded-xl px-3.5 py-2.5"
            />
          </div>
        </div>

        {/* Home Food Helper Chips */}
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            <Droplet className="h-3.5 w-3.5" style={{ color: 'var(--accent-peach)' }} />
            <span>Хелпер для домашней еды:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {HOME_HELPERS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => handleHelperChip(chip.namePart, chip.kcal)}
                className="rounded-xl px-2.5 py-1.5 text-xs font-medium transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-peach-soft)',
                  color: 'var(--accent-peach)',
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {!editingId ? (
            <button
              type="button"
              onClick={() => setSaveAsTemplate((v) => !v)}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs transition"
              style={{
                backgroundColor: saveAsTemplate
                  ? 'var(--accent-mint-soft)'
                  : 'transparent',
                color: saveAsTemplate ? 'var(--accent-mint)' : 'var(--text-secondary)',
              }}
            >
              {saveAsTemplate ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <BookmarkPlus className="h-3.5 w-3.5" />
              )}
              Сохранить в шаблоны
            </button>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={!name.trim() || !calories.trim()}
            className="flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition active:scale-95 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent-mint)',
              color: '#15131b',
            }}
          >
            <Plus className="h-4 w-4" />
            {editingId ? 'Сохранить' : 'Добавить'}
          </button>
        </div>
      </form>

      {/* Templates & Recent Quick-Add */}
      <div className="app-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" style={{ color: 'var(--accent-lavender)' }} />
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Шаблоны и недавние блюда
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowQuickPanel((v) => !v)}
            className="text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            {showQuickPanel ? 'Свернуть' : 'Показать'}
          </button>
        </div>

        {showQuickPanel && (
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                placeholder="Поиск по шаблонам и недавним..."
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                className="app-input w-full rounded-xl py-2 pl-9 pr-3"
              />
            </div>

            {filteredTemplates.length > 0 && (
              <div>
                <div className="mb-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Мои шаблоны (тап — сразу добавить)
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
                        {tpl.name}{' '}
                        <span style={{ color: 'var(--accent-mint)' }}>· {tpl.calories}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTemplate(tpl.id)}
                        aria-label="Удалить шаблон"
                        className="rounded-lg p-1 hover:bg-white/5"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {filteredRecent.length > 0 && (
              <div>
                <div className="mb-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Недавние блюда
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {filteredRecent.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleQuickAdd(item)}
                      className="app-elevated rounded-xl px-2.5 py-1.5 text-left text-xs transition active:scale-95"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      + {item.name}{' '}
                      <span style={{ color: 'var(--accent-lavender)' }}>({item.calories})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Logged meals list */}
      <div className="app-card rounded-3xl p-4 space-y-3">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          Записи за день ({dayEntries.length})
        </h3>

        {dayEntries.length === 0 ? (
          <div className="py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            <Coffee className="mx-auto mb-2 h-6 w-6 opacity-60" />
            Пока пусто — можно добавить блюдо выше или выбрать из шаблонов
          </div>
        ) : (
          <div className="space-y-2">
            {CATEGORIES.map((cat) => {
              const items = dayEntries.filter((e) => e.category === cat.id);
              if (items.length === 0) return null;
              const catSum = items.reduce((s, i) => s + i.calories, 0);
              return (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between px-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                    <span>{cat.label}</span>
                    <span>{catSum} ккал</span>
                  </div>
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="app-elevated flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                          {item.name}
                        </div>
                        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {item.calories} ккал
                          {item.protein !== undefined ? ` · ${item.protein} г белка` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label="Редактировать"
                          className="rounded-xl p-2 transition hover:bg-white/5"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFood(item.id)}
                          aria-label="Удалить"
                          className="rounded-xl p-2 transition hover:bg-white/5"
                          style={{ color: 'var(--accent-peach)' }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
