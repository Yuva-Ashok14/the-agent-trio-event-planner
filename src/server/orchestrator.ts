import crypto from 'node:crypto';
import type {
  CompleteEventPlan,
  DevilsAdvocateOutput,
  EventInput,
  MastermindOutput,
  RawWorkhorseOutput,
  RevisionRecord,
  WorkflowStreamEvent,
} from '../types/eventPlan.ts';
import {
  runDevilsAdvocateAgent,
  runMastermindAgent,
  runWorkhorseAgent,
} from './geminiAgents.ts';
import {
  auditAndNormalizeWorkhorse,
  determineFinalStatus,
} from './validation.ts';

const MAX_CORRECTION_ROUNDS = 2;

export type EventEmitter = (event: WorkflowStreamEvent) => void;

export async function executeAgentTrioWorkflow(
  input: EventInput,
  emit: EventEmitter
): Promise<CompleteEventPlan> {
  const revisionHistory: RevisionRecord[] = [];
  let correctionRound = 0;

  // STEP 1: Mastermind (Initial Strategy)
  emit({
    type: 'stage',
    stage: 'mastermind',
    round: 0,
    message: 'Mastermind is analyzing requirements and designing the event strategy...',
  });
  emit({
    type: 'agent_status',
    agent: 'mastermind',
    status: 'Planning',
    detail: 'Structuring priorities, workstreams, and budget strategy',
    round: 0,
  });

  let mastermindOutput: MastermindOutput = await runMastermindAgent(input);

  emit({
    type: 'mastermind_output',
    output: mastermindOutput,
    round: 0,
  });
  emit({
    type: 'agent_status',
    agent: 'mastermind',
    status: 'Approved',
    detail: 'Strategic blueprint handed off to Workhorse',
    round: 0,
  });

  // STEP 2: Workhorse (Initial Execution Plan)
  emit({
    type: 'stage',
    stage: 'workhorse',
    round: 0,
    message: 'Workhorse is building the INR budget breakdown, schedule, and checklist...',
  });
  emit({
    type: 'agent_status',
    agent: 'workhorse',
    status: 'Executing',
    detail: 'Generating schedule, 6-category INR budget, and task checklist',
    round: 0,
  });

  let rawWorkhorse: RawWorkhorseOutput = await runWorkhorseAgent(
    input,
    mastermindOutput
  );
  let processed = auditAndNormalizeWorkhorse(rawWorkhorse, input, false);

  emit({
    type: 'workhorse_output',
    output: processed.workhorse,
    audit: processed.audit,
    round: 0,
  });
  emit({
    type: 'agent_status',
    agent: 'workhorse',
    status: processed.audit.hardErrors.length > 0 ? 'Needs Revision' : 'Approved',
    detail:
      processed.audit.hardErrors.length > 0
        ? 'Draft submitted with deterministic math warnings for audit'
        : 'Execution plan submitted to Devil’s Advocate for audit',
    round: 0,
  });

  // STEP 3: Devil's Advocate (Initial Critical Review)
  emit({
    type: 'stage',
    stage: 'devils_advocate',
    round: 0,
    message: 'Devil’s Advocate is auditing budget math, schedule realism, and event risks...',
  });
  emit({
    type: 'agent_status',
    agent: 'devils_advocate',
    status: 'Reviewing',
    detail: 'Auditing budget math, missing tasks, and operational risks',
    round: 0,
  });

  let reviewOutput: DevilsAdvocateOutput = await runDevilsAdvocateAgent(
    input,
    mastermindOutput,
    rawWorkhorse,
    processed.audit,
    0
  );

  emit({
    type: 'devils_advocate_output',
    output: reviewOutput,
    round: 0,
  });

  // STEP 4: Correction Loop (Maximum 2 Correction Rounds)
  while (
    correctionRound < MAX_CORRECTION_ROUNDS &&
    needsCorrection(reviewOutput, processed.audit.hardErrors.length)
  ) {
    correctionRound += 1;

    const targetAgent: 'Mastermind' | 'Workhorse' | 'Both' =
      processed.audit.hardErrors.length > 0 &&
      reviewOutput.targetAgentForRevision === 'Mastermind'
        ? 'Both'
        : reviewOutput.targetAgentForRevision === 'None'
          ? 'Workhorse'
          : reviewOutput.targetAgentForRevision;

    const issuesAddressed = [
      ...processed.audit.hardErrors,
      ...reviewOutput.issuesDetected.map((i) => `[${i.area} · ${i.severity}] ${i.description}`),
      ...reviewOutput.missingTasks.slice(0, 3).map((t) => `Missing task: ${t}`),
    ].slice(0, 6);

    const record: RevisionRecord = {
      round: correctionRound,
      triggeredBy:
        processed.audit.hardErrors.length > 0
          ? 'Deterministic Audit + Devil’s Advocate'
          : 'Devil’s Advocate Review',
      targetAgent,
      issuesAddressed,
      outcomeSummary: `Round ${correctionRound} correction dispatched to ${targetAgent}.`,
    };

    emit({
      type: 'agent_status',
      agent: 'devils_advocate',
      status: 'Needs Revision',
      detail: `Requested revision round ${correctionRound} from ${targetAgent}`,
      round: correctionRound,
    });
    emit({
      type: 'revision_triggered',
      record,
    });
    emit({
      type: 'stage',
      stage: 'revision',
      round: correctionRound,
      message: `Correction Round ${correctionRound} of ${MAX_CORRECTION_ROUNDS}: Refining plan with ${targetAgent}...`,
    });

    if (targetAgent === 'Mastermind' || targetAgent === 'Both') {
      emit({
        type: 'agent_status',
        agent: 'mastermind',
        status: 'Planning',
        detail: `Revising strategic blueprint (Round ${correctionRound})`,
        round: correctionRound,
      });

      mastermindOutput = await runMastermindAgent(input, {
        round: correctionRound,
        previousPlan: mastermindOutput,
        reviewFeedback: reviewOutput,
      });

      emit({
        type: 'mastermind_output',
        output: mastermindOutput,
        round: correctionRound,
      });
      emit({
        type: 'agent_status',
        agent: 'mastermind',
        status: 'Approved',
        detail: `Strategy refined in Round ${correctionRound}`,
        round: correctionRound,
      });
    }

    // Always re-run Workhorse when revising so execution plan incorporates strategy + feedback
    emit({
      type: 'agent_status',
      agent: 'workhorse',
      status: 'Executing',
      detail: `Rebalancing budget, schedule, and checklist (Round ${correctionRound})`,
      round: correctionRound,
    });

    rawWorkhorse = await runWorkhorseAgent(input, mastermindOutput, {
      round: correctionRound,
      previousWorkhorse: rawWorkhorse,
      previousAudit: processed.audit,
      reviewFeedback: reviewOutput,
    });
    processed = auditAndNormalizeWorkhorse(rawWorkhorse, input, false);

    emit({
      type: 'workhorse_output',
      output: processed.workhorse,
      audit: processed.audit,
      round: correctionRound,
    });
    emit({
      type: 'agent_status',
      agent: 'workhorse',
      status: processed.audit.hardErrors.length > 0 ? 'Needs Revision' : 'Approved',
      detail: `Execution plan updated in Round ${correctionRound}`,
      round: correctionRound,
    });

    // Re-audit with Devil's Advocate
    emit({
      type: 'stage',
      stage: 'devils_advocate',
      round: correctionRound,
      message: `Devil’s Advocate is re-auditing Round ${correctionRound} revisions...`,
    });
    emit({
      type: 'agent_status',
      agent: 'devils_advocate',
      status: 'Reviewing',
      detail: `Re-evaluating revised plan (Round ${correctionRound})`,
      round: correctionRound,
    });

    reviewOutput = await runDevilsAdvocateAgent(
      input,
      mastermindOutput,
      rawWorkhorse,
      processed.audit,
      correctionRound
    );

    record.outcomeSummary = reviewOutput.passedReview
      ? `Round ${correctionRound} passed Devil’s Advocate review.`
      : `Round ${correctionRound} completed with remaining advisories (${reviewOutput.issuesDetected.length} noted).`;
    revisionHistory.push(record);

    emit({
      type: 'devils_advocate_output',
      output: reviewOutput,
      round: correctionRound,
    });
  }

  // STEP 5: Final Deterministic Validation in Application Code
  emit({
    type: 'stage',
    stage: 'validating',
    round: correctionRound,
    message: 'Running final deterministic budget and feasibility verification...',
  });

  const finalProcessed = auditAndNormalizeWorkhorse(rawWorkhorse, input, true);
  const { finalStatus, reason } = determineFinalStatus(
    finalProcessed.audit,
    reviewOutput
  );

  // Set final truthful agent statuses
  emit({
    type: 'agent_status',
    agent: 'mastermind',
    status: 'Approved',
    detail: 'Strategic blueprint finalized',
    round: correctionRound,
  });
  emit({
    type: 'agent_status',
    agent: 'workhorse',
    status: finalStatus === 'NEEDS REVISION' ? 'Needs Revision' : 'Approved',
    detail:
      finalProcessed.audit.budgetNormalizedToCap
        ? 'Final budget deterministically capped to available INR limit'
        : 'Execution plan verified against INR budget cap',
    round: correctionRound,
  });
  emit({
    type: 'agent_status',
    agent: 'devils_advocate',
    status: finalStatus === 'NEEDS REVISION' ? 'Needs Revision' : 'Approved',
    detail:
      finalStatus === 'APPROVED'
        ? 'Plan passed critical review'
        : finalStatus === 'APPROVED WITH WARNINGS'
          ? 'Approved with operational warnings'
          : 'Unresolved critical issues flagged',
    round: correctionRound,
  });

  const completePlan: CompleteEventPlan = {
    id: crypto.randomUUID(),
    generatedAt: new Date().toISOString(),
    input,
    finalStatus,
    finalStatusReason: reason,
    correctionRoundsUsed: correctionRound,
    maxCorrectionRounds: MAX_CORRECTION_ROUNDS,
    mastermind: mastermindOutput,
    workhorse: finalProcessed.workhorse,
    devilsAdvocate: reviewOutput,
    audit: finalProcessed.audit,
    revisionHistory,
  };

  emit({
    type: 'stage',
    stage: 'complete',
    round: correctionRound,
    message: `Event plan finalized — Status: ${finalStatus}`,
  });
  emit({
    type: 'complete',
    plan: completePlan,
  });

  return completePlan;
}

function needsCorrection(
  review: DevilsAdvocateOutput,
  hardErrorCount: number
): boolean {
  if (hardErrorCount > 0) return true;
  if (!review.passedReview) return true;
  const hasHighIssue = review.issuesDetected.some((i) => i.severity === 'High');
  return hasHighIssue;
}
