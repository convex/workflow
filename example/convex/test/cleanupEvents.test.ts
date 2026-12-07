/// <reference types="vite/client" />

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, createEvent, sendEvent } from "@convex-dev/workflow";
import { components, internal } from "../_generated/api";
import { initConvexTest } from "../setup.test";
import { workflow } from "./cleanupEvents";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

type T = ReturnType<typeof initConvexTest>;

function events(t: T) {
  return (
    t as unknown as {
      runInComponent: (
        path: string,
        fn: (ctx: any) => Promise<unknown[]>,
      ) => Promise<unknown[]>;
    }
  ).runInComponent("workflow", (ctx) => ctx.db.query("events").collect());
}

// cleanup used to delete only events a step referred to, so an event sent
// to the workflow but never waited for was left behind.
test("cleanup deletes an event nobody waited for", async () => {
  const t = initConvexTest();
  const workflowId = await t.run((ctx) =>
    workflow.start(ctx, internal.test.cleanupEvents.sleepOnce, {}),
  );
  await t.run((ctx) =>
    sendEvent(ctx, components.workflow, { workflowId, name: "unused" }),
  );
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(
    await t.run((ctx) => cleanup(ctx, components.workflow, workflowId)),
  ).toBe(true);
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await events(t)).toEqual([]);
});

// Workflow b waits by ID on an event that belongs to workflow a. Cleaning up
// a must not delete that event, or b's wait could never end.
test("cleanup keeps an event another workflow is waiting on", async () => {
  const t = initConvexTest();
  const a = await t.run((ctx) =>
    workflow.start(ctx, internal.test.cleanupEvents.sleepOnce, {}),
  );
  const eventId = await t.run((ctx) =>
    createEvent(ctx, components.workflow, { name: "shared", workflowId: a }),
  );
  await t.run((ctx) =>
    workflow.start(ctx, internal.test.cleanupEvents.waitById, { eventId }),
  );
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await t.run((ctx) => cleanup(ctx, components.workflow, a))).toBe(true);
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await events(t)).toMatchObject([
    { _id: eventId, state: { kind: "waiting" } },
  ]);
});
