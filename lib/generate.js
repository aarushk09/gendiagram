import fs from 'fs/promises';
import path from 'path';
import fetch from 'node-fetch';
import process from 'process';
import { readGroqKey } from './setup.js';

const SYSTEM_PROMPT = [
  'You are a diagram generator. Produce only a single valid <svg> element with no code fences and no explanations.',
  'Use rounded rectangles for nodes, black text on white nodes, and arrows between nodes.',
  'Arrange nodes left-to-right as a flowchart.',
].join(' ');

export async function generateDiagram(description) {
  const apiKey = await readGroqKey();
  if (!apiKey) {
    console.error('Missing GROQ_API_KEY. Run "diagramify setup" first or set the GROQ_API_KEY environment variable.');
    process.exit(1);
  }

  const endpoint = 'https://api.groq.com/openai/v1/chat/completions';
  const body = {
    model: 'llama3-70b-8192',
    temperature: 0,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: description },
    ],
  };

  let svg = '';
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const txt = await safeText(res);
      throw new Error(`Groq API error ${res.status}: ${txt}`);
    }

    const data = await res.json();
    svg = data?.choices?.[0]?.message?.content?.trim() || '';
  } catch (err) {
    console.error('Failed to call Groq API:', err?.message || String(err));
    process.exit(1);
  }

  if (!svg.startsWith('<svg')) {
    console.error('Unexpected response: did not receive an <svg> element.');
    process.exit(1);
  }

  const outPath = path.resolve(process.cwd(), 'diagram.svg');
  try {
    await fs.writeFile(outPath, svg, 'utf8');
    console.log(`Saved SVG to ${outPath}`);
    console.log('Diagram generated successfully.');
  } catch (err) {
    console.error('Failed to save SVG:', err?.message || String(err));
    process.exit(1);
  }
}

async function safeText(res) {
  try {
    return await res.text();
  } catch (_) {
    return '<no response body>';
  }
}


