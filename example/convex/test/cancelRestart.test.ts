/// <reference types="vite/client" />
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cancel, getStatus, listSteps, restart } from "@convex-dev/workflow";
import { components, internal } from "../_generated/api";
import { initConvexTest } from "../setup.test";
import { workflow } from "./fanIn";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

// Cancel used to bump the generation number, and onCompleteHandler in
// pool.ts then dropped the canceled step's late completion, so the step
// stayed in progress forever and restart() without `from` blocked on it.
// endWorkflow in workflow.ts now closes every open step when the workflow
// is canceled.
test("restart after cancel doesn't hang on the canceled step", async () => {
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
  // Replaying the journal hits the canceled step, so the handler fails.
  const status = await t.run((ctx) => getStatus(ctx, components.workflow, id));
  expect(status.type).toBe("failed");
});
