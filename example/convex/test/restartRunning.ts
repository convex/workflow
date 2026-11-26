// Workflow for restartRunning.test.ts.

import { WorkflowManager } from "@convex-dev/workflow";
import { components } from "../_generated/api.js";

export const workflow = new WorkflowManager(components.workflow);

// The handler throws in the same run that starts the sleep, so the workflow
// fails while the sleep step is still running.
export const sleepBesideThrow = workflow
  .define({ args: {} })
  .handler(async (step): Promise<void> => {
    await Promise.all([
      step.sleep(5000),
      (async () => {
        throw new Error("handler threw");
      })(),
    ]);
  });
