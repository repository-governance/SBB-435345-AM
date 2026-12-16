import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function nextVersion({ latestTag = '' }) {
  if (!latestTag) return 'v1';

  // Accept prior SemVer tags during migration, but issue major-only tags from now on.
  const match = /^v(0|[1-9]\d*)(?:\.(0|[1-9]\d*)\.(0|[1-9]\d*))?$/.exec(latestTag);
  if (!match) throw new Error(`Invalid version tag: ${latestTag}`);
  return `v${Number(match[1]) + 1}`;
}

export function recordPlanRelease(manifest, release) {
  const { planId, tag, artifact, checksum, pullRequest, mergeCommit, releasedAt } = release;
  if (!/^D-\d{5}$/.test(planId || '')) throw new Error('The pull request branch must identify a PlanId as D-NNNNN.');
  if (!Array.isArray(manifest.releases)) throw new Error('manifest.json must contain a releases array.');
  const existingIndex = manifest.releases.findIndex((entry) => entry?.planId === planId);
  const record = { tag, artifact, checksum, pullRequest, mergeCommit, releasedAt };
  if (existingIndex >= 0 && manifest.releases[existingIndex].tag) {
    throw new Error(`PlanId ${planId} already has release ${manifest.releases[existingIndex].tag}.`);
  }
  if (manifest.releases.some((entry) => entry?.tag === tag)) {
    throw new Error(`Tag ${tag} already exists in manifest; release tags are immutable.`);
  }

  if (existingIndex >= 0) {
    manifest.releases[existingIndex] = { ...manifest.releases[existingIndex], ...record };
    return manifest;
  }

  const versions = manifest.releases.map((entry) => Number(entry?.version)).filter(Number.isInteger);
  const version = versions.length ? Math.max(...versions) + 1 : 1;
  manifest.releases.push({ version, planId, ...record });
  return manifest;
}

export async function packageModel({ source, outputDirectory, repositorySlug, version }) {
  const model = await readFile(source);
  if (model.length === 0) throw new Error('The ArchiMate model is empty.');
  await mkdir(outputDirectory, { recursive: true });
  const artifact = `${repositorySlug}-${version}.archimate`;
  const artifactPath = path.join(outputDirectory, artifact);
  await copyFile(source, artifactPath);
  const checksum = createHash('sha256').update(model).digest('hex');
  const checksumPath = `${artifactPath}.sha256`;
  await writeFile(checksumPath, `${checksum}  ${artifact}\n`);
  return { artifact, artifactPath, checksumPath, checksum };
}

async function main() {
  const version = nextVersion({
    latestTag: process.env.LATEST_TAG || '',
  });
  const repositorySlug = process.env.GITHUB_REPOSITORY?.split('/')[1];
  const planId = process.env.PLAN_ID || '';
  if (!repositorySlug || !process.env.GITHUB_OUTPUT || !/^\d+$/.test(process.env.PR_NUMBER || '')
      || !process.env.PR_URL || !process.env.MERGE_COMMIT) {
    throw new Error('GitHub repository, pull request metadata, and output environment are required.');
  }
  if (!/^D-\d{5}$/.test(planId)) {
    throw new Error('The pull request branch must identify a PlanId as D-NNNNN.');
  }
  const source = path.resolve('source/design.archimate');
  const { artifact, checksum } = await packageModel({
    source,
    outputDirectory: 'release-artifacts',
    repositorySlug,
    version,
  });
  const manifestPath = path.resolve('manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  recordPlanRelease(manifest, {
    planId,
    tag: version,
    artifact,
    checksum,
    pullRequest: process.env.PR_URL,
    mergeCommit: process.env.MERGE_COMMIT,
    releasedAt: new Date().toISOString(),
  });
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  await writeFile(process.env.GITHUB_OUTPUT,
    `version=${version}\nartifact=${artifact}\nplanId=${planId}\n`, { flag: 'a' });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`Model release preparation failed: ${error.message}`);
    process.exitCode = 1;
  });
}
