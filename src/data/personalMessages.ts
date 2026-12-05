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

export interface MorningRitualItem {
  greetingPrefix: string;
  sweetWords: string;
  actionTitle: string;
  actionHint: string;
  buttonLabel: string;
  hugReply: string;
}

export const MORNING_RITUALS: MorningRitualItem[] = [
  {
    greetingPrefix: 'доброе утро',
    sweetWords:
      'новый день начался! пусть он будет лёгким, тёплым и спокойным, а любые цифры будут просто подсказками, а не поводом переживать.',
    actionTitle: 'маленькое дело утра',
    actionHint: 'выпей стакан тёплой водички и сладко потянись, как сонная кошечка',
    buttonLabel: 'потянулась и обняла 🩷',
    hugReply: 'умничка! отправляю тебе самое крепкое утреннее обнимашко',
  },
  {
    greetingPrefix: 'проснулась',
    sweetWords:
      'ты вчера точно старалась, а сегодня можно просто двигаться в своём уютном темпе. я всегда на твоей стороне и очень тебя люблю.',
    actionTitle: 'добрая минутка для себя',
    actionHint: 'улыбнись себе в зеркало и скажи про себя что-нибудь очень ласковое',
    buttonLabel: 'улыбнулась себе ✨',
    hugReply: 'моя сладкая! улыбка тебе идёт больше всего на свете',
  },
  {
    greetingPrefix: 'с новым днём',
    sweetWords:
      'надеюсь, тебе сегодня было тепло под одеялом. не забывай вкусно кушать, беречь силы и не ругать себя ни за какие мелочи.',
    actionTitle: 'мини-настройка утра',
    actionHint: 'сделай три глубоких спокойных вдоха и выдоха, отпуская всю спешку',
    buttonLabel: 'подышала спокойно 🌿',
    hugReply: 'вот так, совсем другое дело. пусть весь день будет таким же ровным',
  },
  {
    greetingPrefix: 'привет, солнышко',
    sweetWords:
      'если сегодня по плану весы — помни, что мы смотрим только на среднее за неделю, а один утренний скачок от водички вообще не в счёт.',
    actionTitle: 'план на приятность',
    actionHint: 'придумай одну маленькую радость на сегодня: вкусный чай, плейлист или тёплую ванну',
    buttonLabel: 'выбрала радость дня 🍵',
    hugReply: 'обязательно порадуй себя сегодня! ты этого заслуживаешь каждый день',
  },
  {
    greetingPrefix: 'уютного утра',
    sweetWords:
      'хочется, чтобы ты чувствовала себя бодрой и согретой. пусть сегодня получится погулять или немного покрутить педали в удовольствие.',
    actionTitle: 'тепло с самого утра',
    actionHint: 'надень сегодня что-нибудь самое мягкое и удобное, в чём тебе максимально комфортно',
    buttonLabel: 'оделась уютно 🧶',
    hugReply: 'так уютно! посылаю тебе виртуальный плед и поцелуй в щёчку',
  },
  {
    greetingPrefix: 'с добрым утром',
    sweetWords:
      'ты невероятно красивая, нежная и сильная. даже если вчера был «вкусный день» — это абсолютно нормально и полезно для души.',
    actionTitle: 'секретное задание',
    actionHint: 'положи ладошку на плечо, обними себя и вспомни, что ты у себя самая любимая',
    buttonLabel: 'обняла себя и тебя 🫂',
    hugReply: 'обнял в ответ ещё сильнее! хорошего и доброго дня тебе',
  },
  {
    greetingPrefix: 'доброго утречка',
    sweetWords:
      'каждый твой спокойный шаг, хороший сон и забота о себе важнее любых быстрых цифр. я рядышком и очень горжусь тобой.',
    actionTitle: 'маленький глоток бодрости',
    actionHint: 'сделай любимый утренний напиток и посмотри пару минут в окно, никуда не торопясь',
    buttonLabel: 'начинаю день с заботой ☀️',
    hugReply: 'люблю тебя! пускай сегодняшний день принесёт только приятные новости',
  },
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

export function getMskDateAndHour(now: Date = new Date()): {
  mskDate: string;
  mskHour: number;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Moscow',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const map: Record<string, string> = {};
    for (const p of parts) {
      map[p.type] = p.value;
    }
    const hourNum = Number(map.hour) % 24;
    return {
      mskDate: `${map.year}-${map.month}-${map.day}`,
      mskHour: Number.isFinite(hourNum) ? hourNum : now.getUTCHours(),
    };
  } catch {
    // Fallback UTC+3
    const mskMs = now.getTime() + 3 * 3600 * 1000;
    const d = new Date(mskMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return { mskDate: `${y}-${m}-${day}`, mskHour: d.getUTCHours() };
  }
}
