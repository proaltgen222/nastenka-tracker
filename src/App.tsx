import {
  Activity,
  BarChart3,
  Heart,
  Home,
  Settings,
  Sun,
  Utensils,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ActivityTab } from './components/ActivityTab';
import { BodyAndChartsTab } from './components/BodyAndChartsTab';
import { DailyMorningModal } from './components/DailyMorningModal';
import { DashboardTab } from './components/DashboardTab';
import { DateNavigator } from './components/DateNavigator';
import { FoodTab } from './components/FoodTab';
import { GuidedTourOverlay } from './components/GuidedTourOverlay';
import { LoveNoteModal } from './components/LoveNoteModal';
import { SettingsTab } from './components/SettingsTab';
import { WelcomeTutorialModal } from './components/WelcomeTutorialModal';
import {
  createDemoTrackerData,
  createEmptyTrackerData,
} from './data/demoData';
import { getMskDateAndHour } from './data/personalMessages';
import { TOUR_STEPS } from './data/tourSteps';
import type {
  BiaEntry,
  BikeWorkout,
  DailyLog,
  FoodEntry,
  FoodTemplate,
  MeasurementEntry,
  TabId,
  TrackerData,
  TrackerSettings,
} from './types/tracker';
import { getLocalDateStr } from './utils/dateAndStats';
import {
  hasMeaningfulData,
  requestPersistentStorage,
} from './utils/backupDb';
import { applyHealthSyncFromSearch } from './utils/healthSync';
import {
  clearAllStoredBackups,
  loadFallbackLocalBackup,
  loadLatestBackupFromIndexedDb,
  loadTrackerData,
  saveTrackerData,
} from './utils/storage';
import {
  buildTelegramDaySummary,
  sendBackupJsonToTelegram,
  sendSummaryToTelegram,
} from './utils/telegramShare';

const TABS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'today', label: 'Сегодня', icon: Home },
  { id: 'food', label: 'Еда', icon: Utensils },
  { id: 'activity', label: 'Активность', icon: Activity },
  { id: 'body', label: 'Тело', icon: BarChart3 },
  { id: 'settings', label: 'Настройки', icon: Settings },
];

const TUTORIAL_KEY = 'carely_tutorial_seen_v1';
const MORNING_KEY = 'carely_last_morning_msk_v1';
const TOUR_KEY = 'carely_tour_seen_v1';

function getInitialAppState(): { data: TrackerData; syncNotice: string | null } {
  let baseData = loadTrackerData();
  let restoredNotice: string | null = null;

  if (!hasMeaningfulData(baseData) && !baseData.isDemo) {
    const fallback = loadFallbackLocalBackup();
    if (fallback) {
      baseData = fallback;
      saveTrackerData(fallback);
      restoredNotice = 'Данные автоматически восстановлены из резервной копии 🩷';
    }
  }

  if (typeof window !== 'undefined' && window.location.search) {
    const syncRes = applyHealthSyncFromSearch(baseData, window.location.search);
    if (syncRes) {
      saveTrackerData(syncRes.nextData);
      return {
        data: syncRes.nextData,
        syncNotice: `Синхронизация с iPhone (${syncRes.targetDate}): ${syncRes.updatedItems.join(', ')}`,
      };
    }
  }
  return { data: baseData, syncNotice: restoredNotice };
}

export function App() {
  const [initialState] = useState(getInitialAppState);
  const [data, setData] = useState<TrackerData>(initialState.data);
  const [syncNotice, setSyncNotice] = useState<string | null>(initialState.syncNotice);
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [activitySubTab, setActivitySubTab] = useState<'steps' | 'bike'>('steps');
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateStr());
  const [loveModalOpen, setLoveModalOpen] = useState(false);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const lastSentSummaryRef = useRef<string | null>(null);

  useEffect(() => {
    if (syncNotice && typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [syncNotice]);

  const [mskInfo, setMskInfo] = useState(() => getMskDateAndHour());
  const [tutorialOpen, setTutorialOpen] = useState(() => {
    try {
      return localStorage.getItem(TUTORIAL_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [morningOpen, setMorningOpen] = useState(() => {
    try {
      const seenTutorial = localStorage.getItem(TUTORIAL_KEY) === '1';
      if (!seenTutorial) return false;
      const { mskDate, mskHour } = getMskDateAndHour();
      const lastMorning = localStorage.getItem(MORNING_KEY);
      return mskHour >= 6 && lastMorning !== mskDate;
    } catch {
      return false;
    }
  });

  // Re-check 06:00 MSK greeting when returning to the PWA tab on iPhone
  useEffect(() => {
    const checkMorningOnReturn = () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const seenTutorial = localStorage.getItem(TUTORIAL_KEY) === '1';
        if (!seenTutorial) return;
        const nextMsk = getMskDateAndHour();
        setMskInfo(nextMsk);
        const lastMorning = localStorage.getItem(MORNING_KEY);
        if (nextMsk.mskHour >= 6 && lastMorning !== nextMsk.mskDate) {
          setMorningOpen(true);
        }
      } catch {
        // ignore storage errors
      }
    };
    document.addEventListener('visibilitychange', checkMorningOnReturn);
    return () => document.removeEventListener('visibilitychange', checkMorningOnReturn);
  }, []);

  const markTutorialSeen = () => {
    try {
      const isFirstTime = localStorage.getItem(TUTORIAL_KEY) !== '1';
      localStorage.setItem(TUTORIAL_KEY, '1');
      if (isFirstTime) {
        const currentMsk = getMskDateAndHour();
        if (currentMsk.mskHour >= 6) {
          localStorage.setItem(MORNING_KEY, currentMsk.mskDate);
        }
      }
    } catch {
      // ignore storage errors
    }
  };

  const startGuidedTour = () => {
    setTutorialOpen(false);
    markTutorialSeen();
    setTourStep(0);
    setActiveTab(TOUR_STEPS[0].tab);
  };

  const handleSkipTutorialAndTour = () => {
    setTutorialOpen(false);
    markTutorialSeen();
    try {
      localStorage.setItem(TOUR_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleChangeTourStep = (nextIdx: number) => {
    setTourStep(nextIdx);
    const target = TOUR_STEPS[nextIdx];
    if (target) {
      setActiveTab(target.tab);
    }
  };

  const handleCloseTour = () => {
    setTourStep(null);
    try {
      localStorage.setItem(TOUR_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleNavigateTab = (tab: TabId, nextActivitySubTab?: 'steps' | 'bike') => {
    if (nextActivitySubTab) {
      setActivitySubTab(nextActivitySubTab);
    }
    setActiveTab(tab);
  };

  const handleCloseMorning = () => {
    setMorningOpen(false);
    try {
      localStorage.setItem(MORNING_KEY, mskInfo.mskDate);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    saveTrackerData(data);
  }, [data]);

  // Request persistent storage & auto-restore from IndexedDB if localStorage was wiped
  useEffect(() => {
    let cancelled = false;
    void requestPersistentStorage();

    if (!hasMeaningfulData(data) && !data.isDemo) {
      (async () => {
        const restored = await loadLatestBackupFromIndexedDb();
        if (!cancelled && restored && hasMeaningfulData(restored)) {
          setData(restored);
          setSyncNotice('Данные автоматически восстановлены из резервной копии 🩷');
        }
      })();
    }

    return () => {
      cancelled = true;
    };
    // Only run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced auto-send to Telegram (summary & daily JSON backup are independent)
  useEffect(() => {
    const tg = data.settings.telegramShare;
    if (!tg || data.isDemo) return;
    if (!tg.botToken.trim() || !tg.chatId.trim()) return;

    const canSendSummary = Boolean(tg.enabled && tg.autoSendOnSave);
    const today = getLocalDateStr();
    const shouldDailyBackup =
      Boolean(tg.dailyJsonBackup) &&
      hasMeaningfulData(data) &&
      tg.lastJsonBackupDate !== today;

    if (!canSendSummary && !shouldDailyBackup) return;

    const summaryText = buildTelegramDaySummary(data, selectedDate);
    if (lastSentSummaryRef.current === null) {
      lastSentSummaryRef.current = summaryText;
      if (!shouldDailyBackup) return;
    }

    const summaryChanged = canSendSummary && lastSentSummaryRef.current !== summaryText;
    if (!summaryChanged && !shouldDailyBackup) return;

    const timerId = window.setTimeout(async () => {
      if (summaryChanged) {
        const res = await sendSummaryToTelegram(data, selectedDate);
        if (res.ok) {
          lastSentSummaryRef.current = summaryText;
        }
      }
      if (shouldDailyBackup) {
        const backupRes = await sendBackupJsonToTelegram(data);
        if (backupRes.ok) {
          setData((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              telegramShare: {
                ...prev.settings.telegramShare,
                lastJsonBackupDate: today,
              },
            },
          }));
        }
      }
    }, 4000);

    return () => window.clearTimeout(timerId);
  }, [data, selectedDate]);

  // Apply theme class & Safari status bar theme-color dynamically
  useEffect(() => {
    const root = document.documentElement;
    const isLight = data.settings.theme === 'light';
    root.classList.toggle('theme-light', isLight);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isLight ? '#faf6f4' : '#15131b');
    }
  }, [data.settings.theme]);

  const updateDailyLog = (date: string, patch: Partial<DailyLog>) => {
    setData((prev) => {
      const current = prev.dailyLogs[date] ?? { date };
      return {
        ...prev,
        isDemo: false,
        dailyLogs: {
          ...prev.dailyLogs,
          [date]: {
            ...current,
            ...patch,
            date,
          },
        },
      };
    });
  };

  const addFoodEntry = (entry: FoodEntry) => {
    setData((prev) => ({
      ...prev,
      isDemo: false,
      foodEntries: [...prev.foodEntries, entry],
    }));
  };

  const importFoodEntries = (entries: FoodEntry[]) => {
    if (entries.length === 0) return;
    setData((prev) => ({
      ...prev,
      isDemo: false,
      foodEntries: [...prev.foodEntries, ...entries],
    }));
  };

  const updateFoodEntry = (entry: FoodEntry) => {
    setData((prev) => ({
      ...prev,
      isDemo: false,
      foodEntries: prev.foodEntries.map((item) =>
        item.id === entry.id ? entry : item,
      ),
    }));
  };

  const deleteFoodEntry = (id: string) => {
    setData((prev) => ({
      ...prev,
      foodEntries: prev.foodEntries.filter((item) => item.id !== id),
    }));
  };

  const addFoodTemplate = (tpl: FoodTemplate) => {
    setData((prev) => ({
      ...prev,
      foodTemplates: [...prev.foodTemplates, tpl],
    }));
  };

  const deleteFoodTemplate = (id: string) => {
    setData((prev) => ({
      ...prev,
      foodTemplates: prev.foodTemplates.filter((t) => t.id !== id),
    }));
  };

  const addBikeWorkout = (workout: BikeWorkout) => {
    setData((prev) => ({
      ...prev,
      isDemo: false,
      bikeWorkouts: [...prev.bikeWorkouts, workout],
    }));
  };

  const deleteBikeWorkout = (id: string) => {
    setData((prev) => ({
      ...prev,
      bikeWorkouts: prev.bikeWorkouts.filter((w) => w.id !== id),
    }));
  };

  const addMeasurement = (m: MeasurementEntry) => {
    setData((prev) => ({
      ...prev,
      isDemo: false,
      measurements: [...prev.measurements, m],
    }));
  };

  const deleteMeasurement = (id: string) => {
    setData((prev) => ({
      ...prev,
      measurements: prev.measurements.filter((m) => m.id !== id),
    }));
  };

  const addBia = (b: BiaEntry) => {
    setData((prev) => ({
      ...prev,
      isDemo: false,
      biaEntries: [...prev.biaEntries, b],
    }));
  };

  const deleteBia = (id: string) => {
    setData((prev) => ({
      ...prev,
      biaEntries: prev.biaEntries.filter((b) => b.id !== id),
    }));
  };

  const updateSettings = (patch: Partial<TrackerSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  };

  const loadDemo = () => {
    setData((prev) => createDemoTrackerData(prev.settings));
  };

  const clearAllData = () => {
    void clearAllStoredBackups();
    setData((prev) => {
      const fresh = createEmptyTrackerData();
      const next = {
        ...fresh,
        settings: prev.settings,
      };
      saveTrackerData(next, true);
      return next;
    });
  };

  const showDateNavigator =
    activeTab === 'today' || activeTab === 'food' || activeTab === 'activity';

  return (
    <div className="flex min-h-[100dvh] flex-col">
      {/* Sticky Header */}
      <header
        className="safe-top sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'var(--nav-bg)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--accent-peach-soft)',
                color: 'var(--accent-peach)',
              }}
            >
              <Heart className="h-4 w-4 fill-current" />
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-tight" style={{ color: 'var(--text-primary)' }}>
                для настеньки
              </h1>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {data.isDemo
                  ? 'демо-режим · можно очистить в настройках'
                  : data.settings.telegramShare.botToken.trim() &&
                      data.settings.telegramShare.chatId.trim() &&
                      data.settings.telegramShare.enabled &&
                      data.settings.telegramShare.dailyJsonBackup
                    ? 'отправка и автобэкап в Telegram'
                    : data.settings.telegramShare.botToken.trim() &&
                        data.settings.telegramShare.chatId.trim() &&
                        data.settings.telegramShare.enabled
                      ? 'отправка в Telegram включена'
                      : data.settings.telegramShare.botToken.trim() &&
                          data.settings.telegramShare.chatId.trim() &&
                          data.settings.telegramShare.dailyJsonBackup
                        ? 'автобэкап в Telegram включён'
                        : 'бережный баланс каждый день'}
              </p>
            </div>
          </div>

          <div data-tour="tour-header-actions" className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMskInfo(getMskDateAndHour());
                setMorningOpen(true);
              }}
              aria-label="Открыть утреннее приветствие"
              className="flex h-8 w-8 items-center justify-center rounded-full transition active:scale-95"
              style={{
                backgroundColor: 'var(--accent-lavender-soft)',
                color: 'var(--accent-lavender)',
              }}
            >
              <Sun className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setLoveModalOpen(true)}
              aria-label="Открыть тёплую записку"
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition active:scale-95"
              style={{
                backgroundColor: 'var(--accent-peach-soft)',
                color: 'var(--accent-peach)',
              }}
            >
              <Heart className="h-3.5 w-3.5 fill-current" />
              <span>записка</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-4 pb-28">
        {syncNotice && (
          <div
            className="animate-tab-enter app-card mb-3 flex items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--accent-mint-soft)',
              color: 'var(--accent-mint)',
            }}
          >
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="shrink-0 font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {showDateNavigator && (
          <div className="mb-4">
            <DateNavigator
              selectedDate={selectedDate}
              onChangeDate={setSelectedDate}
            />
          </div>
        )}

        {activeTab === 'today' && (
          <div key={`tab-today-${selectedDate}`} className="animate-tab-enter">
            <DashboardTab
              key={selectedDate}
              data={data}
              selectedDate={selectedDate}
              onUpdateDailyLog={updateDailyLog}
              onSetPeriodStart={(dateStr) =>
                updateSettings({
                  cycle: {
                    ...data.settings.cycle,
                    lastPeriodStart: dateStr,
                  },
                })
              }
              onNavigateTab={handleNavigateTab}
              onOpenLoveNote={() => setLoveModalOpen(true)}
              forceExpandCheckin={tourStep === 1}
            />
          </div>
        )}

        {activeTab === 'food' && (
          <div key={`tab-food-${selectedDate}`} className="animate-tab-enter">
            <FoodTab
              key={selectedDate}
              data={data}
              selectedDate={selectedDate}
              onAddFood={addFoodEntry}
              onUpdateFood={updateFoodEntry}
              onDeleteFood={deleteFoodEntry}
              onAddTemplate={addFoodTemplate}
              onDeleteTemplate={deleteFoodTemplate}
              onUpdateDailyLog={updateDailyLog}
              onImportFoodEntries={importFoodEntries}
            />
          </div>
        )}

        {activeTab === 'activity' && (
          <div key={`tab-activity-${selectedDate}-${activitySubTab}`} className="animate-tab-enter">
            <ActivityTab
              key={activitySubTab}
              data={data}
              selectedDate={selectedDate}
              initialSubTab={activitySubTab}
              onUpdateDailyLog={updateDailyLog}
              onAddBikeWorkout={addBikeWorkout}
              onDeleteBikeWorkout={deleteBikeWorkout}
            />
          </div>
        )}

        {activeTab === 'body' && (
          <div key={`tab-body-${selectedDate}`} className="animate-tab-enter">
            <BodyAndChartsTab
              key={selectedDate}
              data={data}
              selectedDate={selectedDate}
              onUpdateDailyLog={updateDailyLog}
              onAddMeasurement={addMeasurement}
              onDeleteMeasurement={deleteMeasurement}
              onAddBia={addBia}
              onDeleteBia={deleteBia}
              onLoadDemo={loadDemo}
            />
          </div>
        )}

        {activeTab === 'settings' && (
          <div key="tab-settings" className="animate-tab-enter">
            <SettingsTab
              data={data}
              onUpdateSettings={updateSettings}
              onImportData={setData}
              onImportFoodEntries={importFoodEntries}
              onLoadDemo={loadDemo}
              onClearAll={clearAllData}
              onOpenTutorial={() => setTutorialOpen(true)}
              onOpenMorningGreeting={() => {
                setMskInfo(getMskDateAndHour());
                setMorningOpen(true);
              }}
              onStartTour={startGuidedTour}
            />
          </div>
        )}
      </main>

      {/* Bottom Mobile-First Navigation */}
      <nav
        className="safe-bottom-nav fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-md"
        style={{
          backgroundColor: 'var(--nav-bg)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mx-auto grid max-w-2xl grid-cols-5 px-2 pt-1.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl py-1.5 transition active:scale-95"
                style={{
                  color: isActive ? 'var(--accent-lavender)' : 'var(--text-muted)',
                }}
              >
                <div
                  className="flex h-7 w-11 items-center justify-center rounded-full transition-colors"
                  style={{
                    backgroundColor: isActive
                      ? 'var(--accent-lavender-soft)'
                      : 'transparent',
                  }}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-[10px] font-medium">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <LoveNoteModal
        isOpen={loveModalOpen}
        onClose={() => setLoveModalOpen(false)}
        personalization={data.settings.personalization}
      />

      <WelcomeTutorialModal
        key={tutorialOpen ? 'tut-open' : 'tut-closed'}
        isOpen={tutorialOpen}
        onStartTour={startGuidedTour}
        onSkipAll={handleSkipTutorialAndTour}
        personalization={data.settings.personalization}
      />

      <GuidedTourOverlay
        stepIndex={tourStep}
        onChangeStep={handleChangeTourStep}
        onClose={handleCloseTour}
      />

      <DailyMorningModal
        key={mskInfo.mskDate}
        isOpen={morningOpen && !tutorialOpen}
        mskDate={mskInfo.mskDate}
        onClose={handleCloseMorning}
        personalization={data.settings.personalization}
      />
    </div>
  );
}

export default App;
