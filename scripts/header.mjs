// Builds assets/header.svg and assets/header-light.svg: a terminal window that "types" out
// who I am, what I'm building, my interests and what I'm learning.
// Edit the lists below, then run: node scripts/header.mjs
import { writeFileSync } from 'node:fs';

const NAME = 'CED BENTUZAL';
const LINE = 'CS student  //  AI automation · AI integration · Full-stack';
const BUILDING = [
  { name: 'Bantay Dalan', tag: 'team · AI integration', stack: ['FastAPI', 'LLM', 'React', 'PostGIS'],
    desc: 'Map of road accidents in Cagayan de Oro. AI reads Bisaya/Taglish reports.' },
  { name: 'Beacon', tag: 'solo · mobile app', stack: ['Flutter', 'flutter_map', 'Gemini'],
    desc: 'Find local events near you on a map. Search in plain sentences with AI.' },
];
const INTERESTS = ['AI automation', 'AI agents & tools', 'RAG & smart search', 'Full-stack apps'];
const LEARNING = ['Python', 'FastAPI', 'LLM APIs', 'RAG', 'pgvector', 'React', 'Node.js', 'PostgreSQL', 'Flutter'];

const THEMES = {
  'assets/header.svg': { panel: '#060f1a', bar: '#0c1c2e', title: '#d4ecff', text: '#b9cde0', accent: '#3fb6ff', muted: '#7f99b3', line: '#9fd4ff', ok: '#5fe3a1' },
  'assets/header-light.svg': { panel: '#eef6ff', bar: '#dcecfb', title: '#0b3b66', text: '#2f4b66', accent: '#0f74c9', muted: '#4f6b85', line: '#0b4f8f', ok: '#14995a' },
};

const MONO = "'JetBrains Mono','Cascadia Code',Consolas,'Courier New',monospace";
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function buildSvg(t) {
  const W = 850, H = 400;
  const lines = [];
  let y = 72;
  const prompt = `<tspan class="pr">ced@github</tspan><tspan class="pm">:~$</tspan> `;
  const cmd = (c) => { lines.push({ y, html: `${prompt}<tspan class="cm">${esc(c)}</tspan>` }); y += 24; };
  const out = (html, gap = 22) => { lines.push({ y, html }); y += gap; };

  cmd('whoami');
  out(`<tspan class="big">${NAME}</tspan>  <tspan class="mu">${esc(LINE)}</tspan>`, 32);
  cmd('ls ./now-building');
  BUILDING.forEach((p, i) => {
    out(`<tspan class="ok">●</tspan> <tspan class="pn">${esc(p.name.padEnd(14))}</tspan><tspan class="mu">${esc(p.tag.padEnd(24))}</tspan><tspan class="tx">${esc(p.stack.join(' · '))}</tspan>`, 20);
    out(`<tspan class="mu">  └ </tspan><tspan class="ds">${esc(p.desc)}</tspan>`, i === BUILDING.length - 1 ? 32 : 26);
  });
  cmd('cat interests.txt');
  out(`<tspan class="tx">${INTERESTS.map(esc).join('  <tspan class="mu">/</tspan>  ')}</tspan>`, 32);
  cmd('echo $LEARNING');
  out(`<tspan class="ac">${LEARNING.map((s) => `[${esc(s)}]`).join(' ')}</tspan>`, 24);
  lines.push({ y, html: prompt });

  // each line fades in after the one before it, like it's being typed
  const step = 0.35;
  const body = lines.map((l, i) =>
    `<text class="ln" xml:space="preserve" x="40" y="${l.y}" style="animation-delay:${(i * step).toFixed(2)}s">${l.html}</text>`).join('\n  ');
  const last = lines[lines.length - 1];
  const cursorAt = (lines.length * step + 0.2).toFixed(2);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ced Bentuzal. CS student: AI automation, AI integration, full-stack. Now building Bantay Dalan and Beacon. Interests: ${esc(INTERESTS.join(', '))}. Learning: ${esc(LEARNING.join(', '))}.">
  <defs>
    <clipPath id="win"><rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="14"/></clipPath>
    <pattern id="scan" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="${t.line}" fill-opacity="0.04"/></pattern>
  </defs>
  <style>
    text { font-family: ${MONO}; font-size: 13.5px; }
    .ln { opacity: 0; animation: in 0.25s ease-out forwards; }
    @keyframes in { from { opacity: 0; transform: translateX(-6px); } to { opacity: 1; transform: none; } }
    .pr { fill: ${t.ok}; font-weight: 700; } .pm { fill: ${t.muted}; } .cm { fill: ${t.title}; font-weight: 700; }
    .big { fill: ${t.title}; font-weight: 800; font-size: 20px; letter-spacing: 4px; }
    .mu { fill: ${t.muted}; } .tx { fill: ${t.text}; } .ac { fill: ${t.accent}; } .ok { fill: ${t.ok}; }
    .pn { fill: ${t.title}; font-weight: 700; }
    .ds { fill: ${t.title}; }
    .cur { fill: ${t.accent}; opacity: 0; animation: show 0s ${cursorAt}s forwards, blink 1s steps(1) ${cursorAt}s infinite; }
    @keyframes show { to { opacity: 1; } }
    @keyframes blink { 50% { opacity: 0; } }
    .tt { font-size: 12px; fill: ${t.muted}; letter-spacing: 1px; }
    @media (prefers-reduced-motion: reduce) { .ln, .cur { animation: none; opacity: 1; } }
  </style>
  <g clip-path="url(#win)">
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="${t.panel}"/>
    <rect x="10" y="10" width="${W - 20}" height="34" fill="${t.bar}"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="url(#scan)"/>
  </g>
  <rect x="10.5" y="10.5" width="${W - 21}" height="${H - 21}" rx="14" fill="none" stroke="${t.accent}" stroke-opacity="0.3"/>
  <circle cx="34" cy="27" r="5.5" fill="#ff5f57"/><circle cx="52" cy="27" r="5.5" fill="#febc2e"/><circle cx="70" cy="27" r="5.5" fill="#28c840"/>
  <text class="tt" x="${W / 2}" y="31" text-anchor="middle">ced@github — ~/profile</text>
  ${body}
  <rect class="cur" x="${40 + 15 * 8.15}" y="${last.y - 13}" width="9" height="17"/>
</svg>
`;
}

for (const [file, theme] of Object.entries(THEMES)) writeFileSync(file, buildSvg(theme));
console.log(`Wrote ${Object.keys(THEMES).join(' and ')}`);
