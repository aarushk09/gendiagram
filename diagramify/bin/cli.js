#!/usr/bin/env node
import process from 'process';
import { setupGroqKey } from '../lib/setup.js';
import { generateDiagram } from '../lib/generate.js';

// Simple CLI router
async function main() {
  const args = process.argv.slice(2);
  const [firstArg, ...rest] = args;

  if (!firstArg) {
    console.error('Usage: diagramify setup | diagramify "process description"');
    process.exit(1);
  }

  if (firstArg === 'setup') {
    await setupGroqKey();
    return;
  }

  // Treat full argv joined as description if user passed quoted text or multiple words
  const description = [firstArg, ...rest].join(' ').trim();
  if (!description) {
    console.error('Please provide a process description, e.g. diagramify "User signs in then dashboard loads"');
    process.exit(1);
  }

  await generateDiagram(description);
}

main().catch((err) => {
  console.error(err?.message || String(err));
  process.exit(1);
});


