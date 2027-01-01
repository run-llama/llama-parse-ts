import type { ParsingGetResponse } from '@llamaindex/llama-cloud/resources/parsing';

type Pair = { page: number; before: string; after: string };
type Comparison = { pages: number; pairs: Pair[] };

function pages(result: ParsingGetResponse) {
  const rows = result.text?.pages;
  if (result.job?.status !== 'COMPLETED' || !Array.isArray(rows) || !rows.length) {
    throw new Error("Use a completed parse with expand: ['text'] and at least one page");
  }

  const byNumber = new Map<number, string>();
  for (const { page_number, text } of rows) {
    if (!Number.isSafeInteger(page_number) || page_number < 0 || typeof text !== 'string') {
      throw new Error('Invalid text page');
    }
    if (byNumber.has(page_number)) throw new Error('Duplicate page number');
    byNumber.set(page_number, text.normalize('NFC').replace(/\s+/gu, ' ').trim());
  }
  return byNumber;
}

// Compare the same page range. Never pair pages by array position or silently drop a missing page.
export function pairPages(baseline: ParsingGetResponse, candidate: ParsingGetResponse): Comparison {
  const left = pages(baseline);
  const right = pages(candidate);
  const pairs: Pair[] = [];
  for (const [page, before] of left) {
    const after = right.get(page);
    if (after === undefined) throw new Error('Different page sets');
    if (before !== after) pairs.push({ page, before, after });
  }
  if (left.size !== right.size) throw new Error('Different page sets');
  checkSize(pairs);
  return { pages: left.size, pairs };
}

// Levenshtein distance over Unicode code points. Keep just one row of the matrix.
function distance(left: string[], right: string[]) {
  const row = new Uint32Array(right.length + 1);
  for (let j = 1; j <= right.length; j++) row[j] = j;
  for (let i = 1; i <= left.length; i++) {
    let diagonal = i - 1;
    row[0] = i;
    for (let j = 1; j <= right.length; j++) {
      const above = row[j]!;
      const cost = Number(left[i - 1] !== right[j - 1]);
      row[j] = Math.min(above + 1, row[j - 1]! + 1, diagonal + cost);
      diagonal = above;
    }
  }
  return row[right.length]!;
}

// Bound total work before saving a batch. UTF-16 lengths give an upper bound on code point counts.
function checkSize(pairs: Pair[]) {
  let remaining = 500_000_000;
  for (const { before, after } of pairs) {
    remaining -= before.length * after.length;
    if (remaining < 0) throw new Error('Use fewer or shorter pages for this comparison');
  }
}

// Differences can prioritize a human review. Neither parse is assumed to be ground truth.
export function comparePages({ pages, pairs }: Comparison) {
  checkSize(pairs);
  const changes: Array<{ page: number; edits: number }> = [];
  for (const { page, before, after } of pairs) {
    changes.push({ page, edits: distance(Array.from(before), Array.from(after)) });
  }
  changes.sort((a, b) => b.edits - a.edits || a.page - b.page);
  return { pages, changed: changes.length, largestChanges: changes.slice(0, 10) };
}
