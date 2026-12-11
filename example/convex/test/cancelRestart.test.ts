/// <reference types="vite/client" />
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  cancel,
  getStatus,
  listSteps,
  restart,
  sendEvent,
} from "@convex-dev/workflow";
import { components, internal } from "../_generated/api";
import { initConvexTest } from "../setup.test";
import { workflow } from "../example";
import { bigEvent } from "../oversized";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

// Cancel a workflow while a step runs, then restart it. The canceled step
// replays as canceled, so the restarted run fails instead of waiting.
test("restart after cancel rejects the canceled step", async () => {
  const t = initConvexTest();
  const id = await t.run((ctx) =>
    workflow.start(ctx, internal.test.fanIn.fanIn, { width: 1, fail: false }),
  );
  await t.run((ctx) => cancel(ctx, components.workflow, id));
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const steps = await t.run((ctx) =>
    listSteps(ctx, components.workflow, id, {
      paginationOpts: { cursor: null, numItems: 10 },
    }),
  );
  expect(steps.page.map((s) => s.runResult?.kind)).toEqual(["canceled"]);

  await t.run((ctx) => restart(ctx, components.workflow, id));
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const status = await t.run((ctx) => getStatus(ctx, components.workflow, id));
  expect(status.type).toBe("failed");
});

// Cancel a workflow while it waits on an event, then restart it. The
// restarted run keeps waiting, and sending the event finishes it.
test("restart after cancel keeps waiting on an event", async () => {
  const t = initConvexTest();
  const id = await t.run((ctx) =>
    workflow.start(ctx, internal.oversized.eventWorkflow, {}),
  );
  await t.run((ctx) => cancel(ctx, components.workflow, id));
  await t.run((ctx) => restart(ctx, components.workflow, id));
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(
    (await t.run((ctx) => getStatus(ctx, components.workflow, id))).type,
  ).toBe("inProgress");

  await t.run((ctx) =>
    sendEvent(ctx, components.workflow, {
      ...bigEvent,
      workflowId: id,
      value: "hi",
    }),
  );
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await t.run((ctx) => getStatus(ctx, components.workflow, id))).toEqual(
    { type: "completed", result: "hi" },
  );
});
