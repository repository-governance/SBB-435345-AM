import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { nextVersion, packageModel, recordPlanRelease } from './release-model.mjs';

test('first release starts at v1', () => {
  assert.equal(nextVersion({}), 'v1');
});

test('every release increments the integer tag, regardless of change type', () => {
  assert.equal(nextVersion({ latestTag: 'v1' }), 'v2');
  assert.equal(nextVersion({ latestTag: 'v1', title: 'feat: add view' }), 'v2');
  assert.equal(nextVersion({ latestTag: 'v1', title: 'fix(ui): correct label' }), 'v2');
  assert.equal(nextVersion({ latestTag: 'v1', body: 'BREAKING CHANGE: replace format' }), 'v2');
});

test('advances to the next integer when migrating from a SemVer tag', () => {
  assert.equal(nextVersion({ latestTag: 'v1.4.8' }), 'v2');
  assert.equal(nextVersion({ latestTag: 'v3.0.0' }), 'v4');
});

test('rejects malformed version tags', () => {
  assert.throws(() => nextVersion({ latestTag: 'release-2' }), /Invalid version tag/);
  assert.throws(() => nextVersion({ latestTag: 'v1.2' }), /Invalid version tag/);
});

test('adds release metadata to the matching initial PlanId entry', () => {
  const manifest = {
    releases: [{ version: 1, planId: 'D-09999', requestedBy: 'architect' }],
  };
  recordPlanRelease(manifest, {
    planId: 'D-09999',
    tag: 'v1',
    artifact: 'SBB-123456-AM-v1.archimate',
    checksum: 'abc123',
    pullRequest: 'https://github.com/org/repo/pull/7',
    mergeCommit: 'deadbeef',
    releasedAt: '2026-12-15T00:00:00.000Z',
  });
  assert.equal(manifest.releases.length, 1);
  assert.equal(manifest.releases[0].version, 1);
  assert.equal(manifest.releases[0].planId, 'D-09999');
  assert.equal(manifest.releases[0].requestedBy, 'architect');
  assert.equal(manifest.releases[0].tag, 'v1');
});

test('appends a new PlanId with the next numeric history version', () => {
  const manifest = {
    releases: [
      { version: 1, planId: 'D-09999', tag: 'v1' },
      { version: 2, planId: 'D-10000', tag: 'v2' },
    ],
  };
  recordPlanRelease(manifest, {
    planId: 'D-10001',
    tag: 'v3',
    artifact: 'model.archimate',
    checksum: 'sha256',
    pullRequest: 'https://github.com/org/repo/pull/9',
    mergeCommit: 'cafebabe',
    releasedAt: '2026-12-16T00:00:00.000Z',
  });
  assert.deepEqual(manifest.releases.at(-1), {
    version: 3,
    planId: 'D-10001',
    tag: 'v3',
    artifact: 'model.archimate',
    checksum: 'sha256',
    pullRequest: 'https://github.com/org/repo/pull/9',
    mergeCommit: 'cafebabe',
    releasedAt: '2026-12-16T00:00:00.000Z',
  });
});

test('rejects a repeated PlanId after it already has a release tag', () => {
  assert.throws(() => recordPlanRelease({ releases: [
    { version: 1, planId: 'D-09999', tag: 'v1' },
  ] }, {
    planId: 'D-09999',
    tag: 'v2',
    artifact: 'model.archimate',
    checksum: 'sha256',
    pullRequest: 'url',
    mergeCommit: 'sha',
    releasedAt: 'now',
  }), /already has release/);
});

test('rejects reuse of an existing tag for another PlanId', () => {
  assert.throws(() => recordPlanRelease({ releases: [
    { version: 1, planId: 'D-09999', tag: 'v1' },
  ] }, {
    planId: 'D-10000',
    tag: 'v1',
    artifact: 'model.archimate',
    checksum: 'sha256',
    pullRequest: 'url',
    mergeCommit: 'sha',
    releasedAt: 'now',
  }), /Tag v1 already exists.*immutable/);
});

test('rejects branch names that are not PlanIds', () => {
  assert.throws(() => recordPlanRelease({ releases: [] }, {
    planId: 'feature/new-model',
    tag: 'v1',
    artifact: 'model.archimate',
    checksum: 'sha256',
    pullRequest: 'url',
    mergeCommit: 'sha',
    releasedAt: 'now',
  }), /must identify a PlanId/);
});

test('packages the model and writes a matching SHA-256 checksum', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'archi-release-test-'));
  try {
    const source = path.join(directory, 'design.archimate');
    const outputDirectory = path.join(directory, 'output');
    const bytes = Buffer.from('test ArchiMate model');
    await writeFile(source, bytes);

    const result = await packageModel({
      source,
      outputDirectory,
      repositorySlug: 'SBB-123456-AM',
      version: 'v3',
    });

    assert.equal(result.artifact, 'SBB-123456-AM-v3.archimate');
    assert.deepEqual(await readFile(result.artifactPath), bytes);
    assert.equal(result.checksum, createHash('sha256').update(bytes).digest('hex'));
    assert.equal(
      await readFile(result.checksumPath, 'utf8'),
      `${result.checksum}  ${result.artifact}\n`,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
