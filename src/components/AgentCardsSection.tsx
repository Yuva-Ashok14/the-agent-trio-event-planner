import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Loader2,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import type {
  AgentId,
  AgentStatus,
  DeterministicAudit,
  DevilsAdvocateOutput,
  MastermindOutput,
  WorkhorseOutput,
  WorkflowStage,
} from '../types/eventPlan';
import { formatINR } from '../utils/formatters';

interface AgentCardsSectionProps {
  statuses: Record<AgentId, AgentStatus>;
  details: Record<AgentId, string>;
  stage: WorkflowStage;
  stageMessage: string;
  currentRound: number;
  mastermindOutput: MastermindOutput | null;
  workhorseOutput: WorkhorseOutput | null;
  workhorseAudit: DeterministicAudit | null;
  devilsAdvocateOutput: DevilsAdvocateOutput | null;
}

const PIPELINE_STEPS: Array<{ id: WorkflowStage; label: string; index: string }> = [
  { id: 'mastermind', label: 'Strategy', index: '01' },
  { id: 'workhorse', label: 'Execution', index: '02' },
  { id: 'devils_advocate', label: 'Critical Audit', index: '03' },
  { id: 'revision', label: 'Refinement', index: '04' },
  { id: 'complete', label: 'Validation', index: '05' },
];

function getStepState(
  stepId: WorkflowStage,
  currentStage: WorkflowStage,
  currentRound: number
): 'done' | 'active' | 'pending' {
  const order: Record<WorkflowStage, number> = {
    idle: 0,
    mastermind: 1,
    workhorse: 2,
    devils_advocate: 3,
    revision: 4,
    validating: 5,
    complete: 6,
    error: 0,
  };
  const stepOrder: Record<string, number> = {
    mastermind: 1,
    workhorse: 2,
    devils_advocate: 3,
    revision: 4,
    complete: 5,
  };

  if (currentStage === 'complete') return 'done';
  if (currentStage === 'idle' || currentStage === 'error') return 'pending';
  if (stepId === 'revision' && currentRound > 0) {
    return currentStage === 'revision' ? 'active' : 'done';
  }
  const cur = order[currentStage];
  const target = stepOrder[stepId];
  if (cur > target) return 'done';
  if (cur === target) return 'active';
  return 'pending';
}

function StatusDisplay({ status }: { status: AgentStatus }) {
  const isSpinning =
    status === 'Planning' || status === 'Executing' || status === 'Reviewing';

  if (isSpinning) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Approved</span>
      </span>
    );
  }
  if (status === 'Needs Revision') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Needs Revision</span>
      </span>
    );
  }
  if (status === 'Error') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-400">
        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Error</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Waiting</span>
    </span>
  );
}

export function AgentCardsSection({
  statuses,
  details,
  stage,
  stageMessage,
  currentRound,
  mastermindOutput,
  workhorseOutput,
  workhorseAudit,
  devilsAdvocateOutput,
}: AgentCardsSectionProps) {
  const [expanded, setExpanded] = useState<Record<AgentId, boolean>>({
    mastermind: false,
    workhorse: false,
    devils_advocate: false,
  });

  const toggleExpand = (agent: AgentId) => {
    setExpanded((prev) => ({ ...prev, [agent]: !prev[agent] }));
  };

  return (
    <section id="agents" className="scroll-mt-24">
      {/* Section Header + Live Stage Progress */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-medium text-indigo-300">Multi-Agent Workspace</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Three Specialized Minds in Sequence
          </h2>
        </div>

        {stageMessage && (
          <p className="text-sm text-slate-300 max-w-xl lg:text-right">
            {stageMessage}
          </p>
        )}
      </div>

      {/* Horizontal 5-Step Workflow Progress Rail */}
      <div className="glass-panel rounded-2xl px-5 py-4 mb-6">
        <ol className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {PIPELINE_STEPS.map((step) => {
            const state = getStepState(step.id, stage, currentRound);
            return (
              <li
                key={step.id}
                className="flex items-center gap-3 min-w-0"
              >
                <span
                  className={`font-mono-num text-xs font-semibold shrink-0 ${
                    state === 'active'
                      ? 'text-indigo-300'
                      : state === 'done'
                        ? 'text-emerald-400'
                        : 'text-slate-500'
                  }`}
                >
                  {step.index}.
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-sm font-medium truncate ${
                        state === 'active'
                          ? 'text-white'
                          : state === 'done'
                            ? 'text-slate-200'
                            : 'text-slate-500'
                      }`}
                    >
                      {step.label}
                    </span>
                    {state === 'active' && (
                      <Loader2 className="h-3.5 w-3.5 text-indigo-400 animate-spin shrink-0" />
                    )}
                    {state === 'done' && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    )}
                  </div>
                  <div className="mt-1.5 h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        state === 'done'
                          ? 'w-full bg-emerald-400/80'
                          : state === 'active'
                            ? 'w-2/3 bg-indigo-400'
                            : 'w-0'
                      }`}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Three Distinct Agent Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* AGENT 1: MASTERMIND (Blue / Indigo) */}
        <article
          className={`glass-panel rounded-2xl p-6 flex flex-col justify-between transition-colors duration-200 ${
            statuses.mastermind === 'Planning'
              ? 'border-indigo-400/60 bg-indigo-950/30'
              : 'border-indigo-500/20'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300 border border-indigo-400/25 shrink-0">
                  <Brain className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Mastermind
                  </h3>
                  <p className="text-xs text-indigo-300">Strategic Planner</p>
                </div>
              </div>
              <StatusDisplay status={statuses.mastermind} />
            </div>

            <p className="mt-4 text-sm text-slate-400 leading-relaxed">
              Breaks event requirements into major workstreams, ranks strategic priorities, and defines a realistic timeline and spend strategy.
            </p>

            {/* Generated Output Summary */}
            <div className="mt-5 pt-4 border-t border-white/[0.08]">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span className="font-medium text-slate-300">Output Summary</span>
                {mastermindOutput && (
                  <span className="font-mono-num">
                    {mastermindOutput.majorWorkstreams.length} workstreams
                  </span>
                )}
              </div>

              {mastermindOutput ? (
                <div className="space-y-3">
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {mastermindOutput.executiveSummary}
                  </p>
                  {expanded.mastermind && (
                    <div className="space-y-2.5 pt-2 border-t border-white/[0.06] text-xs text-slate-300">
                      <p>
                        <span className="font-semibold text-indigo-300">Concept: </span>
                        {mastermindOutput.eventConcept}
                      </p>
                      <div>
                        <span className="font-semibold text-indigo-300 block mb-1">
                          Top Priorities
                        </span>
                        <ul className="space-y-1 text-slate-300 list-disc pl-4">
                          {mastermindOutput.strategicPriorities.map((p, idx) => (
                            <li key={idx}>{p}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  {details.mastermind || 'Awaiting event configuration to begin strategic planning.'}
                </p>
              )}
            </div>
          </div>

          {mastermindOutput && (
            <button
              type="button"
              onClick={() => toggleExpand('mastermind')}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 hover:text-indigo-200 self-start"
            >
              <span>{expanded.mastermind ? 'Hide details' : 'Inspect priorities & concept'}</span>
              {expanded.mastermind ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </article>

        {/* AGENT 2: WORKHORSE (Purple) */}
        <article
          className={`glass-panel rounded-2xl p-6 flex flex-col justify-between transition-colors duration-200 ${
            statuses.workhorse === 'Executing'
              ? 'border-purple-400/60 bg-purple-950/30'
              : 'border-purple-500/20'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/15 text-purple-300 border border-purple-400/25 shrink-0">
                  <Wrench className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Workhorse
                  </h3>
                  <p className="text-xs text-purple-300">Execution Specialist</p>
                </div>
              </div>
              <StatusDisplay status={statuses.workhorse} />
            </div>

            <p className="mt-4 text-sm text-slate-400 leading-relaxed">
              Translates Mastermind&apos;s strategy into a timed schedule, tailored INR category budget, preparation checklist, and on-ground execution guidance.
            </p>

            {/* Generated Output Summary */}
            <div className="mt-5 pt-4 border-t border-white/[0.08]">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span className="font-medium text-slate-300">Output Summary</span>
                {workhorseOutput && (
                  <span className="font-mono-num">
                    {workhorseOutput.schedule.length} slots · {workhorseOutput.checklist.length} tasks
                  </span>
                )}
              </div>

              {workhorseOutput && workhorseAudit ? (
                <div className="space-y-3">
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {workhorseOutput.executionSummary}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 font-mono-num">
                    <span>Allocated: {formatINR(workhorseAudit.finalAllocatedTotal)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Per guest: {formatINR(workhorseAudit.costPerGuest)}</span>
                  </div>
                  {expanded.workhorse && (
                    <div className="space-y-2 pt-2 border-t border-white/[0.06] text-xs text-slate-300">
                      <span className="font-semibold text-purple-300 block">
                        Key Recommendations
                      </span>
                      <ul className="space-y-1 list-disc pl-4">
                        {workhorseOutput.executionRecommendations.slice(0, 4).map((rec, idx) => (
                          <li key={idx}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  {details.workhorse || 'Waiting for Mastermind’s strategic blueprint before building execution schedules.'}
                </p>
              )}
            </div>
          </div>

          {workhorseOutput && (
            <button
              type="button"
              onClick={() => toggleExpand('workhorse')}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-purple-300 hover:text-purple-200 self-start"
            >
              <span>{expanded.workhorse ? 'Hide details' : 'Inspect execution tips'}</span>
              {expanded.workhorse ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </article>

        {/* AGENT 3: DEVIL'S ADVOCATE (Rose / Red) */}
        <article
          className={`glass-panel rounded-2xl p-6 flex flex-col justify-between transition-colors duration-200 ${
            statuses.devils_advocate === 'Reviewing'
              ? 'border-rose-400/60 bg-rose-950/30'
              : 'border-rose-500/20'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300 border border-rose-400/25 shrink-0">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Devil&apos;s Advocate
                  </h3>
                  <p className="text-xs text-rose-300">Critical Reviewer</p>
                </div>
              </div>
              <StatusDisplay status={statuses.devils_advocate} />
            </div>

            <p className="mt-4 text-sm text-slate-400 leading-relaxed">
              Audits budget calculations, flags missing operational tasks, stress-tests timelines for bottlenecks, and triggers up to two correction rounds when needed.
            </p>

            {/* Generated Output Summary */}
            <div className="mt-5 pt-4 border-t border-white/[0.08]">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span className="font-medium text-slate-300">Audit Summary</span>
                {devilsAdvocateOutput && (
                  <span className="font-mono-num">
                    Risk: {devilsAdvocateOutput.riskLevel} · {devilsAdvocateOutput.issuesDetected.length}{' '}
                    {devilsAdvocateOutput.issuesDetected.length === 1 ? 'issue' : 'issues'}
                  </span>
                )}
              </div>

              {devilsAdvocateOutput ? (
                <div className="space-y-3">
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {devilsAdvocateOutput.reviewSummary}
                  </p>
                  {expanded.devils_advocate && (
                    <div className="space-y-2 pt-2 border-t border-white/[0.06] text-xs text-slate-300">
                      <span className="font-semibold text-rose-300 block">
                        Top Corrective Notes
                      </span>
                      {devilsAdvocateOutput.correctiveRecommendations.length > 0 ? (
                        <ul className="space-y-1 list-disc pl-4">
                          {devilsAdvocateOutput.correctiveRecommendations.slice(0, 4).map((c, idx) => (
                            <li key={idx}>{c}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-slate-400 flex items-center gap-1.5">
                          <ClipboardCheck className="h-3.5 w-3.5 text-emerald-400" />
                          No corrective revisions required.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  {details.devils_advocate || 'Standing by to audit Workhorse’s execution plan and budget totals.'}
                </p>
              )}
            </div>
          </div>

          {devilsAdvocateOutput && (
            <button
              type="button"
              onClick={() => toggleExpand('devils_advocate')}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-rose-300 hover:text-rose-200 self-start"
            >
              <span>{expanded.devils_advocate ? 'Hide audit notes' : 'Inspect corrective notes'}</span>
              {expanded.devils_advocate ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </article>
      </div>
    </section>
  );
}
