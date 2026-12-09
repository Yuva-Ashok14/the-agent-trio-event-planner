import {
  AlertTriangle,
  CheckCircle2,
  GitPullRequestArrow,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type {
  DeterministicAudit,
  DevilsAdvocateOutput,
  FinalPlanStatus,
  RevisionRecord,
} from '../types/eventPlan';

interface DevilsAdvocateReviewProps {
  review: DevilsAdvocateOutput;
  finalStatus: FinalPlanStatus;
  audit: DeterministicAudit;
  revisionHistory: RevisionRecord[];
}

export function DevilsAdvocateReview({
  review,
  finalStatus,
  audit,
  revisionHistory,
}: DevilsAdvocateReviewProps) {
  const riskColor =
    review.riskLevel === 'High'
      ? 'text-rose-400'
      : review.riskLevel === 'Medium'
        ? 'text-amber-300'
        : 'text-emerald-400';

  return (
    <section id="review" className="scroll-mt-24 glass-panel rounded-2xl p-6 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <p className="text-xs font-medium text-rose-300">Independent Critical Audit</p>
          <h3 className="font-display text-xl font-bold text-white mt-1">
            Devil&apos;s Advocate Review
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          <span className="text-slate-400">
            Risk Level: <strong className={riskColor}>{review.riskLevel}</strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-slate-400">
            Verdict:{' '}
            <strong
              className={
                finalStatus === 'APPROVED'
                  ? 'text-emerald-400'
                  : finalStatus === 'APPROVED WITH WARNINGS'
                    ? 'text-amber-300'
                    : 'text-rose-400'
              }
            >
              {finalStatus}
            </strong>
          </span>
        </div>
      </div>

      {/* Audit Executive Summary */}
      <p className="mt-5 text-sm sm:text-base text-slate-200 leading-relaxed max-w-4xl">
        {review.reviewSummary}
      </p>

      {/* Two-Column Breakdown: Issues & Recommendations vs Risks */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-8 pt-6 border-t border-white/[0.08]">
        {/* Left: Issues Detected & Corrective Recommendations */}
        <div className="space-y-6">
          <div>
            <h4 className="font-display text-sm font-semibold text-white mb-3">
              Issues Detected ({review.issuesDetected.length})
            </h4>
            {review.issuesDetected.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>No unresolved critical defects detected in final audit.</span>
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.07]">
                {review.issuesDetected.map((issue, idx) => (
                  <li key={idx} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-2 text-xs mb-1">
                      {issue.severity === 'High' ? (
                        <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                      )}
                      <span className="font-semibold text-slate-200">{issue.area}</span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={
                          issue.severity === 'High'
                            ? 'text-rose-400 font-medium'
                            : issue.severity === 'Medium'
                              ? 'text-amber-300 font-medium'
                              : 'text-slate-400'
                        }
                      >
                        {issue.severity} Severity
                      </span>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      {issue.description}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {review.missingTasks.length > 0 && (
            <div className="pt-5 border-t border-white/[0.08]">
              <h4 className="font-display text-sm font-semibold text-white mb-2.5">
                Additional Tasks Flagged
              </h4>
              <ul className="space-y-1.5 text-sm text-slate-300 list-disc pl-5">
                {review.missingTasks.map((task, idx) => (
                  <li key={idx}>{task}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-5 border-t border-white/[0.08]">
            <h4 className="font-display text-sm font-semibold text-white mb-2.5">
              Corrective Recommendations
            </h4>
            {review.correctiveRecommendations.length > 0 ? (
              <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
                {review.correctiveRecommendations.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">
                No further corrective actions required.
              </p>
            )}
          </div>

          {audit.warnings.length > 0 && (
            <div className="pt-5 border-t border-white/[0.08]">
              <h4 className="font-display text-sm font-semibold text-amber-300 mb-2">
                Deterministic Audit Notes
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-5">
                {audit.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right: Operational Risks & Revision Loop History */}
        <div className="space-y-6">
          <div>
            <h4 className="font-display text-sm font-semibold text-white mb-3">
              Event Risk Register ({review.risks.length})
            </h4>
            {review.risks.length === 0 ? (
              <p className="text-sm text-slate-400">
                No major operational risks flagged.
              </p>
            ) : (
              <ul className="divide-y divide-white/[0.07]">
                {review.risks.map((risk, idx) => (
                  <li key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-sm font-semibold text-white">
                        <ShieldAlert
                          className={`h-4 w-4 shrink-0 ${
                            risk.severity === 'High'
                              ? 'text-rose-400'
                              : risk.severity === 'Medium'
                                ? 'text-amber-300'
                                : 'text-slate-400'
                          }`}
                        />
                        {risk.title}
                      </span>
                      <span
                        className={`text-xs font-medium shrink-0 ${
                          risk.severity === 'High'
                            ? 'text-rose-400'
                            : risk.severity === 'Medium'
                              ? 'text-amber-300'
                              : 'text-slate-400'
                        }`}
                      >
                        {risk.severity} Risk
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      <strong className="text-slate-300">Impact:</strong> {risk.impact}
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      <strong className="text-emerald-300">Mitigation:</strong>{' '}
                      {risk.mitigation}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Revision Round Audit Trail */}
          <div className="pt-5 border-t border-white/[0.08]">
            <h4 className="font-display text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <GitPullRequestArrow className="h-4 w-4 text-indigo-300" />
              <span>Agent Correction Loop History</span>
            </h4>
            {revisionHistory.length === 0 ? (
              <p className="text-sm text-slate-400">
                Initial plan satisfied Devil&apos;s Advocate review on Pass 1 with 0 correction rounds required.
              </p>
            ) : (
              <ol className="space-y-4">
                {revisionHistory.map((rev) => (
                  <li
                    key={rev.round}
                    className="pb-4 border-b border-white/[0.06] last:border-b-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-indigo-300 font-mono-num">
                        Correction Round {rev.round} · Sent to {rev.targetAgent}
                      </span>
                      <span className="text-slate-400">{rev.triggeredBy}</span>
                    </div>
                    {rev.issuesAddressed.length > 0 && (
                      <ul className="mt-2 space-y-1 text-xs text-slate-400 list-disc pl-4">
                        {rev.issuesAddressed.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-2 text-xs font-medium text-slate-200">
                      {rev.outcomeSummary}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
