# The Agent Trio – AI Event Planner

> **Three Minds. One Perfect Event.**  
> Hackathon Submission — **PromptWars × Syntax Squad**

**Live Demo:** `[INSERT_LIVE_DEMO_URL_HERE]`

---

## Problem Statement

Planning an event involves balancing competing constraints—strategy, vendor budgeting in Indian Rupees (INR), realistic event-day scheduling, operational checklists, and contingency planning. Traditional single-prompt AI planners frequently suffer from:

- **Arithmetic hallucinations** where category budgets quietly exceed the organizer's total budget.
- **Generic, unvalidated plans** with missing operational tasks (permits, power backup, load-in buffers, dietary tracking).
- **Lack of self-critique**, forcing users to spot scheduling overlaps, logistical gaps, and cost imbalances manually.

---

## Solution Overview

**The Agent Trio** replaces single-shot generation with a structured, multi-agent collaboration pipeline backed by deterministic application-code validation. Given four core inputs—**Event Type**, **Event Date**, **Total Budget (INR)**, and **Number of Guests** (plus optional venue/city context)—three specialized Gemini-powered agents plan, execute, audit, and refine the event in real time over a streaming backend before deterministic code verifies every financial figure.

---

## How the Three AI Agents Collaborate

```text
User Inputs (Event Type, Date, Budget in INR, Guests)
                        │
                        ▼
        ┌───────────────────────────────┐
        │   1. MASTERMIND (Strategy)    │  Defines concept, priorities,
        │   Structured JSON Blueprint   │  workstreams & spend strategy
        └───────────────┬───────────────┘
                        │ Strategy JSON
                        ▼
        ┌───────────────────────────────┐
        │   2. WORKHORSE (Execution)    │  Builds 6-category INR budget,
        │   Schedule + Budget + Tasks   │  chronological timeline & checklist
        └───────────────┬───────────────┘
                        │ Execution JSON + Deterministic Math Audit
                        ▼
        ┌───────────────────────────────┐
        │ 3. DEVIL'S ADVOCATE (Review)  │  Audits budget math, missing tasks,
        │ Risks + Critique + Verdict    │  schedule realism & operational risks
        └───────────────┬───────────────┘
                        │
          ┌─────────────┴──────────────┐
          │ Issues Found & Round < 2?  │
          └──────┬──────────────┬──────┘
             YES │              │ NO (or Round = 2)
                 ▼              ▼
    Targeted Revision Loop   Deterministic Final Validation (Code)
    (Mastermind / Workhorse  - Verifies sum(categories) <= userBudget
     / Both — Max 2 Rounds)  - Computes exact INR totals & cost/guest
                             - Assigns honest final status:
                               APPROVED | APPROVED WITH WARNINGS | NEEDS REVISION
```

1. **Mastermind – The Strategic Planner**: Analyzes event requirements, guest scale, seasonal date context, and target spend per guest to produce a structured blueprint of strategic priorities, major workstreams, and budget guidance.
2. **Workhorse – The Execution Specialist**: Consumes Mastermind's structured JSON output to build a tailored 6-category INR budget breakdown (`Venue`, `Food and Catering`, `Decoration`, `Entertainment`, `Logistics`, `Miscellaneous`), a realistic chronological schedule, an actionable preparation checklist, and field execution recommendations.
3. **Devil's Advocate – The Critical Reviewer**: Independently audits both agents' outputs alongside an authoritative deterministic math check—catching budget overruns, unrealistic timings, missing tasks, and event risks. When revisions are needed, it sends targeted feedback back to Mastermind and/or Workhorse for up to **two correction rounds** to prevent infinite loops.
4. **Deterministic Validation Engine**: Application code (never AI arithmetic alone) recalculates every sum, percentage, reserve buffer, and cost-per-guest figure, guarantees total expenditure never exceeds the user's INR budget cap, and determines an honest final status without fake approvals.

---

## Technologies Used

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend:** Node.js, Express (`server.ts`), NDJSON Streaming (`/api/plan/stream`), REST Endpoint (`/api/plan`)
- **AI & Structured Outputs:** Google `@google/genai` SDK (server-side only) using strict `responseSchema` JSON contracts with retry and fallback resilience
- **Typography & UI:** Plus Jakarta Sans, DM Sans, JetBrains Mono (`tabular-nums`), custom interactive SVG Donut Chart and live interconnected Triad Architecture visual
- **Deployment:** Docker (multi-stage Node 22 image) configured for Google Cloud Run

---

## Main Features

- **Real-Time Multi-Agent Streaming Dashboard**: Watch Mastermind, Workhorse, and Devil's Advocate transition truthfully through `Waiting`, `Planning`, `Executing`, `Reviewing`, `Needs Revision`, and `Approved` states with live output previews.
- **Validated Event Configuration & Sample Event Presets**: Built-in client and server validation for all required fields plus one-click **Sample Event** presets (Tech Startup Summit, Wedding Reception & Sangeet, College Cultural & Tech Fest) for fast hackathon demos.
- **Interactive INR Budget Breakdown**: Custom interactive SVG donut chart and 6-category breakdown table showing Indian Rupee formatting (`₹`), percentages, per-guest costs, category rationales, inclusions, and deterministic reconciliation proof.
- **Chronological Event Schedule**: Scannable run-of-show timeline with start times, durations, operational descriptions, and owners.
- **Interactive Execution Checklist**: Toggle task completion with persistent `localStorage` state, filter by `All`, `Pending`, `Completed`, or `High Priority`, track completion progress, and add custom organizer tasks.
- **Transparent Devil's Advocate Audit Report**: Displays risk level, detected issues, missing tasks, event risk register with mitigations, corrective recommendations, and the full revision round history.
- **Export & Print Ready**: Download the full structured event plan as JSON or print a clean event brief directly from the dashboard.

---

## How to Run the Project

### Prerequisites

- Node.js 20+ (Node 22 recommended)
- A valid Gemini API key (`GEMINI_API_KEY`)

### Local Setup

1. **Clone the repository and install dependencies:**
   ```bash
   npm install
   ```

2. **Create your environment file:**
   ```bash
   cp .env.example .env
   ```
   Open `.env` and set your server-side API key:
   ```env
   GEMINI_API_KEY="your-gemini-api-key-here"
   PORT=3000
   APP_URL="http://localhost:3000"
   ```
   > Never commit `.env` or expose `GEMINI_API_KEY` in frontend code.

3. **Start the full-stack development server (port 3000):**
   ```bash
   npm run dev
   ```
   Visit `http://localhost:3000`.

4. **Type-check and build for production:**
   ```bash
   npm run lint
   npm run build
   ```

---

## Deployment Instructions

### Option 1: Deploy to Google Cloud Run (Recommended)

Ensure the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) is installed and authenticated:

```bash
gcloud run deploy the-agent-trio \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --port 3000 \
  --set-env-vars NODE_ENV=production \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest
```

Once deployed, copy the Cloud Run service URL into the **Live Demo** section at the top of this README.

### Option 2: Run with Docker

```bash
docker build -t the-agent-trio .
docker run -p 3000:3000 \
  -e NODE_ENV=production \
  -e GEMINI_API_KEY="your-gemini-api-key-here" \
  the-agent-trio
```

---

## Additional Documentation

- See [`PROMPTS.md`](./PROMPTS.md) for the master build prompt, individual agent system instructions, prompt templates, and correction-loop design.
