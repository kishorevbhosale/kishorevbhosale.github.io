import { C, bands, flow, heading, note } from '../flow.mjs';
import { T, badge, text } from '../lib.mjs';

export default {
  'roadmap-stack'() {
    const layers = [
      [10, 'System design + leadership', 'design rounds, ROI, roadmap, team, governance', 'amber'],
      [9, 'Production / LLMOps', 'gateway, caching, routing, versioning, prompt CI', 'indigo'],
      [8, 'Serving, evals, security', 'GPUs, KV cache, eval sets, tracing, guardrails', 'indigo'],
      [7, 'MCP', 'one standard plug between agents and tools/data', 'teal'],
      [6, 'Agents', 'LLM in a loop: think, call a tool, observe, repeat', 'teal'],
      [5, 'Fine-tuning', 'change model behaviour/style (LoRA, distillation)', 'green'],
      [4, 'Embeddings + RAG', 'give the model your private, fresh knowledge', 'green'],
      [3, 'Prompting', 'instructions, examples, structured JSON output', 'green'],
      [2, 'LLMs', 'pretrain, instruction-tune, predict the next token', 'blue'],
      [1, 'Transformers', 'tokens, embeddings, attention', 'blue'],
      [0, 'ML + deep learning', 'data, loss, training, metrics, neural networks', 'blue'],
    ];
    const x = 20;
    const y = 52;
    const w = 548;
    const h = 46;
    const gap = 6;
    const b = bands(
      layers.map(([n, label, sub, tone]) => ({ label: `${n}  ${label}`, sub, tone })),
      { x, y, w, h, gap, labelW: 238, size: 15, subSize: 13 },
    );
    const groups = [
      [0, 0, 'LEAD IT', 'amber'],
      [1, 2, 'RUN IT', 'indigo'],
      [3, 4, 'ACT', 'teal'],
      [5, 7, 'STEER IT', 'green'],
      [8, 10, 'WHY IT\nWORKS', 'blue'],
    ];
    const bx = x + w + 16;
    const out = [];
    for (const [a, z, label, tone] of groups) {
      const top = y + a * (h + gap) + 4;
      const bot = y + z * (h + gap) + h - 4;
      const c = T[tone];
      out.push(`<path d="M${bx},${top} h8 V${bot} h-8" fill="none" stroke="${c.stroke}" stroke-width="2.5"/>`);
      out.push(text(bx + 18, (top + bot) / 2, label, { size: 13, weight: 800, fill: c.text, anchor: 'start' }));
    }
    return {
      w: bx + 110,
      h: b.bottom + 44,
      title: 'The AI stack, from ML basics to leadership',
      desc: 'Eleven layers from bottom to top: 0 ML and deep learning, 1 transformers, 2 LLMs, 3 prompting, 4 embeddings and RAG, 5 fine-tuning, 6 agents, 7 MCP, 8 serving, evals and security, 9 production and LLMOps, 10 system design and leadership. Layers 0 to 2 explain why models work, 3 to 5 how to steer them, 6 to 7 how they act, 8 to 9 how to run them, 10 how to lead.',
      body: [
        heading(x, 30, 'LEARN BOTTOM → TOP   ·   GET INTERVIEWED TOP → BOTTOM', { color: '#334155' }),
        b.body,
        out,
        note(x, b.bottom + 28, 'Rule: each layer only makes sense once you understand the one below it.', { size: 13.5, weight: 600 }),
      ],
    };
  },

  'roadmap-path'() {
    const stages = [
      ['Foundations', 'ML foundations\nNeural networks\nNLP + transformers', 'blue', 0, 0],
      ['LLMs', 'Large language models\nPrompt engineering', 'violet', 1, 0],
      ['Knowledge', 'Embeddings + vector DB\nRAG\nFine-tuning', 'green', 2, 0],
      ['Agents', 'AI agents\nAgentic patterns\nMCP', 'teal', 2, 1],
      ['Production', 'Inference + serving\nEvals + observability\nSecurity, LLMOps', 'indigo', 1, 1],
      ['Leadership', 'AI system design\nTech lead playbook\nQuestions, cheat sheet', 'amber', 0, 1],
    ];
    const nodes = {};
    const edges = [];
    stages.forEach(([label, sub, tone, c, r], i) => {
      nodes[`s${i}`] = { c, r, label, sub, tone, nowrap: true, h: 104, size: 16, subSize: 13.5 };
      if (i) edges.push([`s${i - 1}`, `s${i}`, { width: 2.5 }]);
    });
    return flow({
      title: 'Six learning stages, in order',
      desc: 'Stage 1 foundations, stage 2 LLMs, stage 3 knowledge (embeddings, RAG, fine-tuning), stage 4 agents and MCP, stage 5 production (serving, evals, security, LLMOps), stage 6 leadership (system design, tech lead playbook, questions).',
      nodes,
      edges,
      colW: 196,
      rowH: 104,
      gapX: 40,
      gapY: 44,
      top: 8,
      extra: (p) => stages.map((s, i) => badge(p[`s${i}`].l + 6, p[`s${i}`].t + 6, i + 1, { tone: s[2], r: 14 })),
    });
  },
};

void C;
