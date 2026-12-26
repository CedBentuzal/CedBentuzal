// Builds assets/stats.svg: my GitHub activity for 2 days ago, yesterday and today.
// A radar shape morphs from one day's numbers to the next every 5 seconds, and loops.
// Run by .github/workflows/stats.yml (node scripts/stats.mjs). Needs Node 18+ (built-in fetch).

import { writeFileSync } from 'node:fs';

const USERNAME = process.env.GH_USERNAME || 'CedBentuzal';
const TOKEN = process.env.GH_TOKEN;
const UTC_OFFSET_HOURS = 8; // Philippines time
// one card per GitHub theme
const THEMES = {
  'assets/stats.svg': { panel: '#060f1a', title: '#d4ecff', accent: '#3fb6ff', muted: '#7f99b3', value: '#ffffff', line: '#9fd4ff' },
  'assets/stats-light.svg': { panel: '#eef6ff', title: '#0b3b66', accent: '#0f74c9', muted: '#4f6b85', value: '#0b3b66', line: '#0b4f8f' },
};

// order = radar axes: top, right, bottom, left
const METRICS = [
  { key: 'totalCommitContributions', label: 'Commits', code: 'CMT' },
  { key: 'totalPullRequestContributions', label: 'Pull requests', code: 'PR' },
  { key: 'totalIssueContributions', label: 'Issues', code: 'ISS' },
  { key: 'totalPullRequestReviewContributions', label: 'Code reviews', code: 'REV' },
];

// Start and end of a Philippine day, as UTC times (what the API expects)
function dayRange(daysAgo) {
  const nowLocal = new Date(Date.now() + UTC_OFFSET_HOURS * 3600e3);
  const startLocal = Date.UTC(nowLocal.getUTCFullYear(), nowLocal.getUTCMonth(), nowLocal.getUTCDate() - daysAgo);
  const from = new Date(startLocal - UTC_OFFSET_HOURS * 3600e3);
  const to = new Date(from.getTime() + 24 * 3600e3 - 1000);
  const label = new Date(startLocal).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return { from, to, label };
}

async function fetchDay(daysAgo) {
  const { from, to, label } = dayRange(daysAgo);
  const query = `query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) { contributionsCollection(from: $from, to: $to) {
      ${METRICS.map((m) => m.key).join(' ')}
    } }
  }`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: USERNAME, from: from.toISOString(), to: to.toISOString() } }),
  });
  const json = await res.json();
  if (json.errors || !json.data?.user) throw new Error(JSON.stringify(json.errors || json));
  return { label, counts: json.data.user.contributionsCollection };
}

// Radar card: a 4-axis shape that morphs between the 3 days (SMIL, works inside <img>),
// a spinning radar beam, and the numbers listed on the right. 15s loop: hold 4s, morph 1s.
function buildSvg(days, t) {
  const names = ['2 DAYS AGO', 'YESTERDAY', 'TODAY'];
  const MONO = "'JetBrains Mono','Cascadia Code',Consolas,'Courier New',monospace";
  const max = Math.max(1, ...days.flatMap((d) => METRICS.map((m) => d.counts[m.key])));
  const cx = 240, cy = 172, R = 86;
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const SMIL = 'dur="15s" repeatCount="indefinite" keyTimes="0;0.267;0.333;0.6;0.667;0.933;1" calcMode="spline" keySplines="0 0 1 1;0.45 0 0.2 1;0 0 1 1;0.45 0 0.2 1;0 0 1 1;0.45 0 0.2 1"';
  const loop = ([a, b, c]) => `${a};${a};${b};${b};${c};${c};${a}`;

  // corner points of the shape for each day. Square-root scale so small numbers stay
  // visible next to a big one; a small minimum so 0 still shows a dot.
  const pts = days.map((d) => METRICS.map((m, i) => {
    const f = Math.max(0.07, Math.sqrt(d.counts[m.key] / max));
    return [cx + dirs[i][0] * R * f, cy + dirs[i][1] * R * f];
  }));
  const shape = loop(pts.map((p) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')));
  const corners = METRICS.map((m, i) =>
    `<circle r="4.5" class="vtx"><animate attributeName="cx" values="${loop(pts.map((p) => p[i][0].toFixed(1)))}" ${SMIL}/><animate attributeName="cy" values="${loop(pts.map((p) => p[i][1].toFixed(1)))}" ${SMIL}/></circle>`).join('');

  const rings = [0.25, 0.5, 0.75, 1].map((f) =>
    `<path d="M${cx} ${cy - R * f}L${cx + R * f} ${cy}L${cx} ${cy + R * f}L${cx - R * f} ${cy}Z" class="ring"/>`).join('');
  const axes = dirs.map(([dx, dy]) => `<line x1="${cx}" y1="${cy}" x2="${cx + dx * (R + 8)}" y2="${cy + dy * (R + 8)}" class="axis"/>`).join('');
  const axisLabels = [[cx, cy - R - 16, 'middle'], [cx + R + 14, cy + 4, 'start'], [cx, cy + R + 24, 'middle'], [cx - R - 14, cy + 4, 'end']]
    .map(([x, y, a], i) => `<text class="ax" x="${x}" y="${y}" text-anchor="${a}">${METRICS[i].code}</text>`).join('');
  const bx = (cx + (R + 8) * Math.sin(Math.PI / 4)).toFixed(1), by = (cy - (R + 8) * Math.cos(Math.PI / 4)).toFixed(1);

  const rows = METRICS.map((m, i) => {
    const y = 108 + i * 44;
    const nums = days.map((d, k) =>
      `<text class="num show${k}" x="805" y="${y}" text-anchor="end">${String(d.counts[m.key]).padStart(2, '0')}</text>`).join('');
    return `<text class="code" x="440" y="${y}">${m.code}</text><text class="lbl" x="490" y="${y}">${m.label.toUpperCase()}</text>
  <line x1="${490 + m.label.length * 9.9 + 10}" y1="${y - 5}" x2="770" y2="${y - 5}" class="lead"/>${nums}`;
  }).join('\n  ');
  const dayLabels = days.map((d, k) =>
    `<text class="day show${k}" x="810" y="48" text-anchor="end">${names[k]} <tspan class="dim">// ${d.label.toUpperCase()}</tspan></text>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="300" viewBox="0 0 850 300" role="img" aria-label="My GitHub activity over the last 3 days">
  <defs>
    <linearGradient id="wedge" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="${t.accent}" stop-opacity="0.45"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></linearGradient>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <clipPath id="radar"><circle cx="${cx}" cy="${cy}" r="${R + 8}"/></clipPath>
  </defs>
  <style>
    text { font-family: ${MONO}; }
    .title { font-size: 16px; font-weight: 700; fill: ${t.title}; letter-spacing: 3px; }
    .day { font-size: 14px; font-weight: 700; fill: ${t.accent}; letter-spacing: 2px; }
    .dim { fill: ${t.muted}; font-weight: 400; }
    .ring { fill: none; stroke: ${t.line}; stroke-opacity: 0.18; }
    .axis { stroke: ${t.line}; stroke-opacity: 0.25; stroke-dasharray: 3 4; }
    .ax { font-size: 11px; fill: ${t.muted}; letter-spacing: 1px; }
    .shape { fill: ${t.accent}; fill-opacity: 0.22; stroke: ${t.accent}; stroke-width: 2.5; stroke-linejoin: round; }
    .vtx { fill: ${t.value}; stroke: ${t.accent}; stroke-width: 2; }
    .outer { fill: none; stroke: ${t.accent}; stroke-opacity: 0.35; }
    .beam { transform-origin: ${cx}px ${cy}px; animation: spin 4s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .code { font-size: 12px; fill: ${t.accent}; font-weight: 700; letter-spacing: 1px; }
    .lbl { font-size: 14px; fill: ${t.title}; letter-spacing: 1.5px; }
    .lead { stroke: ${t.line}; stroke-opacity: 0.25; stroke-dasharray: 1 5; }
    .num { font-size: 22px; font-weight: 700; fill: ${t.value}; }
    .show0 { animation: show0 15s infinite; }
    .show1 { animation: show1 15s infinite; }
    .show2 { animation: show2 15s infinite; }
    @keyframes show0 { 0%, 27% { opacity: 1; } 31%, 96% { opacity: 0; } 100% { opacity: 1; } }
    @keyframes show1 { 0%, 29% { opacity: 0; } 33%, 60% { opacity: 1; } 64%, 100% { opacity: 0; } }
    @keyframes show2 { 0%, 62% { opacity: 0; } 66%, 93% { opacity: 1; } 97%, 100% { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .beam, .show0, .show1, .show2 { animation: none; } .show0, .show1 { opacity: 0; } }
  </style>
  <rect x="10" y="10" width="830" height="280" rx="18" fill="${t.panel}"/>
  <text class="title" x="40" y="48">◉ ACTIVITY.RADAR</text>
  ${dayLabels}
  <circle cx="${cx}" cy="${cy}" r="${R + 8}" class="outer"/>
  ${rings}${axes}${axisLabels}
  <g clip-path="url(#radar)"><g class="beam"><path d="M${cx} ${cy}L${cx} ${cy - R - 8}A${R + 8} ${R + 8} 0 0 1 ${bx} ${by}Z" fill="url(#wedge)"/><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - R - 8}" stroke="${t.accent}" stroke-width="2"/></g></g>
  <polygon class="shape" filter="url(#glow)"><animate attributeName="points" values="${shape}" ${SMIL}/></polygon>
  ${corners}
  <line x1="420" y1="70" x2="420" y2="262" stroke="${t.line}" stroke-opacity="0.15"/>
  ${rows}
</svg>
`;
}

async function main() {
  let days;
  if (process.argv.includes('--placeholder')) {
    // all zeros: only used to create the first file before the workflow runs
    days = [2, 1, 0].map((ago) => ({
      label: dayRange(ago).label,
      counts: Object.fromEntries(METRICS.map((m) => [m.key, 0])),
    }));
  } else if (process.argv.includes('--demo')) {
    // sample numbers, only for previewing the design locally (never commit this)
    const sample = [[6, 1, 0, 2], [3, 2, 1, 0], [9, 1, 2, 1]];
    days = [2, 1, 0].map((ago, i) => ({
      label: dayRange(ago).label,
      counts: Object.fromEntries(METRICS.map((m, r) => [m.key, sample[i][r]])),
    }));
  } else {
    if (!TOKEN) throw new Error('GH_TOKEN is missing');
    days = [];
    for (const ago of [2, 1, 0]) days.push(await fetchDay(ago));
  }
  for (const [file, theme] of Object.entries(THEMES)) writeFileSync(file, buildSvg(days, theme));
  console.log(`Wrote ${Object.keys(THEMES).join(' and ')}:`, days.map((d) => `${d.label} ${JSON.stringify(d.counts)}`).join(' | '));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
