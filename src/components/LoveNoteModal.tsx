import { Heart, RefreshCw, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import {
  DEFAULT_HER_NAMES,
  DEFAULT_HIS_NAMES,
  DEFAULT_LOVE_NOTES,
  formatHisSignature,
  pickBySeed,
} from '../data/personalMessages';
import type { PersonalizationSettings } from '../types/tracker';

interface LoveNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  personalization: PersonalizationSettings;
}

export function LoveNoteModal({ isOpen, onClose, personalization }: LoveNoteModalProps) {
  const [step, setStep] = useState(() => Math.floor(Math.random() * 100));

  if (!isOpen) return null;

  const notes =
    personalization.customNotes.length > 0 ? personalization.customNotes : DEFAULT_LOVE_NOTES;
  const herNames =
    personalization.herNames.length > 0 ? personalization.herNames : DEFAULT_HER_NAMES;
  const hisNames =
    personalization.hisNames.length > 0 ? personalization.hisNames : DEFAULT_HIS_NAMES;

  const herName = pickBySeed(herNames, step).toLowerCase();
  const noteText = pickBySeed(notes, step);
  const signature = formatHisSignature(hisNames, step + 3);

  return (
    <div
      className="animate-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-modal-pop app-card relative w-full max-w-md rounded-3xl p-6 transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть записку"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/10"
          style={{ color: 'var(--text-muted)' }}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-2.5">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--accent-peach-soft)',
              color: 'var(--accent-peach)',
            }}
          >
            <Heart className="h-5 w-5 fill-current" />
          </div>
          <div>
            <div className="text-xs font-medium" style={{ color: 'var(--accent-peach)' }}>
              тёплая записка
            </div>
            <div className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              для тебя, {herName}
            </div>
          </div>
        </div>

        <div
          className="app-elevated rounded-2xl p-4 text-sm leading-relaxed"
          style={{ color: 'var(--text-primary)' }}
        >
          {noteText}
        </div>

        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-sm font-medium" style={{ color: 'var(--accent-lavender)' }}>
            <Sparkles className="h-4 w-4" />
            <span>{signature}</span>
          </div>

          <button
            type="button"
            onClick={() => setStep((s) => s + 1)}
            className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition active:scale-95"
            style={{
              backgroundColor: 'var(--accent-peach-soft)',
              color: 'var(--accent-peach)',
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            ещё записку
          </button>
        </div>
      </div>
    </div>
  );
}
