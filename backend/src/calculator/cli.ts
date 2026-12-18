#!/usr/bin/env node
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { calculate, validateDefinition } from './engine';
import { CalculatorStore } from './store';
import type { GarmentDefinition } from './types';

function loadJson(filePath: string): GarmentDefinition {
  const abs = path.resolve(process.cwd(), filePath);
  return JSON.parse(fs.readFileSync(abs, 'utf-8')) as GarmentDefinition;
}

async function run(): Promise<void> {
  const [, , cmd, targetPath, ...rest] = process.argv;

  if (!cmd || !targetPath || !['seed', 'validate', 'test'].includes(cmd)) {
    console.error('Usage: tsx src/calculator/cli.ts <seed|validate|test> <definition.json> [--notes "..."]');
    process.exit(1);
  }

  const defn = loadJson(targetPath);

  if (cmd === 'validate') {
    const problems = validateDefinition(defn);
    if (problems.length > 0) {
      console.error('Validation failed:');
      for (const p of problems) console.error(' -', p);
      process.exit(1);
    }
    console.log(`Definition '${defn.garment.slug}' is valid.`);
    return;
  }

  if (cmd === 'test') {
    const problems = validateDefinition(defn);
    if (problems.length > 0) {
      console.error('Validation failed:', problems);
      process.exit(1);
    }
    const presets = defn.presets ?? [];
    for (const preset of presets) {
      const res = calculate(defn, preset.values, {}, { strict: true });
      if (res.status !== 'ok') {
        console.error(`Preset '${preset.key}' failed:`, res.errors);
        process.exit(1);
      }
      const main = res.fabrics.main;
      console.log(
        `Preset '${preset.key}' passed: main final_cm=${main && main.used ? main.final_cm.toFixed(4) : 'N/A'}`
      );
    }
    return;
  }

  if (cmd === 'seed') {
    const noteFlagIdx = rest.indexOf('--notes');
    const notes = noteFlagIdx >= 0 ? rest[noteFlagIdx + 1] : undefined;
    const store = new CalculatorStore();
    const res = await store.seedAndPublishDefinition(defn, { notes: notes ?? 'CLI seed' });
    console.log(
      `${res.created ? 'Published' : 'Unchanged'} '${res.version.slug}' v${res.version.versionNo} (hash ${res.version.definitionHash.slice(0, 12)})`
    );
  }
}

run().catch((err) => {
  console.error('CLI error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
