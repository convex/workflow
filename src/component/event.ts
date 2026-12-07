// Get event status

import { v } from "convex/values";
import { mutation, type MutationCtx } from "./_generated/server.js";
import {
  vResultValidator,
  type RunResult,
  type WorkpoolOptions,
} from "@convex-dev/workpool";
import type { Doc, Id } from "./_generated/dataModel.js";
import { assert } from "convex-helpers";
import { workpoolOptions } from "./pool.js";
import { closeStep, finishStep } from "./finish.js";

export async function awaitEvent(
  ctx: MutationCtx,
  entry: Doc<"steps">,
  args: {
    eventId?: Id<"events">;
    name: string;
  },
) {
  const event = await getOrCreateEvent(ctx, entry.workflowId, args, [
    "sent",
    "created",
  ]);
  switch (event.state.kind) {
    case "consumed": {
      throw new Error(
        `Event already consumed: ${event._id} (${entry.step.name}) in workflow ${entry.workflowId} step ${entry.stepNumber} (${entry._id})`,
      );
    }
    case "waiting": {
      throw new Error(
        `Event already waiting: ${event._id} (${entry.step.name}) in workflow ${entry.workflowId} step ${entry.stepNumber} (${entry._id})`,
      );
    }
    case "canceled": {
      throw new Error(
        `Event's wait already ended: ${event._id} (${entry.step.name}) in workflow ${entry.workflowId} step ${entry.stepNumber} (${entry._id})`,
      );
    }
  }

  switch (event.state.kind) {
    case "sent": {
      await ctx.db.patch("events", event._id, {
        state: {
          kind: "consumed",
          sentAt: event.state.sentAt,
          waitingAt: Date.now(),
          consumedAt: Date.now(),
          stepId: entry._id,
        },
      });
      // The step was never in progress, so it is closed here rather than
      // through finishStep, and the handler carries on in this run.
      closeStep(entry, event.state.result);
      break;
    }
    case "created": {
      await ctx.db.patch("events", event._id, {
        state: {
          kind: "waiting",
          waitingAt: Date.now(),
          stepId: entry._id,
        },
      });
      break;
    }
  }
  assert(entry.step.kind === "event", "Step is not an event");
  entry.step.eventId = event._id;
  // if there's a name, see if there's one to consume.
  // if it's there, mark it consumed and swap in the result.
  return entry;
}

async function getOrCreateEvent(
  ctx: MutationCtx,
  workflowId: Id<"workflows"> | undefined,
  args: { eventId?: Id<"events">; name?: string },
  statuses: Doc<"events">["state"]["kind"][],
): Promise<Doc<"events">> {
  if (args.eventId) {
    const event = await ctx.db.get("events", args.eventId);
    if (!event) {
      throw new Error(
        `Event not found: ${args.eventId} (${args.name}) in workflow ${workflowId}`,
      );
    }
    return event;
  }
  assert(args.name, "Name is required if eventId is not specified");
  assert(workflowId, "workflowId is required if eventId is not specified");
  for (const status of statuses) {
    const event = await ctx.db
      .query("events")
      .withIndex("workflowId_state", (q) =>
        q.eq("workflowId", workflowId).eq("state.kind", status),
      )
      .filter((q) => q.eq(q.field("name"), args.name))
      .first();
    if (event) return event;
  }
  const eventId = await ctx.db.insert("events", {
    workflowId,
    name: args.name,
    state: {
      kind: "created",
    },
  });
  return (await ctx.db.get("events", eventId))!;
}

export const send = mutation({
  args: {
    workflowId: v.optional(v.id("workflows")),
    eventId: v.optional(v.id("events")),
    name: v.optional(v.string()),
    result: vResultValidator,
    workpoolOptions: v.optional(workpoolOptions),
  },
  returns: v.id("events"),
  handler: async (ctx, args) => {
    // Normally runs once. It runs again only after finding a "waiting" event
    // whose step already ended (left by a workflow that ended before
    // endWorkflow closed events): endWait marks that event canceled, and a
    // send by name looks for another one.
    while (true) {
      const event = await getOrCreateEvent(
        ctx,
        args.workflowId,
        { eventId: args.eventId, name: args.name },
        ["waiting", "created"],
      );
      const { workflowId } = event;
      const name = args.name ?? event.name;
      switch (event.state.kind) {
        case "sent": {
          throw new Error(
            `Event already sent: ${event._id} (${name}) in workflow ${workflowId}`,
          );
        }
        case "consumed": {
          throw new Error(
            `Event already consumed: ${event._id} (${name}) in workflow ${workflowId}`,
          );
        }
        case "canceled": {
          // Its wait ended with its workflow, so there is nothing to deliver to.
          return event._id;
        }
        case "created": {
          await ctx.db.patch("events", event._id, {
            state: { kind: "sent", result: args.result, sentAt: Date.now() },
          });
          return event._id;
        }
        case "waiting": {
          const delivered = await endWait(
            ctx,
            event,
            event.state,
            args.result,
            args.workpoolOptions,
          );
          if (delivered || args.eventId) {
            return event._id;
          }
          continue;
        }
      }
    }
  },
});

/**
 * Ends the wait on `event` through finishStep, which stores the result on the
 * waiting step, marks the event consumed and replays the workflow if no other
 * step is open. If the step already ended, it marks the event canceled
 * instead and returns false.
 */
async function endWait(
  ctx: MutationCtx,
  event: Doc<"events">,
  state: Extract<Doc<"events">["state"], { kind: "waiting" }>,
  result: RunResult,
  options: WorkpoolOptions | undefined,
): Promise<boolean> {
  const step = await ctx.db.get("steps", state.stepId);
  const now = Date.now();
  if (step) {
    assert(step.step.kind === "event", "Step is not an event");
    const ended = await finishStep(ctx, step, result, {
      event: {
        kind: "consumed",
        stepId: step._id,
        waitingAt: state.waitingAt,
        sentAt: now,
        consumedAt: now,
      },
      replay: true,
      workpoolOptions: options,
    });
    if (ended) return true;
  }
  await ctx.db.patch("events", event._id, {
    state: {
      kind: "canceled",
      waitingAt: state.waitingAt,
      canceledAt: now,
      stepId: state.stepId,
    },
  });
  return false;
}

export const create = mutation({
  args: {
    name: v.string(),
    workflowId: v.id("workflows"),
  },
  returns: v.id("events"),
  handler: async (ctx, args) => {
    const eventId = await ctx.db.insert("events", {
      workflowId: args.workflowId,
      name: args.name,
      state: {
        kind: "created",
      },
    });
    return eventId;
  },
});
