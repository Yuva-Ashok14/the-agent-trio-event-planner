import { AlertCircle, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AgentCardsSection } from './components/AgentCardsSection';
import { AgentTriadVisual } from './components/AgentTriadVisual';
import { EventConfigForm } from './components/EventConfigForm';
import { EventPlanDashboard } from './components/EventPlanDashboard';
import { Header } from './components/Header';
import type {
  AgentId,
  AgentStatus,
  CompleteEventPlan,
  DeterministicAudit,
  DevilsAdvocateOutput,
  EventInput,
  MastermindOutput,
  WorkhorseOutput,
  WorkflowStage,
  WorkflowStreamEvent,
} from './types/eventPlan';
import { getDefaultFutureDate } from './utils/formatters';

const STORAGE_KEY = 'agent_trio_saved_plan_v1';

const INITIAL_STATUSES: Record<AgentId, AgentStatus> = {
  mastermind: 'Waiting',
  workhorse: 'Waiting',
  devils_advocate: 'Waiting',
};

const INITIAL_DETAILS: Record<AgentId, string> = {
  mastermind: '',
  workhorse: '',
  devils_advocate: '',
};

const EMPTY_INPUT: EventInput = {
  eventType: '',
  eventDate: getDefaultFutureDate(45),
  totalBudget: 0,
  guestCount: 0,
  notes: '',
};

export default function App() {
  const [formInput, setFormInput] = useState<EventInput>(EMPTY_INPUT);
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});

  const [isGenerating, setIsGenerating] = useState(false);
  const [stage, setStage] = useState<WorkflowStage>('idle');
  const [stageMessage, setStageMessage] = useState('');
  const [currentRound, setCurrentRound] = useState(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [agentStatuses, setAgentStatuses] =
    useState<Record<AgentId, AgentStatus>>(INITIAL_STATUSES);
  const [agentDetails, setAgentDetails] =
    useState<Record<AgentId, string>>(INITIAL_DETAILS);

  const [mastermindOutput, setMastermindOutput] = useState<MastermindOutput | null>(null);
  const [workhorseOutput, setWorkhorseOutput] = useState<WorkhorseOutput | null>(null);
  const [workhorseAudit, setWorkhorseAudit] = useState<DeterministicAudit | null>(null);
  const [devilsAdvocateOutput, setDevilsAdvocateOutput] =
    useState<DevilsAdvocateOutput | null>(null);

  const [finalPlan, setFinalPlan] = useState<CompleteEventPlan | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const dashboardAnchorRef = useRef<HTMLDivElement | null>(null);

  // Hydrate previously generated plan + checklist state from localStorage
  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem(STORAGE_KEY);
      if (!savedRaw) return;
      const saved = JSON.parse(savedRaw) as CompleteEventPlan;
      if (saved && saved.input && saved.mastermind && saved.workhorse && saved.devilsAdvocate) {
        setFinalPlan(saved);
        setFormInput(saved.input);
        setMastermindOutput(saved.mastermind);
        setWorkhorseOutput(saved.workhorse);
        setWorkhorseAudit(saved.audit);
        setDevilsAdvocateOutput(saved.devilsAdvocate);
        setCurrentRound(saved.correctionRoundsUsed);
        setStage('complete');
        setStageMessage(`Restored saved plan — Status: ${saved.finalStatus}`);
        setAgentStatuses({
          mastermind: 'Approved',
          workhorse: saved.finalStatus === 'NEEDS REVISION' ? 'Needs Revision' : 'Approved',
          devils_advocate:
            saved.finalStatus === 'NEEDS REVISION' ? 'Needs Revision' : 'Approved',
        });
      }
    } catch {
      // Ignore corrupt localStorage entries
    }
  }, []);

  // Persist final plan changes (including interactive checklist toggles)
  useEffect(() => {
    if (!finalPlan) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(finalPlan));
    } catch {
      // Ignore storage quota errors
    }
  }, [finalPlan]);

  const handleAbort = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsGenerating(false);
    setStage('idle');
    setStageMessage('Plan generation stopped by user.');
    setAgentStatuses((prev) => ({
      mastermind: prev.mastermind === 'Planning' ? 'Waiting' : prev.mastermind,
      workhorse: prev.workhorse === 'Executing' ? 'Waiting' : prev.workhorse,
      devils_advocate:
        prev.devils_advocate === 'Reviewing' ? 'Waiting' : prev.devils_advocate,
    }));
  };

  const handleNewPlan = () => {
    if (isGenerating) return;
    setFinalPlan(null);
    setMastermindOutput(null);
    setWorkhorseOutput(null);
    setWorkhorseAudit(null);
    setDevilsAdvocateOutput(null);
    setAgentStatuses(INITIAL_STATUSES);
    setAgentDetails(INITIAL_DETAILS);
    setStage('idle');
    setStageMessage('');
    setCurrentRound(0);
    setErrorBanner(null);
    setServerFieldErrors({});
    setFormInput({
      ...EMPTY_INPUT,
      eventDate: getDefaultFutureDate(45),
    });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStreamEvent = (event: WorkflowStreamEvent) => {
    switch (event.type) {
      case 'stage':
        setStage(event.stage);
        setCurrentRound(event.round);
        setStageMessage(event.message);
        break;
      case 'agent_status':
        setAgentStatuses((prev) => ({ ...prev, [event.agent]: event.status }));
        if (event.detail) {
          setAgentDetails((prev) => ({ ...prev, [event.agent]: event.detail! }));
        }
        setCurrentRound(event.round);
        break;
      case 'mastermind_output':
        setMastermindOutput(event.output);
        setCurrentRound(event.round);
        break;
      case 'workhorse_output':
        setWorkhorseOutput(event.output);
        setWorkhorseAudit(event.audit);
        setCurrentRound(event.round);
        break;
      case 'devils_advocate_output':
        setDevilsAdvocateOutput(event.output);
        setCurrentRound(event.round);
        break;
      case 'complete':
        setFinalPlan(event.plan);
        setMastermindOutput(event.plan.mastermind);
        setWorkhorseOutput(event.plan.workhorse);
        setWorkhorseAudit(event.plan.audit);
        setDevilsAdvocateOutput(event.plan.devilsAdvocate);
        setCurrentRound(event.plan.correctionRoundsUsed);
        setStage('complete');
        setStageMessage(`Event plan finalized — Status: ${event.plan.finalStatus}`);
        setTimeout(() => {
          dashboardAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 180);
        break;
      case 'error':
        setErrorBanner(event.message);
        setStage('error');
        setStageMessage('Workflow stopped due to an API error.');
        setAgentStatuses((prev) => ({
          mastermind: prev.mastermind === 'Planning' ? 'Error' : prev.mastermind,
          workhorse: prev.workhorse === 'Executing' ? 'Error' : prev.workhorse,
          devils_advocate:
            prev.devils_advocate === 'Reviewing' ? 'Error' : prev.devils_advocate,
        }));
        break;
      default:
        break;
    }
  };

  const handleGenerate = async (validatedInput: EventInput) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsGenerating(true);
    setErrorBanner(null);
    setServerFieldErrors({});
    setFinalPlan(null);
    setMastermindOutput(null);
    setWorkhorseOutput(null);
    setWorkhorseAudit(null);
    setDevilsAdvocateOutput(null);
    setCurrentRound(0);
    setStage('mastermind');
    setStageMessage('Connecting to The Agent Trio backend pipeline...');
    setAgentStatuses(INITIAL_STATUSES);
    setAgentDetails(INITIAL_DETAILS);

    try {
      const response = await fetch('/api/plan/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validatedInput),
        signal: controller.signal,
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        if (body.fieldErrors) {
          setServerFieldErrors(body.fieldErrors);
        }
        throw new Error(
          body.error || `Request failed with status ${response.status}.`
        );
      }

      if (!response.body) {
        throw new Error('Server did not return a readable event stream.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const parsed = JSON.parse(trimmed) as WorkflowStreamEvent;
            handleStreamEvent(parsed);
          } catch {
            // Skip partial malformed line
          }
        }
      }

      if (buffer.trim()) {
        try {
          const parsed = JSON.parse(buffer.trim()) as WorkflowStreamEvent;
          handleStreamEvent(parsed);
        } catch {
          // Ignore trailing noise
        }
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach the planning server. Please try again.';
      setErrorBanner(message);
      setStage('error');
      setStageMessage('Unable to complete event plan.');
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  };

  const handleToggleChecklistTask = (taskId: string) => {
    setFinalPlan((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        workhorse: {
          ...prev.workhorse,
          checklist: prev.workhorse.checklist.map((item) =>
            item.id === taskId ? { ...item, completed: !item.completed } : item
          ),
        },
      };
    });
  };

  const handleAddChecklistTask = (
    task: string,
    priority: 'High' | 'Medium' | 'Low'
  ) => {
    setFinalPlan((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        workhorse: {
          ...prev.workhorse,
          checklist: [
            ...prev.workhorse.checklist,
            {
              id: `custom-${Date.now()}`,
              task,
              category: 'Custom',
              priority,
              dueWindow: 'Organizer added',
              completed: false,
            },
          ],
        },
      };
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        hasPlan={Boolean(finalPlan)}
        isGenerating={isGenerating}
        onNewPlan={handleNewPlan}
      />

      <main className="flex-1 mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-14">
        {/* HERO + EVENT CONFIGURATION WORKBENCH */}
        <section
          id="planner"
          className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch"
        >
          {/* Hero Narrative & Triad Architecture Visual */}
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <p className="text-sm font-medium text-indigo-300 tracking-wide">
                Three Minds. One Perfect Event.
              </p>

              <h1
                className="font-display mt-3 text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.1]"
                style={{ textWrap: 'balance' }}
              >
                Plan Smarter. Execute Better.
              </h1>

              <p className="mt-4 text-base text-slate-300 leading-relaxed max-w-xl">
                Provide your event type, date, INR budget, and guest count. Mastermind builds the strategy, Workhorse turns it into a schedule and category budget, and Devil&apos;s Advocate audits every detail before deterministic code verifies your numbers.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
                <span>Structured Agent-to-Agent Handoffs</span>
                <span aria-hidden="true">·</span>
                <span>Up to 2 Automated Revision Rounds</span>
                <span aria-hidden="true">·</span>
                <span>Deterministic INR Budget Verification</span>
              </div>
            </div>

            <AgentTriadVisual
              statuses={agentStatuses}
              currentRound={currentRound}
              isGenerating={isGenerating}
            />
          </div>

          {/* Event Configuration Form */}
          <div className="lg:col-span-6">
            <EventConfigForm
              value={formInput}
              onChange={setFormInput}
              onSubmit={handleGenerate}
              onAbort={handleAbort}
              isGenerating={isGenerating}
              serverFieldErrors={serverFieldErrors}
            />
          </div>
        </section>

        {/* ERROR BANNER */}
        {errorBanner && (
          <div
            role="alert"
            className="glass-panel rounded-2xl border-rose-400/35 bg-rose-950/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-sm font-semibold text-rose-200">
                  Unable to complete multi-agent workflow
                </h3>
                <p className="mt-1 text-sm text-slate-300">{errorBanner}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleGenerate(formInput)}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/25 whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* THREE COLLABORATING AGENT CARDS */}
        <AgentCardsSection
          statuses={agentStatuses}
          details={agentDetails}
          stage={stage}
          stageMessage={stageMessage}
          currentRound={currentRound}
          mastermindOutput={mastermindOutput}
          workhorseOutput={workhorseOutput}
          workhorseAudit={workhorseAudit}
          devilsAdvocateOutput={devilsAdvocateOutput}
        />

        {/* FINAL EVENT PLAN DASHBOARD */}
        <div ref={dashboardAnchorRef}>
          {finalPlan ? (
            <EventPlanDashboard
              plan={finalPlan}
              onToggleTask={handleToggleChecklistTask}
              onAddTask={handleAddChecklistTask}
            />
          ) : (
            !isGenerating && (
              <section className="glass-panel rounded-2xl p-8 sm:p-10 text-center">
                <h3 className="font-display text-lg font-semibold text-white">
                  Your Validated Event Blueprint Will Appear Here
                </h3>
                <p className="mt-2 text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
                  Configure your event above or click <strong className="text-slate-200">Sample Event</strong> to watch Mastermind, Workhorse, and Devil&apos;s Advocate collaborate on an INR budget breakdown, event-day schedule, and interactive checklist.
                </p>
              </section>
            )
          )}
        </div>
      </main>

      <footer className="mt-12 border-t border-white/[0.08] py-6 no-print">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>The Agent Trio — Three Minds. One Perfect Event.</span>
          <span>PromptWars × Syntax Squad · Multi-Agent Event Planner</span>
        </div>
      </footer>
    </div>
  );
}
