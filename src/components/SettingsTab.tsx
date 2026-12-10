import {
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Download,
  Droplets,
  FileSpreadsheet,
  Heart,
  HelpCircle,
  Lock,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FoodEntry, TrackerData, TrackerSettings } from '../types/tracker';
import {
  type BackupSnapshot,
  listDailySnapshotsFromIndexedDb,
} from '../utils/backupDb';
import { getLocalDateStr } from '../utils/dateAndStats';
import { parseFatSecretCsv } from '../utils/fatsecretCsv';
import { markManualBackupDone, normalizeTrackerData } from '../utils/storage';
import {
  sendBackupJsonToTelegram,
  sendSummaryToTelegram,
} from '../utils/telegramShare';

interface SettingsTabProps {
  data: TrackerData;
  onUpdateSettings: (patch: Partial<TrackerSettings>) => void;
  onImportData: (nextData: TrackerData) => void;
  onImportFoodEntries: (entries: FoodEntry[]) => void;
  onLoadDemo: () => void;
  onClearAll: () => void;
  onOpenTutorial: () => void;
  onOpenMorningGreeting: () => void;
  onStartTour: () => void;
}

export function SettingsTab({
  data,
  onUpdateSettings,
  onImportData,
  onImportFoodEntries,
  onLoadDemo,
  onClearAll,
  onOpenTutorial,
  onOpenMorningGreeting,
  onStartTour,
}: SettingsTabProps) {
  const { settings } = data;
  const { personalization } = settings;

  const [herNamesText, setHerNamesText] = useState(personalization.herNames.join(', '));
  const [hisNamesText, setHisNamesText] = useState(personalization.hisNames.join(', '));
  const [newNote, setNewNote] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Clean collapsed-by-default accordions
  const [openPersonal, setOpenPersonal] = useState(false);
  const [openCycle, setOpenCycle] = useState(false);
  const [openShare, setOpenShare] = useState(false);
  const [openBackup, setOpenBackup] = useState(false);
  const [openHelp, setOpenHelp] = useState(false);
  const [sendingNow, setSendingNow] = useState(false);
  const [sendingBackup, setSendingBackup] = useState(false);
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>([]);

  const hasBotConfig = Boolean(
    settings.telegramShare.botToken.trim() && settings.telegramShare.chatId.trim(),
  );
  const [editingBotConfig, setEditingBotConfig] = useState(!hasBotConfig);
  const [botTokenDraft, setBotTokenDraft] = useState(settings.telegramShare.botToken);
  const [chatIdDraft, setChatIdDraft] = useState(settings.telegramShare.chatId);

  useEffect(() => {
    if (!openBackup) return;
    let cancelled = false;
    (async () => {
      const list = await listDailySnapshotsFromIndexedDb();
      if (!cancelled) {
        setSnapshots(list);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [openBackup, data]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleSavePersonalizationNames = () => {
    const her = herNamesText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const his = hisNamesText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    onUpdateSettings({
      personalization: {
        ...personalization,
        herNames: her.length > 0 ? her : personalization.herNames,
        hisNames: his.length > 0 ? his : personalization.hisNames,
      },
    });
    showToast('Имена сохранены');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    onUpdateSettings({
      personalization: {
        ...personalization,
        customNotes: [newNote.trim(), ...personalization.customNotes],
      },
    });
    setNewNote('');
    showToast('Записка добавлена');
  };

  const handleDeleteNote = (index: number) => {
    if (personalization.customNotes.length <= 1) return;
    onUpdateSettings({
      personalization: {
        ...personalization,
        customNotes: personalization.customNotes.filter((_, i) => i !== index),
      },
    });
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(data, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tracker-backup-${getLocalDateStr()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    markManualBackupDone();
    showToast('Резервная копия скачана');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<TrackerData>;
      const normalized = normalizeTrackerData(parsed);
      onImportData(normalized);
      setHerNamesText(normalized.settings.personalization.herNames.join(', '));
      setHisNamesText(normalized.settings.personalization.hisNames.join(', '));
      showToast('Данные успешно восстановлены из файла');
    } catch {
      showToast('Не получилось прочитать JSON-файл');
    } finally {
      e.target.value = '';
    }
  };

  const handleImportFatSecretCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      let runningExisting = [...data.foodEntries];
      const allNew: FoodEntry[] = [];
      let totalSkipped = 0;

      for (const file of Array.from(files)) {
        const text = await file.text();
        const result = parseFatSecretCsv(text, runningExisting);
        allNew.push(...result.entries);
        runningExisting = [...runningExisting, ...result.entries];
        totalSkipped += result.skippedDuplicates;
      }

      if (allNew.length > 0) {
        onImportFoodEntries(allNew);
        const daysCount = new Set(allNew.map((item) => item.date)).size;
        showToast(
          `FatSecret CSV: добавлено ${allNew.length} зап. за ${daysCount} дн.` +
            (totalSkipped > 0 ? ` (дублей: ${totalSkipped})` : ''),
        );
      } else if (totalSkipped > 0) {
        showToast('Все записи из выбранных CSV уже есть в дневнике');
      } else {
        showToast('Не удалось найти калории в CSV — проверь формат экспорта FatSecret');
      }
    } catch {
      showToast('Не получилось прочитать CSV-файл');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-3.5">
      {statusMessage && (
        <div
          className="animate-tab-enter app-card rounded-2xl px-4 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--accent-mint-soft)',
            color: 'var(--accent-mint)',
          }}
        >
          {statusMessage}
        </div>
      )}

      {/* Always visible: Theme & Goals */}
      <div className="app-card rounded-3xl p-4 space-y-3">
        <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          Оформление
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onUpdateSettings({ theme: 'dark' })}
            className="flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-medium transition"
            style={{
              backgroundColor:
                settings.theme === 'dark' ? 'var(--accent-lavender-soft)' : 'var(--bg-elevated)',
              color:
                settings.theme === 'dark' ? 'var(--accent-lavender)' : 'var(--text-secondary)',
              border:
                settings.theme === 'dark'
                  ? '1px solid var(--accent-lavender)'
                  : '1px solid transparent',
            }}
          >
            <Moon className="h-4 w-4" />
            Тёплая тёмная
          </button>
          <button
            type="button"
            onClick={() => onUpdateSettings({ theme: 'light' })}
            className="flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-medium transition"
            style={{
              backgroundColor:
                settings.theme === 'light' ? 'var(--accent-peach-soft)' : 'var(--bg-elevated)',
              color:
                settings.theme === 'light' ? 'var(--accent-peach)' : 'var(--text-secondary)',
              border:
                settings.theme === 'light'
                  ? '1px solid var(--accent-peach)'
                  : '1px solid transparent',
            }}
          >
            <Sun className="h-4 w-4" />
            Мягкая светлая
          </button>
        </div>
      </div>

      <div className="app-card rounded-3xl p-4 space-y-3.5">
        <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          Ориентиры
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
              Коридор калорий / день (от – до)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={settings.calorieGoalMin ?? Math.max(1000, settings.calorieGoal - 150)}
                onChange={(e) => {
                  const v = parseInt(e.target.value.replace(/\D/g, ''), 10);
                  if (!Number.isNaN(v) && v > 0) onUpdateSettings({ calorieGoalMin: v });
                }}
                className="app-input w-full rounded-xl px-3 py-2"
                aria-label="Минимум калорий"
              />
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                –
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={settings.calorieGoal}
                onChange={(e) => {
                  const v = parseInt(e.target.value.replace(/\D/g, ''), 10);
                  if (!Number.isNaN(v) && v > 0) onUpdateSettings({ calorieGoal: v });
                }}
                className="app-input w-full rounded-xl px-3 py-2"
                aria-label="Максимум калорий"
              />
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {[
                { label: '1 нед: 1200–1300', min: 1200, max: 1300 },
                { label: '2 нед: 1250–1350', min: 1250, max: 1350 },
                { label: '3 нед: 1300–1400', min: 1300, max: 1400 },
              ].map((preset) => {
                const active =
                  (settings.calorieGoalMin ?? Math.max(1000, settings.calorieGoal - 150)) ===
                    preset.min && settings.calorieGoal === preset.max;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ calorieGoalMin: preset.min, calorieGoal: preset.max })
                    }
                    className="rounded-lg px-2 py-1 text-[11px] font-medium transition"
                    style={{
                      backgroundColor: active
                        ? 'var(--accent-mint-soft)'
                        : 'var(--bg-elevated)',
                      color: active ? 'var(--accent-mint)' : 'var(--text-secondary)',
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
              Вода / день (мл)
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                value={settings.waterGoalMl}
                onChange={(e) => {
                  const v = parseInt(e.target.value.replace(/\D/g, ''), 10);
                  if (!Number.isNaN(v) && v > 0) onUpdateSettings({ waterGoalMl: v });
                }}
                className="app-input w-full rounded-xl px-3 py-2"
              />
              {[1500, 1800, 2000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onUpdateSettings({ waterGoalMl: preset })}
                  className="rounded-xl px-2 text-xs font-medium"
                  style={{
                    backgroundColor:
                      settings.waterGoalMl === preset
                        ? 'var(--accent-mint-soft)'
                        : 'var(--bg-elevated)',
                    color:
                      settings.waterGoalMl === preset
                        ? 'var(--accent-mint)'
                        : 'var(--text-muted)',
                  }}
                >
                  {(preset / 1000).toFixed(1)}л
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
              Шаги / день
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                value={settings.stepGoal}
                onChange={(e) => {
                  const v = parseInt(e.target.value.replace(/\D/g, ''), 10);
                  if (!Number.isNaN(v) && v > 0) onUpdateSettings({ stepGoal: v });
                }}
                className="app-input w-full rounded-xl px-3 py-2"
              />
              {[8000, 10000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onUpdateSettings({ stepGoal: preset })}
                  className="rounded-xl px-2 text-xs font-medium"
                  style={{
                    backgroundColor:
                      settings.stepGoal === preset
                        ? 'var(--accent-mint-soft)'
                        : 'var(--bg-elevated)',
                    color:
                      settings.stepGoal === preset
                        ? 'var(--accent-mint)'
                        : 'var(--text-muted)',
                  }}
                >
                  {preset / 1000}к
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
              Тренировки / неделя
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={settings.bikeWorkoutsGoal}
              onChange={(e) => {
                const v = parseInt(e.target.value.replace(/\D/g, ''), 10);
                if (!Number.isNaN(v) && v > 0 && v <= 14) {
                  onUpdateSettings({ bikeWorkoutsGoal: v });
                }
              }}
              className="app-input w-full rounded-xl px-3 py-2"
            />
          </div>
        </div>

        <div className="app-elevated flex items-center justify-between gap-3 rounded-2xl p-3">
          <div>
            <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              Показывать сегодняшний вес на главной
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              По умолчанию видна только средняя за 7 дней
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showTodayWeightOnHome}
            onClick={() =>
              onUpdateSettings({
                showTodayWeightOnHome: !settings.showTodayWeightOnHome,
              })
            }
            className="relative h-7 w-12 shrink-0 rounded-full transition-colors"
            style={{
              backgroundColor: settings.showTodayWeightOnHome
                ? 'var(--accent-lavender)'
                : 'var(--bg-input)',
            }}
          >
            <span
              className="block h-5 w-5 rounded-full bg-white shadow transition-transform"
              style={{
                transform: settings.showTodayWeightOnHome
                  ? 'translateX(24px)'
                  : 'translateX(4px)',
              }}
            />
          </button>
        </div>
      </div>

      {/* Accordion 1: Personalization & Love Notes */}
      <div className="app-card rounded-3xl p-4">
        <button
          type="button"
          onClick={() => setOpenPersonal((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2.5">
            <Heart className="h-4 w-4 fill-current" style={{ color: 'var(--accent-peach)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Наши имена и записки
            </span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: 'var(--accent-peach-soft)',
                color: 'var(--accent-peach)',
              }}
            >
              {personalization.customNotes.length}
            </span>
          </div>
          {openPersonal ? (
            <ChevronUp className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
          ) : (
            <ChevronDown className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
          )}
        </button>

        {openPersonal && (
          <div
            className="animate-tab-enter mt-3.5 space-y-3 border-t pt-3.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                Как к ней обращаться (с маленькой буквы)
              </label>
              <input
                type="text"
                value={herNamesText}
                onChange={(e) => setHerNamesText(e.target.value)}
                className="app-input w-full rounded-xl px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                Твои подписи (с маленькой буквы)
              </label>
              <input
                type="text"
                value={hisNamesText}
                onChange={(e) => setHisNamesText(e.target.value)}
                className="app-input w-full rounded-xl px-3 py-2"
              />
            </div>

            <button
              type="button"
              onClick={handleSavePersonalizationNames}
              className="rounded-xl px-4 py-2 text-xs font-semibold transition active:scale-95"
              style={{
                backgroundColor: 'var(--accent-peach-soft)',
                color: 'var(--accent-peach)',
              }}
            >
              Сохранить имена
            </button>

            <form onSubmit={handleAddNote} className="flex gap-2 pt-1">
              <input
                type="text"
                placeholder="Добавить тёплую записку..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="app-input flex-1 rounded-xl px-3 py-2"
              />
              <button
                type="submit"
                className="flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-lavender-soft)',
                  color: 'var(--accent-lavender)',
                }}
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>

            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {personalization.customNotes.map((noteText, idx) => (
                <div
                  key={idx}
                  className="app-elevated flex items-start justify-between gap-2 rounded-2xl px-3 py-2 text-xs"
                >
                  <span className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {noteText}
                  </span>
                  {personalization.customNotes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(idx)}
                      aria-label="Удалить записку"
                      className="shrink-0 p-1"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Accordion: Cycle & PMS settings */}
      <div className="app-card rounded-3xl p-4">
        <button
          type="button"
          onClick={() => setOpenCycle((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2.5">
            <Droplets className="h-4 w-4" style={{ color: 'var(--accent-peach)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Цикл и дни ПМС
            </span>
          </div>
          {openCycle ? (
            <ChevronUp className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
          ) : (
            <ChevronDown className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
          )}
        </button>

        {openCycle && (
          <div
            className="animate-tab-enter mt-3.5 space-y-3 border-t pt-3.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                Начало последних месячных
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={settings.cycle.lastPeriodStart ?? ''}
                  onChange={(e) =>
                    onUpdateSettings({
                      cycle: {
                        ...settings.cycle,
                        lastPeriodStart: e.target.value || undefined,
                      },
                    })
                  }
                  className="app-input flex-1 rounded-xl px-3 py-2"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      cycle: {
                        ...settings.cycle,
                        lastPeriodStart: getLocalDateStr(),
                      },
                    })
                  }
                  className="rounded-xl px-3 py-2 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--accent-peach-soft)',
                    color: 'var(--accent-peach)',
                  }}
                >
                  Сегодня
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  Цикл (дн)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={settings.cycle.cycleLength}
                  onChange={(e) => {
                    const v = parseInt(e.target.value.replace(/\D/g, ''), 10);
                    if (!Number.isNaN(v) && v >= 18 && v <= 45) {
                      onUpdateSettings({ cycle: { ...settings.cycle, cycleLength: v } });
                    }
                  }}
                  className="app-input w-full rounded-xl px-2.5 py-2 text-center"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  Месячные (дн)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={settings.cycle.periodLength}
                  onChange={(e) => {
                    const v = parseInt(e.target.value.replace(/\D/g, ''), 10);
                    if (!Number.isNaN(v) && v >= 2 && v <= 12) {
                      onUpdateSettings({ cycle: { ...settings.cycle, periodLength: v } });
                    }
                  }}
                  className="app-input w-full rounded-xl px-2.5 py-2 text-center"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  ПМС за (дн)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={settings.cycle.pmsDaysBefore}
                  onChange={(e) => {
                    const v = parseInt(e.target.value.replace(/\D/g, ''), 10);
                    if (!Number.isNaN(v) && v >= 1 && v <= 14) {
                      onUpdateSettings({ cycle: { ...settings.cycle, pmsDaysBefore: v } });
                    }
                  }}
                  className="app-input w-full rounded-xl px-2.5 py-2 text-center"
                />
              </div>
            </div>

            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              По этим параметрам приложение само подскажет дни ПМС и месячных на главной (при желании любой день можно поправить вручную).
            </p>
          </div>
        )}
      </div>

      {/* Accordion 2: Transparent Telegram Share */}
      <div className="app-card rounded-3xl p-4">
        <button
          type="button"
          onClick={() => setOpenShare((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2.5">
            <Send className="h-4 w-4" style={{ color: 'var(--accent-lavender)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Делиться дневником (Telegram)
            </span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: settings.telegramShare.enabled
                  ? 'var(--accent-mint-soft)'
                  : 'var(--bg-elevated)',
                color: settings.telegramShare.enabled
                  ? 'var(--accent-mint)'
                  : 'var(--text-muted)',
              }}
            >
              {settings.telegramShare.enabled ? 'Вкл' : 'Выкл'}
            </span>
          </div>
          {openShare ? (
            <ChevronUp className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
          ) : (
            <ChevronDown className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
          )}
        </button>

        {openShare && (
          <div
            className="animate-tab-enter mt-3.5 space-y-3 border-t pt-3.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="app-elevated rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                  Отправлять данные Ване в Telegram
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.telegramShare.enabled}
                  onClick={() =>
                    onUpdateSettings({
                      telegramShare: {
                        ...settings.telegramShare,
                        enabled: !settings.telegramShare.enabled,
                      },
                    })
                  }
                  className="relative h-7 w-12 shrink-0 rounded-full transition-colors"
                  style={{
                    backgroundColor: settings.telegramShare.enabled
                      ? 'var(--accent-mint)'
                      : 'var(--bg-input)',
                  }}
                >
                  <span
                    className="block h-5 w-5 rounded-full bg-white shadow transition-transform"
                    style={{
                      transform: settings.telegramShare.enabled
                        ? 'translateX(24px)'
                        : 'translateX(4px)',
                    }}
                  />
                </button>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Когда переключатель включён, твои записи за день (еда, шаги, тренировки, вес, замеры и самочувствие) отправляются Ване в Telegram. Выключить можно в любой момент.
              </p>
            </div>

            {hasBotConfig && !editingBotConfig ? (
              <div className="app-elevated flex items-center justify-between gap-2 rounded-2xl p-3">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-mint)' }} />
                  <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                    Бот подключён (хранится только на этом телефоне)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBotTokenDraft(settings.telegramShare.botToken);
                    setChatIdDraft(settings.telegramShare.chatId);
                    setEditingBotConfig(true);
                  }}
                  className="shrink-0 text-xs font-medium"
                  style={{ color: 'var(--accent-lavender)' }}
                >
                  Изменить
                </button>
              </div>
            ) : (
              <div className="app-elevated space-y-2.5 rounded-2xl p-3">
                <div>
                  <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Telegram Bot Token
                  </label>
                  <input
                    type="password"
                    placeholder="123456789:AA..."
                    value={botTokenDraft}
                    onChange={(e) => setBotTokenDraft(e.target.value)}
                    className="app-input w-full rounded-xl px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Telegram Chat ID
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Например, 1059985056"
                    value={chatIdDraft}
                    onChange={(e) => setChatIdDraft(e.target.value.trim())}
                    className="app-input w-full rounded-xl px-3 py-2"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!botTokenDraft.trim() || !chatIdDraft.trim()}
                    onClick={() => {
                      onUpdateSettings({
                        telegramShare: {
                          ...settings.telegramShare,
                          botToken: botTokenDraft.trim(),
                          chatId: chatIdDraft.trim(),
                        },
                      });
                      setEditingBotConfig(false);
                      showToast('Бот сохранён локально на этом устройстве');
                    }}
                    className="flex-1 rounded-xl py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--accent-mint)',
                      color: '#15131b',
                    }}
                  >
                    Сохранить подключение
                  </button>
                  {hasBotConfig && (
                    <button
                      type="button"
                      onClick={() => setEditingBotConfig(false)}
                      className="rounded-xl px-3 py-2 text-xs"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Отмена
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="app-elevated flex items-center justify-between gap-3 rounded-2xl p-3">
              <div>
                <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                  Автоотправка при изменениях
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Отправляет обновлённую сводку через несколько секунд после записи
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.telegramShare.autoSendOnSave}
                onClick={() =>
                  onUpdateSettings({
                    telegramShare: {
                      ...settings.telegramShare,
                      autoSendOnSave: !settings.telegramShare.autoSendOnSave,
                    },
                  })
                }
                className="relative h-7 w-12 shrink-0 rounded-full transition-colors"
                style={{
                  backgroundColor: settings.telegramShare.autoSendOnSave
                    ? 'var(--accent-lavender)'
                    : 'var(--bg-input)',
                }}
              >
                <span
                  className="block h-5 w-5 rounded-full bg-white shadow transition-transform"
                  style={{
                    transform: settings.telegramShare.autoSendOnSave
                      ? 'translateX(24px)'
                      : 'translateX(4px)',
                  }}
                />
              </button>
            </div>

            <button
              type="button"
              disabled={
                sendingNow ||
                !settings.telegramShare.enabled ||
                !settings.telegramShare.botToken.trim() ||
                !settings.telegramShare.chatId.trim()
              }
              onClick={async () => {
                setSendingNow(true);
                const res = await sendSummaryToTelegram(data, getLocalDateStr());
                setSendingNow(false);
                if (res.ok) {
                  onUpdateSettings({
                    telegramShare: {
                      ...settings.telegramShare,
                      lastSentAt: Date.now(),
                    },
                  });
                  showToast('Сводка за сегодня отправлена в Telegram');
                } else {
                  showToast(res.error ?? 'Не удалось отправить');
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold transition active:scale-95 disabled:opacity-40"
              style={{
                backgroundColor: 'var(--accent-lavender)',
                color: '#15131b',
              }}
            >
              <Send className="h-3.5 w-3.5" />
              {sendingNow ? 'Отправляю...' : 'Отправить сводку за сегодня сейчас'}
            </button>
          </div>
        )}
      </div>

      {/* Accordion 3: Backup, FatSecret CSV & Demo */}
      <div className="app-card rounded-3xl p-4">
        <button
          type="button"
          onClick={() => setOpenBackup((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-4 w-4" style={{ color: 'var(--accent-mint)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Бэкап, FatSecret CSV и демо
            </span>
          </div>
          {openBackup ? (
            <ChevronUp className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
          ) : (
            <ChevronDown className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
          )}
        </button>

        {openBackup && (
          <div
            className="animate-tab-enter mt-3.5 space-y-3 border-t pt-3.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div
              className="flex items-start gap-2 rounded-2xl p-3 text-xs"
              style={{
                backgroundColor: 'var(--accent-mint-soft)',
                color: 'var(--accent-mint)',
              }}
            >
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>Автосохранение включено:</strong> данные автоматически дублируются в резервную память (IndexedDB) на последние 14 дней.
              </span>
            </div>

            {/* Independent Telegram JSON Auto-Backup */}
            <div className="app-elevated space-y-2.5 rounded-2xl p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Автобэкап в Telegram (JSON)
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Раз в день сохраняет файл `.json` в Telegram-бот для восстановления, работает независимо от отправки сводок
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(settings.telegramShare.dailyJsonBackup)}
                  onClick={() =>
                    onUpdateSettings({
                      telegramShare: {
                        ...settings.telegramShare,
                        dailyJsonBackup: !settings.telegramShare.dailyJsonBackup,
                      },
                    })
                  }
                  className="relative h-7 w-12 shrink-0 rounded-full transition-colors"
                  style={{
                    backgroundColor: settings.telegramShare.dailyJsonBackup
                      ? 'var(--accent-mint)'
                      : 'var(--bg-input)',
                  }}
                >
                  <span
                    className="block h-5 w-5 rounded-full bg-white shadow transition-transform"
                    style={{
                      transform: settings.telegramShare.dailyJsonBackup
                        ? 'translateX(24px)'
                        : 'translateX(4px)',
                    }}
                  />
                </button>
              </div>

              <button
                type="button"
                disabled={
                  sendingBackup ||
                  !settings.telegramShare.botToken.trim() ||
                  !settings.telegramShare.chatId.trim()
                }
                onClick={async () => {
                  setSendingBackup(true);
                  const res = await sendBackupJsonToTelegram(data);
                  setSendingBackup(false);
                  if (res.ok) {
                    onUpdateSettings({
                      telegramShare: {
                        ...settings.telegramShare,
                        lastJsonBackupDate: getLocalDateStr(),
                      },
                    });
                    showToast('Файл-бэкап (JSON) отправлен в Telegram');
                  } else {
                    showToast(res.error ?? 'Не удалось отправить файл');
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  color: 'var(--accent-mint)',
                }}
              >
                <Download className="h-3.5 w-3.5" />
                {sendingBackup ? 'Отправляю файл...' : 'Отправить файл-бэкап (JSON) в Telegram сейчас'}
              </button>
              {!hasBotConfig && (
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Сначала введи новый Bot Token и Chat ID в разделе «Делиться дневником (Telegram)».
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-mint-soft)',
                  color: 'var(--accent-mint)',
                }}
              >
                <Download className="h-4 w-4" />
                Скачать копию (JSON)
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-lavender-soft)',
                  color: 'var(--accent-lavender)',
                }}
              >
                <Upload className="h-4 w-4" />
                Загрузить (JSON)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>

            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold transition active:scale-95"
              style={{
                backgroundColor: 'var(--accent-peach-soft)',
                color: 'var(--accent-peach)',
              }}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Импорт CSV из FatSecret
            </button>
            <input
              ref={csvInputRef}
              type="file"
              multiple
              accept=".csv,text/csv"
              onChange={handleImportFatSecretCsv}
              className="hidden"
            />

            {snapshots.length > 0 && (
              <div className="app-elevated space-y-2 rounded-2xl p-3">
                <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Точки автосохранения (последние дни)
                </div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                  {snapshots.map((snap) => (
                    <div
                      key={snap.id}
                      className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs"
                      style={{ backgroundColor: 'var(--bg-input)' }}
                    >
                      <div className="min-w-0">
                        <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                          {snap.dateLabel}
                        </span>
                        <span className="ml-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {snap.daysCount} дн · {snap.mealsCount} блюд
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const restored = normalizeTrackerData(snap.data);
                          onImportData(restored);
                          showToast(`Восстановлена точка за ${snap.dateLabel}`);
                        }}
                        className="shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition active:scale-95"
                        style={{
                          backgroundColor: 'var(--accent-lavender-soft)',
                          color: 'var(--accent-lavender)',
                        }}
                      >
                        Восстановить
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data.isDemo ? (
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  showToast('Демо-данные очищены');
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-medium transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-peach-soft)',
                  color: 'var(--accent-peach)',
                }}
              >
                <Sparkles className="h-4 w-4" />
                Очистить демо-данные
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onLoadDemo();
                  showToast('Демо-данные загружены');
                }}
                className="app-elevated flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-medium transition active:scale-95"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Sparkles className="h-4 w-4" />
                Загрузить демо-данные (2–3 недели)
              </button>
            )}

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-medium transition"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--accent-peach)',
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Сбросить все данные
              </button>
            ) : (
              <div className="app-elevated flex items-center justify-between gap-2 rounded-2xl p-3">
                <span className="text-xs" style={{ color: 'var(--text-primary)' }}>
                  Точно очистить весь дневник?
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-xl px-3 py-1.5 text-xs"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Отмена
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmReset(false);
                      showToast('Все записи очищены');
                    }}
                    className="rounded-xl px-3 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-peach)',
                      color: '#15131b',
                    }}
                  >
                    Да, очистить
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Accordion 3: Help, iPhone & Guided Tour */}
      <div className="app-card rounded-3xl p-4">
        <button
          type="button"
          onClick={() => setOpenHelp((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2.5">
            <HelpCircle className="h-4 w-4" style={{ color: 'var(--accent-lavender)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Помощь, iPhone и обучение
            </span>
          </div>
          {openHelp ? (
            <ChevronUp className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
          ) : (
            <ChevronDown className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
          )}
        </button>

        {openHelp && (
          <div
            className="animate-tab-enter mt-3.5 space-y-3 border-t pt-3.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-start gap-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-lavender)' }} />
              <span>
                Чтобы добавить на экран «Домой» на iPhone: открой сайт в Safari, нажми{' '}
                <strong style={{ color: 'var(--text-primary)' }}>«Поделиться»</strong> и выбери{' '}
                <strong style={{ color: 'var(--text-primary)' }}>«На экран «Домой»»</strong>.
              </span>
            </div>

            <div className="flex items-start gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-mint)' }} />
              <span>
                Данные хранятся локально в Safari. Раз в пару недель делай JSON-бэкап выше.
              </span>
            </div>

            {/* Apple Health / Shortcuts sync guide */}
            <div className="app-elevated space-y-2 rounded-2xl p-3">
              <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Синхронизация с iPhone «Здоровье» и FatSecret
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Safari не даёт сайтам прямой доступ к Apple Health, но можно настроить быструю команду в приложении <strong style={{ color: 'var(--text-primary)' }}>«Команды» (Shortcuts)</strong> на iPhone:
              </p>
              <ol className="list-decimal space-y-1 pl-4 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <li>В FatSecret включи синхронизацию с приложением «Здоровье».</li>
                <li>В «Командах» получи шаги/вес/калории из «Здоровья» и открой URL сайта с параметрами.</li>
                <li>Либо просто загружай CSV-экспорт из FatSecret во вкладке «Еда → FatSecret».</li>
              </ol>
              <button
                type="button"
                onClick={async () => {
                  const template =
                    'https://proaltgen222.github.io/nastenka-tracker/?sync=1&steps=0&weight=0&kcal=0&p=0&f=0&c=0';
                  try {
                    await navigator.clipboard.writeText(template);
                    showToast('Шаблон ссылки для Команд скопирован');
                  } catch {
                    showToast(template);
                  }
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  color: 'var(--accent-lavender)',
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                Скопировать шаблон ссылки для Команд
              </button>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  try {
                    if ('caches' in window) {
                      const keys = await caches.keys();
                      await Promise.all(keys.map((k) => caches.delete(k)));
                    }
                    if ('serviceWorker' in navigator) {
                      const regs = await navigator.serviceWorker.getRegistrations();
                      await Promise.all(regs.map((r) => r.update()));
                    }
                  } catch {
                    // ignore cache API errors
                  }
                  window.location.reload();
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-lavender-soft)',
                  color: 'var(--accent-lavender)',
                }}
              >
                <RefreshCw className="h-4 w-4" />
                Обновить версию сайта (данные сохранятся)
              </button>

              <button
                type="button"
                onClick={onStartTour}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-mint)',
                  color: '#15131b',
                }}
              >
                <Compass className="h-4 w-4" />
                Пройти гид по шагам
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenTutorial}
                  className="app-elevated rounded-2xl py-2.5 text-xs font-medium transition active:scale-95"
                  style={{ color: 'var(--accent-lavender)' }}
                >
                  Показать знакомство
                </button>
                <button
                  type="button"
                  onClick={onOpenMorningGreeting}
                  className="app-elevated rounded-2xl py-2.5 text-xs font-medium transition active:scale-95"
                  style={{ color: 'var(--accent-peach)' }}
                >
                  Утренний приветик
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
