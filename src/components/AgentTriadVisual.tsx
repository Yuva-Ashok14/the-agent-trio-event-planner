import type { AgentId, AgentStatus } from '../types/eventPlan';

interface AgentTriadVisualProps {
  statuses: Record<AgentId, AgentStatus>;
  currentRound: number;
  isGenerating: boolean;
}

function isWorking(status: AgentStatus): boolean {
  return status === 'Planning' || status === 'Executing' || status === 'Reviewing';
}

export function AgentTriadVisual({
  statuses,
  currentRound,
  isGenerating,
}: AgentTriadVisualProps) {
  const mActive = isWorking(statuses.mastermind);
  const wActive = isWorking(statuses.workhorse);
  const dActive = isWorking(statuses.devils_advocate);

  const mDone = statuses.mastermind === 'Approved';
  const wDone = statuses.workhorse === 'Approved';
  const dDone = statuses.devils_advocate === 'Approved';
  const revisionEdgeActive =
    statuses.devils_advocate === 'Needs Revision' || currentRound > 0;

  return (
    <div className="relative mt-8 rounded-2xl border border-white/[0.08] bg-[#0C1226]/70 p-5 sm:p-6">
      <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
        <span className="font-medium text-slate-300">Collaborative Agent Architecture</span>
        <span className="font-mono-num">
          {isGenerating
            ? currentRound > 0
              ? `Revision Round ${currentRound} / 2`
              : 'Initial Pass'
            : currentRound > 0
              ? `Refined · ${currentRound} Revision ${currentRound === 1 ? 'Round' : 'Rounds'}`
              : '3 Agents · Max 2 Revision Rounds'}
        </span>
      </div>

      <svg
        viewBox="0 0 540 230"
        className="w-full h-auto"
        role="img"
        aria-label="Diagram showing Mastermind feeding strategy to Workhorse, Workhorse submitting execution plan to Devil's Advocate, and Devil's Advocate looping back feedback for up to two correction rounds"
      >
        <defs>
          <linearGradient id="edge-m-w" x1="270" y1="42" x2="118" y2="178" gradientUnits="userSpaceOnUse">
            <stop stopColor="#6366F1" stopOpacity={mActive || wActive || mDone ? 0.95 : 0.35} />
            <stop offset="1" stopColor="#A855F7" stopOpacity={wActive || wDone ? 0.95 : 0.35} />
          </linearGradient>
          <linearGradient id="edge-w-d" x1="118" y1="178" x2="422" y2="178" gradientUnits="userSpaceOnUse">
            <stop stopColor="#A855F7" stopOpacity={wDone || dActive || dDone ? 0.95 : 0.35} />
            <stop offset="1" stopColor="#F43F5E" stopOpacity={dActive || dDone ? 0.95 : 0.35} />
          </linearGradient>
          <linearGradient id="edge-d-m" x1="422" y1="178" x2="270" y2="42" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F43F5E" stopOpacity={revisionEdgeActive ? 0.95 : 0.25} />
            <stop offset="1" stopColor="#6366F1" stopOpacity={revisionEdgeActive ? 0.95 : 0.25} />
          </linearGradient>
          <marker id="arrow-indigo" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#818CF8" />
          </marker>
          <marker id="arrow-purple" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#C084FC" />
          </marker>
          <marker id="arrow-rose" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#FB7185" />
          </marker>
        </defs>

        {/* Subtle orbital geometry */}
        <circle
          cx="270"
          cy="128"
          r="86"
          fill="none"
          stroke="rgba(148, 163, 184, 0.08)"
          strokeDasharray="4 6"
        />

        {/* Edge 1: Mastermind -> Workhorse */}
        <path
          d="M 218 68 Q 145 96 122 142"
          fill="none"
          stroke="url(#edge-m-w)"
          strokeWidth={mActive || wActive ? 2.4 : 1.5}
          markerEnd="url(#arrow-purple)"
        />
        <text x="128" y="96" fill="#94A3B8" fontSize="10.5" fontFamily="DM Sans, sans-serif">
          Strategy JSON
        </text>

        {/* Edge 2: Workhorse -> Devil's Advocate */}
        <path
          d="M 192 178 L 340 178"
          fill="none"
          stroke="url(#edge-w-d)"
          strokeWidth={wActive || dActive ? 2.4 : 1.5}
          markerEnd="url(#arrow-rose)"
        />
        <text x="270" y="198" textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="DM Sans, sans-serif">
          Budget + Schedule + Checklist
        </text>

        {/* Edge 3: Devil's Advocate -> Mastermind / Workhorse (Feedback loop) */}
        <path
          d="M 418 142 Q 395 96 322 68"
          fill="none"
          stroke="url(#edge-d-m)"
          strokeWidth={revisionEdgeActive ? 2.2 : 1.4}
          strokeDasharray="5 4"
          markerEnd="url(#arrow-indigo)"
        />
        <text x="415" y="96" textAnchor="end" fill="#94A3B8" fontSize="10.5" fontFamily="DM Sans, sans-serif">
          Audit Feedback Loop
        </text>

        {/* Center Deterministic Validator */}
        <rect
          x="212"
          y="112"
          width="116"
          height="34"
          rx="8"
          fill="#0F172A"
          stroke="rgba(148, 163, 184, 0.22)"
        />
        <text
          x="270"
          y="133"
          textAnchor="middle"
          fill="#CBD5E1"
          fontSize="10.5"
          fontWeight="600"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          INR Math Validator
        </text>

        {/* Node 1: Mastermind */}
        <g transform="translate(185, 16)">
          <rect
            width="170"
            height="54"
            rx="12"
            fill={mActive ? 'rgba(49, 46, 129, 0.55)' : '#101830'}
            stroke={mActive ? '#818CF8' : mDone ? 'rgba(99, 102, 241, 0.6)' : 'rgba(99, 102, 241, 0.3)'}
            strokeWidth={mActive ? 2 : 1.2}
          />
          <text x="16" y="24" fill="#E0E7FF" fontSize="12.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            Mastermind
          </text>
          <text x="16" y="41" fill="#94A3B8" fontSize="10.5" fontFamily="DM Sans, sans-serif">
            Strategic Planner · {statuses.mastermind}
          </text>
        </g>

        {/* Node 2: Workhorse */}
        <g transform="translate(22, 148)">
          <rect
            width="170"
            height="56"
            rx="12"
            fill={wActive ? 'rgba(88, 28, 135, 0.55)' : '#101830'}
            stroke={wActive ? '#C084FC' : wDone ? 'rgba(168, 85, 247, 0.6)' : 'rgba(168, 85, 247, 0.3)'}
            strokeWidth={wActive ? 2 : 1.2}
          />
          <text x="16" y="25" fill="#F3E8FF" fontSize="12.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            Workhorse
          </text>
          <text x="16" y="42" fill="#94A3B8" fontSize="10.5" fontFamily="DM Sans, sans-serif">
            Execution · {statuses.workhorse}
          </text>
        </g>

        {/* Node 3: Devil's Advocate */}
        <g transform="translate(348, 148)">
          <rect
            width="170"
            height="56"
            rx="12"
            fill={dActive ? 'rgba(136, 19, 55, 0.55)' : '#101830'}
            stroke={dActive ? '#FB7185' : dDone ? 'rgba(244, 63, 94, 0.6)' : 'rgba(244, 63, 94, 0.3)'}
            strokeWidth={dActive ? 2 : 1.2}
          />
          <text x="16" y="25" fill="#FFE4E6" fontSize="12.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            Devil&apos;s Advocate
          </text>
          <text x="16" y="42" fill="#94A3B8" fontSize="10.5" fontFamily="DM Sans, sans-serif">
            Critical Review · {statuses.devils_advocate}
          </text>
        </g>
      </svg>
    </div>
  );
}
