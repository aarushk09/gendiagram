import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import inquirer from 'inquirer';
import open from 'open';

const CONFIG_PATH = path.join(os.homedir(), '.diagramify_config.json');

export async function setupGroqKey() {
  const { hasKey } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'hasKey',
      message: 'Do you have a Groq API key?',
      default: false,
    },
  ]);

  if (!hasKey) {
    console.log('Opening Groq API key creation page in your browser...');
    await open('https://console.groq.com/keys');
    return;
  }

  const { key } = await inquirer.prompt([
    {
      type: 'password',
      name: 'key',
      message: 'Enter your Groq API key:',
      mask: '*',
      validate: (input) => (input && input.trim().length > 0 ? true : 'API key cannot be empty'),
    },
  ]);

  const config = { GROQ_API_KEY: key.trim() };

  try {
    await fs.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
    console.log(`Saved Groq API key to ${CONFIG_PATH}`);
  } catch (err) {
    console.error('Failed to save key:', err?.message || err);
    process.exit(1);
  }
}

export async function readGroqKey() {
  // Prefer env var if present per user best practices
  if (process.env.GROQ_API_KEY) {
    return process.env.GROQ_API_KEY;
  }

  try {
    const txt = await fs.readFile(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(txt);
    if (parsed && typeof parsed.GROQ_API_KEY === 'string' && parsed.GROQ_API_KEY.trim()) {
      return parsed.GROQ_API_KEY.trim();
    }
  } catch (_) {
    // ignore
  }
  return null;
}


