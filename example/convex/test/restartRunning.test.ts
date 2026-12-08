/// <reference types="vite/client" />

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getStatus, listSteps, restart } from "@convex-dev/workflow";
import { components, internal } from "../_generated/api";
import { initConvexTest } from "../setup.test";
import { workflow } from "./restartRunning";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

// The workflow fails while its sleep is still running, then is restarted.
// restart keeps the sleep's step row. When the sleep finished,
// onCompleteHandler in pool.ts dropped its result because it carried the old
// generation number, so the new generation's replay blocked on the step and
// the workflow stayed inProgress forever.
test.each([{ from: undefined }, { from: 1 }])(
  "restart (from $from) while a step from the failed run is still running",
  async ({ from }) => {
    const t = initConvexTest();
    const workflowId = await t.run((ctx) =>
      workflow.start(ctx, internal.test.restartRunning.sleepBesideThrow, {}),
    );
    const failed = await t.run((ctx) =>
      getStatus(ctx, components.workflow, workflowId),
    );
    expect(failed.type).toBe("failed");
    await t.run((ctx) =>
      restart(
        ctx,
        components.workflow,
        workflowId,
        from === undefined ? undefined : { from },
      ),
    );
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const status = await t.run((ctx) =>
      getStatus(ctx, components.workflow, workflowId),
    );
    const steps = await t.run((ctx) =>
      listSteps(ctx, components.workflow, workflowId),
    );
    expect({
      status: status.type,
      steps: steps.page.map((s) => [s.name, s.completedAt !== undefined]),
    }).toEqual({ status: "failed", steps: [["sleep", true]] });
  },
);
