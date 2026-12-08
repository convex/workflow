/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as catchError from "../catchError.js";
import type * as demo from "../demo.js";
import type * as e2e from "../e2e.js";
import type * as example from "../example.js";
import type * as nestedWorkflow from "../nestedWorkflow.js";
import type * as oversized from "../oversized.js";
import type * as passingSignals from "../passingSignals.js";
import type * as proptest from "../proptest.js";
import type * as proptestGen from "../proptestGen.js";
import type * as proptestModel from "../proptestModel.js";
import type * as test_cleanupEvents from "../test/cleanupEvents.js";
import type * as test_contextRoundtrip from "../test/contextRoundtrip.js";
import type * as test_convexErrors from "../test/convexErrors.js";
import type * as test_crossWorkflowEvent from "../test/crossWorkflowEvent.js";
import type * as test_fanIn from "../test/fanIn.js";
import type * as test_inline from "../test/inline.js";
import type * as test_inlineSize from "../test/inlineSize.js";
import type * as test_oldSyntax from "../test/oldSyntax.js";
import type * as test_restartRunning from "../test/restartRunning.js";
import type * as transcription from "../transcription.js";
import type * as userConfirmation from "../userConfirmation.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  catchError: typeof catchError;
  demo: typeof demo;
  e2e: typeof e2e;
  example: typeof example;
  nestedWorkflow: typeof nestedWorkflow;
  oversized: typeof oversized;
  passingSignals: typeof passingSignals;
  proptest: typeof proptest;
  proptestGen: typeof proptestGen;
  proptestModel: typeof proptestModel;
  "test/cleanupEvents": typeof test_cleanupEvents;
  "test/contextRoundtrip": typeof test_contextRoundtrip;
  "test/convexErrors": typeof test_convexErrors;
  "test/crossWorkflowEvent": typeof test_crossWorkflowEvent;
  "test/fanIn": typeof test_fanIn;
  "test/inline": typeof test_inline;
  "test/inlineSize": typeof test_inlineSize;
  "test/oldSyntax": typeof test_oldSyntax;
  "test/restartRunning": typeof test_restartRunning;
  transcription: typeof transcription;
  userConfirmation: typeof userConfirmation;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  workflow: import("@convex-dev/workflow/_generated/component.js").ComponentApi<"workflow">;
};
