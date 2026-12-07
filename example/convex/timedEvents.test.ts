/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { assert } from "convex-helpers";
import {
  getStatus,
  sendEvent,
  type EventId,
  type WorkflowId,
} from "@convex-dev/workflow";
import { components, internal } from "./_generated/api";
import { initConvexTest } from "./setup.test";
import { workflow } from "./example";

type T = ReturnType<typeof initConvexTest>;

// Advance fake time in small steps, running whatever comes due. Unlike
// finishAllScheduledFunctions, this does not jump ahead to the timeout.
async function advance(t: T, ms: number) {
  const tick = 50;
  for (let elapsed = 0; elapsed < ms; elapsed += tick) {
    vi.advanceTimersByTime(tick);
    await t.finishInProgressScheduledFunctions();
  }
}

async function status(t: T, workflowId: WorkflowId) {
  return t.run((ctx) => getStatus(ctx, components.workflow, workflowId));
}

function sendByName(t: T, workflowId: WorkflowId, value: string) {
  return t.run((ctx) =>
    sendEvent(ctx, components.workflow, { workflowId, name: "answer", value }),
  );
}

describe("awaitEvent with timeout", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("event arrives before the timeout", async () => {
    const t = initConvexTest();
    const workflowId = await t.run((ctx) =>
      workflow.start(
        ctx,
        internal.timedEvents.waitByName,
        { timeout: 60_000 },
        { startAsync: true },
      ),
    );
    await advance(t, 1000);
    expect((await status(t, workflowId)).type).toBe("inProgress");

    await sendByName(t, workflowId, "hello");
    await advance(t, 1000);
    const done = await status(t, workflowId);
    assert(done.type === "completed");
    expect(done.result).toEqual({ kind: "event", value: "hello" });

    // The timeout firing later changes nothing.
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const after = await status(t, workflowId);
    assert(after.type === "completed");
    expect(after.result).toEqual({ kind: "event", value: "hello" });
  });

  test("timeout fires first", async () => {
    const t = initConvexTest();
    const workflowId = await t.run((ctx) =>
      workflow.start(
        ctx,
        internal.timedEvents.waitByName,
        { timeout: 1000 },
        { startAsync: true },
      ),
    );
    await advance(t, 3000);
    const done = await status(t, workflowId);
    assert(done.type === "completed");
    expect(done.result).toEqual({ kind: "timeout" });
  });

  // A send by name with no wait open is stored for the next wait with that
  // name, with or without a timeout. So a reply that arrives after the first
  // wait timed out is received by the second wait.
  test("a send between two timed waits is received by the second", async () => {
    const t = initConvexTest();
    const workflowId = await t.run((ctx) =>
      workflow.start(
        ctx,
        internal.timedEvents.timedTwiceByName,
        { timeout: 1000, pause: 10_000 },
        { startAsync: true },
      ),
    );
    await advance(t, 3000);
    const pausing = await status(t, workflowId);
    assert(pausing.type === "inProgress");
    expect(pausing.running.map((s) => s.kind)).toEqual(["sleep"]);

    await sendByName(t, workflowId, "late");
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const done = await status(t, workflowId);
    assert(done.type === "completed");
    expect(done.result).toEqual({
      first: { kind: "timeout" },
      second: { kind: "event", value: "late" },
    });
  });

  test("send by ID in time completes the wait once", async () => {
    const t = initConvexTest();
    const workflowId = await t.run((ctx) =>
      workflow.start(
        ctx,
        internal.timedEvents.waitById,
        { timeout: 60_000 },
        { startAsync: true },
      ),
    );
    await advance(t, 3000);
    const waiting = await status(t, workflowId);
    assert(waiting.type === "inProgress");
    const step = waiting.running[0];
    assert(step.kind === "event" && step.eventId);
    const eventId = step.eventId as EventId;

    await t.run((ctx) =>
      sendEvent(ctx, components.workflow, { id: eventId, value: 7 }),
    );
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const done = await status(t, workflowId);
    assert(done.type === "completed");
    expect(done.result).toEqual({ kind: "event", value: 7 });
  });

  test("a send by ID after the timeout throws", async () => {
    const t = initConvexTest();
    const workflowId = await t.run((ctx) =>
      workflow.start(
        ctx,
        internal.timedEvents.waitById,
        { timeout: 1000 },
        { startAsync: true },
      ),
    );
    await advance(t, 500);
    const waiting = await status(t, workflowId);
    assert(waiting.type === "inProgress");
    const step = waiting.running[0];
    assert(step.kind === "event" && step.eventId);
    const eventId = step.eventId as EventId;

    await advance(t, 2000);
    const done = await status(t, workflowId);
    assert(done.type === "completed");
    expect(done.result).toEqual({ kind: "timeout" });
    await expect(
      t.run((ctx) =>
        sendEvent(ctx, components.workflow, { id: eventId, value: "late" }),
      ),
    ).rejects.toThrow(/Event already consumed/);
  });

  test("an error sent to a timed wait fails the workflow", async () => {
    const t = initConvexTest();
    const workflowId = await t.run((ctx) =>
      workflow.start(
        ctx,
        internal.timedEvents.waitByName,
        { timeout: 60_000 },
        { startAsync: true },
      ),
    );
    await advance(t, 500);
    await t.run((ctx) =>
      sendEvent(ctx, components.workflow, {
        workflowId,
        name: "answer",
        error: "declined",
      }),
    );
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const done = await status(t, workflowId);
    assert(done.type === "failed");
    expect(done.error).toContain("declined");
  });
});
