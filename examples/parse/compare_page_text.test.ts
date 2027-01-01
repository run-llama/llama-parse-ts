import type { ParsingGetResponse } from '@llamaindex/llama-cloud/resources/parsing';
import { comparePages, pairPages } from './compare_page_text';

function parsed(...rows: Array<[number, string]>): ParsingGetResponse {
  return {
    job: { id: 'test', project_id: 'project', status: 'COMPLETED' },
    text: { pages: rows.map(([page_number, text]) => ({ page_number, text })) },
  };
}

test('matches by page number, ignores whitespace and counts code points', () => {
  const before = parsed([1, 'Café\n  3'], [2, ''], [3, 'kitten']);
  const after = parsed([3, 'sitting'], [1, 'Cafe\u0301 3'], [2, '📄']);
  const input = pairPages(before, after);
  expect(input.pairs.map((pair) => pair.page)).toEqual([2, 3]);
  expect(comparePages(input)).toEqual({
    pages: 3,
    changed: 2,
    largestChanges: [
      { page: 3, edits: 3 },
      { page: 2, edits: 1 },
    ],
  });
});

test('rejects incomplete responses and different or duplicate page sets', () => {
  const page = parsed([1, 'a']);
  expect(() => pairPages(page, { job: page.job })).toThrow(/completed/);
  expect(() => pairPages(page, parsed([2, 'a']))).toThrow(/page sets/);
  expect(() => pairPages(page, parsed([1, 'a'], [2, 'b']))).toThrow(/page sets/);
  expect(() => pairPages(page, parsed([1, 'a'], [1, 'a']))).toThrow(/Duplicate/);
  page.job.status = 'RUNNING';
  expect(() => pairPages(page, page)).toThrow(/completed/);
});

test('limits work before saving and caps the report without losing the count', () => {
  const large = 'x'.repeat(23000);
  expect(() => pairPages(parsed([1, large]), parsed([1, large + '!']))).toThrow(/shorter/);
  const pairs = Array.from({ length: 12 }, (_, i) => ({ page: 12 - i, before: 'O', after: '0' }));
  const report = comparePages({ pages: 12, pairs });
  expect(report.changed).toBe(12);
  expect(report.largestChanges.map((row) => row.page)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});
