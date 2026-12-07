// Workflows for crossWorkflowEvent.test.ts.

import { WorkflowManager } from "@convex-dev/workflow";
import { v } from "convex/values";
import { components } from "../_generated/api.js";

export const workflow = new WorkflowManager(components.workflow);

export const sleepOnce = workflow
  .define({ args: {} })
  .handler(async (step): Promise<void> => {
    await step.sleep(1000);
  });

// Waits on an event that belongs to another workflow, by its ID.
export const waitById = workflow
  .define({ args: { eventId: v.string() } })
  .handler(async (step, args): Promise<string> => {
    return await step.awaitEvent({
      id: args.eventId as never,
      validator: v.string(),
    });
  });
