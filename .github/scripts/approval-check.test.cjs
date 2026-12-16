const assert = require('node:assert/strict');
const test = require('node:test');

const { hasReleaseApproval } = require('./approval-check.cjs');

const headSha = 'latest-head-sha';
const review = (login, state, commitId = headSha, submittedAt = '2026-12-15T10:00:00Z') => ({
  user: { login, type: 'User' },
  state,
  commit_id: commitId,
  submitted_at: submittedAt,
});

test('accepts an approval from another human on the final commit', () => {
  assert.equal(hasReleaseApproval([review('reviewer', 'APPROVED')], {
    author: 'author',
    headSha,
  }), true);
});

test('rejects a PR with no approval', () => {
  assert.equal(hasReleaseApproval([review('reviewer', 'COMMENTED')], {
    author: 'author',
    headSha,
  }), false);
});

test('rejects approvals on an outdated commit', () => {
  assert.equal(hasReleaseApproval([review('reviewer', 'APPROVED', 'old-head-sha')], {
    author: 'author',
    headSha,
  }), false);
});

test('does not count the author approving their own PR', () => {
  assert.equal(hasReleaseApproval([review('author', 'APPROVED')], {
    author: 'author',
    headSha,
  }), false);
});

test('rejects a PR with a later unresolved changes-requested review', () => {
  assert.equal(hasReleaseApproval([
    review('reviewer', 'APPROVED', headSha, '2026-12-15T10:00:00Z'),
    review('reviewer', 'CHANGES_REQUESTED', headSha, '2026-12-15T11:00:00Z'),
  ], { author: 'author', headSha }), false);
});

test('does not count bot approvals', () => {
  assert.equal(hasReleaseApproval([{
    ...review('automation', 'APPROVED'),
    user: { login: 'automation', type: 'Bot' },
  }], { author: 'author', headSha }), false);
});

test('counts the trusted archiops-agent app approval on the final commit', () => {
  assert.equal(hasReleaseApproval([{
    ...review('archiops-agent[bot]', 'APPROVED'),
    user: { login: 'archiops-agent[bot]', type: 'Bot' },
  }], {
    author: 'author',
    headSha,
    trustedBotLogin: 'archiops-agent[bot]',
  }), true);
});
