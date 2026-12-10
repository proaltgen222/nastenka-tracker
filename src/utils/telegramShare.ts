import type { TrackerData } from '../types/tracker';
import {
  formatReadableDate,
  getCycleStatusForDate,
  getDayCalories,
  getLocalDateStr,
  getRollingAverageCalories,
  getWeekBikeCount,
  getWeeklyWeightSummary,
} from './dateAndStats';

const MOOD_LABELS: Record<string, string> = {
  calm: 'спокойно',
  happy: 'радостно',
  tired: 'устала',
  anxious: 'тревожно',
};

export function buildTelegramDaySummary(data: TrackerData, dateStr: string): string {
  const log = data.dailyLogs[dateStr];
  const dayMeals = data.foodEntries.filter((f) => f.date === dateStr);
  const { calories, protein, fat, carbs } = getDayCalories(data.foodEntries, dateStr, log);
  const { avg: avgCal7d } = getRollingAverageCalories(
    data.foodEntries,
    dateStr,
    7,
    data.dailyLogs,
  );
  const weightSummary = getWeeklyWeightSummary(data.dailyLogs, dateStr);
  const weekWorkouts = getWeekBikeCount(data.bikeWorkouts, dateStr);
  const dayWorkouts = data.bikeWorkouts.filter((b) => b.date === dateStr);
  const dayMeasurements = data.measurements.filter((m) => m.date === dateStr);
  const dayBia = data.biaEntries.filter((b) => b.date === dateStr);
  const cycleStatus = getCycleStatusForDate(dateStr, log, data.settings.cycle);

  const lines: string[] = [
    `🌷 Дневник настеньки · ${formatReadableDate(dateStr)} (${dateStr})`,
    '',
  ];

  // Weight
  const weightParts: string[] = [];
  if (weightSummary.currentAvg !== null) {
    weightParts.push(`ср. 7 дн: ${weightSummary.currentAvg.toFixed(1)} кг`);
  }
  if (log?.weight !== undefined) {
    weightParts.push(`утром: ${log.weight.toFixed(1)} кг`);
  }
  if (weightParts.length > 0) {
    lines.push(`⚖️ Вес: ${weightParts.join(' · ')}`);
  }

  // Calories, Macros & Meals
  const calMin =
    data.settings.calorieGoalMin && data.settings.calorieGoalMin < data.settings.calorieGoal
      ? data.settings.calorieGoalMin
      : Math.max(1000, data.settings.calorieGoal - 150);
  const calLine = log?.tastyDay
    ? `🍽 Еда: ${calories} ккал (Вкусный день)`
    : `🍽 Еда: ${calories} / ${calMin}–${data.settings.calorieGoal} ккал`;
  const macrosStr =
    protein > 0 || fat > 0 || carbs > 0 ? ` · Б ${protein} / Ж ${fat} / У ${carbs}` : '';
  lines.push(
    calLine + macrosStr + (avgCal7d !== null ? ` (ср. 7 дн: ${avgCal7d})` : ''),
  );
  if (dayMeals.length > 0) {
    for (const m of dayMeals) {
      lines.push(`   • ${m.name} — ${m.calories} ккал`);
    }
  }

  // Water, Steps & Workouts
  if (log?.waterMl !== undefined) {
    lines.push(`💧 Вода: ${log.waterMl} / ${data.settings.waterGoalMl} мл`);
  }
  if (log?.steps !== undefined) {
    lines.push(
      `👟 Шаги: ${log.steps.toLocaleString('ru-RU')} / ${data.settings.stepGoal.toLocaleString('ru-RU')}`,
    );
  }
  lines.push(
    `🏋️ Тренировки (неделя): ${weekWorkouts} / ${data.settings.bikeWorkoutsGoal}` +
      (dayWorkouts.length > 0
        ? ` (сегодня: ${dayWorkouts
            .map((b) => `${b.type || 'Велотренажёр'} ${b.durationMin} мин`)
            .join(', ')})`
        : ''),
  );

  // Wellness & Cycle
  const wellness: string[] = [];
  if (log?.sleepHours !== undefined) wellness.push(`сон ${log.sleepHours} ч`);
  if (log?.energy !== undefined) wellness.push(`энергия ${log.energy}/5`);
  if (log?.mood) wellness.push(`настроение: ${MOOD_LABELS[log.mood] ?? log.mood}`);
  if (log?.craving === 'sweet') wellness.push('тянет на сладкое');
  if (log?.craving === 'hungry') wellness.push('сильный голод');
  if (cycleStatus.label) wellness.push(cycleStatus.label);
  if (wellness.length > 0) {
    lines.push(`🌙 Самочувствие: ${wellness.join(' · ')}`);
  }

  // Measurements & BIA
  for (const m of dayMeasurements) {
    const parts = [
      m.waistCm !== undefined ? `талия ${m.waistCm} см` : null,
      m.hipsCm !== undefined ? `бёдра ${m.hipsCm} см` : null,
    ].filter(Boolean);
    if (parts.length > 0) lines.push(`📏 Замеры: ${parts.join(', ')}`);
  }

  for (const b of dayBia) {
    const parts = [
      b.bodyFatPct !== undefined ? `жир ${b.bodyFatPct}%` : null,
      b.skeletalMuscleKg !== undefined ? `мышцы ${b.skeletalMuscleKg} кг` : null,
      b.waterPct !== undefined ? `вода ${b.waterPct}%` : null,
    ].filter(Boolean);
    if (parts.length > 0) lines.push(`⌚ BIA: ${parts.join(', ')}`);
  }

  return lines.join('\n');
}

export async function sendSummaryToTelegram(
  data: TrackerData,
  dateStr: string,
): Promise<{ ok: boolean; error?: string }> {
  const cfg = data.settings.telegramShare;
  if (!cfg?.enabled) {
    return { ok: false, error: 'Отправка выключена' };
  }
  const token = cfg.botToken.trim();
  const chatId = cfg.chatId.trim();
  if (!token || !chatId) {
    return { ok: false, error: 'Не указаны Bot Token или Chat ID' };
  }

  const text = buildTelegramDaySummary(data, dateStr);
  const url = `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`;

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_notification: true,
      }),
    });

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '');
      return { ok: false, error: `Telegram ${resp.status}: ${errBody.slice(0, 120)}` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Ошибка сети при отправке в Telegram' };
  }
}

export async function sendBackupJsonToTelegram(
  data: TrackerData,
): Promise<{ ok: boolean; error?: string }> {
  const cfg = data.settings.telegramShare;
  const token = cfg?.botToken.trim() ?? '';
  const chatId = cfg?.chatId.trim() ?? '';
  if (!token || !chatId) {
    return { ok: false, error: 'Не указаны Bot Token или Chat ID' };
  }

  const today = getLocalDateStr();
  const jsonPayload = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonPayload], { type: 'application/json' });
  const form = new FormData();
  form.append('chat_id', chatId);
  form.append('document', blob, `nastenka-backup-${today}.json`);
  form.append('caption', `💾 Резервная копия дневника (${today})`);
  form.append('disable_notification', 'true');

  const url = `https://api.telegram.org/bot${encodeURIComponent(token)}/sendDocument`;
  try {
    const resp = await fetch(url, { method: 'POST', body: form });
    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '');
      return { ok: false, error: `Telegram ${resp.status}: ${errBody.slice(0, 120)}` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Ошибка сети при отправке файла в Telegram' };
  }
}
