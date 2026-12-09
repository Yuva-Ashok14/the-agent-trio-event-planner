import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Printer,
  XCircle,
} from 'lucide-react';
import type { CompleteEventPlan } from '../types/eventPlan';
import { formatEventDate, formatINR } from '../utils/formatters';
import { BudgetBreakdownPanel } from './BudgetBreakdownPanel';
import { DevilsAdvocateReview } from './DevilsAdvocateReview';
import { ExecutionChecklist } from './ExecutionChecklist';
import { ScheduleTimeline } from './ScheduleTimeline';

interface EventPlanDashboardProps {
  plan: CompleteEventPlan;
  onToggleTask: (taskId: string) => void;
  onAddTask: (task: string, priority: 'High' | 'Medium' | 'Low') => void;
}

export function EventPlanDashboard({
  plan,
  onToggleTask,
  onAddTask,
}: EventPlanDashboardProps) {
  const formattedDate = formatEventDate(plan.input.eventDate);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(plan, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = plan.input.eventType
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    a.download = `agent-trio-${slug || 'event-plan'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const statusConfig =
    plan.finalStatus === 'APPROVED'
      ? {
          icon: CheckCircle2,
          color: 'text-emerald-400',
          border: 'border-emerald-400/30',
          bg: 'bg-emerald-950/20',
          label: 'APPROVED',
        }
      : plan.finalStatus === 'APPROVED WITH WARNINGS'
        ? {
            icon: AlertTriangle,
            color: 'text-amber-300',
            border: 'border-amber-400/30',
            bg: 'bg-amber-950/20',
            label: 'APPROVED WITH WARNINGS',
          }
        : {
            icon: XCircle,
            color: 'text-rose-400',
            border: 'border-rose-400/30',
            bg: 'bg-rose-950/20',
            label: 'NEEDS REVISION',
          };

  const StatusIcon = statusConfig.icon;

  return (
    <div id="overview" className="scroll-mt-24 space-y-8">
      {/* F. FINAL PLAN STATUS BANNER */}
      <div
        className={`glass-panel rounded-2xl p-6 sm:p-7 ${statusConfig.border} ${statusConfig.bg}`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center gap-2 font-display text-sm font-bold tracking-wide ${statusConfig.color}`}
              >
                <StatusIcon className="h-5 w-5" aria-hidden="true" />
                <span>FINAL PLAN STATUS: {statusConfig.label}</span>
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-slate-400 font-mono-num">
                {plan.correctionRoundsUsed === 0
                  ? 'Passed on initial review'
                  : `${plan.correctionRoundsUsed} of ${plan.maxCorrectionRounds} correction ${
                      plan.correctionRoundsUsed === 1 ? 'round' : 'rounds'
                    } used`}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {plan.input.eventType}
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
              {plan.finalStatusReason}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-slate-100 hover:bg-white/[0.1] transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-slate-100 hover:bg-white/[0.1] transition-colors whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print Brief</span>
            </button>
          </div>
        </div>
      </div>

      {/* A. EVENT OVERVIEW KPI STRIP */}
      <section className="glass-panel rounded-2xl p-6 sm:p-7" aria-label="Event Overview">
        <div className="pb-4 border-b border-white/[0.08]">
          <p className="text-xs font-medium text-indigo-300">Event Overview</p>
          <h3 className="font-display text-lg font-bold text-white mt-0.5">
            Validated Metrics & Financial Summary
          </h3>
        </div>

        <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-x-6 gap-y-5">
          <div>
            <dt className="text-xs text-slate-400">Event Type</dt>
            <dd className="mt-1 text-sm font-semibold text-white">
              {plan.input.eventType}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-slate-400">Event Date</dt>
            <dd className="mt-1 text-sm font-semibold text-white">
              {formattedDate}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-slate-400">Guest Count</dt>
            <dd className="mt-1 font-mono-num text-lg font-bold text-white">
              {plan.input.guestCount.toLocaleString('en-IN')}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-slate-400">Available Budget</dt>
            <dd className="mt-1 font-mono-num text-lg font-bold text-white">
              {formatINR(plan.audit.userBudget)}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-slate-400">Estimated Expenditure</dt>
            <dd className="mt-1 font-mono-num text-lg font-bold text-indigo-300">
              {formatINR(plan.audit.finalAllocatedTotal)}
            </dd>
            <p className="text-xs text-emerald-400 font-mono-num mt-0.5">
              {formatINR(plan.audit.remainingBudget)} reserve left
            </p>
          </div>

          <div>
            <dt className="text-xs text-slate-400">Cost Per Guest</dt>
            <dd className="mt-1 font-mono-num text-lg font-bold text-purple-300">
              {formatINR(plan.audit.costPerGuest)}
            </dd>
            <p className="text-xs text-slate-400 font-mono-num mt-0.5">
              Computed deterministically
            </p>
          </div>
        </dl>
      </section>

      {/* B. BUDGET BREAKDOWN */}
      <BudgetBreakdownPanel
        items={plan.workhorse.budgetBreakdown}
        audit={plan.audit}
      />

      {/* C. EVENT SCHEDULE & D. EXECUTION CHECKLIST */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <div className="xl:col-span-7">
          <ScheduleTimeline
            schedule={plan.workhorse.schedule}
            eventDateFormatted={formattedDate}
          />
        </div>
        <div className="xl:col-span-5">
          <ExecutionChecklist
            items={plan.workhorse.checklist}
            onToggle={onToggleTask}
            onAddTask={onAddTask}
          />
        </div>
      </div>

      {/* E. DEVIL'S ADVOCATE REVIEW */}
      <DevilsAdvocateReview
        review={plan.devilsAdvocate}
        finalStatus={plan.finalStatus}
        audit={plan.audit}
        revisionHistory={plan.revisionHistory}
      />

      {/* MASTERMIND STRATEGY & WORKHORSE PRACTICAL RECOMMENDATIONS */}
      <section className="glass-panel rounded-2xl p-6 sm:p-7">
        <div className="pb-5 border-b border-white/[0.08]">
          <p className="text-xs font-medium text-indigo-300">Strategic Blueprint & Field Playbook</p>
          <h3 className="font-display text-xl font-bold text-white mt-1">
            Workstreams & Execution Recommendations
          </h3>
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Mastermind Workstreams */}
          <div className="lg:col-span-7 space-y-4">
            <h4 className="font-display text-sm font-semibold text-indigo-300">
              Mastermind Strategic Workstreams
            </h4>
            <p className="text-sm text-slate-300 leading-relaxed">
              {plan.mastermind.eventConcept}
            </p>
            <div className="divide-y divide-white/[0.07]">
              {plan.mastermind.majorWorkstreams.map((ws, idx) => (
                <div key={idx} className="py-4 first:pt-1 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h5 className="text-sm font-semibold text-white">
                      {String(idx + 1).padStart(2, '0')}. {ws.phase}
                    </h5>
                    <span className="text-xs font-mono-num text-slate-400">
                      {ws.targetWindow}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-400">{ws.objective}</p>
                  {ws.keyDeliverables.length > 0 && (
                    <p className="mt-1.5 text-xs text-slate-300">
                      <span className="text-slate-500">Deliverables: </span>
                      {ws.keyDeliverables.join(' · ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Workhorse Practical Recommendations */}
          <div className="lg:col-span-5 lg:pl-8 lg:border-l lg:border-white/[0.08] space-y-6">
            <div>
              <h4 className="font-display text-sm font-semibold text-purple-300 mb-3">
                Workhorse Execution Recommendations
              </h4>
              <ul className="space-y-2.5 text-sm text-slate-300 list-disc pl-5 leading-relaxed">
                {plan.workhorse.executionRecommendations.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>
            </div>

            <div className="pt-5 border-t border-white/[0.08]">
              <h4 className="font-display text-sm font-semibold text-indigo-300 mb-2">
                Budget Allocation Strategy
              </h4>
              <p className="text-sm text-slate-300 leading-relaxed">
                {plan.mastermind.budgetStrategy}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
