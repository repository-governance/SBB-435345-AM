import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { copyHtmlReport } from './generate-thumbnail.js';

test('copies the complete Archi HTML report for Pages deployment', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'archi-pages-test-'));
  const reportDirectory = path.join(directory, 'report');
  const pagesDirectory = path.join(directory, 'pages');
  try {
    await mkdir(path.join(reportDirectory, 'assets'), { recursive: true });
    await writeFile(path.join(reportDirectory, 'index.html'), '<html><img src="assets/view.png"></html>');
    await writeFile(path.join(reportDirectory, 'assets', 'view.png'), 'report-image');
    await mkdir(pagesDirectory, { recursive: true });
    await writeFile(path.join(pagesDirectory, 'stale.html'), 'stale');

    await copyHtmlReport({ reportDirectory, pagesDirectory });

    assert.equal(await readFile(path.join(pagesDirectory, 'index.html'), 'utf8'),
      '<html><img src="assets/view.png"></html>');
    assert.equal(await readFile(path.join(pagesDirectory, 'assets', 'view.png'), 'utf8'), 'report-image');
    await assert.rejects(readFile(path.join(pagesDirectory, 'stale.html')), { code: 'ENOENT' });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('rejects an Archi report without an index page', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'archi-pages-test-'));
  try {
    const reportDirectory = path.join(directory, 'report');
    const pagesDirectory = path.join(directory, 'pages');
    await mkdir(reportDirectory, { recursive: true });

    await assert.rejects(
      copyHtmlReport({ reportDirectory, pagesDirectory }),
      /index\.html/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
