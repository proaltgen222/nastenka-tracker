import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Footprints,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_HER_NAMES,
  DEFAULT_HIS_NAMES,
  pickBySeed,
} from '../data/personalMessages';
import type { BikeTimerState, BikeWorkout, DailyLog, TrackerData } from '../types/tracker';
import {
  formatShortDate,
  generateId,
  getRollingDates,
  getWeekBikeCount,
} from '../utils/dateAndStats';
import { loadBikeTimer, saveBikeTimer } from '../utils/storage';

interface ActivityTabProps {
  data: TrackerData;
  selectedDate: string;
  initialSubTab?: 'steps' | 'bike';
  onUpdateDailyLog: (date: string, patch: Partial<DailyLog>) => void;
  onAddBikeWorkout: (workout: BikeWorkout) => void;
  onDeleteBikeWorkout: (id: string) => void;
}

const WORKOUT_PRESETS = [
  'Велотренажёр',
  'Ноги и ягодицы',
  'Пресс',
  'Растяжка / йога',
  'Всё тело',
  'Спина и руки',
  'Танцы / кардио',
];

const DURATION_PRESETS = [15, 20, 30, 40, 60];

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ActivityTab({
  data,
  selectedDate,
  initialSubTab = 'steps',
  onUpdateDailyLog,
  onAddBikeWorkout,
  onDeleteBikeWorkout,
}: ActivityTabProps) {
  const [subTab, setSubTab] = useState<'steps' | 'bike'>(initialSubTab);

  const log = data.dailyLogs[selectedDate] ?? { date: selectedDate };
  const steps = log.steps ?? 0;
  const stepsPct = Math.min(100, Math.round((steps / data.settings.stepGoal) * 100));

  const [stepsDraft, setStepsDraft] = useState<string | null>(null);
  const [showManualSteps, setShowManualSteps] = useState(false);
  const stepsInput =
    stepsDraft !== null ? stepsDraft : log.steps !== undefined ? String(log.steps) : '';

  const [timer, setTimer] = useState<BikeTimerState>(() => loadBikeTimer());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [customMinutes, setCustomMinutes] = useState(String(timer.targetMinutes));
  const [showTimer, setShowTimer] = useState(timer.isRunning || timer.accumulatedMs > 0);

  // Workout log fields
  const [workoutType, setWorkoutType] = useState('Ноги и ягодицы');
  const [durationInput, setDurationInput] = useState('30');
  const [pace, setPace] = useState<'calm' | 'moderate'>('calm');
  const [note, setNote] = useState('');
  const [praiseBanner, setPraiseBanner] = useState<string | null>(null);

  useEffect(() => {
    saveBikeTimer(timer);
  }, [timer]);

  useEffect(() => {
    if (!timer.isRunning) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [timer.isRunning]);

  const elapsedMs =
    timer.accumulatedMs +
    (timer.isRunning && timer.startedAt !== null ? Math.max(0, nowMs - timer.startedAt) : 0);
  const elapsedSec = Math.floor(elapsedMs / 1000);
  const targetSec = timer.targetMinutes * 60;
  const remainingSec = Math.max(0, targetSec - elapsedSec);
  const isCountdownFinished = timer.mode === 'countdown' && elapsedSec >= targetSec;

  const displayClock =
    timer.mode === 'countdown' ? formatClock(remainingSec) : formatClock(elapsedSec);
  const timerProgress =
    timer.mode === 'countdown'
      ? Math.min(100, Math.round((elapsedSec / Math.max(1, targetSec)) * 100))
      : Math.min(100, Math.round((elapsedSec / (40 * 60)) * 100));

  const togglePlayPause = () => {
    const currentNow = Date.now();
    setNowMs(currentNow);
    if (timer.isRunning) {
      const gained = timer.startedAt !== null ? Math.max(0, currentNow - timer.startedAt) : 0;
      setTimer((prev) => ({
        ...prev,
        isRunning: false,
        startedAt: null,
        accumulatedMs: prev.accumulatedMs + gained,
      }));
    } else {
      setTimer((prev) => ({
        ...prev,
        isRunning: true,
        startedAt: currentNow,
      }));
    }
  };

  const resetTimer = () => {
    setTimer((prev) => ({
      ...prev,
      isRunning: false,
      startedAt: null,
      accumulatedMs: 0,
    }));
  };

  const setPresetMinutes = (mins: number) => {
    setCustomMinutes(String(mins));
    setTimer((prev) => ({
      ...prev,
      targetMinutes: mins,
      isRunning: false,
      startedAt: null,
      accumulatedMs: 0,
    }));
  };

  const triggerPraise = () => {
    const herList =
      data.settings.personalization.herNames.length > 0
        ? data.settings.personalization.herNames
        : DEFAULT_HER_NAMES;
    const hisList =
      data.settings.personalization.hisNames.length > 0
        ? data.settings.personalization.hisNames
        : DEFAULT_HIS_NAMES;
    const seed = Math.floor(Date.now() / 1000);
    const her = pickBySeed(herList, seed);
    const his = pickBySeed(hisList, seed + 2);
    setPraiseBanner(`умничка, ${her}! твой ${his} тобой очень гордится 🩷`);
    window.setTimeout(() => setPraiseBanner(null), 5000);
  };

  const handleFinishTimerAndSave = () => {
    const minsFromTimer = Math.max(1, Math.round(elapsedSec / 60));
    const durationMin =
      timer.mode === 'countdown' && isCountdownFinished
        ? timer.targetMinutes
        : minsFromTimer;

    onAddBikeWorkout({
      id: generateId('wk'),
      date: selectedDate,
      type: workoutType.trim() || 'Тренировочка',
      durationMin,
      pace,
      note: note.trim() || undefined,
      createdAt: Date.now(),
    });
    resetTimer();
    setNote('');
    triggerPraise();
  };

  const handleSaveWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = parseInt(durationInput, 10);
    if (Number.isNaN(mins) || mins <= 0) return;

    onAddBikeWorkout({
      id: generateId('wk'),
      date: selectedDate,
      type: workoutType.trim() || 'Тренировочка',
      durationMin: mins,
      pace,
      note: note.trim() || undefined,
      createdAt: Date.now(),
    });
    setNote('');
    triggerPraise();
  };

  const handleSaveSteps = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(stepsInput.replace(/\D/g, ''), 10);
    if (!Number.isNaN(val)) {
      onUpdateDailyLog(selectedDate, { steps: Math.max(0, val) });
      setStepsDraft(null);
      setShowManualSteps(false);
    }
  };

  const weekDates = useMemo(() => getRollingDates(selectedDate, 7), [selectedDate]);
  const weekWorkoutsCount = getWeekBikeCount(data.bikeWorkouts, selectedDate);
  const sortedWorkouts = useMemo(
    () =>
      [...data.bikeWorkouts].sort((a, b) =>
        a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
      ),
    [data.bikeWorkouts],
  );

  return (
    <div className="space-y-3.5">
      {praiseBanner && (
        <div
          className="animate-tab-enter app-card flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: 'var(--accent-peach-soft)',
            color: 'var(--accent-peach)',
          }}
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{praiseBanner}</span>
        </div>
      )}

      {/* Segmented switcher */}
      <div
        data-tour="tour-activity"
        className="app-card grid grid-cols-2 rounded-2xl p-1"
      >
        <button
          type="button"
          onClick={() => setSubTab('steps')}
          className="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition"
          style={{
            backgroundColor:
              subTab === 'steps' ? 'var(--accent-mint-soft)' : 'transparent',
            color: subTab === 'steps' ? 'var(--accent-mint)' : 'var(--text-muted)',
          }}
        >
          <Footprints className="h-4 w-4" />
          Шаги
        </button>
        <button
          type="button"
          onClick={() => setSubTab('bike')}
          className="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition"
          style={{
            backgroundColor:
              subTab === 'bike' ? 'var(--accent-lavender-soft)' : 'transparent',
            color: subTab === 'bike' ? 'var(--accent-lavender)' : 'var(--text-muted)',
          }}
        >
          <Dumbbell className="h-4 w-4" />
          Тренировочки
        </button>
      </div>

      {/* SubTab 1: Steps */}
      {subTab === 'steps' && (
        <div className="animate-tab-enter app-card rounded-3xl p-4 space-y-4">
          <div className="flex items-baseline justify-between">
            <div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Шаги за день
              </div>
              <div className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {steps.toLocaleString('ru-RU')}
              </div>
            </div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              цель {data.settings.stepGoal.toLocaleString('ru-RU')}
            </div>
          </div>

          <div
            className="h-2.5 w-full overflow-hidden rounded-full"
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

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onUpdateDailyLog(selectedDate, { steps: steps + 1000 });
                setStepsDraft(null);
              }}
              className="app-elevated flex-1 rounded-xl py-2.5 text-xs font-semibold transition active:scale-95"
              style={{ color: 'var(--text-primary)' }}
            >
              +1 000
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateDailyLog(selectedDate, { steps: steps + 2500 });
                setStepsDraft(null);
              }}
              className="app-elevated flex-1 rounded-xl py-2.5 text-xs font-semibold transition active:scale-95"
              style={{ color: 'var(--text-primary)' }}
            >
              +2 500
            </button>
            <button
              type="button"
              onClick={() => setShowManualSteps((v) => !v)}
              className="rounded-xl px-3.5 py-2.5 text-xs font-medium transition"
              style={{
                backgroundColor: 'var(--accent-mint-soft)',
                color: 'var(--accent-mint)',
              }}
            >
              Ввести
            </button>
          </div>

          {showManualSteps && (
            <form onSubmit={handleSaveSteps} className="animate-tab-enter flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                placeholder="Точное число шагов"
                value={stepsInput}
                onChange={(e) => setStepsDraft(e.target.value.replace(/\D/g, ''))}
                className="app-input flex-1 rounded-xl px-3.5 py-2"
              />
              <button
                type="submit"
                className="rounded-xl px-4 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent-mint)',
                  color: '#15131b',
                }}
              >
                Ок
              </button>
            </form>
          )}

          {/* 7-day steps mini bar chart */}
          <div className="border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="mb-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              Неделя
            </div>
            <div className="grid h-24 grid-cols-7 items-end gap-1.5">
              {weekDates.map((d) => {
                const s = data.dailyLogs[d]?.steps ?? 0;
                const hPct = Math.max(
                  8,
                  Math.min(100, Math.round((s / data.settings.stepGoal) * 100)),
                );
                const reached = s >= data.settings.stepGoal;
                const isSelected = d === selectedDate;
                return (
                  <div key={d} className="flex h-full flex-col items-center justify-end gap-1">
                    <div className="flex w-full flex-1 items-end justify-center">
                      <div
                        className="w-full max-w-[24px] rounded-t-lg transition-all"
                        style={{
                          height: `${hPct}%`,
                          backgroundColor: reached
                            ? 'var(--accent-mint)'
                            : 'var(--accent-lavender-soft)',
                          border: isSelected ? '1px solid var(--text-primary)' : 'none',
                        }}
                      />
                    </div>
                    <span
                      className="text-[10px]"
                      style={{
                        color: isSelected ? 'var(--text-primary)' : 'var(--text-muted)',
                        fontWeight: isSelected ? 600 : 400,
                      }}
                    >
                      {formatShortDate(d)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SubTab 2: Workouts (Тренировочки) + Optional Timer */}
      {subTab === 'bike' && (
        <div className="animate-tab-enter space-y-3.5">
          {/* Log Workout Form */}
          <form onSubmit={handleSaveWorkout} className="app-card rounded-3xl p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Записать тренировочку
              </h2>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                неделя:{' '}
                <strong style={{ color: 'var(--accent-lavender)' }}>
                  {weekWorkoutsCount} / {data.settings.bikeWorkoutsGoal}
                </strong>
              </span>
            </div>

            {/* Workout type chips + custom */}
            <div className="space-y-2">
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                На что тренировочка?
              </div>
              <div className="flex flex-wrap gap-1.5">
                {WORKOUT_PRESETS.map((preset) => {
                  const active = workoutType === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setWorkoutType(preset)}
                      className="rounded-xl px-2.5 py-1.5 text-xs font-medium transition active:scale-95"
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
                      {preset}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                placeholder="Или напиши свой вариант..."
                value={workoutType}
                onChange={(e) => setWorkoutType(e.target.value)}
                className="app-input w-full rounded-xl px-3.5 py-2"
              />
            </div>

            {/* Duration presets + custom */}
            <div className="space-y-2">
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Сколько времени?
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {DURATION_PRESETS.map((m) => {
                  const active = durationInput === String(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDurationInput(String(m))}
                      className="rounded-xl px-2.5 py-1.5 text-xs font-medium transition active:scale-95"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-mint-soft)'
                          : 'var(--bg-elevated)',
                        color: active ? 'var(--accent-mint)' : 'var(--text-secondary)',
                      }}
                    >
                      {m} мин
                    </button>
                  );
                })}
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={durationInput}
                    onChange={(e) => setDurationInput(e.target.value.replace(/\D/g, ''))}
                    className="app-input w-16 rounded-xl px-2 py-1.5 text-center"
                  />
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    мин
                  </span>
                </div>
              </div>
            </div>

            {/* Pace + Note */}
            <div className="flex items-center gap-2">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Темп:
              </span>
              {(
                [
                  { id: 'calm', label: 'Спокойный' },
                  { id: 'moderate', label: 'Средний' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPace(p.id)}
                  className="rounded-xl px-3 py-1 text-xs font-medium transition"
                  style={{
                    backgroundColor:
                      pace === p.id ? 'var(--accent-mint-soft)' : 'var(--bg-elevated)',
                    color: pace === p.id ? 'var(--accent-mint)' : 'var(--text-secondary)',
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Заметка (опц., напр. под сериал или с резинкой)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="app-input w-full rounded-xl px-3.5 py-2"
            />

            <button
              type="submit"
              disabled={!durationInput.trim()}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-semibold transition active:scale-95 disabled:opacity-40"
              style={{
                backgroundColor: 'var(--accent-lavender)',
                color: '#15131b',
              }}
            >
              <Plus className="h-4 w-4" />
              Записать тренировочку
            </button>
          </form>

          {/* Collapsible Timer */}
          <div className="app-card rounded-3xl p-4">
            <button
              type="button"
              onClick={() => setShowTimer((v) => !v)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4" style={{ color: 'var(--accent-mint)' }} />
                <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Таймер / секундомер (30–40 мин)
                </span>
              </div>
              {showTimer ? (
                <ChevronUp className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
              ) : (
                <ChevronDown className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
              )}
            </button>

            {showTimer && (
              <div
                className="animate-tab-enter mt-3.5 space-y-3.5 border-t pt-3.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex rounded-xl p-1" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                    <button
                      type="button"
                      onClick={() => setTimer((prev) => ({ ...prev, mode: 'countdown' }))}
                      className="rounded-lg px-2.5 py-1 text-xs font-medium transition"
                      style={{
                        backgroundColor:
                          timer.mode === 'countdown' ? 'var(--accent-lavender-soft)' : 'transparent',
                        color:
                          timer.mode === 'countdown'
                            ? 'var(--accent-lavender)'
                            : 'var(--text-muted)',
                      }}
                    >
                      Таймер
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimer((prev) => ({ ...prev, mode: 'stopwatch' }))}
                      className="rounded-lg px-2.5 py-1 text-xs font-medium transition"
                      style={{
                        backgroundColor:
                          timer.mode === 'stopwatch' ? 'var(--accent-lavender-soft)' : 'transparent',
                        color:
                          timer.mode === 'stopwatch'
                            ? 'var(--accent-lavender)'
                            : 'var(--text-muted)',
                      }}
                    >
                      Секундомер
                    </button>
                  </div>

                  {timer.mode === 'countdown' && (
                    <div className="flex items-center gap-1.5">
                      {[30, 40].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPresetMinutes(m)}
                          className="rounded-xl px-2.5 py-1 text-xs font-medium"
                          style={{
                            backgroundColor:
                              timer.targetMinutes === m
                                ? 'var(--accent-lavender-soft)'
                                : 'var(--bg-elevated)',
                            color:
                              timer.targetMinutes === m
                                ? 'var(--accent-lavender)'
                                : 'var(--text-secondary)',
                          }}
                        >
                          {m}м
                        </button>
                      ))}
                      <input
                        type="text"
                        inputMode="numeric"
                        value={customMinutes}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, '');
                          setCustomMinutes(raw);
                          const num = parseInt(raw, 10);
                          if (!Number.isNaN(num) && num > 0 && num <= 180) {
                            setTimer((prev) => ({
                              ...prev,
                              targetMinutes: num,
                              isRunning: false,
                              startedAt: null,
                              accumulatedMs: 0,
                            }));
                          }
                        }}
                        className="app-input w-12 rounded-xl px-1.5 py-1 text-center"
                      />
                    </div>
                  )}
                </div>

                <div className="app-elevated rounded-2xl p-4 text-center space-y-3">
                  <div
                    className="font-mono text-3xl font-bold tracking-wider"
                    style={{
                      color: isCountdownFinished ? 'var(--accent-mint)' : 'var(--text-primary)',
                    }}
                  >
                    {displayClock}
                  </div>

                  <div
                    className="mx-auto h-2 w-full max-w-xs overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--bg-input)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${timerProgress}%`,
                        backgroundColor: isCountdownFinished
                          ? 'var(--accent-mint)'
                          : 'var(--accent-lavender)',
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      className="flex items-center gap-2 rounded-2xl px-5 py-2 text-xs font-semibold transition active:scale-95"
                      style={{
                        backgroundColor: timer.isRunning
                          ? 'var(--accent-peach-soft)'
                          : 'var(--accent-lavender)',
                        color: timer.isRunning ? 'var(--accent-peach)' : '#15131b',
                      }}
                    >
                      {timer.isRunning ? (
                        <>
                          <Pause className="h-4 w-4" /> Пауза
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" /> Старт
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={resetTimer}
                      aria-label="Сбросить таймер"
                      className="app-card flex h-9 w-9 items-center justify-center rounded-2xl transition active:scale-95"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  </div>

                  {elapsedSec > 0 && (
                    <button
                      type="button"
                      onClick={handleFinishTimerAndSave}
                      className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition active:scale-95"
                      style={{
                        backgroundColor: 'var(--accent-mint)',
                        color: '#15131b',
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Сохранить ({workoutType || 'Тренировочка'} ·{' '}
                      {Math.max(1, Math.round(elapsedSec / 60))} мин)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Workout history */}
          {sortedWorkouts.length > 0 && (
            <div className="app-card rounded-3xl p-4 space-y-2">
              <h3 className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Недавние тренировочки
              </h3>
              {sortedWorkouts.slice(0, 10).map((w) => (
                <div
                  key={w.id}
                  className="app-elevated flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2"
                >
                  <div>
                    <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                      {formatShortDate(w.date)} · {w.type || 'Велотренажёр'} · {w.durationMin} мин (
                      {w.pace === 'calm' ? 'спокойный' : 'средний'})
                    </div>
                    {w.note && (
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {w.note}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteBikeWorkout(w.id)}
                    aria-label="Удалить тренировку"
                    className="p-1.5"
                    style={{ color: 'var(--accent-peach)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
