import { Check, Heart, Sparkles, Sun, X } from 'lucide-react';
import { useState } from 'react';
import {
  DEFAULT_HER_NAMES,
  DEFAULT_HIS_NAMES,
  formatHisSignature,
  getDaySeed,
  MORNING_RITUALS,
  pickBySeed,
} from '../data/personalMessages';
import type { PersonalizationSettings } from '../types/tracker';

interface DailyMorningModalProps {
  isOpen: boolean;
  mskDate: string;
  onClose: () => void;
  personalization: PersonalizationSettings;
}

const FLOATING_OFFSETS = [-56, -24, 6, 34, 62];

export function DailyMorningModal({
  isOpen,
  mskDate,
  onClose,
  personalization,
}: DailyMorningModalProps) {
  const [actionDone, setActionDone] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  if (!isOpen) return null;

  const seed = getDaySeed(mskDate);
  const herNames =
    personalization.herNames.length > 0 ? personalization.herNames : DEFAULT_HER_NAMES;
  const hisNames =
    personalization.hisNames.length > 0 ? personalization.hisNames : DEFAULT_HIS_NAMES;

  const herName = pickBySeed(herNames, seed + 2).toLowerCase();
  const signature = formatHisSignature(hisNames, seed + 5);
  const ritual = pickBySeed(MORNING_RITUALS, seed);

  const handleActionClick = () => {
    setActionDone(true);
    setBurstKey((k) => k + 1);
  };

  return (
    <div
      className="animate-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-modal-pop app-card relative w-full max-w-md overflow-hidden rounded-3xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть утреннее приветствие"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/10"
          style={{ color: 'var(--text-muted)' }}
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3">
          <div
            className="animate-gentle-bob flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--accent-peach-soft)',
              color: 'var(--accent-peach)',
            }}
          >
            <Sun className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-medium" style={{ color: 'var(--accent-lavender)' }}>
              утренний приветик · после 6:00 мск
            </div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
              {ritual.greetingPrefix}, {herName}!
            </h2>
          </div>
        </div>

        {/* Sweet words */}
        <div className="app-elevated rounded-2xl p-4 space-y-2">
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
            {ritual.sweetWords}
          </p>
          <div className="text-xs font-medium" style={{ color: 'var(--accent-peach)' }}>
            — {signature}
          </div>
        </div>

        {/* Daily cute mini-action */}
        <div
          className="rounded-2xl p-4 space-y-2"
          style={{
            backgroundColor: 'var(--accent-lavender-soft)',
          }}
        >
          <div
            className="flex items-center gap-1.5 text-xs font-semibold"
            style={{ color: 'var(--accent-lavender)' }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{ritual.actionTitle}</span>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
            {ritual.actionHint}
          </p>
        </div>

        {/* Interactive button + floating hearts */}
        <div className="relative pt-1">
          {burstKey > 0 && (
            <div
              key={burstKey}
              className="pointer-events-none absolute inset-x-0 -top-2 flex justify-center"
            >
              {FLOATING_OFFSETS.map((offsetX, i) => (
                <Heart
                  key={i}
                  className="animate-float-heart absolute h-5 w-5 fill-current"
                  style={{
                    left: `calc(50% + ${offsetX}px)`,
                    animationDelay: `${i * 75}ms`,
                    color:
                      i % 2 === 0 ? 'var(--accent-peach)' : 'var(--accent-lavender)',
                  }}
                />
              ))}
            </div>
          )}

          {!actionDone ? (
            <button
              type="button"
              onClick={handleActionClick}
              className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-semibold transition active:scale-95"
              style={{
                backgroundColor: 'var(--accent-peach)',
                color: '#15131b',
              }}
            >
              <Heart className="h-4 w-4 fill-current" />
              {ritual.buttonLabel}
            </button>
          ) : (
            <div className="space-y-2.5">
              <div
                className="flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-medium leading-relaxed"
                style={{
                  backgroundColor: 'var(--accent-mint-soft)',
                  color: 'var(--accent-mint)',
                }}
              >
                <Check className="h-4 w-4 shrink-0" />
                <span>{ritual.hugReply}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-2xl py-3 text-sm font-semibold transition active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-mint)',
                  color: '#15131b',
                }}
              >
                Перейти к дню ✨
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
