// Workflow for inlineSize.test.ts.

import { WorkflowManager } from "@convex-dev/workflow";
import { v } from "convex/values";
import { components, internal } from "../_generated/api.js";
import { internalQuery } from "../_generated/server.js";

export const workflow = new WorkflowManager(components.workflow);

export const bigString = internalQuery({
  args: { kb: v.number() },
  returns: v.string(),
  handler: async (_ctx, args) => "x".repeat(args.kb * 1024),
});

// Runs bigString inline and reports whether the step failed.
export const bigInline = workflow
  .define({ args: { kb: v.number() } })
  .handler(async (step, args): Promise<string> => {
    try {
      await step.runQuery(
        internal.test.inlineSize.bigString,
        { kb: args.kb },
        { inline: true },
      );
      return "ok";
    } catch {
      return "caught";
    }
  });
