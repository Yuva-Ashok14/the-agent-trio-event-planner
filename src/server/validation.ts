import {
  REQUIRED_BUDGET_CATEGORIES,
  type BudgetCategoryItem,
  type BudgetCategoryName,
  type ChecklistItem,
  type DeterministicAudit,
  type DevilsAdvocateOutput,
  type EventInput,
  type FinalPlanStatus,
  type RawBudgetCategoryItem,
  type RawWorkhorseOutput,
  type ScheduleItem,
  type WorkhorseOutput,
} from '../types/eventPlan.ts';

export interface InputValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  sanitized?: EventInput;
}

export function validateEventInput(raw: unknown): InputValidationResult {
  const errors: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: { form: 'Invalid request payload.' } };
  }

  const data = raw as Record<string, unknown>;
  const eventType = typeof data.eventType === 'string' ? data.eventType.trim() : '';
  const eventDate = typeof data.eventDate === 'string' ? data.eventDate.trim() : '';
  const notes = typeof data.notes === 'string' ? data.notes.trim().slice(0, 300) : '';

  const totalBudget =
    typeof data.totalBudget === 'number'
      ? data.totalBudget
      : Number(data.totalBudget);
  const guestCount =
    typeof data.guestCount === 'number'
      ? data.guestCount
      : Number(data.guestCount);

  if (!eventType || eventType.length < 2) {
    errors.eventType = 'Please select or enter a valid event type.';
  } else if (eventType.length > 100) {
    errors.eventType = 'Event type must be 100 characters or fewer.';
  }

  if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    errors.eventDate = 'Please provide a valid event date (YYYY-MM-DD).';
  } else {
    const parsed = new Date(`${eventDate}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== eventDate) {
      errors.eventDate = 'The selected event date is not a valid calendar date.';
    }
  }

  if (!Number.isFinite(totalBudget) || totalBudget <= 0) {
    errors.totalBudget = 'Total budget must be greater than ₹0.';
  } else if (totalBudget > 10_000_000_000) {
    errors.totalBudget = 'Please enter a realistic budget under ₹1,000 Crore.';
  }

  if (!Number.isFinite(guestCount) || !Number.isInteger(guestCount) || guestCount < 1) {
    errors.guestCount = 'Number of guests must be a positive whole number.';
  } else if (guestCount > 500_000) {
    errors.guestCount = 'Guest count must be 500,000 or fewer.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      eventType,
      eventDate,
      totalBudget: Math.round(totalBudget),
      guestCount,
      notes: notes || undefined,
    },
  };
}

function matchCategoryName(rawCategory: string): BudgetCategoryName | null {
  const normalized = rawCategory.trim().toLowerCase();
  for (const required of REQUIRED_BUDGET_CATEGORIES) {
    if (required.toLowerCase() === normalized) {
      return required;
    }
  }
  if (normalized.includes('venue') || normalized.includes('hall') || normalized.includes('location')) {
    return 'Venue';
  }
  if (normalized.includes('food') || normalized.includes('cater') || normalized.includes('beverage') || normalized.includes('dining')) {
    return 'Food and Catering';
  }
  if (normalized.includes('decor') || normalized.includes('floral') || normalized.includes('stage') || normalized.includes('theme')) {
    return 'Decoration';
  }
  if (normalized.includes('entertain') || normalized.includes('music') || normalized.includes('dj') || normalized.includes('speaker') || normalized.includes('av')) {
    return 'Entertainment';
  }
  if (normalized.includes('logistic') || normalized.includes('transport') || normalized.includes('security') || normalized.includes('staff') || normalized.includes('ops')) {
    return 'Logistics';
  }
  if (normalized.includes('misc') || normalized.includes('conting') || normalized.includes('buffer') || normalized.includes('other')) {
    return 'Miscellaneous';
  }
  return null;
}

export interface ProcessedWorkhorseResult {
  workhorse: WorkhorseOutput;
  audit: DeterministicAudit;
}

/**
 * Deterministically validates and computes all financial metrics from Workhorse's output.
 * Never trusts AI arithmetic for totals, percentages, or cost-per-guest.
 * When `enforceCap` is true (Step 5 final pass), guarantees finalAllocatedTotal <= userBudget
 * while transparently recording whether normalization was needed.
 */
export function auditAndNormalizeWorkhorse(
  raw: RawWorkhorseOutput,
  input: EventInput,
  enforceCap: boolean
): ProcessedWorkhorseResult {
  const hardErrors: string[] = [];
  const warnings: string[] = [];

  const byCategory = new Map<BudgetCategoryName, RawBudgetCategoryItem>();
  const rawItems = Array.isArray(raw.budgetBreakdown) ? raw.budgetBreakdown : [];

  for (const item of rawItems) {
    if (!item || typeof item.category !== 'string') continue;
    const matched = matchCategoryName(item.category);
    if (!matched) continue;

    const amount = Number.isFinite(item.allocatedAmount)
      ? Math.max(0, Math.round(item.allocatedAmount))
      : 0;

    const existing = byCategory.get(matched);
    if (existing) {
      existing.allocatedAmount += amount;
      existing.keyInclusions = Array.from(
        new Set([...(existing.keyInclusions || []), ...(item.keyInclusions || [])])
      ).slice(0, 6);
    } else {
      byCategory.set(matched, {
        category: matched,
        allocatedAmount: amount,
        rationale:
          typeof item.rationale === 'string' && item.rationale.trim()
            ? item.rationale.trim()
            : `Budget allocated for ${matched.toLowerCase()} requirements.`,
        keyInclusions: Array.isArray(item.keyInclusions)
          ? item.keyInclusions.filter((x) => typeof x === 'string' && x.trim()).slice(0, 6)
          : [],
      });
    }
  }

  const missingCategories: string[] = [];
  for (const category of REQUIRED_BUDGET_CATEGORIES) {
    if (!byCategory.has(category)) {
      missingCategories.push(category);
      byCategory.set(category, {
        category,
        allocatedAmount: 0,
        rationale: `Not allocated in draft plan for ${category}.`,
        keyInclusions: [],
      });
    }
  }

  if (missingCategories.length > 0) {
    hardErrors.push(
      `Missing mandatory budget categories: ${missingCategories.join(', ')}.`
    );
  }

  const orderedItems = REQUIRED_BUDGET_CATEGORIES.map((cat) => byCategory.get(cat)!);
  const rawAllocatedTotal = orderedItems.reduce(
    (sum, item) => sum + Math.round(item.allocatedAmount),
    0
  );

  const budgetWasOverLimit = rawAllocatedTotal > input.totalBudget;
  let budgetNormalizedToCap = false;

  if (budgetWasOverLimit) {
    const overage = rawAllocatedTotal - input.totalBudget;
    hardErrors.push(
      `Allocated budget (₹${rawAllocatedTotal.toLocaleString('en-IN')}) exceeds available budget (₹${input.totalBudget.toLocaleString('en-IN')}) by ₹${overage.toLocaleString('en-IN')}.`
    );
  }

  if (rawAllocatedTotal <= 0) {
    hardErrors.push('Total allocated budget is ₹0. At least one category must have a valid allocation.');
  } else if (rawAllocatedTotal < input.totalBudget * 0.5) {
    warnings.push(
      `Budget utilization is low (${Math.round((rawAllocatedTotal / input.totalBudget) * 100)}%). Consider reinvesting unused funds or adding a contingency buffer.`
    );
  }

  const finalAmounts = orderedItems.map((item) => Math.round(item.allocatedAmount));

  if (enforceCap && budgetWasOverLimit && rawAllocatedTotal > 0) {
    // Deterministically scale allocations down proportionally so sum <= input.totalBudget
    budgetNormalizedToCap = true;
    const scale = input.totalBudget / rawAllocatedTotal;
    for (let i = 0; i < finalAmounts.length; i++) {
      finalAmounts[i] = Math.floor(finalAmounts[i] * scale);
    }
    // Distribute any leftover rounding rupees (never exceeding input.totalBudget)
    let currentSum = finalAmounts.reduce((a, b) => a + b, 0);
    let remainder = input.totalBudget - currentSum;
    let idx = 0;
    while (remainder > 0 && idx < finalAmounts.length) {
      if (finalAmounts[idx] > 0) {
        finalAmounts[idx] += 1;
        remainder -= 1;
      }
      idx++;
    }
    warnings.push(
      `Final deterministic safeguard scaled category totals down by ₹${(rawAllocatedTotal - input.totalBudget).toLocaleString('en-IN')} so expenditure strictly fits within your ₹${input.totalBudget.toLocaleString('en-IN')} cap.`
    );
  }

  const finalAllocatedTotal = finalAmounts.reduce((sum, amt) => sum + amt, 0);
  const remainingBudget = input.totalBudget - finalAllocatedTotal;
  const costPerGuest =
    input.guestCount > 0 ? Math.round(finalAllocatedTotal / input.guestCount) : 0;
  const utilizationPercent =
    input.totalBudget > 0
      ? Number(((finalAllocatedTotal / input.totalBudget) * 100).toFixed(1))
      : 0;

  const budgetBreakdown: BudgetCategoryItem[] = orderedItems.map((item, i) => {
    const amt = finalAmounts[i];
    const pct =
      input.totalBudget > 0
        ? Number(((amt / input.totalBudget) * 100).toFixed(1))
        : 0;
    const perGuest = input.guestCount > 0 ? Math.round(amt / input.guestCount) : 0;
    return {
      category: item.category as BudgetCategoryName,
      allocatedAmount: amt,
      percentageOfBudget: pct,
      costPerGuest: perGuest,
      rationale: item.rationale,
      keyInclusions: item.keyInclusions,
    };
  });

  // Validate schedule
  const schedule: ScheduleItem[] = (Array.isArray(raw.schedule) ? raw.schedule : [])
    .filter((s) => s && typeof s.activity === 'string' && s.activity.trim())
    .map((s) => {
      const durationMinutes =
        Number.isFinite(s.durationMinutes) && s.durationMinutes > 0
          ? Math.round(s.durationMinutes)
          : 45;
      return {
        time: typeof s.time === 'string' && s.time.trim() ? s.time.trim() : 'TBD',
        activity: s.activity.trim(),
        description:
          typeof s.description === 'string' && s.description.trim()
            ? s.description.trim()
            : 'Scheduled event milestone.',
        duration:
          typeof s.duration === 'string' && s.duration.trim()
            ? s.duration.trim()
            : `${durationMinutes} mins`,
        durationMinutes,
        owner:
          typeof s.owner === 'string' && s.owner.trim()
            ? s.owner.trim()
            : 'Event Lead',
      };
    });

  if (schedule.length < 3) {
    hardErrors.push('Event schedule has fewer than 3 activities and is incomplete.');
  }

  // Validate checklist
  const checklist: ChecklistItem[] = (Array.isArray(raw.checklist) ? raw.checklist : [])
    .filter((c) => c && typeof c.task === 'string' && c.task.trim())
    .map((c, idx) => {
      const priority =
        c.priority === 'High' || c.priority === 'Medium' || c.priority === 'Low'
          ? c.priority
          : 'Medium';
      return {
        id: `task-${idx + 1}`,
        task: c.task.trim(),
        category:
          typeof c.category === 'string' && c.category.trim()
            ? c.category.trim()
            : 'Logistics',
        priority,
        dueWindow:
          typeof c.dueWindow === 'string' && c.dueWindow.trim()
            ? c.dueWindow.trim()
            : '2 weeks prior',
        completed: false,
      };
    });

  if (checklist.length < 4) {
    hardErrors.push('Execution checklist has fewer than 4 actionable tasks.');
  }

  const executionRecommendations = Array.isArray(raw.executionRecommendations)
    ? raw.executionRecommendations.filter((r) => typeof r === 'string' && r.trim())
    : [];

  return {
    workhorse: {
      executionSummary:
        typeof raw.executionSummary === 'string' && raw.executionSummary.trim()
          ? raw.executionSummary.trim()
          : 'Structured execution plan generated from strategic milestones.',
      budgetBreakdown,
      schedule,
      checklist,
      executionRecommendations,
    },
    audit: {
      userBudget: input.totalBudget,
      rawAllocatedTotal,
      finalAllocatedTotal,
      remainingBudget,
      costPerGuest,
      utilizationPercent,
      budgetWasOverLimit,
      budgetNormalizedToCap,
      missingCategories,
      hardErrors,
      warnings,
    },
  };
}

export function determineFinalStatus(
  audit: DeterministicAudit,
  review: DevilsAdvocateOutput
): { finalStatus: FinalPlanStatus; reason: string } {
  const highSeverityIssues = review.issuesDetected.filter(
    (issue) => issue.severity === 'High'
  );
  const mediumSeverityIssues = review.issuesDetected.filter(
    (issue) => issue.severity === 'Medium'
  );
  const highRisks = review.risks.filter((r) => r.severity === 'High');

  // Non-budget hard errors (e.g. missing categories, empty schedule/checklist)
  const unresolvedStructuralErrors = audit.hardErrors.filter(
    (err) => !err.startsWith('Allocated budget')
  );

  if (
    unresolvedStructuralErrors.length > 0 ||
    (!review.passedReview && highSeverityIssues.length > 0) ||
    audit.finalAllocatedTotal > audit.userBudget
  ) {
    return {
      finalStatus: 'NEEDS REVISION',
      reason:
        unresolvedStructuralErrors[0] ||
        highSeverityIssues[0]?.description ||
        'Critical issues remain unresolved after maximum correction rounds.',
    };
  }

  if (
    audit.budgetNormalizedToCap ||
    !review.passedReview ||
    review.riskLevel === 'High' ||
    highRisks.length > 0 ||
    mediumSeverityIssues.length > 0 ||
    audit.warnings.length > 0
  ) {
    const reasons: string[] = [];
    if (audit.budgetNormalizedToCap) {
      reasons.push('budget allocations were deterministically capped to your INR limit');
    }
    if (highRisks.length > 0 || review.riskLevel === 'High') {
      reasons.push('high-priority operational risks require active mitigation');
    } else if (mediumSeverityIssues.length > 0 || !review.passedReview) {
      reasons.push('advisory notes from Devil’s Advocate should be reviewed before booking');
    } else if (audit.warnings.length > 0) {
      reasons.push(audit.warnings[0]);
    }

    return {
      finalStatus: 'APPROVED WITH WARNINGS',
      reason: `Plan passes core feasibility checks, with notes: ${reasons.join('; ')}.`,
    };
  }

  return {
    finalStatus: 'APPROVED',
    reason:
      'All budget totals, schedule dependencies, and operational readiness checks passed deterministic validation and Devil’s Advocate review.',
  };
}
