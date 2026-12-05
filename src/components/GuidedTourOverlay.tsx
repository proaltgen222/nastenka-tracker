import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';
import { useEffect } from 'react';
import { TOUR_STEPS } from '../data/tourSteps';

interface GuidedTourOverlayProps {
  stepIndex: number | null;
  onChangeStep: (nextIndex: number) => void;
  onClose: () => void;
}

export function GuidedTourOverlay({
  stepIndex,
  onChangeStep,
  onClose,
}: GuidedTourOverlayProps) {
  useEffect(() => {
    if (stepIndex === null) return;
    const step = TOUR_STEPS[stepIndex];
    if (!step) return;

    let highlightedEl: Element | null = null;
    const timerId = window.setTimeout(() => {
      const el = document.querySelector(step.selector);
      if (el) {
        highlightedEl = el;
        el.classList.add('tour-spotlight');
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 90);

    return () => {
      window.clearTimeout(timerId);
      if (highlightedEl) {
        highlightedEl.classList.remove('tour-spotlight');
      }
    };
  }, [stepIndex]);

  if (stepIndex === null) return null;
  const current = TOUR_STEPS[stepIndex];
  if (!current) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div className="pointer-events-none fixed bottom-20 left-4 right-4 z-40 mx-auto max-w-md">
      <div
        key={stepIndex}
        className="animate-modal-pop pointer-events-auto app-card rounded-3xl p-4 shadow-2xl space-y-3"
        style={{
          border: '1px solid var(--accent-peach)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--accent-peach-soft)',
                color: 'var(--accent-peach)',
              }}
            >
              <Compass className="h-4 w-4" />
            </div>
            <span className="text-xs font-semibold" style={{ color: 'var(--accent-peach)' }}>
              Шаг {stepIndex + 1} из {TOUR_STEPS.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть гид"
            className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/10"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>
          <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            {current.title}
          </h3>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {current.description}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onChangeStep(Math.max(0, stepIndex - 1))}
            className="app-elevated flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium transition active:scale-95 disabled:opacity-35"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Назад
          </button>

          <button
            type="button"
            onClick={() => {
              if (isLast) {
                onClose();
              } else {
                onChangeStep(stepIndex + 1);
              }
            }}
            className="flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-semibold transition active:scale-95"
            style={{
              backgroundColor: 'var(--accent-peach)',
              color: '#15131b',
            }}
          >
            {isLast ? 'Готово 🩷' : 'Дальше'}
            {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
