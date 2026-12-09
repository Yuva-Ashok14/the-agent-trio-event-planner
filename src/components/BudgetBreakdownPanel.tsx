import { CheckCircle2, Info } from 'lucide-react';
import { useState } from 'react';
import type { BudgetCategoryItem, BudgetCategoryName, DeterministicAudit } from '../types/eventPlan';
import { formatINR } from '../utils/formatters';

interface BudgetBreakdownPanelProps {
  items: BudgetCategoryItem[];
  audit: DeterministicAudit;
}

const CATEGORY_COLORS: Record<BudgetCategoryName, string> = {
  Venue: '#6366F1',
  'Food and Catering': '#38BDF8',
  Decoration: '#A855F7',
  Entertainment: '#F43F5E',
  Logistics: '#F59E0B',
  Miscellaneous: '#10B981',
};

export function BudgetBreakdownPanel({ items, audit }: BudgetBreakdownPanelProps) {
  const [selectedCategory, setSelectedCategory] = useState<BudgetCategoryName>(
    items[0]?.category || 'Venue'
  );

  const totalAllocated = audit.finalAllocatedTotal;
  const activeItem =
    items.find((i) => i.category === selectedCategory) || items[0];

  // Build SVG donut segments
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  let accumulatedFraction = 0;

  const segments = items.map((item) => {
    const fraction = totalAllocated > 0 ? item.allocatedAmount / totalAllocated : 0;
    const strokeLength = fraction * circumference;
    const dashOffset = -accumulatedFraction * circumference;
    accumulatedFraction += fraction;

    return {
      ...item,
      color: CATEGORY_COLORS[item.category],
      strokeLength,
      dashOffset,
    };
  });

  return (
    <section id="budget" className="scroll-mt-24 glass-panel rounded-2xl p-6 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <p className="text-xs font-medium text-indigo-300">Financial Allocation</p>
          <h3 className="font-display text-xl font-bold text-white mt-1">
            Category-Wise Budget Breakdown
          </h3>
        </div>
        <div className="text-xs text-slate-400 font-mono-num">
          Utilization: {audit.utilizationPercent}% of {formatINR(audit.userBudget)}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Interactive Donut Chart + Selected Category Detail */}
        <div className="xl:col-span-5 flex flex-col items-center">
          <div className="relative w-[224px] h-[224px] flex items-center justify-center">
            <svg
              viewBox="0 0 220 220"
              className="w-full h-full -rotate-90"
              role="img"
              aria-label="Category-wise budget allocation donut chart"
            >
              {/* Background ring */}
              <circle
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke="rgba(148, 163, 184, 0.1)"
                strokeWidth="22"
              />
              {segments.map((seg) => {
                const isSelected = seg.category === activeItem?.category;
                return (
                  <circle
                    key={seg.category}
                    cx="110"
                    cy="110"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isSelected ? 26 : 21}
                    strokeDasharray={`${Math.max(0, seg.strokeLength - 2)} ${circumference}`}
                    strokeDashoffset={seg.dashOffset}
                    opacity={isSelected ? 1 : 0.78}
                    className="cursor-pointer transition-all duration-150"
                    onMouseEnter={() => setSelectedCategory(seg.category)}
                    onClick={() => setSelectedCategory(seg.category)}
                  />
                );
              })}
            </svg>

            {/* Center Metric */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <span className="text-xs text-slate-400">
                {activeItem ? activeItem.category : 'Total Spend'}
              </span>
              <span className="font-mono-num text-lg font-bold text-white mt-0.5">
                {activeItem ? formatINR(activeItem.allocatedAmount) : formatINR(totalAllocated)}
              </span>
              {activeItem && (
                <span className="font-mono-num text-xs text-slate-400 mt-0.5">
                  {activeItem.percentageOfBudget}% of budget
                </span>
              )}
            </div>
          </div>

          {/* Focused Category Rationale */}
          {activeItem && (
            <div className="w-full mt-6 pt-5 border-t border-white/[0.08]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: CATEGORY_COLORS[activeItem.category] }}
                  />
                  <span className="font-display text-sm font-semibold text-white">
                    {activeItem.category}
                  </span>
                </div>
                <span className="font-mono-num text-xs text-slate-400">
                  {formatINR(activeItem.costPerGuest)} / guest
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                {activeItem.rationale}
              </p>
              {activeItem.keyInclusions.length > 0 && (
                <ul className="mt-3 space-y-1 text-xs text-slate-400 list-disc pl-4">
                  {activeItem.keyInclusions.map((inc, idx) => (
                    <li key={idx}>{inc}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* 6-Category Structured Table */}
        <div className="xl:col-span-7">
          <div className="divide-y divide-white/[0.07]">
            {segments.map((item) => {
              const isSelected = item.category === activeItem?.category;
              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => setSelectedCategory(item.category)}
                  onMouseEnter={() => setSelectedCategory(item.category)}
                  className={`w-full text-left py-3.5 px-3 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                    isSelected ? 'bg-white/[0.05]' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-sm font-medium text-white truncate">
                        {item.category}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-4 shrink-0 font-mono-num">
                      <span className="text-xs text-slate-400 w-12 text-right">
                        {item.percentageOfBudget}%
                      </span>
                      <span className="text-sm font-semibold text-white w-28 text-right">
                        {formatINR(item.allocatedAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Proportional Progress Bar */}
                  <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, item.percentageOfBudget)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Deterministic Math Reconciliation Footer */}
          <div className="mt-5 pt-4 border-t border-white/[0.1] space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-300 font-medium">
                Verified Total Expenditure
              </span>
              <span className="font-mono-num font-bold text-white">
                {formatINR(audit.finalAllocatedTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Unallocated Reserve Buffer</span>
              <span className="font-mono-num text-emerald-400">
                {formatINR(audit.remainingBudget)}
              </span>
            </div>
            <div className="flex items-start gap-2 pt-2 text-xs text-slate-400">
              {audit.budgetNormalizedToCap ? (
                <>
                  <Info className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Application validator capped draft overage from{' '}
                    <span className="font-mono-num text-slate-200">
                      {formatINR(audit.rawAllocatedTotal)}
                    </span>{' '}
                    to strictly stay within your{' '}
                    <span className="font-mono-num text-slate-200">
                      {formatINR(audit.userBudget)}
                    </span>{' '}
                    budget ceiling.
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    Deterministic audit verified: sum of all 6 categories equals{' '}
                    <span className="font-mono-num text-slate-200">
                      {formatINR(audit.finalAllocatedTotal)}
                    </span>{' '}
                    (within your{' '}
                    <span className="font-mono-num text-slate-200">
                      {formatINR(audit.userBudget)}
                    </span>{' '}
                    budget).
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
