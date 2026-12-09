import type { ScheduleItem } from '../types/eventPlan';

interface ScheduleTimelineProps {
  schedule: ScheduleItem[];
  eventDateFormatted: string;
}

export function ScheduleTimeline({
  schedule,
  eventDateFormatted,
}: ScheduleTimelineProps) {
  const totalMinutes = schedule.reduce(
    (sum, item) => sum + (Number.isFinite(item.durationMinutes) ? item.durationMinutes : 0),
    0
  );
  const totalHoursLabel =
    totalMinutes >= 60
      ? `${(totalMinutes / 60).toFixed(1).replace(/\.0$/, '')} hrs total`
      : `${totalMinutes} mins total`;

  return (
    <section id="schedule" className="scroll-mt-24 glass-panel rounded-2xl p-6 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <p className="text-xs font-medium text-purple-300">Run of Show</p>
          <h3 className="font-display text-xl font-bold text-white mt-1">
            Event Schedule
          </h3>
        </div>
        <div className="text-xs text-slate-400 font-mono-num">
          {eventDateFormatted} · {schedule.length} blocks · {totalHoursLabel}
        </div>
      </div>

      {schedule.length === 0 ? (
        <p className="mt-6 text-sm text-slate-400">
          No schedule items were returned for this event.
        </p>
      ) : (
        <ol className="mt-6 divide-y divide-white/[0.07]">
          {schedule.map((item, idx) => (
            <li
              key={`${item.time}-${idx}`}
              className="py-4 first:pt-0 last:pb-0 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-start"
            >
              {/* Time & Duration Column */}
              <div className="md:col-span-3 flex md:flex-col items-baseline justify-between md:justify-start gap-2">
                <span className="font-mono-num text-sm font-semibold text-indigo-300">
                  {item.time}
                </span>
                <span className="font-mono-num text-xs text-slate-400">
                  {item.duration}
                </span>
              </div>

              {/* Activity & Description */}
              <div className="md:col-span-6">
                <h4 className="font-display text-sm sm:text-base font-semibold text-white">
                  {item.activity}
                </h4>
                <p className="mt-1 text-sm text-slate-400 leading-relaxed">
                  {item.description}
                </p>
              </div>

              {/* Owner */}
              <div className="md:col-span-3 md:text-right">
                <span className="text-xs text-slate-400">Owner: </span>
                <span className="text-xs font-medium text-slate-200">
                  {item.owner}
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
