import type { PersonalizationSettings } from '../types/tracker';

export const DEFAULT_HER_NAMES = [
  'настюшка',
  'настенька',
  'настя',
  'ляля',
  'кошечка',
  'зайка',
  'сладенькая',
];

export const DEFAULT_HIS_NAMES = [
  'ванечка',
  'ваня',
  'ванючка',
  'дурак',
  'пупуня',
  'каблук',
  'каблучок',
  'пёсик',
  'котик',
];

export const DEFAULT_LOVE_NOTES = [
  'помни, пожалуйста: одна цифра на весах утром вообще ничего не решает. организм живой, в нём гуляет водичка, и это абсолютно нормально.',
  'ты уже большая умничка, что бережно заботишься о себе без голодовок. я очень тобой горжусь.',
  'даже если день сегодня выдался вкусным и сытным — это просто уютная часть жизни, а не «срыв». баланс считается за неделю, а не за час.',
  'мне хочется, чтобы тебе было тепло, спокойно и вкусно, а не холодно и грустно. береги себя, моя хорошая.',
  'посмотри, как ты стараешься: шаги, велик, сон — это всё про любовь к себе. ты самая лучшая.',
  'если вдруг накрывает тревога из-за цифр — просто закрой приложение, обними подушку и знай, что ты для меня самая красивая и любимая.',
  'главное — как ты себя чувствуешь и как улыбаешься, а не случайный плюс от солёного ужина или цикла.',
  'не сравнивай себя ни с кем, пожалуйста. твой путь — твой, спокойный и бережный, и я всегда рядом на твоей стороне.',
];

export const DEFAULT_PERSONALIZATION: PersonalizationSettings = {
  herNames: DEFAULT_HER_NAMES,
  hisNames: DEFAULT_HIS_NAMES,
  customNotes: DEFAULT_LOVE_NOTES,
};

export function pickBySeed<T>(items: T[], seed: number): T {
  const safeIndex = Math.abs(seed) % items.length;
  return items[safeIndex];
}

export function getDaySeed(dateStr: string): number {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function getGreetingForMoment(
  herNames: string[],
  dateStr: string,
  hour: number,
): string {
  const names = herNames.length > 0 ? herNames : DEFAULT_HER_NAMES;
  const name = pickBySeed(names, getDaySeed(dateStr) + Math.floor(hour / 6)).toLowerCase();

  if (hour >= 5 && hour < 12) {
    return `доброе утро, ${name}`;
  }
  if (hour >= 12 && hour < 17) {
    return `уютного дня, ${name}`;
  }
  if (hour >= 17 && hour < 23) {
    return `тёплого вечера, ${name}`;
  }
  return `мягкой ночи, ${name}`;
}

export function formatHisSignature(hisNames: string[], seed: number): string {
  const names = hisNames.length > 0 ? hisNames : DEFAULT_HIS_NAMES;
  const picked = pickBySeed(names, seed).toLowerCase();
  return `твой ${picked} 🩷`;
}
