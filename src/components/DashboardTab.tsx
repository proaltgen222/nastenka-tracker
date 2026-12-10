import {
  Check,
  ChevronDown,
  ChevronUp,
  Droplet,
  Droplets,
  Dumbbell,
  Footprints,
  Heart,
  MessageCircleHeart,
  Moon,
  Pencil,
  Scale,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { useState } from 'react';
import { getGreetingForMoment } from '../data/personalMessages';
import type { CravingType, DailyLog, MoodType, TabId, TrackerData } from '../types/tracker';
import {
  getCycleStatusForDate,
  getDayCalories,
  getRollingAverageCalories,
  getWeekBikeCount,
  getWeeklyWeightSummary,
} from '../utils/dateAndStats';

interface DashboardTabProps {
  data: TrackerData;
  selectedDate: string;
  onUpdateDailyLog: (date: string, patch: Partial<DailyLog>) => void;
  onSetPeriodStart: (date: string) => void;
  onNavigateTab: (tab: TabId, activitySubTab?: 'steps' | 'bike') => void;
  onOpenLoveNote: () => void;
  forceExpandCheckin?: boolean;
}

const MOOD_OPTIONS: { id: MoodType; label: string; emoji: string }[] = [
  { id: 'calm', label: 'спокойно', emoji: '🌿' },
  { id: 'happy', label: 'радостно', emoji: '✨' },
  { id: 'tired', label: 'устала', emoji: '🫧' },
  { id: 'anxious', label: 'тревожно', emoji: '🫂' },
];

const WATER_QUICK_BUTTONS = [
  { label: '½ кружки', sub: '+125', ml: 125 },
  { label: 'Кружка', sub: '+250', ml: 250 },
  { label: '½ бутылки', sub: '+250', ml: 250 },
  { label: 'Бутылка', sub: '+500', ml: 500 },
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
  onSetPeriodStart,
  onNavigateTab,
  onOpenLoveNote,
  forceExpandCheckin = false,
}: DashboardTabProps) {
  const log = data.dailyLogs[selectedDate] ?? { date: selectedDate };
  const { settings } = data;
  const { personalization } = settings;

  const [weightInput, setWeightInput] = useState(
    log.weight !== undefined ? String(log.weight) : '',
  );
  const [weightPanelOpen, setWeightPanelOpen] = useState(false);
  const [checkinOpen, setCheckinOpen] = useState(false);
  const [sleepInput, setSleepInput] = useState(
    log.sleepHours !== undefined ? String(log.sleepHours) : '',
  );
  const [hour] = useState(() => new Date().getHours());
  const greeting = getGreetingForMoment(personalization.herNames, selectedDate, hour);

  const weightSummary = getWeeklyWeightSummary(data.dailyLogs, selectedDate);
  const { calories, protein, fat, carbs } = getDayCalories(data.foodEntries, selectedDate, log);
  const { avg: avgCalories7d } = getRollingAverageCalories(
    data.foodEntries,
    selectedDate,
    7,
    data.dailyLogs,
  );
  const weekWorkoutsCount = getWeekBikeCount(data.bikeWorkouts, selectedDate);

  const steps = log.steps ?? 0;
  const stepsPct = Math.min(100, Math.round((steps / settings.stepGoal) * 100));

  const waterMl = log.waterMl ?? 0;
  const waterGoalMl = settings.waterGoalMl || 1800;
  const waterPct = Math.min(100, Math.round((waterMl / waterGoalMl) * 100));

  const isTastyDay = Boolean(log.tastyDay);
  const calorieGoalMin =
    settings.calorieGoalMin && settings.calorieGoalMin < settings.calorieGoal
      ? settings.calorieGoalMin
      : Math.max(1000, settings.calorieGoal - 150);
  const caloriePct = Math.min(100, Math.round((calories / settings.calorieGoal) * 100));
  const isOverCalorieGoal = !isTastyDay && calories > settings.calorieGoal;
  const isBelowCalorieMin = !isTastyDay && calories > 0 && calories < calorieGoalMin;

  const cycleStatus = getCycleStatusForDate(selectedDate, log, settings.cycle);
  const isCheckinExpanded = forceExpandCheckin || checkinOpen;

  const handleSaveWeight = (e?: React.FormEvent) => {
    e?.preventDefault();
    const val = parseDecimalInput(weightInput);
    if (val !== undefined && val >= 30 && val <= 250) {
      onUpdateDailyLog(selectedDate, { weight: Number(val.toFixed(1)) });
      setWeightPanelOpen(false);
    }
  };

  const handleAddSteps = (e: React.MouseEvent, delta: number) => {
    e.stopPropagation();
    onUpdateDailyLog(selectedDate, { steps: Math.max(0, steps + delta) });
  };

  const handleAddWater = (deltaMl: number) => {
    onUpdateDailyLog(selectedDate, { waterMl: Math.max(0, waterMl + deltaMl) });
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

  const checkinSummaryParts: string[] = [];
  if (log.sleepHours !== undefined) checkinSummaryParts.push(`${log.sleepHours} ч сна`);
  if (log.energy !== undefined) checkinSummaryParts.push(`энергия ${log.energy}/5`);
  if (log.mood) {
    const m = MOOD_OPTIONS.find((item) => item.id === log.mood);
    if (m) checkinSummaryParts.push(`${m.emoji} ${m.label}`);
  }
  if (cycleStatus.label) checkinSummaryParts.push(cycleStatus.label);

  const hasMacros = protein > 0 || fat > 0 || carbs > 0;

  return (
    <div className="space-y-3.5">
      {/* Compact 1-line greeting */}
      <button
        type="button"
        onClick={onOpenLoveNote}
        className="app-card flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition active:scale-[0.99]"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-peach)' }} />
          <span className="truncate text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            {greeting}
          </span>
        </div>
        <span
          className="flex shrink-0 items-center gap-1 text-xs font-medium"
          style={{ color: 'var(--accent-peach)' }}
        >
          <Heart className="h-3.5 w-3.5 fill-current" />
          записка
        </span>
      </button>

      {/* Prominent link to «рядом» ephemeral chat */}
      <a
        href="https://whisper-2k21.netlify.app"
        target="_blank"
        rel="noopener noreferrer"
        className="app-card flex w-full items-center justify-between gap-3 rounded-3xl px-4 py-3.5 text-left transition active:scale-[0.98]"
        style={{
          background:
            'linear-gradient(135deg, var(--accent-peach-soft), var(--accent-lavender-soft))',
          border: '1px solid var(--accent-peach)',
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <MessageCircleHeart className="h-5 w-5" style={{ color: 'var(--accent-peach)' }} />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              написать ванечке 🩷
            </div>
            <div className="truncate text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              открыть «рядом» — уведомления без сохранения
            </div>
          </div>
        </div>
        <span
          className="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--bg-card)',
            color: 'var(--accent-peach)',
          }}
        >
          открыть →
        </span>
      </a>

      {/* Clean 2x2 Bento Grid */}
      <div className="grid grid-cols-2 gap-3">
        {/* 1. Weight (7-day avg) */}
        <button
          type="button"
          data-tour="tour-weight"
          onClick={() => setWeightPanelOpen((v) => !v)}
          className="app-card flex flex-col justify-between rounded-3xl p-4 text-left transition active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5">
              <Scale className="h-4 w-4" style={{ color: 'var(--accent-lavender)' }} />
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Вес (7 дн)
              </span>
            </div>
            {log.weight !== undefined ? (
              <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent-mint)' }} />
            ) : (
              <Pencil className="h-3 w-3" style={{ color: 'var(--text-muted)' }} />
            )}
          </div>

          <div className="mt-2.5">
            <div className="text-xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              {weightSummary.currentAvg !== null
                ? `${weightSummary.currentAvg.toFixed(1)} кг`
                : '— кг'}
            </div>
            <div className="mt-0.5 text-[11px] leading-tight" style={{ color: 'var(--text-muted)' }}>
              {weightSummary.diff !== null
                ? `${weightSummary.diff > 0 ? '+' : ''}${weightSummary.diff.toFixed(1)} кг к прошлой`
                : log.weight !== undefined
                  ? settings.showTodayWeightOnHome
                    ? `сегодня: ${log.weight.toFixed(1)} кг`
                    : 'нажми для ввода'
                  : 'нажми, чтобы ввести'}
            </div>
          </div>
        </button>

        {/* 2. Food (Calories & Macros — completely hidden on Tasty Day) */}
        <button
          type="button"
          onClick={() => onNavigateTab('food')}
          className="app-card flex flex-col justify-between rounded-3xl p-4 text-left transition active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5">
              <Utensils
                className="h-4 w-4"
                style={{ color: isTastyDay ? 'var(--accent-peach)' : 'var(--accent-mint)' }}
              />
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Еда
              </span>
            </div>
            {isTastyDay && (
              <span
                className="rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                style={{
                  backgroundColor: 'var(--accent-peach-soft)',
                  color: 'var(--accent-peach)',
                }}
              >
                вкусный
              </span>
            )}
          </div>

          {isTastyDay ? (
            <div className="mt-2.5 space-y-1">
              <div className="text-sm font-semibold" style={{ color: 'var(--accent-peach)' }}>
                Вкусный день 🧁
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                отдыхаем от цифр
              </div>
            </div>
          ) : (
            <div className="mt-2.5 space-y-1.5">
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {calories}
                </span>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  / {calorieGoalMin}–{settings.calorieGoal}
                </span>
              </div>

              <div
                className="h-1.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${caloriePct}%`,
                    backgroundColor: isOverCalorieGoal
                      ? 'var(--accent-lavender)'
                      : isBelowCalorieMin
                        ? 'var(--accent-peach)'
                        : 'var(--accent-mint)',
                  }}
                />
              </div>

              <div className="truncate text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {hasMacros
                  ? `Б ${protein} · Ж ${fat} · У ${carbs}`
                  : avgCalories7d !== null
                    ? `ср. 7 дн: ${avgCalories7d}`
                    : 'нажми, чтобы записать'}
              </div>
            </div>
          )}
        </button>

        {/* 3. Steps */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigateTab('activity', 'steps')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onNavigateTab('activity', 'steps');
          }}
          className="app-card flex cursor-pointer flex-col justify-between rounded-3xl p-4 text-left transition active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5">
              <Footprints className="h-4 w-4" style={{ color: 'var(--accent-mint)' }} />
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Шаги
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => handleAddSteps(e, 1000)}
              className="rounded-lg px-2 py-0.5 text-[11px] font-semibold transition active:scale-95"
              style={{
                backgroundColor: 'var(--accent-mint-soft)',
                color: 'var(--accent-mint)',
              }}
            >
              +1000
            </button>
          </div>

          <div className="mt-2.5 space-y-1.5">
            <div className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {steps.toLocaleString('ru-RU')}
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full"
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
            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              цель {settings.stepGoal.toLocaleString('ru-RU')}
            </div>
          </div>
        </div>

        {/* 4. Workouts */}
        <button
          type="button"
          onClick={() => onNavigateTab('activity', 'bike')}
          className="app-card flex flex-col justify-between rounded-3xl p-4 text-left transition active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5">
              <Dumbbell className="h-4 w-4" style={{ color: 'var(--accent-lavender)' }} />
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Тренировки
              </span>
            </div>
            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              неделя
            </span>
          </div>

          <div className="mt-2.5 space-y-2">
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {weekWorkoutsCount}
              </span>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                / {settings.bikeWorkoutsGoal}
              </span>
            </div>

            <div className="flex gap-1.5">
              {Array.from({ length: settings.bikeWorkoutsGoal }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-2 flex-1 rounded-full transition-all"
                  style={{
                    backgroundColor:
                      idx < weekWorkoutsCount ? 'var(--accent-lavender)' : 'var(--bg-elevated)',
                  }}
                />
              ))}
            </div>

            <div className="text-[10px]" style={{ color: 'var(--accent-lavender)' }}>
              записать тренировочку →
            </div>
          </div>
        </button>
      </div>

      {/* Inline expandable weight input */}
      {weightPanelOpen && (
        <form
          onSubmit={handleSaveWeight}
          className="animate-tab-enter app-card flex items-center justify-between gap-2 rounded-2xl p-3.5"
        >
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              Утренний вес (кг)
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {settings.showTodayWeightOnHome
                ? 'сохранится в график и среднее'
                : 'цифра дня скроется — видно только среднее за 7 дн'}
            </div>
          </div>
          <input
            type="text"
            inputMode="decimal"
            placeholder="80.5"
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            className="app-input w-20 rounded-xl px-2.5 py-1.5 text-center"
          />
          <button
            type="submit"
            className="rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95"
            style={{
              backgroundColor: 'var(--accent-lavender)',
              color: '#15131b',
            }}
          >
            Ок
          </button>
        </form>
      )}

      {/* Compact Water Card */}
      <div className="app-card rounded-3xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Droplet className="h-4 w-4" style={{ color: 'var(--accent-mint)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Вода
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              {waterMl} / {waterGoalMl} мл
            </span>
            {waterMl > 0 && (
              <button
                type="button"
                onClick={() => handleAddWater(-125)}
                className="rounded-lg px-2 py-0.5 text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--text-muted)',
                }}
              >
                -125
              </button>
            )}
          </div>
        </div>

        <div
          className="h-2 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${waterPct}%`,
              backgroundColor: 'var(--accent-mint)',
            }}
          />
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {WATER_QUICK_BUTTONS.map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={() => handleAddWater(btn.ml)}
              className="app-elevated flex flex-col items-center rounded-xl py-1.5 text-center transition active:scale-95"
            >
              <span className="text-[11px] font-medium" style={{ color: 'var(--text-primary)' }}>
                {btn.label}
              </span>
              <span className="text-[10px]" style={{ color: 'var(--accent-mint)' }}>
                {btn.sub}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Collapsible Wellness & Cycle Check-in */}
      <div data-tour="tour-checkin" className="app-card rounded-3xl p-4">
        <button
          type="button"
          onClick={() => setCheckinOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--accent-peach-soft)',
                color: 'var(--accent-peach)',
              }}
            >
              <Moon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Самочувствие и цикл
              </div>
              <div className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                {checkinSummaryParts.length > 0
                  ? checkinSummaryParts.join(' · ')
                  : 'Отметить сон, настроение и цикл'}
              </div>
            </div>
          </div>
          {isCheckinExpanded ? (
            <ChevronUp className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          )}
        </button>

        {isCheckinExpanded && (
          <div
            className="animate-tab-enter mt-4 space-y-4 border-t pt-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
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
                    className="app-input w-20 rounded-xl px-2.5 py-1.5 text-center"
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
                  Энергия (1–5)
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
                  <span>обнимаю тебя крепко. нажми, если хочется тёплую записку</span>
                  <Heart className="h-4 w-4 shrink-0 fill-current" />
                </button>
              )}
            </div>

            {/* Craving / Hunger quick check-in */}
            <div>
              <label className="mb-2 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                Как с аппетитом сейчас?
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'none', label: 'спокойно' },
                    { id: 'sweet', label: 'на сладкое' },
                    { id: 'hungry', label: 'голодно' },
                  ] as const
                ).map((opt) => {
                  const active = (log.craving ?? 'none') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateDailyLog(selectedDate, {
                          craving: opt.id as CravingType,
                        })
                      }
                      className="rounded-xl py-2 text-xs font-medium transition active:scale-95"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-peach-soft)'
                          : 'var(--bg-elevated)',
                        color: active ? 'var(--accent-peach)' : 'var(--text-secondary)',
                        border: active
                          ? '1px solid var(--accent-peach)'
                          : '1px solid transparent',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {(log.craving === 'sweet' || log.craving === 'hungry') && (
                <div
                  className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--accent-peach-soft)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>
                    сначала поешь белка или обычной еды и попей тёплого чая — не терпи до срыва 🩷
                  </span>
                  <a
                    href="https://whisper-2k21.netlify.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline underline-offset-2"
                    style={{ color: 'var(--accent-peach)' }}
                  >
                    написать в «рядом» →
                  </a>
                </div>
              )}
            </div>

            {/* Cycle / PMS selector + quick period start */}
            <div className="app-elevated space-y-2.5 rounded-2xl p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Droplets className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-peach)' }} />
                  <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                    Цикл и ПМС
                  </span>
                </div>
                {cycleStatus.dayInCycle && (
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {cycleStatus.dayInCycle}-й день цикла
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'none', label: 'Нет' },
                    { id: 'pms', label: 'ПМС' },
                    { id: 'period', label: 'Месячные' },
                  ] as const
                ).map((opt) => {
                  const active = cycleStatus.phase === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateDailyLog(selectedDate, {
                          cyclePhase: opt.id,
                          cycleDay: opt.id !== 'none',
                        })
                      }
                      className="rounded-xl py-1.5 text-xs font-medium transition active:scale-95"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-peach-soft)'
                          : 'var(--bg-input)',
                        color: active ? 'var(--accent-peach)' : 'var(--text-secondary)',
                        border: active
                          ? '1px solid var(--accent-peach)'
                          : '1px solid transparent',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onSetPeriodStart(selectedDate);
                    onUpdateDailyLog(selectedDate, {
                      cyclePhase: 'period',
                      cycleDay: true,
                    });
                  }}
                  className="text-[11px] font-medium underline-offset-2 hover:underline"
                  style={{ color: 'var(--accent-lavender)' }}
                >
                  Начались месячные в этот день
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('settings')}
                  className="text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Настроить дни →
                </button>
              </div>

              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                В эти дни задержка воды на 1–2 кг — абсолютная норма.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
