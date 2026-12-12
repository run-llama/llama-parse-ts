// File manually added to test the long-poll wait. See CONTRIBUTING.md for details.

import LlamaCloud from '@llamaindex/llama-cloud';
import { PollingError, PollingTimeoutError } from '@llamaindex/llama-cloud/core/polling';
import { APIUserAbortError } from '@llamaindex/llama-cloud/core/error';

type Answer = { status: number; body: unknown } | Error;

/**
 * A client whose requests are answered from per-path queues; the last answer of a
 * queue repeats. `seen` lists each request as `METHOD path`, with its query in `queries`.
 */
function clientAnswering(answers: Record<string, Answer[]>) {
  const seen: string[] = [];
  const queries: URLSearchParams[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    seen.push(`${init?.method?.toUpperCase() ?? 'GET'} ${url.pathname}`);
    queries.push(url.searchParams);
    const queue = answers[url.pathname];
    if (!queue) throw new Error(`unexpected request to ${url.pathname}`);
    const answer = queue.length > 1 ? queue.shift()! : queue[0]!;
    if (answer instanceof Error) throw answer;
    return new Response(JSON.stringify(answer.body), {
      status: answer.status,
      headers: { 'content-type': 'application/json' },
    });
  };
  const client = new LlamaCloud({ apiKey: 'test', baseURL: 'http://test.invalid', fetch });
  return { client, seen, queries };
}

const parseJob = (status: string, extra: object = {}) => ({
  status: 200,
  body: { job: { id: 'pjb-1', project_id: 'prj-1', status, error_message: null }, ...extra },
});

const fast = { pollingInterval: 0, maxInterval: 0 };

describe('waitForCompletion over long-polling', () => {
  test('reads the job end from the held request', async () => {
    const { client, seen, queries } = clientAnswering({
      '/api/v2/parse/pjb-1/completion': [parseJob('RUNNING'), parseJob('COMPLETED', { text: { pages: [] } })],
    });

    const result = await client.parsing.waitForCompletion('pjb-1', { expand: ['text'] }, fast);

    expect(result.job.status).toBe('COMPLETED');
    expect(result.text).toBeDefined();
    expect(seen).toEqual(['GET /api/v2/parse/pjb-1/completion', 'GET /api/v2/parse/pjb-1/completion']);
    expect(queries[0]!.getAll('expand')).toEqual(['text']);
    expect(Number(queries[0]!.get('timeout_seconds'))).toBeGreaterThan(0);
  });

  test.each([
    ['has no such route', { status: 404, body: { detail: 'Not Found' } }],
    ['fails the held request', new TypeError('fetch failed')],
  ])('polls as before when the server %s', async (_name, failure) => {
    const { client, seen } = clientAnswering({
      '/api/v2/parse/pjb-1/completion': [failure as Answer],
      '/api/v2/parse/pjb-1': [parseJob('RUNNING'), parseJob('COMPLETED')],
    });

    const result = await client.parsing.waitForCompletion('pjb-1', undefined, fast);

    expect(result.job.status).toBe('COMPLETED');
    // One attempt on the route, then only plain polling.
    expect(seen).toEqual([
      'GET /api/v2/parse/pjb-1/completion',
      'GET /api/v2/parse/pjb-1',
      'GET /api/v2/parse/pjb-1',
    ]);
  });

  test('throws for a failed job read from the held request', async () => {
    const failed = parseJob('FAILED');
    (failed.body.job as { error_message: string | null }).error_message = 'boom';
    const { client } = clientAnswering({ '/api/v2/parse/pjb-1/completion': [failed] });

    await expect(client.parsing.waitForCompletion('pjb-1', undefined, fast)).rejects.toThrow(PollingError);
  });

  test('keeps the hold within the wait budget and ends the wait', async () => {
    const { client, queries } = clientAnswering({ '/api/v2/parse/pjb-1/completion': [parseJob('RUNNING')] });

    await expect(
      client.parsing.waitForCompletion('pjb-1', undefined, {
        pollingInterval: 0.01,
        maxInterval: 0.01,
        timeout: 0.05,
      }),
    ).rejects.toThrow(PollingTimeoutError);

    const holds = queries.map((query) => Number(query.get('timeout_seconds')));
    expect(Math.max(...holds)).toBeLessThanOrEqual(0.05);
  });

  test('polls a job still running after the long-poll window', async () => {
    const { client, seen } = clientAnswering({
      '/api/v2/parse/pjb-1/completion': [parseJob('RUNNING')],
      '/api/v2/parse/pjb-1': [parseJob('RUNNING'), parseJob('COMPLETED')],
    });
    // The clock jumps past the window once the first held request was sent.
    const realNow = Date.now;
    const held = () => seen.filter((request) => request.endsWith('/completion')).length;
    const now = jest.spyOn(Date, 'now').mockImplementation(() => realNow() + (held() > 0 ? 61_000 : 0));

    const result = await client.parsing.waitForCompletion('pjb-1', undefined, fast);
    now.mockRestore();

    expect(result.job.status).toBe('COMPLETED');
    // The job ended on plain polling: the held requests stopped at the window.
    expect(seen.slice(-2)).toEqual(['GET /api/v2/parse/pjb-1', 'GET /api/v2/parse/pjb-1']);
    expect(held()).toBe(1);
  });

  test.each(['classify', 'extract'] as const)('%s waits on its own route', async (product) => {
    const { client, seen } = clientAnswering({
      [`/api/v2/${product}/job-1/completion`]: [{ status: 200, body: { id: 'job-1', status: 'COMPLETED' } }],
    });

    const job = await client[product].waitForCompletion('job-1', undefined, fast);

    expect(job.status).toBe('COMPLETED');
    expect(seen).toEqual([`GET /api/v2/${product}/job-1/completion`]);
  });
});

describe('split over long-polling', () => {
  const splitJob = (status: string) => ({
    status: 200,
    body: { id: 'spl-1', project_id: 'prj-1', status, error_message: 'boom' },
  });

  test('reads the job end from the held request', async () => {
    const { client, seen } = clientAnswering({
      '/api/v1/split/jobs/spl-1/completion': [splitJob('processing'), splitJob('completed')],
    });

    const job = await client.split.waitForCompletion('spl-1', undefined, fast);

    expect(job.status).toBe('completed');
    expect(seen).toEqual([
      'GET /api/v1/split/jobs/spl-1/completion',
      'GET /api/v1/split/jobs/spl-1/completion',
    ]);
  });

  test.each(['failed', 'cancelled'])('throws for a %s job', async (status) => {
    const { client } = clientAnswering({ '/api/v1/split/jobs/spl-1/completion': [splitJob(status)] });

    await expect(client.split.waitForCompletion('spl-1', undefined, { ...fast, timeout: 1 })).rejects.toThrow(
      PollingError,
    );
  });

  test('run waits on the job it created', async () => {
    const { client, seen, queries } = clientAnswering({
      '/api/v1/split/jobs': [{ status: 201, body: { id: 'spl-1', status: 'pending' } }],
      '/api/v1/split/jobs/spl-1/completion': [splitJob('completed')],
    });

    const job = await client.split.run(
      { file_input: 'dfl-1', configuration_id: 'cfg-1', project_id: 'prj-1' },
      fast,
    );

    expect(job.status).toBe('completed');
    expect(seen).toEqual(['POST /api/v1/split/jobs', 'GET /api/v1/split/jobs/spl-1/completion']);
    // The wait is scoped to the project the job was created in.
    expect(queries[1]!.get('project_id')).toBe('prj-1');
  });
});

describe('cancelled jobs end the wait', () => {
  test('classify', async () => {
    const { client } = clientAnswering({
      '/api/v2/classify/clj-1/completion': [{ status: 200, body: { id: 'clj-1', status: 'CANCELLED' } }],
    });

    await expect(
      client.classify.waitForCompletion('clj-1', undefined, { ...fast, timeout: 1 }),
    ).rejects.toThrow(PollingError);
  });

  test('beta split', async () => {
    const { client } = clientAnswering({
      '/api/v1/beta/split/jobs/spl-1': [{ status: 200, body: { id: 'spl-1', status: 'cancelled' } }],
    });

    await expect(client.beta.split.waitForCompletion('spl-1', { ...fast, timeout: 1 })).rejects.toThrow(
      PollingError,
    );
  });
});

describe('polling errors', () => {
  test('a timed-out run keeps the job it created on the error', async () => {
    const { client } = clientAnswering({
      '/api/v1/split/jobs': [{ status: 201, body: { id: 'spl-1', status: 'pending' } }],
      '/api/v1/split/jobs/spl-1/completion': [{ status: 200, body: { id: 'spl-1', status: 'processing' } }],
    });

    const error = await client.split
      .run(
        { file_input: 'dfl-1', configuration_id: 'cfg-1' },
        { pollingInterval: 0.01, maxInterval: 0.01, timeout: 0.05 },
      )
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(PollingTimeoutError);
    expect((error as PollingTimeoutError).jobState).toMatchObject({ id: 'spl-1', status: 'processing' });
  });

  test('an abort during the held request ends the wait without another interval', async () => {
    const { client, seen } = clientAnswering({
      '/api/v2/parse/pjb-1/completion': [parseJob('RUNNING')],
      '/api/v2/parse/pjb-1': [parseJob('RUNNING')],
    });
    const controller = new AbortController();
    controller.abort();

    const startedAt = Date.now();
    await expect(
      client.parsing.waitForCompletion('pjb-1', undefined, {
        pollingInterval: 3,
        maxInterval: 3,
        signal: controller.signal,
      }),
    ).rejects.toThrow(APIUserAbortError);

    // Without the abort check the wait sleeps the 3 s interval before the next request fails too.
    expect(Date.now() - startedAt).toBeLessThan(1000);
    expect(seen).toEqual([]);
  });
});

test('an abort while the held answer downloads ends the wait without another interval', async () => {
  const controller = new AbortController();
  // Headers arrive at once; the body never finishes, and errors when the caller aborts.
  const fetch = async (): Promise<Response> => {
    const body = new ReadableStream({
      start(stream) {
        stream.enqueue(new TextEncoder().encode('{"job": {"id": "pjb-1", "status": "COMPL'));
        controller.signal.addEventListener('abort', () =>
          stream.error(new DOMException('This operation was aborted', 'AbortError')),
        );
      },
    });
    return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const client = new LlamaCloud({ apiKey: 'test', baseURL: 'http://test.invalid', fetch });
  setTimeout(() => controller.abort(), 50);

  const startedAt = Date.now();
  const error = await client.parsing
    .waitForCompletion('pjb-1', undefined, { pollingInterval: 3, maxInterval: 3, signal: controller.signal })
    .catch((err: unknown) => err);

  expect(error).toBeInstanceOf(APIUserAbortError);
  expect(Date.now() - startedAt).toBeLessThan(1000);
});
