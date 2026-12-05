import {
  Activity,
  BarChart3,
  Heart,
  Home,
  Settings,
  Utensils,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ActivityTab } from './components/ActivityTab';
import { BodyAndChartsTab } from './components/BodyAndChartsTab';
import { DashboardTab } from './components/DashboardTab';
import { DateNavigator } from './components/DateNavigator';
import { FoodTab } from './components/FoodTab';
import { LoveNoteModal } from './components/LoveNoteModal';
import { SettingsTab } from './components/SettingsTab';
import {
  createDemoTrackerData,
  createEmptyTrackerData,
} from './data/demoData';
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
import { loadTrackerData, saveTrackerData } from './utils/storage';

const TABS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'today', label: 'Сегодня', icon: Home },
  { id: 'food', label: 'Еда', icon: Utensils },
  { id: 'activity', label: 'Активность', icon: Activity },
  { id: 'body', label: 'Тело', icon: BarChart3 },
  { id: 'settings', label: 'Настройки', icon: Settings },
];

export function App() {
  const [data, setData] = useState<TrackerData>(() => loadTrackerData());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateStr());
  const [loveModalOpen, setLoveModalOpen] = useState(false);

  useEffect(() => {
    saveTrackerData(data);
  }, [data]);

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
    setData((prev) => {
      const fresh = createEmptyTrackerData();
      return {
        ...fresh,
        settings: prev.settings,
      };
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
                {data.isDemo ? 'демо-режим · можно очистить в настройках' : 'бережный баланс каждый день'}
              </p>
            </div>
          </div>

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
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-4 pb-28">
        {showDateNavigator && (
          <div className="mb-4">
            <DateNavigator
              selectedDate={selectedDate}
              onChangeDate={setSelectedDate}
            />
          </div>
        )}

        {activeTab === 'today' && (
          <DashboardTab
            key={selectedDate}
            data={data}
            selectedDate={selectedDate}
            onUpdateDailyLog={updateDailyLog}
            onNavigateTab={setActiveTab}
            onOpenLoveNote={() => setLoveModalOpen(true)}
          />
        )}

        {activeTab === 'food' && (
          <FoodTab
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
        )}

        {activeTab === 'activity' && (
          <ActivityTab
            data={data}
            selectedDate={selectedDate}
            onUpdateDailyLog={updateDailyLog}
            onAddBikeWorkout={addBikeWorkout}
            onDeleteBikeWorkout={deleteBikeWorkout}
          />
        )}

        {activeTab === 'body' && (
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
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            data={data}
            onUpdateSettings={updateSettings}
            onImportData={setData}
            onImportFoodEntries={importFoodEntries}
            onLoadDemo={loadDemo}
            onClearAll={clearAllData}
          />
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
    </div>
  );
}

export default App;
