// File generated from our OpenAPI spec by Stainless. See CONTRIBUTING.md for details.

import { APIResource } from '../core/resource';
import * as BetaSplitAPI from './beta/split';
import { APIPromise } from '../core/api-promise';
import { PagePromise, PaginatedCursor, type PaginatedCursorParams } from '../core/pagination';
import { RequestOptions } from '../internal/request-options';
import { path } from '../internal/utils/path';
import { pollUntilComplete, longPollRequestOptions, PollingOptions, DEFAULT_TIMEOUT } from '../core/polling';

export class Split extends APIResource {
  /**
   * Create a split job.
   *
   * ## Document input
   *
   * Set `file_input` to a file ID or a completed parse job ID (`pjb-...`). Supplying
   * a parse job reuses its output instead of reading the document again.
   *
   * ## Page selection
   *
   * `configuration.target_pages` selects which pages of a supplied parse job to
   * split (1-based; `1-50`, `1,3,5-7`). Pages are read in ascending document order,
   * and each segment's `pages` are the parse job's own page numbers, so segments map
   * straight back to the original document. Requires a parse job as `file_input`;
   * passing it with a file ID returns 400.
   *
   * ## Parse settings
   *
   * `configuration.parse_tier` and `configuration.parse_config_id` control how the
   * document is read before splitting; both are ignored when a parse job is
   * supplied. A parse configuration restricted to a page subset (`target_pages` or
   * `max_pages`) is rejected, since split results always number pages relative to
   * the full document.
   *
   * The job runs asynchronously. Poll `GET /split/jobs/{split_job_id}` or register a
   * webhook to monitor completion.
   *
   * @example
   * ```ts
   * const split = await client.split.create({
   *   file_input: 'dfl-aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
   * });
   * ```
   */
  create(params: SplitCreateParams, options?: RequestOptions): APIPromise<SplitCreateResponse> {
    const { organization_id, project_id, ...body } = params;
    return this._client.post('/api/v1/split/jobs', {
      query: { organization_id, project_id },
      body,
      ...options,
    });
  }

  /**
   * List document split jobs.
   *
   * @example
   * ```ts
   * // Automatically fetches more pages as needed.
   * for await (const splitListResponse of client.split.list()) {
   *   // ...
   * }
   * ```
   */
  list(
    query: SplitListParams | null | undefined = {},
    options?: RequestOptions,
  ): PagePromise<SplitListResponsesPaginatedCursor, SplitListResponse> {
    return this._client.getAPIList('/api/v1/split/jobs', PaginatedCursor<SplitListResponse>, {
      query,
      ...options,
    });
  }

  /**
   * Get a document split job.
   *
   * @example
   * ```ts
   * const split = await client.split.get('split_job_id');
   * ```
   */
  get(
    splitJobID: string,
    query: SplitGetParams | null | undefined = {},
    options?: RequestOptions,
  ): APIPromise<SplitGetResponse> {
    return this._client.get(path`/api/v1/split/jobs/${splitJobID}`, { query, ...options });
  }

  /**
   * Get a split job once it reaches a status (long-polling).
   *
   * The request stays open until the job reaches `condition` or `timeout_seconds`
   * passes, then returns the job as `GET /split/jobs/{split_job_id}` does.
   * `terminal` (the default) waits for completed, failed or cancelled; `processing`
   * returns once the job has started or finished.
   *
   * The `X-Wait-Outcome` header says why the request ended: `met` when the job
   * reached the condition, `timeout` when the wait ended before the job got there
   * (send the request again to keep waiting), and `skipped` when the server answered
   * without waiting (pause a second or two before asking again).
   *
   * @example
   * ```ts
   * const response = await client.split.getCompletion(
   *   'split_job_id',
   * );
   * ```
   */
  getCompletion(
    splitJobID: string,
    query: SplitGetCompletionParams | null | undefined = {},
    options?: RequestOptions,
  ): APIPromise<SplitGetCompletionResponse> {
    return this._client.get(path`/api/v1/split/jobs/${splitJobID}/completion`, { query, ...options });
  }

  /**
   * Delete a split job and its results. A job that is not in a terminal state is
   * refused with 409; cancel it first.
   *
   * @example
   * ```ts
   * const split = await client.split.delete('split_job_id');
   * ```
   */
  delete(
    splitJobID: string,
    params: SplitDeleteParams | null | undefined = {},
    options?: RequestOptions,
  ): APIPromise<unknown> {
    const { organization_id, project_id } = params ?? {};
    return this._client.delete(path`/api/v1/split/jobs/${splitJobID}`, {
      query: { organization_id, project_id },
      ...options,
    });
  }

  /**
   * Cancel a running split job.
   *
   * Requests cancellation; the job transitions to CANCELLED asynchronously once
   * processing stops. Returns the job, which may still be in its current
   * non-terminal state. Jobs already in a terminal state (COMPLETED, FAILED,
   * CANCELLED) cannot be cancelled.
   *
   * @example
   * ```ts
   * const response = await client.split.cancel('split_job_id');
   * ```
   */
  cancel(
    splitJobID: string,
    params: SplitCancelParams | null | undefined = {},
    options?: RequestOptions,
  ): APIPromise<SplitCancelResponse> {
    const { organization_id, project_id } = params ?? {};
    return this._client.post(path`/api/v1/split/jobs/${splitJobID}/cancel`, {
      query: { organization_id, project_id },
      ...options,
    });
  }

  /**
   * Wait for a split job to complete by polling until it reaches a terminal state.
   *
   * @param splitJobID - The ID of the split job to wait for
   * @param query - Optional query parameters (organization_id, project_id)
   * @param options - Polling configuration and request options
   * @returns The completed split job
   * @throws {PollingTimeoutError} If the job doesn't complete within the timeout period
   * @throws {PollingError} If the job fails or is cancelled
   *
   * @example
   * ```typescript
   * const job = await client.split.create({
   *   file_input: 'dfl-aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
   *   configuration_id: 'cfg-...',
   * });
   *
   * const completed = await client.split.waitForCompletion(job.id, undefined, { verbose: true });
   * console.log(completed.result);
   * ```
   */
  async waitForCompletion(
    splitJobID: string,
    query?: SplitGetParams,
    options?: PollingOptions & RequestOptions,
  ): Promise<SplitGetResponse> {
    const { pollingInterval, maxInterval, timeout, backoff, verbose, ...requestOptions } = options || {};

    const getStatus = async (): Promise<SplitGetResponse> => {
      return await this.get(splitJobID, query, requestOptions);
    };

    const longPoll = async (hold: number): Promise<SplitGetResponse> => {
      return await this._client.get(
        path`/api/v1/split/jobs/${splitJobID}/completion`,
        longPollRequestOptions(hold, query, requestOptions),
      );
    };

    const isComplete = (job: SplitGetResponse): boolean => {
      return job.status === 'completed';
    };

    const isError = (job: SplitGetResponse): boolean => {
      return job.status === 'failed' || job.status === 'cancelled';
    };

    const getErrorMessage = (job: SplitGetResponse): string => {
      const errorParts = [`Job ${splitJobID} failed with status: ${job.status}`];
      if (job.error_message) {
        errorParts.push(`Error: ${job.error_message}`);
      }
      return errorParts.join(' | ');
    };

    return await pollUntilComplete(
      getStatus,
      isComplete,
      isError,
      getErrorMessage,
      {
        pollingInterval,
        maxInterval,
        timeout: timeout || DEFAULT_TIMEOUT,
        backoff,
        verbose,
      },
      longPoll,
    );
  }

  /**
   * Create a split job, wait for it to complete, and return the result.
   *
   * This is a convenience method that combines create() and waitForCompletion()
   * into a single call for the most common end-to-end workflow.
   *
   * @param params - Split job creation parameters
   * @param options - Polling configuration and request options
   * @returns The completed split job with result populated
   * @throws {PollingTimeoutError} If the job doesn't complete within the timeout period
   * @throws {PollingError} If the job fails or is cancelled
   *
   * @example
   * ```typescript
   * const result = await client.split.run({
   *   file_input: 'dfl-aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
   *   configuration: {
   *     categories: [{ name: 'invoice', description: 'contains an invoice number' }],
   *   },
   * }, { verbose: true });
   *
   * console.log(result.result);
   * ```
   */
  async run(params: SplitCreateParams, options?: PollingOptions & RequestOptions): Promise<SplitGetResponse> {
    const { pollingInterval, maxInterval, timeout, backoff, verbose, ...requestOptions } = options || {};

    const job = await this.create(params, requestOptions);

    const getQuery: SplitGetParams = {};
    if (params.organization_id !== undefined) {
      getQuery.organization_id = params.organization_id;
    }
    if (params.project_id !== undefined) {
      getQuery.project_id = params.project_id;
    }

    return await this.waitForCompletion(job.id, getQuery, {
      pollingInterval,
      maxInterval,
      timeout: timeout || DEFAULT_TIMEOUT,
      backoff,
      verbose,
      ...requestOptions,
    });
  }
}

export type SplitListResponsesPaginatedCursor = PaginatedCursor<SplitListResponse>;

/**
 * A split job.
 */
export interface SplitCreateResponse {
  /**
   * Unique identifier for the split job.
   */
  id: string;

  /**
   * Categories used for splitting.
   */
  categories: Array<BetaSplitAPI.SplitCategory>;

  /**
   * Whether the input was a file or parse job
   */
  document_input_type: 'file_id' | 'parse_job_id' | 'url';

  /**
   * File ID or parse job ID
   */
  file_input: string;

  /**
   * Project this job belongs to.
   */
  project_id: string;

  /**
   * Current job status. Valid values are: pending, processing, completed, failed,
   * cancelled.
   */
  status: string;

  /**
   * User who created this job.
   */
  user_id: string;

  /**
   * Split version used for this job.
   */
  version: string;

  /**
   * Split configuration ID used for this job.
   */
  configuration_id?: string | null;

  /**
   * Creation datetime
   */
  created_at?: string | null;

  /**
   * Error message if the job failed.
   */
  error_message?: string | null;

  /**
   * Saved parse configuration ID requested for this job, if any.
   */
  parse_config_id?: string | null;

  /**
   * Parse tier requested for this job, if any.
   */
  parse_tier?: string | null;

  /**
   * Result of a completed split job.
   */
  result?: BetaSplitAPI.SplitResultResponse | null;

  /**
   * Strategy used for splitting.
   */
  splitting_strategy?: SplitCreateResponse.SplittingStrategy;

  /**
   * Page selection requested for this job, if any.
   */
  target_pages?: string | null;

  /**
   * Idempotency key scoped to the project, if one was provided.
   */
  transaction_id?: string | null;

  /**
   * Update datetime
   */
  updated_at?: string | null;

  /**
   * Advisory findings about the categories this job uses; empty when none.
   */
  warnings?: Array<SplitCreateResponse.Warning>;
}

export namespace SplitCreateResponse {
  /**
   * Strategy used for splitting.
   */
  export interface SplittingStrategy {
    /**
     * Controls handling of pages that don't match any category. 'include': pages can
     * be grouped as 'uncategorized' and included in results. 'forbid': all pages must
     * be assigned to a defined category. 'omit': pages can be classified as
     * 'uncategorized' but are excluded from results.
     */
    allow_uncategorized?: 'forbid' | 'include' | 'omit';

    /**
     * Free-form guidance for where segment boundaries are placed.
     */
    custom_instructions?: string | null;

    /**
     * Minimum pages per segment. Shorter segments are merged into an adjacent segment;
     * 1 disables merging.
     */
    min_pages_per_split?: number;

    /**
     * Where a new segment starts: document at each new document, category wherever the
     * category changes. Unset means document. category requires version 1.3.0 or
     * later.
     */
    segment_boundary?: 'category' | 'document' | null;
  }

  /**
   * Advisory finding about split categories; the job still runs.
   */
  export interface Warning {
    /**
     * Names of the categories the warning concerns.
     */
    category_names: Array<string>;

    /**
     * Rule that produced the warning.
     */
    code: 'catch_all_category' | 'missing_description' | 'near_duplicate_description' | 'near_duplicate_name';

    /**
     * What is ambiguous and how to fix it.
     */
    message: string;
  }
}

/**
 * A split job.
 */
export interface SplitListResponse {
  /**
   * Unique identifier for the split job.
   */
  id: string;

  /**
   * Categories used for splitting.
   */
  categories: Array<BetaSplitAPI.SplitCategory>;

  /**
   * Whether the input was a file or parse job
   */
  document_input_type: 'file_id' | 'parse_job_id' | 'url';

  /**
   * File ID or parse job ID
   */
  file_input: string;

  /**
   * Project this job belongs to.
   */
  project_id: string;

  /**
   * Current job status. Valid values are: pending, processing, completed, failed,
   * cancelled.
   */
  status: string;

  /**
   * User who created this job.
   */
  user_id: string;

  /**
   * Split version used for this job.
   */
  version: string;

  /**
   * Split configuration ID used for this job.
   */
  configuration_id?: string | null;

  /**
   * Creation datetime
   */
  created_at?: string | null;

  /**
   * Error message if the job failed.
   */
  error_message?: string | null;

  /**
   * Saved parse configuration ID requested for this job, if any.
   */
  parse_config_id?: string | null;

  /**
   * Parse tier requested for this job, if any.
   */
  parse_tier?: string | null;

  /**
   * Result of a completed split job.
   */
  result?: BetaSplitAPI.SplitResultResponse | null;

  /**
   * Strategy used for splitting.
   */
  splitting_strategy?: SplitListResponse.SplittingStrategy;

  /**
   * Page selection requested for this job, if any.
   */
  target_pages?: string | null;

  /**
   * Idempotency key scoped to the project, if one was provided.
   */
  transaction_id?: string | null;

  /**
   * Update datetime
   */
  updated_at?: string | null;

  /**
   * Advisory findings about the categories this job uses; empty when none.
   */
  warnings?: Array<SplitListResponse.Warning>;
}

export namespace SplitListResponse {
  /**
   * Strategy used for splitting.
   */
  export interface SplittingStrategy {
    /**
     * Controls handling of pages that don't match any category. 'include': pages can
     * be grouped as 'uncategorized' and included in results. 'forbid': all pages must
     * be assigned to a defined category. 'omit': pages can be classified as
     * 'uncategorized' but are excluded from results.
     */
    allow_uncategorized?: 'forbid' | 'include' | 'omit';

    /**
     * Free-form guidance for where segment boundaries are placed.
     */
    custom_instructions?: string | null;

    /**
     * Minimum pages per segment. Shorter segments are merged into an adjacent segment;
     * 1 disables merging.
     */
    min_pages_per_split?: number;

    /**
     * Where a new segment starts: document at each new document, category wherever the
     * category changes. Unset means document. category requires version 1.3.0 or
     * later.
     */
    segment_boundary?: 'category' | 'document' | null;
  }

  /**
   * Advisory finding about split categories; the job still runs.
   */
  export interface Warning {
    /**
     * Names of the categories the warning concerns.
     */
    category_names: Array<string>;

    /**
     * Rule that produced the warning.
     */
    code: 'catch_all_category' | 'missing_description' | 'near_duplicate_description' | 'near_duplicate_name';

    /**
     * What is ambiguous and how to fix it.
     */
    message: string;
  }
}

export type SplitDeleteResponse = unknown;

/**
 * A split job.
 */
export interface SplitCancelResponse {
  /**
   * Unique identifier for the split job.
   */
  id: string;

  /**
   * Categories used for splitting.
   */
  categories: Array<BetaSplitAPI.SplitCategory>;

  /**
   * Whether the input was a file or parse job
   */
  document_input_type: 'file_id' | 'parse_job_id' | 'url';

  /**
   * File ID or parse job ID
   */
  file_input: string;

  /**
   * Project this job belongs to.
   */
  project_id: string;

  /**
   * Current job status. Valid values are: pending, processing, completed, failed,
   * cancelled.
   */
  status: string;

  /**
   * User who created this job.
   */
  user_id: string;

  /**
   * Split version used for this job.
   */
  version: string;

  /**
   * Split configuration ID used for this job.
   */
  configuration_id?: string | null;

  /**
   * Creation datetime
   */
  created_at?: string | null;

  /**
   * Error message if the job failed.
   */
  error_message?: string | null;

  /**
   * Saved parse configuration ID requested for this job, if any.
   */
  parse_config_id?: string | null;

  /**
   * Parse tier requested for this job, if any.
   */
  parse_tier?: string | null;

  /**
   * Result of a completed split job.
   */
  result?: BetaSplitAPI.SplitResultResponse | null;

  /**
   * Strategy used for splitting.
   */
  splitting_strategy?: SplitCancelResponse.SplittingStrategy;

  /**
   * Page selection requested for this job, if any.
   */
  target_pages?: string | null;

  /**
   * Idempotency key scoped to the project, if one was provided.
   */
  transaction_id?: string | null;

  /**
   * Update datetime
   */
  updated_at?: string | null;

  /**
   * Advisory findings about the categories this job uses; empty when none.
   */
  warnings?: Array<SplitCancelResponse.Warning>;
}

export namespace SplitCancelResponse {
  /**
   * Strategy used for splitting.
   */
  export interface SplittingStrategy {
    /**
     * Controls handling of pages that don't match any category. 'include': pages can
     * be grouped as 'uncategorized' and included in results. 'forbid': all pages must
     * be assigned to a defined category. 'omit': pages can be classified as
     * 'uncategorized' but are excluded from results.
     */
    allow_uncategorized?: 'forbid' | 'include' | 'omit';

    /**
     * Free-form guidance for where segment boundaries are placed.
     */
    custom_instructions?: string | null;

    /**
     * Minimum pages per segment. Shorter segments are merged into an adjacent segment;
     * 1 disables merging.
     */
    min_pages_per_split?: number;

    /**
     * Where a new segment starts: document at each new document, category wherever the
     * category changes. Unset means document. category requires version 1.3.0 or
     * later.
     */
    segment_boundary?: 'category' | 'document' | null;
  }

  /**
   * Advisory finding about split categories; the job still runs.
   */
  export interface Warning {
    /**
     * Names of the categories the warning concerns.
     */
    category_names: Array<string>;

    /**
     * Rule that produced the warning.
     */
    code: 'catch_all_category' | 'missing_description' | 'near_duplicate_description' | 'near_duplicate_name';

    /**
     * What is ambiguous and how to fix it.
     */
    message: string;
  }
}

/**
 * A split job.
 */
export interface SplitGetResponse {
  /**
   * Unique identifier for the split job.
   */
  id: string;

  /**
   * Categories used for splitting.
   */
  categories: Array<BetaSplitAPI.SplitCategory>;

  /**
   * Whether the input was a file or parse job
   */
  document_input_type: 'file_id' | 'parse_job_id' | 'url';

  /**
   * File ID or parse job ID
   */
  file_input: string;

  /**
   * Project this job belongs to.
   */
  project_id: string;

  /**
   * Current job status. Valid values are: pending, processing, completed, failed,
   * cancelled.
   */
  status: string;

  /**
   * User who created this job.
   */
  user_id: string;

  /**
   * Split version used for this job.
   */
  version: string;

  /**
   * Split configuration ID used for this job.
   */
  configuration_id?: string | null;

  /**
   * Creation datetime
   */
  created_at?: string | null;

  /**
   * Error message if the job failed.
   */
  error_message?: string | null;

  /**
   * Saved parse configuration ID requested for this job, if any.
   */
  parse_config_id?: string | null;

  /**
   * Parse tier requested for this job, if any.
   */
  parse_tier?: string | null;

  /**
   * Result of a completed split job.
   */
  result?: BetaSplitAPI.SplitResultResponse | null;

  /**
   * Strategy used for splitting.
   */
  splitting_strategy?: SplitGetResponse.SplittingStrategy;

  /**
   * Page selection requested for this job, if any.
   */
  target_pages?: string | null;

  /**
   * Idempotency key scoped to the project, if one was provided.
   */
  transaction_id?: string | null;

  /**
   * Update datetime
   */
  updated_at?: string | null;

  /**
   * Advisory findings about the categories this job uses; empty when none.
   */
  warnings?: Array<SplitGetResponse.Warning>;
}

export namespace SplitGetResponse {
  /**
   * Strategy used for splitting.
   */
  export interface SplittingStrategy {
    /**
     * Controls handling of pages that don't match any category. 'include': pages can
     * be grouped as 'uncategorized' and included in results. 'forbid': all pages must
     * be assigned to a defined category. 'omit': pages can be classified as
     * 'uncategorized' but are excluded from results.
     */
    allow_uncategorized?: 'forbid' | 'include' | 'omit';

    /**
     * Free-form guidance for where segment boundaries are placed.
     */
    custom_instructions?: string | null;

    /**
     * Minimum pages per segment. Shorter segments are merged into an adjacent segment;
     * 1 disables merging.
     */
    min_pages_per_split?: number;

    /**
     * Where a new segment starts: document at each new document, category wherever the
     * category changes. Unset means document. category requires version 1.3.0 or
     * later.
     */
    segment_boundary?: 'category' | 'document' | null;
  }

  /**
   * Advisory finding about split categories; the job still runs.
   */
  export interface Warning {
    /**
     * Names of the categories the warning concerns.
     */
    category_names: Array<string>;

    /**
     * Rule that produced the warning.
     */
    code: 'catch_all_category' | 'missing_description' | 'near_duplicate_description' | 'near_duplicate_name';

    /**
     * What is ambiguous and how to fix it.
     */
    message: string;
  }
}

/**
 * A split job.
 */
export interface SplitGetCompletionResponse {
  /**
   * Unique identifier for the split job.
   */
  id: string;

  /**
   * Categories used for splitting.
   */
  categories: Array<BetaSplitAPI.SplitCategory>;

  /**
   * Whether the input was a file or parse job
   */
  document_input_type: 'file_id' | 'parse_job_id' | 'url';

  /**
   * File ID or parse job ID
   */
  file_input: string;

  /**
   * Project this job belongs to.
   */
  project_id: string;

  /**
   * Current job status. Valid values are: pending, processing, completed, failed,
   * cancelled.
   */
  status: string;

  /**
   * User who created this job.
   */
  user_id: string;

  /**
   * Split version used for this job.
   */
  version: string;

  /**
   * Split configuration ID used for this job.
   */
  configuration_id?: string | null;

  /**
   * Creation datetime
   */
  created_at?: string | null;

  /**
   * Error message if the job failed.
   */
  error_message?: string | null;

  /**
   * Saved parse configuration ID requested for this job, if any.
   */
  parse_config_id?: string | null;

  /**
   * Parse tier requested for this job, if any.
   */
  parse_tier?: string | null;

  /**
   * Result of a completed split job.
   */
  result?: BetaSplitAPI.SplitResultResponse | null;

  /**
   * Strategy used for splitting.
   */
  splitting_strategy?: SplitGetCompletionResponse.SplittingStrategy;

  /**
   * Page selection requested for this job, if any.
   */
  target_pages?: string | null;

  /**
   * Idempotency key scoped to the project, if one was provided.
   */
  transaction_id?: string | null;

  /**
   * Update datetime
   */
  updated_at?: string | null;

  /**
   * Advisory findings about the categories this job uses; empty when none.
   */
  warnings?: Array<SplitGetCompletionResponse.Warning>;
}

export namespace SplitGetCompletionResponse {
  /**
   * Strategy used for splitting.
   */
  export interface SplittingStrategy {
    /**
     * Controls handling of pages that don't match any category. 'include': pages can
     * be grouped as 'uncategorized' and included in results. 'forbid': all pages must
     * be assigned to a defined category. 'omit': pages can be classified as
     * 'uncategorized' but are excluded from results.
     */
    allow_uncategorized?: 'forbid' | 'include' | 'omit';

    /**
     * Free-form guidance for where segment boundaries are placed.
     */
    custom_instructions?: string | null;

    /**
     * Minimum pages per segment. Shorter segments are merged into an adjacent segment;
     * 1 disables merging.
     */
    min_pages_per_split?: number;

    /**
     * Where a new segment starts: document at each new document, category wherever the
     * category changes. Unset means document. category requires version 1.3.0 or
     * later.
     */
    segment_boundary?: 'category' | 'document' | null;
  }

  /**
   * Advisory finding about split categories; the job still runs.
   */
  export interface Warning {
    /**
     * Names of the categories the warning concerns.
     */
    category_names: Array<string>;

    /**
     * Rule that produced the warning.
     */
    code: 'catch_all_category' | 'missing_description' | 'near_duplicate_description' | 'near_duplicate_name';

    /**
     * What is ambiguous and how to fix it.
     */
    message: string;
  }
}

export interface SplitCreateParams {
  /**
   * Body param: File ID or parse job ID
   */
  file_input: string;

  /**
   * Query param
   */
  organization_id?: string | null;

  /**
   * Query param
   */
  project_id?: string | null;

  /**
   * Body param: Split configuration with categories and splitting strategy.
   */
  configuration?: SplitCreateParams.Configuration | null;

  /**
   * Body param: Saved configuration ID
   */
  configuration_id?: string | null;

  /**
   * Body param: Idempotency key scoped to the project. Reusing a key returns the
   * original job; the new request body is ignored.
   */
  transaction_id?: string | null;

  /**
   * Body param: IDs of saved webhook configurations to notify for this job.
   */
  webhook_configuration_ids?: Array<string> | null;

  /**
   * Body param: Outbound webhook endpoints to notify on job status changes
   */
  webhook_configurations?: Array<SplitCreateParams.WebhookConfiguration> | null;
}

export namespace SplitCreateParams {
  /**
   * Split configuration with categories and splitting strategy.
   */
  export interface Configuration {
    /**
     * Categories to split documents into. Names must be unique; 'uncategorized' is
     * reserved unless allow_uncategorized is 'forbid'.
     */
    categories: Array<BetaSplitAPI.SplitCategory>;

    /**
     * Disable reuse and storage of Split results.
     */
    disable_cache?: boolean;

    /**
     * Saved parse configuration ID to control how the document is parsed before
     * splitting. Takes precedence over parse_tier. Configurations that restrict pages
     * (`target_pages` or `max_pages` on the parse configuration) are rejected: split
     * results number pages relative to the full document. Ignored when a completed
     * parse job is supplied as file_input.
     */
    parse_config_id?: string | null;

    /**
     * Parse tier used to read the document before splitting. Defaults to fast. Ignored
     * when a completed parse job is supplied as file_input.
     */
    parse_tier?: 'agentic' | 'agentic_plus' | 'cost_effective' | 'fast' | null;

    /**
     * Strategy for splitting documents.
     */
    splitting_strategy?: Configuration.SplittingStrategy;

    /**
     * Comma-separated page numbers or ranges to split (1-based). Pages are split in
     * the order listed. Omit to split all pages. Requires a completed parse job as
     * file_input.
     */
    target_pages?: string | null;

    /**
     * Split version to run. Omit for the current release. Preview versions are
     * selectable by name and never resolved automatically.
     */
    version?: string | null;
  }

  export namespace Configuration {
    /**
     * Strategy for splitting documents.
     */
    export interface SplittingStrategy {
      /**
       * Controls handling of pages that don't match any category. 'include': pages can
       * be grouped as 'uncategorized' and included in results. 'forbid': all pages must
       * be assigned to a defined category. 'omit': pages can be classified as
       * 'uncategorized' but are excluded from results.
       */
      allow_uncategorized?: 'forbid' | 'include' | 'omit';

      /**
       * Free-form guidance for where segment boundaries are placed.
       */
      custom_instructions?: string | null;

      /**
       * Minimum pages per segment. Shorter segments are merged into an adjacent segment;
       * 1 disables merging.
       */
      min_pages_per_split?: number;

      /**
       * Where a new segment starts: document at each new document, category wherever the
       * category changes. Unset means document. category requires version 1.3.0 or
       * later.
       */
      segment_boundary?: 'category' | 'document' | null;
    }
  }

  /**
   * Configuration for a single outbound webhook endpoint.
   */
  export interface WebhookConfiguration {
    /**
     * Events to subscribe to (e.g. 'parse.success', 'extract.error'). If null, all
     * events are delivered.
     */
    webhook_events?: Array<
      | 'batch.cancelled'
      | 'batch.error'
      | 'batch.pending'
      | 'batch.running'
      | 'batch.success'
      | 'classify.cancelled'
      | 'classify.error'
      | 'classify.partial_success'
      | 'classify.pending'
      | 'classify.running'
      | 'classify.success'
      | 'extract.cancelled'
      | 'extract.error'
      | 'extract.partial_success'
      | 'extract.pending'
      | 'extract.running'
      | 'extract.success'
      | 'parse.cancelled'
      | 'parse.error'
      | 'parse.partial_success'
      | 'parse.pending'
      | 'parse.running'
      | 'parse.success'
      | 'sheets.cancelled'
      | 'sheets.error'
      | 'sheets.partial_success'
      | 'sheets.pending'
      | 'sheets.success'
      | 'split.cancelled'
      | 'split.error'
      | 'split.pending'
      | 'split.processing'
      | 'split.success'
      | 'unmapped_event'
      | 'verify.cancelled'
      | 'verify.error'
      | 'verify.pending'
      | 'verify.running'
      | 'verify.success'
    > | null;

    /**
     * Custom HTTP headers sent with each webhook request (e.g. auth tokens)
     */
    webhook_headers?: { [key: string]: string } | null;

    /**
     * Response format sent to the webhook: 'string' (default) or 'json'
     */
    webhook_output_format?: string | null;

    /**
     * Shared signing secret used to sign webhook deliveries. When set, each request
     * includes an HMAC-SHA256 signature of the request body in the 'LC-Signature'
     * header (value 'sha256=<hex>'). Recompute the HMAC over the raw request body with
     * this secret to verify the delivery is authentic.
     */
    webhook_signing_secret?: string | null;

    /**
     * URL to receive webhook POST notifications
     */
    webhook_url?: string | null;
  }
}

export interface SplitListParams extends PaginatedCursorParams {
  /**
   * Include items created at or after this timestamp (inclusive)
   */
  created_at_on_or_after?: string | null;

  /**
   * Include items created at or before this timestamp (inclusive)
   */
  created_at_on_or_before?: string | null;

  /**
   * Filter by specific job IDs
   */
  job_ids?: Array<string> | null;

  organization_id?: string | null;

  project_id?: string | null;

  /**
   * Filter by job status (pending, processing, completed, failed, cancelled)
   */
  status?: 'cancelled' | 'completed' | 'failed' | 'pending' | 'processing' | null;
}

export interface SplitGetParams {
  organization_id?: string | null;

  project_id?: string | null;
}

export interface SplitGetCompletionParams {
  /**
   * How far along the job must be for the request to answer.
   */
  condition?: 'processing' | 'terminal';

  organization_id?: string | null;

  project_id?: string | null;

  /**
   * Longest time to hold the request, in seconds. The server may answer sooner.
   */
  timeout_seconds?: number | null;
}

export interface SplitDeleteParams {
  organization_id?: string | null;

  project_id?: string | null;
}

export interface SplitCancelParams {
  organization_id?: string | null;

  project_id?: string | null;
}

export declare namespace Split {
  export {
    type SplitCreateResponse as SplitCreateResponse,
    type SplitListResponse as SplitListResponse,
    type SplitDeleteResponse as SplitDeleteResponse,
    type SplitCancelResponse as SplitCancelResponse,
    type SplitGetResponse as SplitGetResponse,
    type SplitGetCompletionResponse as SplitGetCompletionResponse,
    type SplitListResponsesPaginatedCursor as SplitListResponsesPaginatedCursor,
    type SplitCreateParams as SplitCreateParams,
    type SplitListParams as SplitListParams,
    type SplitGetParams as SplitGetParams,
    type SplitGetCompletionParams as SplitGetCompletionParams,
    type SplitDeleteParams as SplitDeleteParams,
    type SplitCancelParams as SplitCancelParams,
  };
}
