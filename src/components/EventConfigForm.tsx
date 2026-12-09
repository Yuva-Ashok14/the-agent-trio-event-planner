import { ArrowRight, Loader2, Square, Wand2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type { EventInput } from '../types/eventPlan';
import {
  EVENT_TYPE_PRESETS,
  formatINR,
  formatINRCompact,
  getSampleEvents,
} from '../utils/formatters';

interface EventConfigFormProps {
  value: EventInput;
  onChange: (next: EventInput) => void;
  onSubmit: (validated: EventInput) => void;
  onAbort: () => void;
  isGenerating: boolean;
  serverFieldErrors?: Record<string, string>;
}

const CUSTOM_OPTION = '__custom__';

export function EventConfigForm({
  value,
  onChange,
  onSubmit,
  onAbort,
  isGenerating,
  serverFieldErrors,
}: EventConfigFormProps) {
  const sampleEvents = useMemo(() => getSampleEvents(), []);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [customMode, setCustomMode] = useState(
    Boolean(
      value.eventType &&
        !(EVENT_TYPE_PRESETS as readonly string[]).includes(value.eventType)
    )
  );
  const [touchedErrors, setTouchedErrors] = useState<Record<string, string>>({});

  const allErrors = { ...touchedErrors, ...(serverFieldErrors || {}) };

  const validateClient = (draft: EventInput): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (!draft.eventType.trim() || draft.eventType.trim().length < 2) {
      errs.eventType = 'Select an event type or enter a custom event name.';
    }
    if (!draft.eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(draft.eventDate)) {
      errs.eventDate = 'Choose a valid event date.';
    } else {
      const parsed = new Date(`${draft.eventDate}T00:00:00Z`);
      if (
        Number.isNaN(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== draft.eventDate
      ) {
        errs.eventDate = 'The entered date is not a valid calendar date.';
      }
    }
    if (!Number.isFinite(draft.totalBudget) || draft.totalBudget <= 0) {
      errs.totalBudget = 'Total budget must be greater than ₹0.';
    }
    if (
      !Number.isFinite(draft.guestCount) ||
      !Number.isInteger(draft.guestCount) ||
      draft.guestCount < 1
    ) {
      errs.guestCount = 'Number of guests must be a positive whole number.';
    }
    return errs;
  };

  const handleLoadSample = () => {
    const preset = sampleEvents[sampleIndex % sampleEvents.length];
    setSampleIndex((prev) => (prev + 1) % sampleEvents.length);
    setCustomMode(false);
    setTouchedErrors({});
    onChange({ ...preset.input });
  };

  const handleSelectPreset = (selected: string) => {
    if (selected === CUSTOM_OPTION) {
      setCustomMode(true);
      onChange({ ...value, eventType: '' });
    } else {
      setCustomMode(false);
      onChange({ ...value, eventType: selected });
      setTouchedErrors((prev) => ({ ...prev, eventType: '' }));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateClient(value);
    setTouchedErrors(errs);
    if (Object.keys(errs).length > 0) return;
    onSubmit({
      eventType: value.eventType.trim(),
      eventDate: value.eventDate.trim(),
      totalBudget: Math.round(value.totalBudget),
      guestCount: Math.round(value.guestCount),
      notes: value.notes?.trim() || undefined,
    });
  };

  const targetPerGuest =
    value.totalBudget > 0 && value.guestCount > 0
      ? Math.round(value.totalBudget / value.guestCount)
      : 0;

  const isPastDate = useMemo(() => {
    if (!value.eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(value.eventDate)) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const chosen = new Date(`${value.eventDate}T00:00:00`);
    return !Number.isNaN(chosen.getTime()) && chosen < today;
  }, [value.eventDate]);

  return (
    <div className="glass-panel rounded-2xl p-6 sm:p-7 flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-white/[0.08]">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Event Configuration
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Define your parameters to deploy all three planning agents.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadSample}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-200 transition-colors duration-150 hover:bg-indigo-500/20 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sample Event</span>
          </button>
        </div>

        <form id="event-config-form" onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {/* Event Type */}
          <div>
            <label
              htmlFor="event-type-select"
              className="block text-sm font-medium text-slate-200 mb-1.5"
            >
              Event Type
            </label>
            <select
              id="event-type-select"
              value={
                customMode
                  ? CUSTOM_OPTION
                  : (EVENT_TYPE_PRESETS as readonly string[]).includes(value.eventType)
                    ? value.eventType
                    : value.eventType
                      ? CUSTOM_OPTION
                      : ''
              }
              onChange={(e) => handleSelectPreset(e.target.value)}
              disabled={isGenerating}
              className="w-full h-11 rounded-xl border border-white/10 bg-[#0A1022] px-3.5 text-sm text-white transition-colors focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 disabled:opacity-60"
            >
              <option value="" disabled>
                Select an event type...
              </option>
              {EVENT_TYPE_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
              <option value={CUSTOM_OPTION}>Custom Event Type...</option>
            </select>

            {customMode && (
              <input
                type="text"
                aria-label="Custom event type"
                placeholder="e.g. AI Research Symposium, Destination Engagement"
                value={value.eventType}
                onChange={(e) => {
                  onChange({ ...value, eventType: e.target.value });
                  setTouchedErrors((prev) => ({ ...prev, eventType: '' }));
                }}
                disabled={isGenerating}
                className="mt-2.5 w-full h-11 rounded-xl border border-white/10 bg-[#0A1022] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 disabled:opacity-60"
              />
            )}

            {allErrors.eventType && (
              <p className="mt-1.5 text-xs text-rose-400" role="alert">
                {allErrors.eventType}
              </p>
            )}
          </div>

          {/* Date + Guests */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="event-date"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Event Date
              </label>
              <input
                id="event-date"
                type="date"
                value={value.eventDate}
                onChange={(e) => {
                  onChange({ ...value, eventDate: e.target.value });
                  setTouchedErrors((prev) => ({ ...prev, eventDate: '' }));
                }}
                disabled={isGenerating}
                className="w-full h-11 rounded-xl border border-white/10 bg-[#0A1022] px-3.5 text-sm text-white font-mono-num focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 disabled:opacity-60"
              />
              {allErrors.eventDate ? (
                <p className="mt-1.5 text-xs text-rose-400" role="alert">
                  {allErrors.eventDate}
                </p>
              ) : isPastDate ? (
                <p className="mt-1.5 text-xs text-amber-400">
                  Selected date is in the past; timelines will be planned as a reference model.
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="guest-count"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Number of Guests
              </label>
              <input
                id="guest-count"
                type="number"
                min={1}
                step={1}
                placeholder="e.g. 250"
                value={value.guestCount > 0 ? value.guestCount : ''}
                onChange={(e) => {
                  const parsed = e.target.value === '' ? 0 : Number(e.target.value);
                  onChange({ ...value, guestCount: parsed });
                  setTouchedErrors((prev) => ({ ...prev, guestCount: '' }));
                }}
                disabled={isGenerating}
                className="w-full h-11 rounded-xl border border-white/10 bg-[#0A1022] px-3.5 text-sm text-white font-mono-num placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 disabled:opacity-60"
              />
              {allErrors.guestCount && (
                <p className="mt-1.5 text-xs text-rose-400" role="alert">
                  {allErrors.guestCount}
                </p>
              )}
            </div>
          </div>

          {/* Total Budget (INR) */}
          <div>
            <div className="flex items-baseline justify-between mb-1.5">
              <label
                htmlFor="total-budget"
                className="block text-sm font-medium text-slate-200"
              >
                Total Budget (INR)
              </label>
              {value.totalBudget > 0 && (
                <span className="text-xs text-slate-400 font-mono-num">
                  {formatINR(value.totalBudget)} · {formatINRCompact(value.totalBudget)}
                </span>
              )}
            </div>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400 font-mono-num"
              >
                ₹
              </span>
              <input
                id="total-budget"
                type="number"
                min={1}
                step={1000}
                placeholder="e.g. 1250000"
                value={value.totalBudget > 0 ? value.totalBudget : ''}
                onChange={(e) => {
                  const parsed = e.target.value === '' ? 0 : Number(e.target.value);
                  onChange({ ...value, totalBudget: parsed });
                  setTouchedErrors((prev) => ({ ...prev, totalBudget: '' }));
                }}
                disabled={isGenerating}
                className="w-full h-11 rounded-xl border border-white/10 bg-[#0A1022] pl-8 pr-3.5 text-sm text-white font-mono-num placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 disabled:opacity-60"
              />
            </div>
            {allErrors.totalBudget ? (
              <p className="mt-1.5 text-xs text-rose-400" role="alert">
                {allErrors.totalBudget}
              </p>
            ) : targetPerGuest > 0 ? (
              <p className="mt-1.5 text-xs text-slate-400 font-mono-num">
                Target ceiling: {formatINR(targetPerGuest)} per guest
              </p>
            ) : null}
          </div>

          {/* Optional Event Context */}
          <div>
            <label
              htmlFor="event-notes"
              className="block text-sm font-medium text-slate-200 mb-1.5"
            >
              City, Venue Style, or Priorities{' '}
              <span className="text-slate-500 font-normal">(Optional)</span>
            </label>
            <input
              id="event-notes"
              type="text"
              maxLength={280}
              placeholder="e.g. Bengaluru hotel ballroom, vegetarian catering, evening networking"
              value={value.notes || ''}
              onChange={(e) => onChange({ ...value, notes: e.target.value })}
              disabled={isGenerating}
              className="w-full h-11 rounded-xl border border-white/10 bg-[#0A1022] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 disabled:opacity-60"
            />
          </div>
        </form>
      </div>

      {/* Primary Action Footer */}
      <div className="mt-6 pt-5 border-t border-white/[0.08] flex flex-wrap items-center gap-3">
        <button
          type="submit"
          form="event-config-form"
          disabled={isGenerating}
          className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-indigo-400 disabled:bg-indigo-500/50 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080B18]"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Agents Collaborating...</span>
            </>
          ) : (
            <>
              <span>Generate Event Plan</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>

        {isGenerating && (
          <button
            type="button"
            onClick={onAbort}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-200 transition-colors hover:bg-rose-500/20 whitespace-nowrap shrink-0"
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Stop</span>
          </button>
        )}
      </div>
    </div>
  );
}
