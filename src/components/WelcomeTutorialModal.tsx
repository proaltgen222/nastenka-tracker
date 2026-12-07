import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  Sparkles,
  Sun,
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
  onStartTour: () => void;
  onSkipAll: () => void;
  personalization: PersonalizationSettings;
}

export function WelcomeTutorialModal({
  isOpen,
  onStartTour,
  onSkipAll,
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
      badge: '1 / 3 · привет',
      title: `привет, ${herName}! 🩷`,
      body: 'я сделал это уютное место для тебя. здесь нет строгих красных предупреждений и стыда за еду — только спокойная забота о себе и о том, как ты себя чувствуешь.',
      tip: `с любовью, ${signature}`,
    },
    {
      icon: Sparkles,
      color: 'var(--accent-mint)',
      softBg: 'var(--accent-mint-soft)',
      badge: '2 / 3 · всё просто',
      title: 'вес, еда, вода и тренировочки',
      body: 'на главной — среднее веса за 7 дней (без тревоги от утренней воды), шаги, вода в кружках/бутылках и тренировочки. во вкладке «Еда» считаются КБЖУ, работает сканер штрихкодов и импорт CSV из FatSecret.',
      tip: 'в особые дни включай «Вкусный день» — калории и КБЖУ вообще скроются.',
    },
    {
      icon: Sun,
      color: 'var(--accent-lavender)',
      softBg: 'var(--accent-lavender-soft)',
      badge: '3 / 3 · каждое утро',
      title: 'записки и утренний приветик',
      body: 'каждый день после 6:00 мск здесь будет ждать милое утреннее пожелание. а если вдруг станет грустно — вверху всегда есть кнопка «записка» с тёплыми словами от меня.',
      tip: 'для iPhone: в Safari нажми «Поделиться» → «На экран «Домой»».',
    },
  ];

  const current = slides[step];
  const Icon = current.icon;
  const isLast = step === slides.length - 1;

  return (
    <div
      className="animate-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-4 backdrop-blur-sm sm:items-center"
      onClick={onSkipAll}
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
            {current.badge}
          </span>

          <button
            type="button"
            onClick={onSkipAll}
            aria-label="Пропустить"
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
        {isLast ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={onStartTour}
              className="flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold transition active:scale-95"
              style={{
                backgroundColor: 'var(--accent-peach)',
                color: '#15131b',
              }}
            >
              <Compass className="h-4 w-4" />
              Показать по шагам →
            </button>
            <div className="flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="flex items-center gap-1 text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Назад
              </button>
              <button
                type="button"
                onClick={onSkipAll}
                className="text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                Пропустить гид
              </button>
            </div>
          </div>
        ) : (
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
              onClick={() => setStep((s) => Math.min(slides.length - 1, s + 1))}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-3 text-sm font-semibold transition active:scale-95"
              style={{
                backgroundColor: current.color,
                color: '#15131b',
              }}
            >
              Дальше
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
