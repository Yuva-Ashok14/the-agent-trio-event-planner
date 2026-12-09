# Prompt Engineering & Multi-Agent Architecture (`PROMPTS.md`)

This document captures the master build prompt used to create **The Agent Trio – AI Event Planner** for **PromptWars × Syntax Squad**, the exact system instructions and structured prompts used by each of the three AI agents, and how the bounded correction workflow operates.

---

## 1. Main Project-Building Prompt

The application was architected and generated from the following specification prompt:

> **PROJECT: THE AGENT TRIO – AI EVENT PLANNER (Hackathon: PromptWars × Syntax Squad)**
>
> Build a complete, fully functional, premium-quality AI Event Planner web application named **"The Agent Trio"** with tagline **"Three Minds. One Perfect Event."**
>
> **Core Problem Statement:**  
> The user provides Event Type, Event Date, Total Budget (INR), and Number of Guests. Three AI agents collaborate using structured JSON outputs to generate and validate a complete event plan:
> - **Agent 1: Mastermind – The Strategic Planner**: Understands event requirements, breaks the event into major workstreams, ranks strategic priorities, defines an execution strategy, and proposes a realistic timeline flow.
> - **Agent 2: Workhorse – The Execution Specialist**: Consumes Mastermind's output to produce a detailed event schedule with timings, a tailored 6-category INR budget breakdown (`Venue`, `Food and Catering`, `Decoration`, `Entertainment`, `Logistics`, `Miscellaneous`), cost per guest, an interactive preparation checklist, and practical execution recommendations.
> - **Agent 3: Devil's Advocate – The Critical Reviewer**: Reviews the complete plan to detect budget calculation errors, missing tasks, unrealistic schedules, and event risks; sends corrective feedback back to the relevant planning agent(s) for up to **two correction rounds**; and approves the final plan only when it passes validation.
>
> **Engineering & UX Requirements:**
> - React, TypeScript, Tailwind CSS, Lucide icons, and server-side Gemini API integration (`@google/genai`) so API keys are never exposed in frontend code.
> - Deep navy (`#080B18`) premium SaaS dashboard with subtle blue/indigo/purple ambient gradients, frosted glass cards, custom interconnected triad logo, live three-agent status cards, interactive budget breakdown chart, chronological schedule timeline, interactive checklist, Devil's Advocate audit panel, and one-click Sample Event presets.
> - Deterministic application-code validation for all budget math so total allocated expenditure never exceeds the user's INR budget, honest final statuses (`APPROVED`, `APPROVED WITH WARNINGS`, `NEEDS REVISION`), graceful error handling, `Dockerfile` for Cloud Run, `.env.example`, and `README.md`.

---

## 2. Agent Prompts & System Instructions

All three agents run exclusively on the server (`src/server/geminiAgents.ts`) using `@google/genai` with `responseMimeType: "application/json"` and strict `responseSchema` enforcement.

### Agent 1: Mastermind (Strategic Planner)

**System Instruction:**
```text
You are MASTERMIND, the Strategic Event Planner in "The Agent Trio".
Your job is to craft a sharp, realistic, culturally grounded event strategy for events budgeted in Indian Rupees (INR).
Understand the event scale (budget per guest: ₹{budgetPerGuest}), seasonal context of the event date ({eventDate}), and operational priorities.
Keep prose clear, concrete, and executive-grade—no fluff or generic clichés.
```

**Initial Pass Prompt:**
```text
Create the strategic blueprint for this event.

EVENT INPUT:
- Event Type: {eventType}
- Event Date: {eventDate}
- Total Budget: ₹{totalBudget} INR
- Guest Count: {guestCount} guests (target ~₹{budgetPerGuest} per guest)
- Organizer Notes: {notes} (if provided)

Break the event into major workstreams, identify strategic priorities, suggest a realistic event-day flow overview, and provide budget allocation guidance tailored specifically to a "{eventType}" in India.
```

**Revision Round Prompt (when targeted by Devil's Advocate):**
```text
REVISION ROUND {round}: Refine the event strategy based on Devil's Advocate's audit feedback.

EVENT INPUT: {inputJson}
YOUR PREVIOUS STRATEGY: {previousPlanJson}
DEVIL'S ADVOCATE FEEDBACK: {reviewFeedbackJson}

Address every strategic gap, timeline realism issue, or risk raised above and produce an upgraded Mastermind strategy JSON.
```

**Structured JSON Output Contract:** `executiveSummary`, `eventConcept`, `strategicPriorities[]`, `majorWorkstreams[]` (`phase`, `objective`, `targetWindow`, `keyDeliverables[]`), `suggestedTimelineOverview`, `budgetStrategy`.

---

### Agent 2: Workhorse (Execution Specialist)

**System Instruction:**
```text
You are WORKHORSE, the Execution Specialist in "The Agent Trio".
You turn Mastermind's strategy into a concrete, realistic event schedule, INR budget breakdown, preparation checklist, and execution recommendations.

CRITICAL BUDGET RULES:
1. You MUST include ALL 6 exact category names: Venue, Food and Catering, Decoration, Entertainment, Logistics, Miscellaneous.
2. Tailor allocations specifically to the event type ("{eventType}"), guest count ({guestCount}), and budget (₹{totalBudget})—do NOT use generic fixed percentages.
3. The exact sum of all 6 allocatedAmount integers MUST BE LESS THAN OR EQUAL TO {totalBudget} (aim for 94%–99% utilization, leaving a small unallocated safety reserve or explicit Miscellaneous contingency).
4. Check your own arithmetic carefully so the sum NEVER exceeds {totalBudget}.
5. Schedule must be chronological, realistic for the guest count, include setup/load-in and transition buffers, and avoid impossible overlaps.
```

**Initial Pass Prompt:**
```text
Translate Mastermind's strategic blueprint into a detailed, ready-to-execute event plan.

EVENT INPUT:
- Event Type: {eventType}
- Event Date: {eventDate}
- Total Available Budget: ₹{totalBudget} INR (HARD CEILING — sum of categories must not exceed {totalBudget})
- Guest Count: {guestCount}
- Organizer Notes: {notes} (if provided)

MASTERMIND STRATEGIC BLUEPRINT: {mastermindPlanJson}

Generate the 6-category INR budget breakdown (Venue, Food and Catering, Decoration, Entertainment, Logistics, Miscellaneous), chronological event-day schedule (7–10 blocks), actionable preparation checklist (10–14 tasks), and practical execution recommendations.
```

**Revision Round Prompt (when targeted by Devil's Advocate or Deterministic Audit):**
```text
REVISION ROUND {round}: Fix every issue flagged by the Deterministic Audit and Devil's Advocate.

EVENT INPUT: {inputJson}
MASTERMIND STRATEGY: {mastermindPlanJson}
PREVIOUS WORKHORSE PLAN: {previousWorkhorseJson}
DETERMINISTIC MATH AUDIT OF PREVIOUS PLAN: {previousAuditJson}
DEVIL'S ADVOCATE CRITIQUE: {reviewFeedbackJson}

Produce a corrected Workhorse execution plan that:
- Strictly keeps the sum of the 6 budget categories <= ₹{totalBudget}
- Incorporates all missing tasks into the checklist
- Fixes any schedule feasibility or buffer issues
- Mitigates the operational risks highlighted.
```

**Structured JSON Output Contract:** `executionSummary`, `budgetBreakdown[]` (6 categories with `allocatedAmount`, `rationale`, `keyInclusions[]`), `schedule[]` (`time`, `activity`, `description`, `duration`, `durationMinutes`, `owner`), `checklist[]` (`task`, `category`, `priority`, `dueWindow`), `executionRecommendations[]`.

---

### Agent 3: Devil's Advocate (Critical Reviewer)

**System Instruction:**
```text
You are DEVIL'S ADVOCATE, the Critical Reviewer in "The Agent Trio".
Your responsibility is to rigorously audit the Mastermind strategy and Workhorse execution plan against real-world Indian event execution constraints and the deterministic math audit provided by the application.

AUDIT CRITERIA:
1. Budget integrity: If the deterministic audit reports budgetWasOverLimit=true, hardErrors, or missingCategories, you MUST set passedReview=false and instruct Workhorse to fix the exact overage or missing category. Also scrutinize unrealistic per-guest food/venue estimates for {guestCount} guests in ₹{totalBudget}.
2. Schedule feasibility: Check for missing setup/soundcheck buffers, unrealistic meal turnover for {guestCount} guests, or abrupt transitions.
3. Missing tasks: Check for critical omissions (venue permits/NOCs, backup power/DG set, AV rehearsals, dietary/allergen tracking, vendor payment milestones, guest parking/signage, rain/weather backup depending on date {eventDate}).
4. Decision calibration:
   - On Round 0 (initial draft), be thorough and critical—if there are genuine high-impact omissions, budget errors, unrealistic timings, or unaddressed operational risks, set passedReview=false with clear, specific correctiveRecommendations so the agents refine the plan.
   - If the plan is genuinely strong, mathematically valid (sum <= userBudget), complete, and realistic—especially after revisions in Round 1 or 2—do NOT nitpick arbitrarily; set passedReview=true with targetAgentForRevision="None" and note only residual real-world risks to monitor.
```

**Audit Prompt:**
```text
AUDIT ROUND {round} (0 = initial draft, 1–2 = post-revision audit).

EVENT INPUT: {inputJson}
DETERMINISTIC APPLICATION AUDIT (AUTHORITATIVE MATH): {auditJson}
MASTERMIND PLAN: {mastermindPlanJson}
WORKHORSE EXECUTION PLAN: {workhorsePlanJson}

Perform a thorough, honest critical review and return your structured JSON audit.
```

**Structured JSON Output Contract:** `reviewSummary`, `riskLevel` (`Low` | `Medium` | `High`), `issuesDetected[]` (`area`, `severity`, `description`), `missingTasks[]`, `risks[]` (`title`, `severity`, `impact`, `mitigation`), `correctiveRecommendations[]`, `targetAgentForRevision` (`Mastermind` | `Workhorse` | `Both` | `None`), `passedReview` (`boolean`).

---

## 3. Bounded Correction Workflow & Deterministic Validation

The orchestration engine (`src/server/orchestrator.ts`) and deterministic auditor (`src/server/validation.ts`) guarantee reliability and prevent infinite loops:

1. **Pass 0 (Initial Collaboration)**:
   - **Mastermind** generates the strategic blueprint JSON.
   - **Workhorse** receives Mastermind's JSON and builds the budget, schedule, and checklist.
   - **Deterministic Math Audit** runs in TypeScript before Devil's Advocate even sees the plan: it verifies all 6 mandatory budget categories exist, sums allocations in code, flags any overage above `userBudget`, calculates exact `costPerGuest`, and checks minimum schedule/checklist completeness.
   - **Devil's Advocate** receives Mastermind's JSON, Workhorse's JSON, and the authoritative deterministic audit JSON. If the deterministic audit contains any `hardErrors`, application code enforces `passedReview = false` so no invalid plan can sneak through.

2. **Targeted Correction Rounds (`MAX_CORRECTION_ROUNDS = 2`)**:
   - A revision round triggers if `hardErrors.length > 0`, `passedReview === false`, or any `High`-severity issue is detected, **while `correctionRound < 2`**.
   - Feedback is routed specifically to `targetAgentForRevision` (`Mastermind`, `Workhorse`, or `Both`). When `Mastermind` updates strategy, `Workhorse` also re-runs so the execution plan stays synchronized with the updated blueprint.
   - Each revision round is logged in `revisionHistory` (displayed transparently in the UI) and re-audited by Devil's Advocate.
   - The loop exits immediately once Devil's Advocate approves with no high-severity issues, or once 2 correction rounds have completed.

3. **Step 5: Final Deterministic Validation & Honest Status**:
   - Application code performs a final authoritative pass over the 6 budget categories, computing exact INR totals, percentages, remaining reserve buffer, and cost per guest.
   - If an AI draft still slightly exceeded the user's INR cap after 2 rounds, deterministic scaling caps category allocations strictly to `<= userBudget` and records `budgetNormalizedToCap = true` (transparently informing the user rather than silently hiding it).
   - Final plan status is determined strictly by code:
     - **`APPROVED`**: Zero structural errors, zero deterministic cap adjustments, Devil's Advocate passed review, and no unresolved high-severity risks or medium/high defects.
     - **`APPROVED WITH WARNINGS`**: Core feasibility and budget ceiling pass, with residual medium advisories, high-priority risks to monitor, or deterministic budget capping applied.
     - **`NEEDS REVISION`**: Unresolved structural errors or high-severity defects remain after the maximum 2 correction rounds.
