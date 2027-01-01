#!/usr/bin/env -S npm run tsn -T
import fs from 'node:fs';
import path from 'node:path';
import { TextDecoder } from 'node:util';
import type { ParsingGetResponse } from '@llamaindex/llama-cloud/resources/parsing';
import { comparePages, pairPages } from './compare_page_text';

// Compare two parsing settings for the same PDF. No upload or API key is needed.
//   yarn tsn -T examples/parse/review_parse_changes.ts
//   yarn tsn -T examples/parse/review_parse_changes.ts baseline.json candidate.json
//
// Check that both jobs used the same document and returned all requested pages.
// Completed jobs can have partial results. Pages missing from both responses go undetected.
// Each file holds an SDK response, including job and text.pages. In an existing app,
// pass both results from client.parsing.get(jobId, { expand: ['text'] }) to pairPages directly.
// Review the original pages with the largest edit counts. Whitespace runs and canonical
// Unicode differences are ignored. This checks text only, so layout changes can go unnoticed.

function load(file: string | undefined, id: string, pages: string[]): ParsingGetResponse {
  if (file !== undefined) {
    try {
      return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file)));
    } catch {
      // A JSON syntax error can include document text or a signed URL.
      throw new Error(id === 'a' ? 'Expected baseline UTF-8 JSON' : 'Expected candidate UTF-8 JSON');
    }
  }
  return {
    job: { id, project_id: 'example', status: 'COMPLETED' },
    text: { pages: pages.map((text, i) => ({ page_number: i + 1, text })) },
  };
}

const args = process.argv.slice(2);
const prepare = args[0] === '--prepare';
const files = prepare ? args.slice(2) : args;
if ((prepare && !args[1]) || (files.length !== 0 && files.length !== 2)) {
  throw new Error('Usage: review_parse_changes.ts [--prepare NEW_DIRECTORY] [baseline.json candidate.json]');
}

const before = load(files[0], 'a', ['Page  one', 'Lot O7']);
const after = load(files[1], 'b', ['Page one', 'Lot 07']);
const comparison = pairPages(before, after);
if (!prepare) {
  console.log(JSON.stringify(comparePages(comparison))); // Sample: one edit on page 2.
} else {
  // Keep the page count and normalized text of changed pages only. Omit job IDs and download URLs.
  const dir = args[1]!;
  // Worker input excludes NUL and lone surrogates. The Unicode flag preserves valid pairs.
  const unsupported = /[\0\uD800-\uDFFF]/u;
  if (comparison.pairs.some(({ before, after }) => unsupported.test(before) || unsupported.test(after))) {
    throw new Error('Use direct comparison for text containing NUL or unpaired surrogates');
  }
  const input = JSON.stringify(comparison);
  if (Buffer.byteLength(input) > 256 * 1024) throw new Error('Use a smaller page range');
  fs.mkdirSync(dir, { mode: 0o700 });
  fs.writeFileSync(path.join(dir, 'pages.json'), input, { flag: 'wx', mode: 0o600 });
  fs.copyFileSync(
    path.join(__dirname, 'compare_page_text.ts'),
    path.join(dir, 'compare.mts'),
    fs.constants.COPYFILE_EXCL,
  );
}

// Optional local worker for long comparisons. The edit count takes quadratic time on changed pages.
// Append the two file paths after the new directory to use saved results instead of the sample.
// Keep the private folder outside the repository on one persistent disk. It contains the text.
// Stop on any error. A saved answer can be read again. Interrupted calculations restart from scratch.
// With Node 24.24+ on 24.x or 26.15.1+ on 26.x and npm 11, run from the SDK root in Bash or Zsh.
//   yarn tsn -T examples/parse/review_parse_changes.ts --prepare "$HOME/parse-review" &&
//     cd "$HOME/parse-review"
// Review the copied function. The next command downloads First Worker and creates a local SQLite worker.
//   npx --workspaces=false --ignore-scripts @primitivesystemsdev/first-worker@0.88.0 \
//     --init --from './compare.mts#comparePages'
// Skip the generated demo. Save once, then exit the submitting terminal.
//   node first-job/worker.mjs request pages-1 < pages.json
// After a restart or lost reply, return to the same directory. Never repeat setup to check a save.
//   node first-job/worker.mjs confirm pages-1 < pages.json
// Stop on errors or conflict, even on exit 0. Only for pending with no active worker, run once.
//   node first-job/worker.mjs work-checked pages-1 < pages.json
// Confirm again. Once succeeded, read the saved answer as often as needed.
//   node first-job/worker.mjs result-checked pages-1 < pages.json
