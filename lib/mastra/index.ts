import { Mastra } from "@mastra/core";
import {
  canaryDiagnosisWorkflow,
  canaryPlanWorkflow,
} from "@/lib/mastra/workflows/canaryAuditWorkflow";

export const mastra = new Mastra({
  workflows: {
    canaryPlanWorkflow,
    canaryDiagnosisWorkflow,
  },
});

export async function runMastraPlanWorkflow(input: {
  title: string;
  sourceUrl: string;
  sections: Parameters<
    typeof import("@/lib/mastra/workflows/canaryAuditWorkflow").buildConstrainedExecutionPlan
  >[0];
}) {
  const workflow = mastra.getWorkflow("canaryPlanWorkflow");
  const run = await workflow.createRun();
  const result = await run.start({ inputData: input });
  if (result.status !== "success") {
    throw new Error(`Mastra plan workflow failed with status: ${result.status}`);
  }
  return {
    mastraRunId: run.runId,
    approvedSteps: result.result.approvedSteps,
    rejectedCount: result.result.rejectedCount,
  };
}

export async function runMastraDiagnosisWorkflow(input: {
  projectTitle: string;
  failedStep: Parameters<
    typeof import("@/lib/mastra/workflows/canaryAuditWorkflow").diagnoseFailureDeterministically
  >[0];
}) {
  const workflow = mastra.getWorkflow("canaryDiagnosisWorkflow");
  const run = await workflow.createRun();
  const result = await run.start({ inputData: input });
  if (result.status !== "success") {
    throw new Error(
      `Mastra diagnosis workflow failed with status: ${result.status}`
    );
  }
  return {
    mastraRunId: run.runId,
    proposal: result.result.proposal,
  };
}
