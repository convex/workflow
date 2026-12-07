import { v } from "convex/values";
import { createEvent, vWorkflowId } from "@convex-dev/workflow";
import { components, internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { workflow } from "./example";

// Waits for "answer" by name, giving up after `timeout` ms.
export const waitByName = workflow
  .define({ args: { timeout: v.number() } })
  .handler(async (step, args) => {
    return await step.awaitEvent({
      name: "answer",
      validator: v.string(),
      timeout: args.timeout,
    });
  });

// Creates an event, then waits on its ID with a timeout.
export const waitById = workflow
  .define({ args: { timeout: v.number() } })
  .handler(async (step, args) => {
    const id = await step.runMutation(internal.timedEvents.createAnswerEvent, {
      workflowId: step.workflowId,
    });
    return await step.awaitEvent({ id, timeout: args.timeout });
  });

export const createAnswerEvent = internalMutation({
  args: { workflowId: vWorkflowId },
  handler: async (ctx, args) => {
    return await createEvent(ctx, components.workflow, {
      name: "answer",
      workflowId: args.workflowId,
    });
  },
});

// Two timed waits for "answer", with a pause between them.
export const timedTwiceByName = workflow
  .define({ args: { timeout: v.number(), pause: v.number() } })
  .handler(async (step, args) => {
    const first = await step.awaitEvent({
      name: "answer",
      validator: v.string(),
      timeout: args.timeout,
    });
    await step.sleep(args.pause);
    const second = await step.awaitEvent({
      name: "answer",
      validator: v.string(),
      timeout: args.timeout,
    });
    return { first, second };
  });
