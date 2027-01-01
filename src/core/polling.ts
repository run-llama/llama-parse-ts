// File manually added for polling utilities. See CONTRIBUTING.md for details.

import { APIUserAbortError } from './error';
import { isAbortError } from '../internal/errors';

/**
 * Backoff strategy for polling intervals
 * - "constant": Keep the same polling interval
 * - "linear": Increase interval by 1 second each poll
 * - "exponential": Double the interval each poll
 */
export type BackoffStrategy = 'constant' | 'linear' | 'exponential';

/**
 * Raised when polling times out before completion.
 *
 * `jobState` holds the last job state read, so the caller can keep waiting on or cancel a job
 * that `run()` or `parse()` created. It is the product's get response: the job itself for
 * Extract, Classify and Split (`jobState.id`), and the parse result for Parse (`jobState.job.id`).
 */
export class PollingTimeoutError extends Error {
  readonly jobState: unknown;

  constructor(message: string, jobState?: unknown) {
    super(message);
    this.name = 'PollingTimeoutError';
    this.jobState = jobState;
  }
}

/**
 * Raised when a job fails or is cancelled during polling. `jobState` holds the job state that
 * ended the wait, shaped as on {@link PollingTimeoutError}.
 */
export class PollingError extends Error {
  readonly jobState: unknown;

  constructor(message: string, jobState?: unknown) {
    super(message);
    this.name = 'PollingError';
    this.jobState = jobState;
  }
}

/**
 * Calculate the next polling interval based on backoff strategy.
 */
function calculateNextInterval(
  currentInterval: number,
  backoff: BackoffStrategy,
  maxInterval: number,
): number {
  if (backoff === 'constant') {
    return currentInterval;
  } else if (backoff === 'linear') {
    return Math.min(currentInterval + 1.0, maxInterval);
  } else if (backoff === 'exponential') {
    return Math.min(currentInterval * 2.0, maxInterval);
  }
  return currentInterval;
}

/**
 * Polling utility options
 */
export interface PollingOptions {
  /**
   * Initial polling interval in seconds (default: 1.0)
   */
  pollingInterval?: number | undefined;

  /**
   * Maximum polling interval for backoff in seconds (default: 5.0)
   */
  maxInterval?: number | undefined;

  /**
   * Maximum time to wait in seconds (default: 2000.0)
   */
  timeout?: number | undefined;

  /**
   * Backoff strategy for polling intervals (default: "linear")
   */
  backoff?: BackoffStrategy | undefined;

  /**
   * Print progress indicators every 10 polls (default: false)
   */
  verbose?: boolean | undefined;
}

export const DEFAULT_TIMEOUT = 7200.0; // 2 hours

export const LONG_POLL_HOLD_SECONDS = 25.0; // longest hold of one long-poll request
export const LONG_POLL_WINDOW_SECONDS = 60.0; // long-poll for 1 minute, then poll
export const LONG_POLL_TIMEOUT_MARGIN_SECONDS = 15.0; // HTTP timeout above the hold

/**
 * Request options for one long-poll request, sent without retries.
 */
export function longPollRequestOptions<O extends object>(
  hold: number,
  query: object | null | undefined,
  options: O,
): O & { query: Record<string, unknown>; timeout: number; maxRetries: number } {
  return {
    ...options,
    query: { ...query, timeout_seconds: hold },
    timeout: (hold + LONG_POLL_TIMEOUT_MARGIN_SECONDS) * 1000,
    maxRetries: 0,
  };
}

/**
 * Asynchronous polling utility that polls until a job completes.
 *
 * @param getStatusFn - Async function to get the current status
 * @param isCompleteFn - Function to check if the status indicates completion
 * @param isErrorFn - Function to check if the status indicates an error
 * @param getErrorMessageFn - Function to extract error message from status
 * @param options - Polling configuration options
 * @param longPollFn - Optional async function that long-polls the status for up to the given seconds
 * @returns The final status object when complete
 * @throws {PollingTimeoutError} If polling times out
 * @throws {PollingError} If the job fails
 */
export async function pollUntilComplete<T>(
  getStatusFn: () => Promise<T>,
  isCompleteFn: (status: T) => boolean,
  isErrorFn: (status: T) => boolean,
  getErrorMessageFn: (status: T) => string,
  options: PollingOptions = {},
  longPollFn?: ((hold: number) => Promise<T>) | undefined,
): Promise<T> {
  const {
    pollingInterval = 1.0,
    maxInterval = 5.0,
    timeout = DEFAULT_TIMEOUT,
    backoff = 'linear',
    verbose = false,
  } = options;

  const startTime = Date.now();
  let tries = 0;
  let currentInterval = pollingInterval;

  const sleep = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

  while (true) {
    let pause = 0;
    let status: T | undefined;
    if (longPollFn && (Date.now() - startTime) / 1000 >= LONG_POLL_WINDOW_SECONDS) {
      longPollFn = undefined;
    }
    if (longPollFn) {
      const askedAt = Date.now();
      const waited = (askedAt - startTime) / 1000;
      const hold = Math.min(
        LONG_POLL_HOLD_SECONDS,
        LONG_POLL_WINDOW_SECONDS - waited,
        Math.max(0, timeout - waited),
      );
      try {
        status = await longPollFn(hold);
        // Answered early: wait out the rest of the interval
        pause = Math.max(0, currentInterval - (Date.now() - askedAt) / 1000);
      } catch (err) {
        // The caller aborted: end the wait now rather than after one more interval. An abort
        // while the body downloads surfaces as the platform's AbortError; report it the same way.
        if (err instanceof APIUserAbortError) {
          throw err;
        }
        if (isAbortError(err)) {
          throw new APIUserAbortError();
        }
        // Fall back to polling
        longPollFn = undefined;
      }
    }
    if (status === undefined) {
      await sleep(currentInterval);
      status = await getStatusFn();
    }
    tries++;

    // Check if complete
    if (isCompleteFn(status)) {
      if (verbose && tries > 1) {
        console.log(`\nCompleted after ${tries} checks`);
      }
      return status;
    }

    // Check if error
    if (isErrorFn(status)) {
      const errorMsg = getErrorMessageFn(status);
      throw new PollingError(errorMsg, status);
    }

    // Check timeout
    const elapsed = (Date.now() - startTime) / 1000;
    if (elapsed > timeout) {
      throw new PollingTimeoutError(
        `Polling timed out after ${elapsed.toFixed(1)}s (timeout: ${timeout}s)`,
        status,
      );
    }

    // Print progress
    if (verbose && tries % 10 === 0) {
      process.stdout.write('.');
    }

    if (pause > 0) {
      await sleep(pause);
    }

    // Calculate next interval
    currentInterval = calculateNextInterval(currentInterval, backoff, maxInterval);
  }
}
