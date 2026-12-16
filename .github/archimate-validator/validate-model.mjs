import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseArchiModel, validateArchiModel } from '@cda/archi-semantic-core';
import { extractArchiModelXml } from '@cda/archi-semantic-core/archive';

export async function validateModelFile(filePath) {
  const bytes = await readFile(filePath);
  if (bytes.length === 0) throw new Error(`Model file is empty: ${filePath}`);

  const model = parseArchiModel(extractArchiModelXml(bytes));
  const result = validateArchiModel(model);
  return { model, ...result };
}

async function main() {
  const filePath = process.argv[2] || 'source/design.archimate';
  const { model, valid, errors } = await validateModelFile(path.resolve(filePath));
  if (!valid) {
    for (const issue of errors) {
      console.error(`::error title=${issue.code}::${issue.message} (${issue.path})`);
    }
    throw new Error(`ArchiMate model validation failed with ${errors.length} issue(s).`);
  }
  console.log(
    `Valid ArchiMate model: ${model.elements.length} elements, `
    + `${model.relationships.length} relationships, ${model.views.length} views.`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`ArchiMate validation failed: ${error.message}`);
    process.exitCode = 1;
  });
}
