#!/usr/bin/env node
/**
 * check-examples.js — validate documents against the schemas that they declare.
 *
 * Each document is validated against the schema at each `schema_url` in its
 * `zarr_conventions` attribute. This also checks the documents against the
 * other conventions that they use.
 *
 * Usage:
 *   node check-examples.js <file or directory>... [--schemaMap <url>=<target>]...
 *
 * `--schemaMap` replaces a schema URL with a local file or with another URL,
 * as in stac-node-validator. Use it to test a schema before its release:
 *   --schemaMap https://example.org/v1.0/schema.json=./schema.json
 *
 * A remote schema that is not available (tag not released yet, no network)
 * gives a warning and not a failure.
 */
import Ajv from 'ajv';
import { readdir, readFile, stat } from 'fs/promises';
import { join, extname } from 'path';

const paths = [];
const schemaMap = new Map();
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--schemaMap') {
    const entry = args[++i] ?? '';
    const separator = entry.lastIndexOf('=');
    if (separator < 1) {
      console.error('--schemaMap needs a value <url>=<target>');
      process.exit(1);
    }
    schemaMap.set(entry.slice(0, separator), entry.slice(separator + 1));
  } else {
    paths.push(args[i]);
  }
}
if (paths.length === 0) {
  console.error(
    'Usage: node check-examples.js <file or directory>... [--schemaMap <url>=<target>]...'
  );
  process.exit(1);
}

const validators = new Map();

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status}`);
  }
  return response.json();
}

// A remote schema, or a remote schema that it references, that is not
// available gives `null`. A mapped local file that does not exist is an error.
async function getValidator(url) {
  if (!validators.has(url)) {
    const target = schemaMap.get(url) ?? url;
    const ajv = new Ajv({
      allErrors: true,
      strictTypes: false,
      loadSchema: fetchJson,
    });
    let validator = null;
    if (/^https?:/.test(target)) {
      try {
        validator = await ajv.compileAsync(await fetchJson(target));
      } catch {
        validator = null;
      }
    } else {
      const schema = JSON.parse(await readFile(target, 'utf8'));
      try {
        validator = await ajv.compileAsync(schema);
      } catch (error) {
        if (!error.missingSchema) {
          throw error;
        }
        validator = null;
      }
    }
    validators.set(url, validator);
  }
  return validators.get(url);
}

async function listFiles(path) {
  if (!(await stat(path)).isDirectory()) {
    return [path];
  }
  return (await readdir(path))
    .filter((file) => extname(file) === '.json')
    .sort()
    .map((file) => join(path, file));
}

async function run() {
  console.log('🧪 Checking documents against their declared schemas...\n');
  let passed = 0;
  let failed = 0;
  let skipped = 0;

  for (const file of (await Promise.all(paths.map(listFiles))).flat()) {
    const data = JSON.parse(await readFile(file, 'utf8'));
    const urls = (data.attributes?.zarr_conventions ?? [])
      .map((convention) => convention.schema_url)
      .filter(Boolean);

    for (const url of urls) {
      process.stdout.write(`  ${file} against ${url}... `);
      const validator = await getValidator(url);
      if (validator === null) {
        console.log('⚠️  SKIPPED (schema not available)');
        skipped++;
      } else if (validator(data)) {
        console.log('✅ PASSED');
        passed++;
      } else {
        console.log('❌ FAILED');
        console.log(JSON.stringify(validator.errors, null, 2));
        failed++;
      }
    }
  }

  console.log(`\n${'='.repeat(50)}`);
  console.log(`Passed: ${passed} | Failed: ${failed} | Skipped: ${skipped}`);
  console.log('='.repeat(50));

  if (failed > 0) {
    process.exit(1);
  }
}

run();
