import {
  Bike,
  Check,
  Droplets,
  Footprints,
  Heart,
  Moon,
  Pencil,
  Scale,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { useState } from 'react';
import {
  DEFAULT_HIS_NAMES,
  DEFAULT_LOVE_NOTES,
  formatHisSignature,
  getDaySeed,
  getGreetingForMoment,
  pickBySeed,
} from '../data/personalMessages';
import type { DailyLog, MoodType, TabId, TrackerData } from '../types/tracker';
import {
  getDayCalories,
  getRollingAverageCalories,
  getWeekBikeCount,
  getWeeklyWeightSummary,
} from '../utils/dateAndStats';

interface DashboardTabProps {
  data: TrackerData;
  selectedDate: string;
  onUpdateDailyLog: (date: string, patch: Partial<DailyLog>) => void;
  onNavigateTab: (tab: TabId) => void;
  onOpenLoveNote: () => void;
}

const MOOD_OPTIONS: { id: MoodType; label: string; emoji: string }[] = [
  { id: 'calm', label: 'спокойно', emoji: '🌿' },
  { id: 'happy', label: 'радостно', emoji: '✨' },
  { id: 'tired', label: 'устала', emoji: '🫧' },
  { id: 'anxious', label: 'тревожно', emoji: '🫂' },
];

function parseDecimalInput(raw: string): number | undefined {
  const normalized = raw.replace(',', '.').trim();
  if (!normalized) return undefined;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : undefined;
}

export function DashboardTab({
  data,
  selectedDate,
  onUpdateDailyLog,
  onNavigateTab,
  onOpenLoveNote,
}: DashboardTabProps) {
  const log = data.dailyLogs[selectedDate] ?? { date: selectedDate };
  const { settings } = data;
  const { personalization } = settings;

  const [weightInput, setWeightInput] = useState(
    log.weight !== undefined ? String(log.weight) : '',
  );
  const [editingWeight, setEditingWeight] = useState(log.weight === undefined);
  const [stepsInput, setStepsInput] = useState(
    log.steps !== undefined ? String(log.steps) : '',
  );
  const [editingSteps, setEditingSteps] = useState(false);
  const [sleepInput, setSleepInput] = useState(
    log.sleepHours !== undefined ? String(log.sleepHours) : '',
  );
  const [hour] = useState(() => new Date().getHours());
  const greeting = getGreetingForMoment(personalization.herNames, selectedDate, hour);
  const seed = getDaySeed(selectedDate);
  const notes =
    personalization.customNotes.length > 0 ? personalization.customNotes : DEFAULT_LOVE_NOTES;
  const dailyNote = pickBySeed(notes, seed);
  const signature = formatHisSignature(
    personalization.hisNames.length > 0 ? personalization.hisNames : DEFAULT_HIS_NAMES,
    seed + 1,
  );

  const weightSummary = getWeeklyWeightSummary(data.dailyLogs, selectedDate);
  const { calories, protein } = getDayCalories(data.foodEntries, selectedDate);
  const { avg: avgCalories7d } = getRollingAverageCalories(data.foodEntries, selectedDate, 7);
  const weekBikeCount = getWeekBikeCount(data.bikeWorkouts, selectedDate);

  const steps = log.steps ?? 0;
  const stepsPct = Math.min(100, Math.round((steps / settings.stepGoal) * 100));

  const isTastyDay = Boolean(log.tastyDay);
  const caloriePct = Math.min(100, Math.round((calories / settings.calorieGoal) * 100));
  const isOverCalorieGoal = !isTastyDay && calories > settings.calorieGoal;

  const handleSaveWeight = () => {
    const val = parseDecimalInput(weightInput);
    if (val !== undefined && val >= 30 && val <= 250) {
      onUpdateDailyLog(selectedDate, { weight: Number(val.toFixed(1)) });
      setEditingWeight(false);
    }
  };

  const handleAddSteps = (delta: number) => {
    const next = Math.max(0, steps + delta);
    onUpdateDailyLog(selectedDate, { steps: next });
    setStepsInput(String(next));
  };

  const handleSaveSteps = () => {
    const val = parseInt(stepsInput.replace(/\D/g, ''), 10);
    if (!Number.isNaN(val)) {
      onUpdateDailyLog(selectedDate, { steps: Math.max(0, val) });
    }
    setEditingSteps(false);
  };

  const handleSaveSleep = (rawVal: string) => {
    setSleepInput(rawVal);
    const val = parseDecimalInput(rawVal);
    if (val === undefined) {
      onUpdateDailyLog(selectedDate, { sleepHours: undefined });
    } else if (val >= 0 && val <= 24) {
      onUpdateDailyLog(selectedDate, { sleepHours: Number(val.toFixed(1)) });
    }
  };

  return (
    <div className="space-y-4">
      {/* Warm personal greeting + daily gentle note */}
      <button
        type="button"
        onClick={onOpenLoveNote}
        className="app-card block w-full rounded-3xl p-4 text-left transition active:scale-[0.99]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--accent-peach)' }}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{greeting}</span>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {dailyNote}
            </p>
            <div className="text-xs font-medium" style={{ color: 'var(--accent-lavender)' }}>
              — {signature}
            </div>
          </div>
          <div
            className="heart-pulse flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--accent-peach-soft)',
              color: 'var(--accent-peach)',
            }}
          >
            <Heart className="h-5 w-5 fill-current" />
          </div>
        </div>
      </button>

      {/* Weekly Average Weight Focus Card */}
      <div className="app-card rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--accent-lavender-soft)',
                color: 'var(--accent-lavender)',
              }}
            >
              <Scale className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Средний вес за неделю
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                главный ориентир без дневных скачков
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('body')}
            className="text-xs font-medium"
            style={{ color: 'var(--accent-lavender)' }}
          >
            График →
          </button>
        </div>

        <div className="app-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5">
          <div>
            <div className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              {weightSummary.currentAvg !== null
                ? `${weightSummary.currentAvg.toFixed(1)} кг`
                : 'нет данных'}
            </div>
            <div className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {weightSummary.diff !== null ? (
                <span>
                  {weightSummary.diff <= 0
                    ? `${weightSummary.diff.toFixed(1)} кг к прошлым 7 дням`
                    : `+${weightSummary.diff.toFixed(1)} кг к прошлым 7 дням (вода/цикл — это норма)`}
                </span>
              ) : weightSummary.currentCount > 0 ? (
                <span>замеров за 7 дней: {weightSummary.currentCount}</span>
              ) : (
                <span>вноси утренний вес для расчёта тренда</span>
              )}
            </div>
          </div>

          {!editingWeight && log.weight !== undefined ? (
            <div className="flex items-center gap-2">
              <div
                className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--accent-mint-soft)',
                  color: 'var(--accent-mint)',
                }}
              >
                <Check className="h-3.5 w-3.5" />
                {settings.showTodayWeightOnHome ? `${log.weight.toFixed(1)} кг` : 'записано'}
              </div>
              <button
                type="button"
                onClick={() => setEditingWeight(true)}
                aria-label="Изменить вес"
                className="flex h-8 w-8 items-center justify-center rounded-xl transition hover:bg-white/5"
                style={{ color: 'var(--text-muted)' }}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                placeholder="80.5"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveWeight();
                }}
                className="app-input w-24 rounded-xl px-3 py-1.5 text-center"
              />
              <button
                type="button"
                onClick={handleSaveWeight}
                className="rounded-xl px-3 py-2 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-lavender-soft)',
                  color: 'var(--accent-lavender)',
                }}
              >
                Ок
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Calories Summary Card */}
      <div className="app-card rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-xl"
              style={{
                backgroundColor: isTastyDay
                  ? 'var(--accent-peach-soft)'
                  : 'var(--accent-mint-soft)',
                color: isTastyDay ? 'var(--accent-peach)' : 'var(--accent-mint)',
              }}
            >
              <Utensils className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Питание за день
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {avgCalories7d !== null
                  ? `среднее за 7 дней: ${avgCalories7d} ккал`
                  : 'учёт домашней еды без стресса'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('food')}
            className="rounded-xl px-3 py-1.5 text-xs font-medium transition active:scale-95"
            style={{
              backgroundColor: 'var(--accent-mint-soft)',
              color: 'var(--accent-mint)',
            }}
          >
            + Еда
          </button>
        </div>

        {isTastyDay ? (
          <div
            className="app-elevated flex items-center justify-between rounded-2xl p-3.5"
          >
            <div>
              <div className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {calories} ккал
              </div>
              <div className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {protein > 0 ? `белки: ${protein} г · ` : ''}сегодня без лимита, просто уютно
              </div>
            </div>
            <span
              className="rounded-full px-3 py-1 text-xs font-medium"
              style={{
                backgroundColor: 'var(--accent-peach-soft)',
                color: 'var(--accent-peach)',
              }}
            >
              Вкусный день
            </span>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between">
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {calories}
                </span>
                <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  / {settings.calorieGoal} ккал
                </span>
              </div>
              {protein > 0 && (
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  белки: {protein} г
                </span>
              )}
            </div>

            <div
              className="h-3 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${caloriePct}%`,
                  backgroundColor: isOverCalorieGoal
                    ? 'var(--accent-lavender)'
                    : 'var(--accent-mint)',
                }}
              />
            </div>

            {isOverCalorieGoal && (
              <p className="text-xs" style={{ color: 'var(--accent-lavender)' }}>
                Ориентир недели всё ещё в балансе — мягкий коридор важнее одной цифры.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Steps & Bike Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Steps Card */}
        <div className="app-card rounded-3xl p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: 'var(--accent-mint-soft)',
                  color: 'var(--accent-mint)',
                }}
              >
                <Footprints className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Шаги
              </span>
            </div>
            <button
              type="button"
              onClick={() => setEditingSteps((v) => !v)}
              className="text-xs"
              style={{ color: 'var(--text-muted)' }}
            >
              {editingSteps ? 'Отмена' : 'Ввести'}
            </button>
          </div>

          <div className="mb-2 flex items-baseline gap-1.5">
            <span className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {steps.toLocaleString('ru-RU')}
            </span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              / {settings.stepGoal.toLocaleString('ru-RU')}
            </span>
          </div>

          <div
            className="mb-3 h-2.5 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${stepsPct}%`,
                backgroundColor: 'var(--accent-mint)',
              }}
            />
          </div>

          {editingSteps ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={stepsInput}
                onChange={(e) => setStepsInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveSteps();
                }}
                placeholder="8500"
                className="app-input w-full rounded-xl px-3 py-1.5"
              />
              <button
                type="button"
                onClick={handleSaveSteps}
                className="rounded-xl px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent-mint-soft)',
                  color: 'var(--accent-mint)',
                }}
              >
                Ок
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleAddSteps(1000)}
                className="app-elevated flex-1 rounded-xl py-2 text-xs font-medium transition active:scale-95"
                style={{ color: 'var(--text-primary)' }}
              >
                +1000
              </button>
              <button
                type="button"
                onClick={() => handleAddSteps(2500)}
                className="app-elevated flex-1 rounded-xl py-2 text-xs font-medium transition active:scale-95"
                style={{ color: 'var(--text-primary)' }}
              >
                +2500
              </button>
            </div>
          )}
        </div>

        {/* Bike Card */}
        <div className="app-card flex flex-col justify-between rounded-3xl p-4">
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: 'var(--accent-lavender-soft)',
                    color: 'var(--accent-lavender)',
                  }}
                >
                  <Bike className="h-4 w-4" />
                </div>
                <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Велотренажёр
                </span>
              </div>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                за неделю
              </span>
            </div>

            <div className="mb-3 flex items-baseline gap-1.5">
              <span className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {weekBikeCount}
              </span>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                / {settings.bikeWorkoutsGoal} тренировок
              </span>
            </div>

            <div className="mb-3 flex gap-1.5">
              {Array.from({ length: settings.bikeWorkoutsGoal }).map((_, idx) => {
                const done = idx < weekBikeCount;
                return (
                  <div
                    key={idx}
                    className="h-2.5 flex-1 rounded-full transition-all"
                    style={{
                      backgroundColor: done
                        ? 'var(--accent-lavender)'
                        : 'var(--bg-elevated)',
                    }}
                  />
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('activity')}
            className="w-full rounded-xl py-2 text-xs font-semibold transition active:scale-95"
            style={{
              backgroundColor: 'var(--accent-lavender-soft)',
              color: 'var(--accent-lavender)',
            }}
          >
            Открыть таймер (30–40 мин)
          </button>
        </div>
      </div>

      {/* Wellness Check-in Card */}
      <div className="app-card rounded-3xl p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--accent-peach-soft)',
                color: 'var(--accent-peach)',
              }}
            >
              <Moon className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Самочувствие и сон
            </h2>
          </div>
        </div>

        {/* Sleep + Energy */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs" style={{ color: 'var(--text-secondary)' }}>
              Сон (часы)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                placeholder="8.0"
                value={sleepInput}
                onChange={(e) => handleSaveSleep(e.target.value)}
                className="app-input w-24 rounded-xl px-3 py-1.5 text-center"
              />
              <div className="flex gap-1">
                {[7, 8, 9].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSaveSleep(String(preset))}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium transition active:scale-95"
                    style={{
                      backgroundColor:
                        log.sleepHours === preset
                          ? 'var(--accent-lavender-soft)'
                          : 'var(--bg-elevated)',
                      color:
                        log.sleepHours === preset
                          ? 'var(--accent-lavender)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    {preset}ч
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs" style={{ color: 'var(--text-secondary)' }}>
              Энергия и бодрость (1–5)
            </label>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((lvl) => {
                const active = log.energy === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() =>
                      onUpdateDailyLog(selectedDate, {
                        energy: active ? undefined : lvl,
                      })
                    }
                    className="flex h-9 flex-1 items-center justify-center rounded-xl text-xs font-semibold transition active:scale-95"
                    style={{
                      backgroundColor: active
                        ? 'var(--accent-mint-soft)'
                        : 'var(--bg-elevated)',
                      color: active ? 'var(--accent-mint)' : 'var(--text-secondary)',
                      border: active
                        ? '1px solid var(--accent-mint)'
                        : '1px solid transparent',
                    }}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mood */}
        <div>
          <label className="mb-1.5 block text-xs" style={{ color: 'var(--text-secondary)' }}>
            Настроение
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {MOOD_OPTIONS.map((m) => {
              const active = log.mood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    onUpdateDailyLog(selectedDate, {
                      mood: active ? undefined : m.id,
                    })
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition active:scale-95"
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
                  <span>{m.emoji}</span>
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
          {log.mood === 'anxious' && (
            <button
              type="button"
              onClick={onOpenLoveNote}
              className="mt-2.5 flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-left text-xs transition active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--accent-peach-soft)',
                color: 'var(--accent-peach)',
              }}
            >
              <span>обнимаю тебя крепко. нажми, если хочется прочитать тёплую записку</span>
              <Heart className="h-4 w-4 shrink-0 fill-current" />
            </button>
          )}
        </div>

        {/* Cycle / PMS Toggle */}
        <div className="app-elevated rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Droplets className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-peach)' }} />
              <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                День цикла / ПМС
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(log.cycleDay)}
              onClick={() => onUpdateDailyLog(selectedDate, { cycleDay: !log.cycleDay })}
              className="relative h-7 w-12 rounded-full transition-colors"
              style={{
                backgroundColor: log.cycleDay ? 'var(--accent-peach)' : 'var(--bg-input)',
              }}
            >
              <span
                className="block h-5 w-5 rounded-full bg-white shadow transition-transform"
                style={{
                  transform: log.cycleDay ? 'translateX(24px)' : 'translateX(4px)',
                }}
              />
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            В эти дни задержка воды на 1–2 кг — абсолютная норма.
          </p>
        </div>
      </div>
    </div>
  );
}
