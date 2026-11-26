/// <reference types="vite/client" />

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getStatus } from "@convex-dev/workflow";
import { components, internal } from "../_generated/api";
import { initConvexTest } from "../setup.test";
import { workflow } from "./inlineSize";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

// A queued step's result over 800 KiB fails the step (pool.ts onComplete).
// An inline step's result skipped that check: under 1 MiB it succeeded, and
// over 1 MiB journal.startSteps threw "Value is too large" for the whole run,
// which the workflow couldn't catch.
test.each([810, 1100])(
  "an oversized inline result (%i KiB) fails the step",
  async (kb) => {
    const t = initConvexTest();
    const workflowId = await t.run((ctx) =>
      workflow.start(
        ctx,
        internal.test.inlineSize.bigInline,
        { kb },
        { startAsync: true },
      ),
    );
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const status = await t.run((ctx) =>
      getStatus(ctx, components.workflow, workflowId),
    );
    expect(status).toEqual({ type: "completed", result: "caught" });
  },
);
