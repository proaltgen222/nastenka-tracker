import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, formatReadableDate, getLocalDateStr } from '../utils/dateAndStats';

interface DateNavigatorProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
}

export function DateNavigator({ selectedDate, onChangeDate }: DateNavigatorProps) {
  const today = getLocalDateStr();
  const isToday = selectedDate === today;

  return (
    <div className="app-card flex items-center justify-between gap-2 rounded-2xl px-3 py-2">
      <button
        type="button"
        onClick={() => onChangeDate(addDays(selectedDate, -1))}
        aria-label="Предыдущий день"
        className="flex h-9 w-9 items-center justify-center rounded-xl transition active:scale-95 hover:bg-white/5"
        style={{ color: 'var(--text-secondary)' }}
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      <div className="flex items-center gap-2">
        <label className="relative flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1 transition hover:bg-white/5">
          <Calendar className="h-4 w-4" style={{ color: 'var(--accent-lavender)' }} />
          <span className="text-sm font-medium capitalize" style={{ color: 'var(--text-primary)' }}>
            {formatReadableDate(selectedDate)}
          </span>
          <input
            type="date"
            value={selectedDate}
            max={today}
            onChange={(e) => {
              if (e.target.value) onChangeDate(e.target.value);
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Выбрать дату"
          />
        </label>

        {!isToday && (
          <button
            type="button"
            onClick={() => onChangeDate(today)}
            className="rounded-lg px-2 py-1 text-xs font-medium transition active:scale-95"
            style={{
              backgroundColor: 'var(--accent-mint-soft)',
              color: 'var(--accent-mint)',
            }}
          >
            К сегодня
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          if (!isToday) onChangeDate(addDays(selectedDate, 1));
        }}
        disabled={isToday}
        aria-label="Следующий день"
        className="flex h-9 w-9 items-center justify-center rounded-xl transition active:scale-95 disabled:opacity-30 hover:bg-white/5"
        style={{ color: 'var(--text-secondary)' }}
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
