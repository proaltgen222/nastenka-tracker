import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Heart,
  Home,
  ScanBarcode,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  DEFAULT_HER_NAMES,
  DEFAULT_HIS_NAMES,
  formatHisSignature,
  pickBySeed,
} from '../data/personalMessages';
import type { PersonalizationSettings } from '../types/tracker';

interface WelcomeTutorialModalProps {
  isOpen: boolean;
  onFinish: () => void;
  personalization: PersonalizationSettings;
}

export function WelcomeTutorialModal({
  isOpen,
  onFinish,
  personalization,
}: WelcomeTutorialModalProps) {
  const [step, setStep] = useState(0);

  if (!isOpen) return null;

  const herName = pickBySeed(
    personalization.herNames.length > 0 ? personalization.herNames : DEFAULT_HER_NAMES,
    1,
  );
  const signature = formatHisSignature(
    personalization.hisNames.length > 0 ? personalization.hisNames : DEFAULT_HIS_NAMES,
    0,
  );

  const slides = [
    {
      icon: Heart,
      color: 'var(--accent-peach)',
      softBg: 'var(--accent-peach-soft)',
      badge: 'добро пожаловать',
      title: `привет, ${herName}! 🩷`,
      body: 'я собрал это уютное место специально для тебя. здесь нет строгих красных предупреждений и стыда за еду — только спокойная забота о себе, сне и самочувствии.',
      tip: `с любовью, ${signature}`,
    },
    {
      icon: Home,
      color: 'var(--accent-lavender)',
      softBg: 'var(--accent-lavender-soft)',
      badge: 'вкладка «сегодня»',
      title: 'главный экран без тревоги',
      body: 'на главной крупно показывается только средний вес за 7 дней — чтобы утренние скачки от водички не портили настроение. тут же за пару тапов отмечаются шаги, сон, энергия и «день цикла».',
      tip: 'если хочется видеть и сегодняшнюю цифру веса — это можно включить в Настройках.',
    },
    {
      icon: ScanBarcode,
      color: 'var(--accent-mint)',
      softBg: 'var(--accent-mint-soft)',
      badge: 'вкладка «еда»',
      title: 'домашняя еда, сканер и FatSecret',
      body: 'добавляй блюда вручную или сохраняй свои шаблоны. для домашней еды есть быстрые кнопки «+ масло» и «сладкий чай», а для магазинных продуктов — поиск и сканер штрихкодов камерой. можно также перенести итог или CSV из FatSecret.',
      tip: 'в особые дни включай «Вкусный день» — цель калорий мягко скроется.',
    },
    {
      icon: Activity,
      color: 'var(--accent-lavender)',
      softBg: 'var(--accent-lavender-soft)',
      badge: '«активность» и «тело»',
      title: 'велотренажёр и плавные графики',
      body: 'во вкладке «Активность» есть встроенный таймер на 30/40 минут (он считает точно, даже если заблокировать экран iPhone). а в «Тело» строятся графики среднего веса, калорий, сна и замеров.',
      tip: 'чтобы сразу посмотреть, как выглядят графики — можно загрузить демо-данные в Настройках.',
    },
    {
      icon: BarChart3,
      color: 'var(--accent-peach)',
      softBg: 'var(--accent-peach-soft)',
      badge: 'маленький секрет и iPhone',
      title: 'записки и иконка на экран',
      body: 'вверху всегда есть кнопка «записка» — нажимай на неё, если станет грустно или тревожно. а каждое утро после 6:00 мск при входе тебя будет ждать маленькое доброе пожелание от меня.',
      tip: 'совет для iPhone: нажми в Safari «Поделиться» → «На экран «Домой»», чтобы сайт открывался как приложение.',
    },
  ];

  const current = slides[step];
  const Icon = current.icon;
  const isLast = step === slides.length - 1;

  return (
    <div
      className="animate-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-4 backdrop-blur-sm sm:items-center"
      onClick={onFinish}
    >
      <div
        className="animate-modal-pop app-card relative w-full max-w-md rounded-3xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span
            className="rounded-full px-3 py-1 text-[11px] font-semibold"
            style={{
              backgroundColor: current.softBg,
              color: current.color,
            }}
          >
            {current.badge} · {step + 1} / {slides.length}
          </span>

          <button
            type="button"
            onClick={onFinish}
            aria-label="Закрыть знакомство"
            className="flex items-center gap-1 rounded-full px-2 py-1 text-xs transition hover:bg-white/10"
            style={{ color: 'var(--text-muted)' }}
          >
            <span>пропустить</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div key={step} className="animate-tab-enter space-y-3 text-center">
          <div
            className="animate-gentle-bob mx-auto flex h-16 w-16 items-center justify-center rounded-3xl"
            style={{
              backgroundColor: current.softBg,
              color: current.color,
            }}
          >
            <Icon className="h-8 w-8" />
          </div>

          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            {current.title}
          </h2>

          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {current.body}
          </p>

          <div
            className="app-elevated flex items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs"
            style={{ color: current.color }}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{current.tip}</span>
          </div>
        </div>

        {/* Dots */}
        <div className="flex items-center justify-center gap-1.5">
          {slides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Слайд ${idx + 1}`}
              onClick={() => setStep(idx)}
              className="h-2 rounded-full transition-all duration-300"
              style={{
                width: idx === step ? '22px' : '8px',
                backgroundColor: idx === step ? current.color : 'var(--bg-elevated)',
              }}
            />
          ))}
        </div>

        {/* Navigation buttons */}
        <div className="flex items-center gap-2.5">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="app-elevated flex items-center justify-center gap-1 rounded-2xl px-4 py-3 text-xs font-semibold transition active:scale-95"
              style={{ color: 'var(--text-secondary)' }}
            >
              <ChevronLeft className="h-4 w-4" />
              Назад
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (isLast) {
                onFinish();
              } else {
                setStep((s) => Math.min(slides.length - 1, s + 1));
              }
            }}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-3 text-sm font-semibold transition active:scale-95"
            style={{
              backgroundColor: current.color,
              color: '#15131b',
            }}
          >
            {isLast ? (
              <>
                Понятно, погнали 🩷
              </>
            ) : (
              <>
                Дальше
                <ChevronRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
