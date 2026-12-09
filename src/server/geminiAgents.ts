import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';
import {
  REQUIRED_BUDGET_CATEGORIES,
  type DeterministicAudit,
  type DevilsAdvocateOutput,
  type EventInput,
  type MastermindOutput,
  type RawWorkhorseOutput,
} from '../types/eventPlan.ts';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    throw new AgentApiError(
      'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
      'MISSING_API_KEY',
      503
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export class AgentApiError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code: string, statusCode = 500) {
    super(message);
    this.name = 'AgentApiError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

function extractReadableErrorMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return String(parsed.error.message);
    if (parsed?.message) return String(parsed.message);
  } catch {
    const match = raw.match(/"message"\s*:\s*"([^"]+)"/);
    if (match?.[1]) return match[1];
  }
  return raw.slice(0, 220);
}

function classifyGeminiError(err: unknown, agentLabel: string): AgentApiError {
  if (err instanceof AgentApiError) return err;
  const rawMsg = err instanceof Error ? err.message : String(err);
  const lower = rawMsg.toLowerCase();
  const cleanMsg = extractReadableErrorMessage(rawMsg);

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('api key not valid')
  ) {
    return new AgentApiError(
      `${agentLabel} could not authenticate with Gemini. Please check your GEMINI_API_KEY in Settings > Secrets.`,
      'API_KEY_INVALID',
      403
    );
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return new AgentApiError(
      `${agentLabel} hit an API rate limit or quota limit. Please wait a moment and try again, or verify your key tier in Settings > Secrets.`,
      'RESOURCE_EXHAUSTED',
      429
    );
  }
  if (lower.includes('unavailable') || lower.includes('503') || lower.includes('high demand')) {
    return new AgentApiError(
      `${agentLabel} received a temporary high-demand response from Gemini. Please retry in a few seconds.`,
      'SERVICE_UNAVAILABLE',
      503
    );
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return new AgentApiError(
      `${agentLabel} encountered an unavailable model endpoint.`,
      'MODEL_NOT_FOUND',
      502
    );
  }
  return new AgentApiError(
    `${agentLabel} encountered an upstream error: ${cleanMsg}`,
    'UPSTREAM_ERROR',
    502
  );
}

function extractJsonText(rawText: string | undefined): string {
  if (!rawText) return '';
  const trimmed = rawText.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

async function generateStructuredJson<T>(params: {
  agentLabel: string;
  systemInstruction: string;
  prompt: string;
  responseSchema: Schema;
  thinkingLevel?: ThinkingLevel;
}): Promise<T> {
  const ai = getGeminiClient();
  const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; delayMs: number }> = [
    {
      model: PRIMARY_MODEL,
      thinkingLevel: params.thinkingLevel ?? ThinkingLevel.LOW,
      delayMs: 1200,
    },
    {
      model: PRIMARY_MODEL,
      thinkingLevel: params.thinkingLevel ?? ThinkingLevel.LOW,
      delayMs: 1500,
    },
    {
      model: FALLBACK_MODEL,
      thinkingLevel: ThinkingLevel.MEDIUM,
      delayMs: 0,
    },
  ];

  let lastError: unknown;

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
          thinkingConfig: {
            thinkingLevel: attempt.thinkingLevel,
          },
        },
      });

      const rawText = extractJsonText(response.text);
      if (!rawText) {
        throw new Error('Empty response returned by Gemini.');
      }

      const parsed = JSON.parse(rawText) as T;
      return parsed;
    } catch (err) {
      lastError = err;
      const classified = classifyGeminiError(err, params.agentLabel);
      // Do not retry auth or quota errors
      if (
        classified.code === 'API_KEY_INVALID' ||
        classified.code === 'MISSING_API_KEY' ||
        classified.code === 'RESOURCE_EXHAUSTED' ||
        classified.code === 'MODEL_NOT_FOUND'
      ) {
        throw classified;
      }
      if (attempt.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
      }
    }
  }

  throw classifyGeminiError(lastError, params.agentLabel);
}

const mastermindSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: {
      type: Type.STRING,
      description: 'Concise 2-3 sentence strategic summary tailored to the event type, guest scale, date, and INR budget.',
    },
    eventConcept: {
      type: Type.STRING,
      description: 'Distinctive theme, positioning, and guest experience direction.',
    },
    strategicPriorities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '4 to 5 highest-leverage strategic priorities ordered by impact.',
    },
    majorWorkstreams: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          phase: { type: Type.STRING, description: 'Workstream or phase name.' },
          objective: { type: Type.STRING, description: 'Core goal of this workstream.' },
          targetWindow: { type: Type.STRING, description: 'Realistic timing window before event date.' },
          keyDeliverables: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 to 4 concrete deliverables.',
          },
        },
        required: ['phase', 'objective', 'targetWindow', 'keyDeliverables'],
      },
      description: '4 to 5 structured execution workstreams.',
    },
    suggestedTimelineOverview: {
      type: Type.STRING,
      description: 'Realistic event-day flow overview and pacing strategy.',
    },
    budgetStrategy: {
      type: Type.STRING,
      description: 'Guidance on where to prioritize INR spend vs. optimize cost for this specific event type.',
    },
  },
  required: [
    'executiveSummary',
    'eventConcept',
    'strategicPriorities',
    'majorWorkstreams',
    'suggestedTimelineOverview',
    'budgetStrategy',
  ],
};

const workhorseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    executionSummary: {
      type: Type.STRING,
      description: 'Concise 2-3 sentence summary of the operational execution plan and cost efficiency.',
    },
    budgetBreakdown: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            description:
              'Must be one of: Venue, Food and Catering, Decoration, Entertainment, Logistics, Miscellaneous.',
          },
          allocatedAmount: {
            type: Type.INTEGER,
            description: 'Whole INR rupee amount allocated to this category.',
          },
          rationale: {
            type: Type.STRING,
            description: 'Event-specific justification for this allocation amount.',
          },
          keyInclusions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 to 4 concrete items covered by this line item.',
          },
        },
        required: ['category', 'allocatedAmount', 'rationale', 'keyInclusions'],
      },
      description:
        'Exactly 6 items covering Venue, Food and Catering, Decoration, Entertainment, Logistics, and Miscellaneous. Their sum MUST be <= totalBudget.',
    },
    schedule: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          time: { type: Type.STRING, description: 'Start time, e.g. 09:00 AM or 06:30 PM.' },
          activity: { type: Type.STRING, description: 'Clear activity title.' },
          description: { type: Type.STRING, description: 'Specific operational details of what happens.' },
          duration: { type: Type.STRING, description: 'Human-readable duration, e.g. 45 mins or 1.5 hrs.' },
          durationMinutes: { type: Type.INTEGER, description: 'Numeric duration in minutes.' },
          owner: { type: Type.STRING, description: 'Responsible team or role.' },
        },
        required: ['time', 'activity', 'description', 'duration', 'durationMinutes', 'owner'],
      },
      description: '7 to 10 realistic chronological schedule blocks with buffer transitions.',
    },
    checklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          task: { type: Type.STRING, description: 'Concrete, actionable preparation task.' },
          category: { type: Type.STRING, description: 'Workstream category (Venue, Catering, Logistics, etc.).' },
          priority: { type: Type.STRING, description: 'High, Medium, or Low.' },
          dueWindow: { type: Type.STRING, description: 'When to complete, e.g. 4 weeks before, 3 days before.' },
        },
        required: ['task', 'category', 'priority', 'dueWindow'],
      },
      description: '10 to 14 actionable preparation checklist tasks.',
    },
    executionRecommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '4 to 6 practical on-ground execution tips tailored to Indian venues, vendors, and guest count.',
    },
  },
  required: [
    'executionSummary',
    'budgetBreakdown',
    'schedule',
    'checklist',
    'executionRecommendations',
  ],
};

const devilsAdvocateSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    reviewSummary: {
      type: Type.STRING,
      description: 'Crisp, candid 2-3 sentence executive audit summary.',
    },
    riskLevel: {
      type: Type.STRING,
      description: 'Overall risk level: Low, Medium, or High.',
    },
    issuesDetected: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          area: {
            type: Type.STRING,
            description: 'Budget, Schedule, Tasks, Logistics, or Risk.',
          },
          severity: {
            type: Type.STRING,
            description: 'Low, Medium, or High.',
          },
          description: {
            type: Type.STRING,
            description: 'Specific flaw, gap, or unrealistic assumption detected.',
          },
        },
        required: ['area', 'severity', 'description'],
      },
      description: 'Specific concrete issues detected (empty array if no issues remain).',
    },
    missingTasks: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Important preparation or compliance tasks missing from the checklist.',
    },
    risks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Short risk title.' },
          severity: { type: Type.STRING, description: 'Low, Medium, or High.' },
          impact: { type: Type.STRING, description: 'What goes wrong if unmitigated.' },
          mitigation: { type: Type.STRING, description: 'Practical contingency action.' },
        },
        required: ['title', 'severity', 'impact', 'mitigation'],
      },
      description: '3 to 5 realistic operational risks and concrete mitigations.',
    },
    correctiveRecommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Specific, actionable corrective instructions for the planning agents or event organizer.',
    },
    targetAgentForRevision: {
      type: Type.STRING,
      description: 'Mastermind, Workhorse, Both, or None (if passedReview is true).',
    },
    passedReview: {
      type: Type.BOOLEAN,
      description:
        'True ONLY when budget strictly fits within user cap, schedule is feasible, and no High-severity unresolved defects remain.',
    },
  },
  required: [
    'reviewSummary',
    'riskLevel',
    'issuesDetected',
    'missingTasks',
    'risks',
    'correctiveRecommendations',
    'targetAgentForRevision',
    'passedReview',
  ],
};

export async function runMastermindAgent(
  input: EventInput,
  revisionContext?: {
    round: number;
    previousPlan: MastermindOutput;
    reviewFeedback: DevilsAdvocateOutput;
  }
): Promise<MastermindOutput> {
  const systemInstruction = `You are MASTERMIND, the Strategic Event Planner in "The Agent Trio".
Your job is to craft a sharp, realistic, culturally grounded event strategy for events budgeted in Indian Rupees (INR).
Understand the event scale (budget per guest: ₹${Math.round(input.totalBudget / input.guestCount).toLocaleString('en-IN')}), seasonal context of the event date (${input.eventDate}), and operational priorities.
Keep prose clear, concrete, and executive-grade—no fluff or generic clichés.`;

  const prompt = revisionContext
    ? `REVISION ROUND ${revisionContext.round}: Refine the event strategy based on Devil's Advocate's audit feedback.

EVENT INPUT:
${JSON.stringify(input, null, 2)}

YOUR PREVIOUS STRATEGY:
${JSON.stringify(revisionContext.previousPlan, null, 2)}

DEVIL'S ADVOCATE FEEDBACK:
${JSON.stringify(revisionContext.reviewFeedback, null, 2)}

Address every strategic gap, timeline realism issue, or risk raised above and produce an upgraded Mastermind strategy JSON.`
    : `Create the strategic blueprint for this event.

EVENT INPUT:
- Event Type: ${input.eventType}
- Event Date: ${input.eventDate}
- Total Budget: ₹${input.totalBudget.toLocaleString('en-IN')} INR
- Guest Count: ${input.guestCount} guests (target ~₹${Math.round(input.totalBudget / input.guestCount).toLocaleString('en-IN')} per guest)
${input.notes ? `- Organizer Notes: ${input.notes}` : ''}

Break the event into major workstreams, identify strategic priorities, suggest a realistic event-day flow overview, and provide budget allocation guidance tailored specifically to a "${input.eventType}" in India.`;

  const result = await generateStructuredJson<MastermindOutput>({
    agentLabel: 'Mastermind',
    systemInstruction,
    prompt,
    responseSchema: mastermindSchema,
    thinkingLevel: ThinkingLevel.LOW,
  });

  return {
    executiveSummary: result.executiveSummary || 'Strategic event blueprint created.',
    eventConcept: result.eventConcept || input.eventType,
    strategicPriorities: Array.isArray(result.strategicPriorities)
      ? result.strategicPriorities.slice(0, 6)
      : [],
    majorWorkstreams: Array.isArray(result.majorWorkstreams)
      ? result.majorWorkstreams.slice(0, 6)
      : [],
    suggestedTimelineOverview:
      result.suggestedTimelineOverview || 'Phased event-day flow with vendor load-in and guest reception.',
    budgetStrategy:
      result.budgetStrategy || 'Allocate funds proportionally to high-impact guest touchpoints with contingency.',
  };
}

export async function runWorkhorseAgent(
  input: EventInput,
  mastermindPlan: MastermindOutput,
  revisionContext?: {
    round: number;
    previousWorkhorse: RawWorkhorseOutput;
    previousAudit: DeterministicAudit;
    reviewFeedback: DevilsAdvocateOutput;
  }
): Promise<RawWorkhorseOutput> {
  const categoriesList = REQUIRED_BUDGET_CATEGORIES.join(', ');
  const systemInstruction = `You are WORKHORSE, the Execution Specialist in "The Agent Trio".
You turn Mastermind's strategy into a concrete, realistic event schedule, INR budget breakdown, preparation checklist, and execution recommendations.

CRITICAL BUDGET RULES:
1. You MUST include ALL 6 exact category names: ${categoriesList}.
2. Tailor allocations specifically to the event type ("${input.eventType}"), guest count (${input.guestCount}), and budget (₹${input.totalBudget})—do NOT use generic fixed percentages.
3. The exact sum of all 6 allocatedAmount integers MUST BE LESS THAN OR EQUAL TO ${input.totalBudget} (aim for 94%–99% utilization, leaving a small unallocated safety reserve or explicit Miscellaneous contingency).
4. Check your own arithmetic carefully so the sum NEVER exceeds ${input.totalBudget}.
5. Schedule must be chronological, realistic for the guest count, include setup/load-in and transition buffers, and avoid impossible overlaps.`;

  const prompt = revisionContext
    ? `REVISION ROUND ${revisionContext.round}: Fix every issue flagged by the Deterministic Audit and Devil's Advocate.

EVENT INPUT:
${JSON.stringify(input, null, 2)}

MASTERMIND STRATEGY:
${JSON.stringify(mastermindPlan, null, 2)}

PREVIOUS WORKHORSE PLAN:
${JSON.stringify(revisionContext.previousWorkhorse, null, 2)}

DETERMINISTIC MATH AUDIT OF PREVIOUS PLAN:
${JSON.stringify(revisionContext.previousAudit, null, 2)}

DEVIL'S ADVOCATE CRITIQUE:
${JSON.stringify(revisionContext.reviewFeedback, null, 2)}

Produce a corrected Workhorse execution plan that:
- Strictly keeps the sum of the 6 budget categories <= ₹${input.totalBudget}
- Incorporates all missing tasks into the checklist
- Fixes any schedule feasibility or buffer issues
- Mitigates the operational risks highlighted.`
    : `Translate Mastermind's strategic blueprint into a detailed, ready-to-execute event plan.

EVENT INPUT:
- Event Type: ${input.eventType}
- Event Date: ${input.eventDate}
- Total Available Budget: ₹${input.totalBudget} INR (HARD CEILING — sum of categories must not exceed ${input.totalBudget})
- Guest Count: ${input.guestCount}
${input.notes ? `- Organizer Notes: ${input.notes}` : ''}

MASTERMIND STRATEGIC BLUEPRINT:
${JSON.stringify(mastermindPlan, null, 2)}

Generate the 6-category INR budget breakdown (${categoriesList}), chronological event-day schedule (7–10 blocks), actionable preparation checklist (10–14 tasks), and practical execution recommendations.`;

  return generateStructuredJson<RawWorkhorseOutput>({
    agentLabel: 'Workhorse',
    systemInstruction,
    prompt,
    responseSchema: workhorseSchema,
    thinkingLevel: ThinkingLevel.LOW,
  });
}

export async function runDevilsAdvocateAgent(
  input: EventInput,
  mastermindPlan: MastermindOutput,
  workhorsePlan: RawWorkhorseOutput,
  audit: DeterministicAudit,
  round: number
): Promise<DevilsAdvocateOutput> {
  const systemInstruction = `You are DEVIL'S ADVOCATE, the Critical Reviewer in "The Agent Trio".
Your responsibility is to rigorously audit the Mastermind strategy and Workhorse execution plan against real-world Indian event execution constraints and the deterministic math audit provided by the application.

AUDIT CRITERIA:
1. Budget integrity: If the deterministic audit reports budgetWasOverLimit=true, hardErrors, or missingCategories, you MUST set passedReview=false and instruct Workhorse to fix the exact overage or missing category. Also scrutinize unrealistic per-guest food/venue estimates for ${input.guestCount} guests in ₹${input.totalBudget.toLocaleString('en-IN')}.
2. Schedule feasibility: Check for missing setup/soundcheck buffers, unrealistic meal turnover for ${input.guestCount} guests, or abrupt transitions.
3. Missing tasks: Check for critical omissions (venue permits/NOCs, backup power/DG set, AV rehearsals, dietary/allergen tracking, vendor payment milestones, guest parking/signage, rain/weather backup depending on date ${input.eventDate}).
4. Decision calibration:
   - On Round 0 (initial draft), be thorough and critical—if there are genuine high-impact omissions, budget errors, unrealistic timings, or unaddressed operational risks, set passedReview=false with clear, specific correctiveRecommendations so the agents refine the plan.
   - If the plan is genuinely strong, mathematically valid (sum <= userBudget), complete, and realistic—especially after revisions in Round 1 or 2—do NOT nitpick arbitrarily; set passedReview=true with targetAgentForRevision="None" and note only residual real-world risks to monitor.`;

  const prompt = `AUDIT ROUND ${round} (0 = initial draft, 1–2 = post-revision audit).

EVENT INPUT:
${JSON.stringify(input, null, 2)}

DETERMINISTIC APPLICATION AUDIT (AUTHORITATIVE MATH):
${JSON.stringify(audit, null, 2)}

MASTERMIND PLAN:
${JSON.stringify(mastermindPlan, null, 2)}

WORKHORSE EXECUTION PLAN:
${JSON.stringify(workhorsePlan, null, 2)}

Perform a thorough, honest critical review and return your structured JSON audit.`;

  const raw = await generateStructuredJson<DevilsAdvocateOutput>({
    agentLabel: "Devil's Advocate",
    systemInstruction,
    prompt,
    responseSchema: devilsAdvocateSchema,
    thinkingLevel: ThinkingLevel.LOW,
  });

  const riskLevel =
    raw.riskLevel === 'Low' || raw.riskLevel === 'Medium' || raw.riskLevel === 'High'
      ? raw.riskLevel
      : 'Medium';

  const targetAgentForRevision =
    raw.targetAgentForRevision === 'Mastermind' ||
    raw.targetAgentForRevision === 'Workhorse' ||
    raw.targetAgentForRevision === 'Both' ||
    raw.targetAgentForRevision === 'None'
      ? raw.targetAgentForRevision
      : raw.passedReview
        ? 'None'
        : 'Workhorse';

  const issuesDetected = Array.isArray(raw.issuesDetected)
    ? raw.issuesDetected
        .filter((i) => i && typeof i.description === 'string' && i.description.trim())
        .map((i) => ({
          area:
            i.area === 'Budget' ||
            i.area === 'Schedule' ||
            i.area === 'Tasks' ||
            i.area === 'Logistics' ||
            i.area === 'Risk'
              ? i.area
              : ('Risk' as const),
          severity:
            i.severity === 'Low' || i.severity === 'Medium' || i.severity === 'High'
              ? i.severity
              : ('Medium' as const),
          description: i.description.trim(),
        }))
    : [];

  const risks = Array.isArray(raw.risks)
    ? raw.risks
        .filter((r) => r && typeof r.title === 'string' && r.title.trim())
        .map((r) => ({
          title: r.title.trim(),
          severity:
            r.severity === 'Low' || r.severity === 'Medium' || r.severity === 'High'
              ? r.severity
              : ('Medium' as const),
          impact: typeof r.impact === 'string' ? r.impact.trim() : 'Potential operational disruption.',
          mitigation:
            typeof r.mitigation === 'string'
              ? r.mitigation.trim()
              : 'Assign contingency buffer and backup vendor.',
        }))
    : [];

  // Enforce consistency: if deterministic audit found hard errors, Devil's Advocate cannot pass review
  const passedReview =
    audit.hardErrors.length > 0 ? false : Boolean(raw.passedReview);

  return {
    reviewSummary: raw.reviewSummary || 'Critical review completed.',
    riskLevel,
    issuesDetected,
    missingTasks: Array.isArray(raw.missingTasks)
      ? raw.missingTasks.filter((t) => typeof t === 'string' && t.trim())
      : [],
    risks,
    correctiveRecommendations: Array.isArray(raw.correctiveRecommendations)
      ? raw.correctiveRecommendations.filter((c) => typeof c === 'string' && c.trim())
      : [],
    targetAgentForRevision: passedReview
      ? 'None'
      : targetAgentForRevision === 'None'
        ? 'Workhorse'
        : targetAgentForRevision,
    passedReview,
  };
}
