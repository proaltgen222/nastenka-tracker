import type { TabId } from '../types/tracker';

export interface TourStepDef {
  tab: TabId;
  selector: string;
  title: string;
  description: string;
}

export const TOUR_STEPS: TourStepDef[] = [
  {
    tab: 'today',
    selector: '[data-tour="tour-weight"]',
    title: 'Утренний вес и среднее',
    description:
      'Нажми на эту карточку, чтобы ввести утренний вес. Сама цифра дня спрячется, и на главной останется только спокойное среднее за 7 дней.',
  },
  {
    tab: 'today',
    selector: '[data-tour="tour-checkin"]',
    title: 'Сон, настроение и цикл',
    description:
      'Здесь за пару секунд отмечаются часы сна, энергия, настроение и день цикла. Можно сворачивать и раскрывать по тапу.',
  },
  {
    tab: 'food',
    selector: '[data-tour="tour-food-add"]',
    title: 'Как добавлять еду',
    description:
      'Выбирай удобный способ: записать самой (с быстрыми кнопками «+ масло»), отсканировать штрихкод камерой или перенести итог из FatSecret.',
  },
  {
    tab: 'activity',
    selector: '[data-tour="tour-activity"]',
    title: 'Шаги и велотренажёр',
    description:
      'Переключай наверху между шагами и встроенным таймером велотренажёра на 30 или 40 минут — он считает точно даже при заблокированном экране.',
  },
  {
    tab: 'today',
    selector: '[data-tour="tour-header-actions"]',
    title: 'Утренний приветик и записки',
    description:
      'Солнышко открывает ежедневное утреннее пожелание, а сердечко «записка» — тёплые слова от меня в любой момент 🩷',
  },
];
