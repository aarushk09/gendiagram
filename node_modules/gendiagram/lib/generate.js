import fs from 'fs/promises';
import path from 'path';
import fetch from 'node-fetch';
import process from 'process';
import { readGroqKey } from './setup.js';

const SYSTEM_PROMPT = [
  'You are an expert technical diagram generator. Output exactly one valid <svg> element and nothing else (no code fences, markdown, or explanations).',
  'Goal: produce a clean, accurate, and visually appealing left-to-right flowchart that a user can view immediately.',
  'If the description is high-level (e.g., "make a detailed diagram of how a RAG software works"), infer a canonical, accurate workflow and express it as clear steps and sub-steps before rendering as a flowchart.',
  'Visual style and semantics:',
  '- Nodes: rounded rectangles (rx=8), white fill (#ffffff), black stroke (#000000) with stroke-width=1.5, and comfortable padding. Minimum node size: 140x48; increase width for longer text.',
  '- Text: black, centered in each node, font-family: Arial, Helvetica, sans-serif; font-size: 13px. Use <tspan> line breaks to wrap around ~22–28 characters per line.',
  '- Connectors: solid black arrows between nodes using a <marker id="arrow"> in <defs>. Use horizontal edges with small vertical jogs when necessary. Keep stroke-width=1.5 for consistency.',
  '- Layout: strictly left-to-right layering (sources on the left, sinks on the right). Use even horizontal spacing (60–120px) and vertical spacing (~40px). Align nodes to columns; avoid overlaps.',
  'SVG requirements:',
  '- Provide a generous viewBox that contains all content with ≥24px outer margins. Also set width="100%", height="100%", and preserveAspectRatio="xMidYMin meet" so it scales well.',
  '- Include <defs> with the arrowhead <marker>. Optionally include a subtle drop-shadow <filter> for nodes; not required.',
  '- Use only safe SVG elements: svg, g, rect, text, tspan, path, line, marker, defs, title, desc. Do not use <script> or <foreignObject>.',
  '- Group each node in a <g> that contains a <rect> and a <text>; position groups with explicit x/y coordinates to fit in the viewBox.',
  'Content requirements:',
  '- Ensure the steps reflect widely accepted domain practice. If details are ambiguous, choose reasonable defaults. Prefer 5–12 nodes; merge trivial steps.',
  '- Label connectors only when necessary for clarity (e.g., yes/no branches).',
  '- Optionally include a short, bold title at the top-left using <text> with font-weight="bold".',
  'Output: a single, fully self-contained <svg> element implementing all of the above.'
].join(' ');

export async function generateDiagram(description) {
  const apiKey = await readGroqKey();
  if (!apiKey) {
    console.error('Missing GROQ_API_KEY. Run "gendiagram setup" first or set the GROQ_API_KEY environment variable.');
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


