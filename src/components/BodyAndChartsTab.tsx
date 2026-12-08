import {
  Activity,
  BarChart3,
  Info,
  Plus,
  Ruler,
  Scale,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  BiaEntry,
  DailyLog,
  MeasurementEntry,
  TrackerData,
} from '../types/tracker';
import {
  formatShortDate,
  generateId,
  getDayCalories,
  getLocalDateStr,
  getRollingDates,
  getWeeklyWeightSummary,
} from '../utils/dateAndStats';

interface BodyAndChartsTabProps {
  data: TrackerData;
  selectedDate: string;
  onUpdateDailyLog: (date: string, patch: Partial<DailyLog>) => void;
  onAddMeasurement: (m: MeasurementEntry) => void;
  onDeleteMeasurement: (id: string) => void;
  onAddBia: (b: BiaEntry) => void;
  onDeleteBia: (id: string) => void;
  onLoadDemo: () => void;
}

type BodySubTab = 'charts' | 'measures';
type ChartType = 'weight' | 'calories' | 'sleep';

function parseDecimal(raw: string): number | undefined {
  const n = Number(raw.replace(',', '.').trim());
  return raw.trim() && Number.isFinite(n) ? n : undefined;
}

export function BodyAndChartsTab({
  data,
  selectedDate,
  onUpdateDailyLog,
  onAddMeasurement,
  onDeleteMeasurement,
  onAddBia,
  onDeleteBia,
  onLoadDemo,
}: BodyAndChartsTabProps) {
  const today = getLocalDateStr();
  const log = data.dailyLogs[selectedDate] ?? { date: selectedDate };

  const [subTab, setSubTab] = useState<BodySubTab>('charts');
  const [chartType, setChartType] = useState<ChartType>('weight');

  const [weightInput, setWeightInput] = useState(
    log.weight !== undefined ? String(log.weight) : '',
  );
  const [waistInput, setWaistInput] = useState('');
  const [hipsInput, setHipsInput] = useState('');

  const [fatInput, setFatInput] = useState('');
  const [muscleInput, setMuscleInput] = useState('');
  const [waterInput, setWaterInput] = useState('');

  const weightSummary = getWeeklyWeightSummary(data.dailyLogs, selectedDate);

  const handleSaveWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseDecimal(weightInput);
    if (val !== undefined && val >= 30 && val <= 250) {
      onUpdateDailyLog(selectedDate, { weight: Number(val.toFixed(1)) });
    }
  };

  const handleSaveMeasurement = (e: React.FormEvent) => {
    e.preventDefault();
    const waist = parseDecimal(waistInput);
    const hips = parseDecimal(hipsInput);
    if (waist === undefined && hips === undefined) return;
    onAddMeasurement({
      id: generateId('meas'),
      date: selectedDate,
      waistCm: waist !== undefined ? Number(waist.toFixed(1)) : undefined,
      hipsCm: hips !== undefined ? Number(hips.toFixed(1)) : undefined,
    });
    setWaistInput('');
    setHipsInput('');
  };

  const handleSaveBia = (e: React.FormEvent) => {
    e.preventDefault();
    const bodyFatPct = parseDecimal(fatInput);
    const skeletalMuscleKg = parseDecimal(muscleInput);
    const waterPct = parseDecimal(waterInput);
    if (
      bodyFatPct === undefined &&
      skeletalMuscleKg === undefined &&
      waterPct === undefined
    ) {
      return;
    }
    onAddBia({
      id: generateId('bia'),
      date: selectedDate,
      bodyFatPct: bodyFatPct !== undefined ? Number(bodyFatPct.toFixed(1)) : undefined,
      skeletalMuscleKg:
        skeletalMuscleKg !== undefined ? Number(skeletalMuscleKg.toFixed(1)) : undefined,
      waterPct: waterPct !== undefined ? Number(waterPct.toFixed(1)) : undefined,
    });
    setFatInput('');
    setMuscleInput('');
    setWaterInput('');
  };

  const weightChartData = useMemo(() => {
    const dates = getRollingDates(today, 21);
    return dates
      .map((d) => {
        const w = data.dailyLogs[d]?.weight ?? null;
        const summary = getWeeklyWeightSummary(data.dailyLogs, d);
        return {
          date: formatShortDate(d),
          dailyWeight: w,
          weeklyAvg:
            summary.currentAvg !== null ? Number(summary.currentAvg.toFixed(2)) : null,
        };
      })
      .filter((pt) => pt.dailyWeight !== null || pt.weeklyAvg !== null);
  }, [data.dailyLogs, today]);

  const caloriesChartData = useMemo(() => {
    const dates = getRollingDates(today, 14);
    return dates.map((d) => {
      const dayLog = data.dailyLogs[d];
      const { calories } = getDayCalories(data.foodEntries, d, dayLog);
      const isTasty = Boolean(dayLog?.tastyDay);
      return {
        date: formatShortDate(d),
        calories: isTasty ? 0 : calories,
        isTasty,
      };
    });
  }, [data.foodEntries, data.dailyLogs, today]);

  const sleepEnergyChartData = useMemo(() => {
    const dates = getRollingDates(today, 14);
    return dates
      .map((d) => ({
        date: formatShortDate(d),
        sleep: data.dailyLogs[d]?.sleepHours ?? null,
        energy: data.dailyLogs[d]?.energy ?? null,
      }))
      .filter((pt) => pt.sleep !== null || pt.energy !== null);
  }, [data.dailyLogs, today]);

  const hasAnyChartData =
    weightChartData.length > 0 ||
    caloriesChartData.some((c) => c.calories > 0) ||
    sleepEnergyChartData.length > 0;

  const sortedMeasurements = useMemo(
    () => [...data.measurements].sort((a, b) => b.date.localeCompare(a.date)),
    [data.measurements],
  );

  const sortedBia = useMemo(
    () => [...data.biaEntries].sort((a, b) => b.date.localeCompare(a.date)),
    [data.biaEntries],
  );

  return (
    <div className="space-y-3.5">
      {/* Top 2-tab switcher */}
      <div className="app-card grid grid-cols-2 rounded-2xl p-1">
        <button
          type="button"
          onClick={() => setSubTab('charts')}
          className="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition"
          style={{
            backgroundColor:
              subTab === 'charts' ? 'var(--accent-lavender-soft)' : 'transparent',
            color: subTab === 'charts' ? 'var(--accent-lavender)' : 'var(--text-muted)',
          }}
        >
          <BarChart3 className="h-4 w-4" />
          Вес и графики
        </button>
        <button
          type="button"
          onClick={() => setSubTab('measures')}
          className="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition"
          style={{
            backgroundColor:
              subTab === 'measures' ? 'var(--accent-mint-soft)' : 'transparent',
            color: subTab === 'measures' ? 'var(--accent-mint)' : 'var(--text-muted)',
          }}
        >
          <Ruler className="h-4 w-4" />
          Замеры и часы
        </button>
      </div>

      {/* SubTab 1: Weight & 1 chart at a time */}
      {subTab === 'charts' && (
        <div className="animate-tab-enter space-y-3.5">
          {/* Morning Weight */}
          <div className="app-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4" style={{ color: 'var(--accent-lavender)' }} />
                <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Утренний вес ({formatShortDate(selectedDate)})
                </span>
              </div>
              {weightSummary.currentAvg !== null && (
                <span className="text-sm font-bold" style={{ color: 'var(--accent-lavender)' }}>
                  ср. {weightSummary.currentAvg.toFixed(1)} кг
                </span>
              )}
            </div>

            <form onSubmit={handleSaveWeight} className="flex gap-2">
              <input
                type="text"
                inputMode="decimal"
                placeholder="Напр. 80.4"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="app-input flex-1 rounded-xl px-3.5 py-2"
              />
              <button
                type="submit"
                className="rounded-xl px-4 py-2 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-lavender)',
                  color: '#15131b',
                }}
              >
                Ок
              </button>
            </form>
          </div>

          {/* Single-Chart Viewer */}
          <div className="app-card rounded-3xl p-4 space-y-3.5">
            {!hasAnyChartData ? (
              <div className="app-elevated rounded-2xl p-6 text-center space-y-3">
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Когда появятся первые записи — здесь построятся графики. Можешь загрузить демо-данные, чтобы посмотреть их прямо сейчас.
                </p>
                <button
                  type="button"
                  onClick={onLoadDemo}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition active:scale-95"
                  style={{
                    backgroundColor: 'var(--accent-mint)',
                    color: '#15131b',
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Загрузить демо-данные
                </button>
              </div>
            ) : (
              <>
                <div
                  className="grid grid-cols-3 rounded-2xl p-1"
                  style={{ backgroundColor: 'var(--bg-elevated)' }}
                >
                  {(
                    [
                      { id: 'weight', label: 'Вес' },
                      { id: 'calories', label: 'Калории' },
                      { id: 'sleep', label: 'Сон' },
                    ] as const
                  ).map((ct) => (
                    <button
                      key={ct.id}
                      type="button"
                      onClick={() => setChartType(ct.id)}
                      className="rounded-xl py-1.5 text-xs font-semibold transition"
                      style={{
                        backgroundColor:
                          chartType === ct.id ? 'var(--bg-card)' : 'transparent',
                        color:
                          chartType === ct.id ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {ct.label}
                    </button>
                  ))}
                </div>

                {chartType === 'weight' && (
                  <div className="animate-tab-enter space-y-2">
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Точки дня и плавная средняя линия за 7 дней
                    </div>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={weightChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(160,150,180,0.14)" />
                          <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#8e849f' }} />
                          <YAxis
                            domain={['dataMin - 1', 'dataMax + 1']}
                            tick={{ fontSize: 10, fill: '#8e849f' }}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#1e1b26',
                              border: '1px solid rgba(255,255,255,0.1)',
                              borderRadius: '14px',
                              fontSize: '12px',
                              color: '#f4eff8',
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="dailyWeight"
                            name="За день (кг)"
                            stroke="rgba(150, 228, 201, 0.35)"
                            strokeWidth={1.5}
                            dot={{ r: 3.5, fill: 'rgba(150, 228, 201, 0.55)', strokeWidth: 0 }}
                            connectNulls
                          />
                          <Line
                            type="monotone"
                            dataKey="weeklyAvg"
                            name="Среднее 7 дн (кг)"
                            stroke="#cbb8f2"
                            strokeWidth={3}
                            dot={false}
                            connectNulls
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {chartType === 'calories' && (
                  <div className="animate-tab-enter space-y-2">
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      14 дней · персиковым отмечен «Вкусный день»
                    </div>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={caloriesChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(160,150,180,0.14)" />
                          <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#8e849f' }} />
                          <YAxis tick={{ fontSize: 10, fill: '#8e849f' }} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#1e1b26',
                              border: '1px solid rgba(255,255,255,0.1)',
                              borderRadius: '14px',
                              fontSize: '12px',
                              color: '#f4eff8',
                            }}
                          />
                          <ReferenceLine
                            y={data.settings.calorieGoal}
                            stroke="#cbb8f2"
                            strokeDasharray="4 4"
                          />
                          <Bar dataKey="calories" name="Калории" radius={[6, 6, 0, 0]}>
                            {caloriesChartData.map((entry, idx) => (
                              <Cell
                                key={`cell-${idx}`}
                                fill={entry.isTasty ? '#f5b9a9' : '#96e4c9'}
                                fillOpacity={entry.calories > 0 ? 0.85 : 0.2}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {chartType === 'sleep' && (
                  <div className="animate-tab-enter space-y-2">
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Сон (часы) и уровень энергии (1–5)
                    </div>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={sleepEnergyChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(160,150,180,0.14)" />
                          <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#8e849f' }} />
                          <YAxis yAxisId="sleep" domain={[0, 11]} tick={{ fontSize: 10, fill: '#8e849f' }} />
                          <YAxis
                            yAxisId="energy"
                            orientation="right"
                            domain={[0, 5]}
                            tick={{ fontSize: 10, fill: '#8e849f' }}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#1e1b26',
                              border: '1px solid rgba(255,255,255,0.1)',
                              borderRadius: '14px',
                              fontSize: '12px',
                              color: '#f4eff8',
                            }}
                          />
                          <Bar
                            yAxisId="sleep"
                            dataKey="sleep"
                            name="Сон (ч)"
                            fill="#cbb8f2"
                            fillOpacity={0.6}
                            radius={[6, 6, 0, 0]}
                          />
                          <Line
                            yAxisId="energy"
                            type="monotone"
                            dataKey="energy"
                            name="Энергия (1–5)"
                            stroke="#96e4c9"
                            strokeWidth={2.5}
                            dot={{ r: 3, fill: '#96e4c9' }}
                            connectNulls
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* SubTab 2: Measurements & BIA */}
      {subTab === 'measures' && (
        <div className="animate-tab-enter space-y-3.5">
          {/* Measurements */}
          <div className="app-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Ruler className="h-4 w-4" style={{ color: 'var(--accent-mint)' }} />
              <div>
                <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Замеры объёмов (раз в 2 недели)
                </h2>
              </div>
            </div>

            <form onSubmit={handleSaveMeasurement} className="grid grid-cols-3 gap-2">
              <input
                type="text"
                inputMode="decimal"
                placeholder="Талия см"
                value={waistInput}
                onChange={(e) => setWaistInput(e.target.value)}
                className="app-input rounded-xl px-3 py-2"
              />
              <input
                type="text"
                inputMode="decimal"
                placeholder="Бёдра см"
                value={hipsInput}
                onChange={(e) => setHipsInput(e.target.value)}
                className="app-input rounded-xl px-3 py-2"
              />
              <button
                type="submit"
                className="flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-mint)',
                  color: '#15131b',
                }}
              >
                <Plus className="h-4 w-4" /> Замер
              </button>
            </form>

            {sortedMeasurements.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {sortedMeasurements.slice(0, 6).map((m) => (
                  <div
                    key={m.id}
                    className="app-elevated flex items-center justify-between rounded-2xl px-3.5 py-2 text-xs"
                  >
                    <span style={{ color: 'var(--text-primary)' }}>
                      {formatShortDate(m.date)}:{' '}
                      {m.waistCm !== undefined ? `талия ${m.waistCm} см` : ''}{' '}
                      {m.waistCm !== undefined && m.hipsCm !== undefined ? '· ' : ''}
                      {m.hipsCm !== undefined ? `бёдра ${m.hipsCm} см` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteMeasurement(m.id)}
                      aria-label="Удалить замер"
                      className="p-1"
                      style={{ color: 'var(--accent-peach)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* BIA */}
          <div className="app-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4" style={{ color: 'var(--accent-peach)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Состав тела — BIA (Galaxy Watch 4 / весы)
              </h2>
            </div>

            <div
              className="flex items-start gap-2 rounded-2xl p-3 text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--accent-lavender-soft)',
                color: 'var(--accent-lavender)',
              }}
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Измерять строго утром натощак, не после тренировок, 1 раз в неделю
              </span>
            </div>

            <form onSubmit={handleSaveBia} className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Жир %"
                  value={fatInput}
                  onChange={(e) => setFatInput(e.target.value)}
                  className="app-input rounded-xl px-3 py-2"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Мышцы кг"
                  value={muscleInput}
                  onChange={(e) => setMuscleInput(e.target.value)}
                  className="app-input rounded-xl px-3 py-2"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Вода %"
                  value={waterInput}
                  onChange={(e) => setWaterInput(e.target.value)}
                  className="app-input rounded-xl px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl py-2.5 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-peach-soft)',
                  color: 'var(--accent-peach)',
                }}
              >
                Сохранить замер состава тела
              </button>
            </form>

            {sortedBia.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {sortedBia.slice(0, 6).map((b) => (
                  <div
                    key={b.id}
                    className="app-elevated flex items-center justify-between rounded-2xl px-3.5 py-2 text-xs"
                  >
                    <span style={{ color: 'var(--text-primary)' }}>
                      {formatShortDate(b.date)}:{' '}
                      {b.bodyFatPct !== undefined ? `жир ${b.bodyFatPct}%` : ''}{' '}
                      {b.skeletalMuscleKg !== undefined ? `· мышцы ${b.skeletalMuscleKg} кг` : ''}{' '}
                      {b.waterPct !== undefined ? `· вода ${b.waterPct}%` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteBia(b.id)}
                      aria-label="Удалить запись BIA"
                      className="p-1"
                      style={{ color: 'var(--accent-peach)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
