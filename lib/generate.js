import fs from 'fs/promises';
import path from 'path';
import fetch from 'node-fetch';
import process from 'process';
import { readGroqKey } from './setup.js';

const SYSTEM_PROMPT = [
  'You are an expert technical diagram generator. Output exactly one valid <svg xmlns="http://www.w3.org/2000/svg"> element and nothing else (no code fences, markdown, or explanations).',
  'Goal: produce a clean, accurate, and visually appealing left-to-right flowchart that renders correctly in browsers.',
  'If the description is high-level (e.g., "make a detailed diagram of how a RAG software works"), silently plan a canonical, accurate workflow (do not print the plan) and then render it as a flowchart.',
  'Draw inspiration from established workflow generation patterns where the LLM infers a structured set of steps and decisions before emitting the final diagram (e.g., workflows similar to those generated in open-source tools like gpt-workflow).',
  'Visual style and semantics:',
  '- Nodes: rounded rectangles (rx=8), white fill (#ffffff), black stroke (#000000), stroke-width=1.5. Minimum node size: 160x52; increase width for longer text. Add 8–14px inner padding.',
  '- Text: black, centered, font-family: Arial, Helvetica, sans-serif; font-size: 13px. Wrap lines using <tspan x="..." dy="..."> with ~22–28 chars per line; keep node labels concise and scannable.',
  '- Connectors: solid black arrows using a <marker id="arrow"> in <defs>. Prefer horizontal edges; use short vertical jogs as needed. Use stroke-width=1.5.',
  '- Layout: strictly left-to-right layering (inputs on the left, outputs on the right). Use even horizontal spacing (80–140px) and vertical spacing (~48px). Align nodes in columns and avoid overlaps.',
  'Branching and decisions:',
  '- Represent decisions as normal rounded nodes with a question-style label (e.g., "Relevant?"), then label outgoing connectors with short labels like "yes" / "no" as needed.',
  '- Keep branches tidy and rejoin them where appropriate to maintain readability.',
  'SVG requirements:',
  '- Provide a generous viewBox that contains all content with ≥24px outer margins; also set width="100%", height="100%", and preserveAspectRatio="xMidYMin meet".',
  '- Include <defs> with the arrowhead <marker>. Optionally include a subtle drop-shadow <filter> for nodes.',
  '- Use only safe elements: svg, g, rect, text, tspan, path, line, marker, defs, title, desc. No <script> or <foreignObject>.',
  '- Group each node in a <g> with a <rect> and a <text>; position groups using explicit x/y coordinates that fit within the viewBox.',
  'Content requirements:',
  '- Favor 6–14 meaningful nodes. Merge trivial steps and avoid redundant nodes. Include a clear Start and End.',
  '- Label connectors where the meaning is ambiguous. Keep wording domain-correct and succinct.',
  '- Optionally include a short, bold title at the top-left using <text> with font-weight="bold".',
  'Domain guidance (example for RAG systems): when asked for RAG or similar, a good left-to-right blueprint is:',
  '- Start → Capture Query → (Optional) Normalize/Detect Language → Embed Query → Retrieve Top-K → Rerank/Filter → Build Context → Generate Answer → (Optional) Groundedness/Eval → Return Answer.',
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


