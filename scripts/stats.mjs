// Builds assets/stats.svg: my GitHub activity for 2 days ago, yesterday and today.
// The bars smoothly change from one day's numbers to the next every 5 seconds, and loop.
// Run by .github/workflows/stats.yml (node scripts/stats.mjs). Needs Node 18+ (built-in fetch).

import { writeFileSync } from 'node:fs';

const USERNAME = process.env.GH_USERNAME || 'CedBentuzal';
const TOKEN = process.env.GH_TOKEN;
const UTC_OFFSET_HOURS = 8; // Philippines time
// one card per GitHub theme
const THEMES = {
  'assets/stats.svg': { panel: '#0f1926', title: '#d4ecff', day: '#5fb8ff', muted: '#93a9bf', value: '#ffffff', grid: '#ffffff', gridOpacity: 0.08, axisOpacity: 0.25 },
  'assets/stats-light.svg': { panel: '#eaf5ff', title: '#0b3b66', day: '#1d7fd0', muted: '#4f6b85', value: '#0b3b66', grid: '#0b3b66', gridOpacity: 0.1, axisOpacity: 0.3 },
};

const METRICS = [
  { key: 'totalCommitContributions', label: 'Commits' },
  { key: 'totalPullRequestContributions', label: 'Pull requests' },
  { key: 'totalIssueContributions', label: 'Issues' },
  { key: 'totalPullRequestReviewContributions', label: 'Code reviews' },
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

function buildSvg(days, t) {
  const names = ['2 DAYS AGO', 'YESTERDAY', 'TODAY'];
  const max = Math.max(1, ...days.flatMap((d) => METRICS.map((m) => d.counts[m.key])));
  const chartBottom = 250;
  const barMaxHeight = 150;
  const barWidth = 110;
  const gap = 70;
  const firstX = 425 - (METRICS.length * barWidth + (METRICS.length - 1) * gap) / 2;
  // each day is held for 4 seconds, then the bars move to the next day in 1 second (15s loop)
  const scale = (v) => Math.max(0.03, v / max).toFixed(3);

  let keyframes = '';
  const bars = METRICS.map((m, i) => {
    const x = firstX + i * (barWidth + gap);
    const [a, b, c] = days.map((d) => scale(d.counts[m.key]));
    // the number rides on top of its bar
    const [ya, yb, yc] = [a, b, c].map((v) => (-v * barMaxHeight - 10).toFixed(1));
    keyframes += `
    @keyframes bar${i} { 0%, 26.7% { transform: scaleY(${a}); } 33.3%, 60% { transform: scaleY(${b}); } 66.7%, 93.3% { transform: scaleY(${c}); } 100% { transform: scaleY(${a}); } }
    @keyframes val${i} { 0%, 26.7% { transform: translateY(${ya}px); } 33.3%, 60% { transform: translateY(${yb}px); } 66.7%, 93.3% { transform: translateY(${yc}px); } 100% { transform: translateY(${ya}px); } }`;
    const values = `<g class="ride" style="animation-name:val${i}">` + days.map((d, k) =>
      `<text class="value show${k}" x="${x + barWidth / 2}" y="${chartBottom}" text-anchor="middle">${d.counts[m.key]}</text>`).join('') + '</g>';
    return `
    <rect class="bar" style="animation-name:bar${i}" x="${x}" y="${chartBottom - barMaxHeight}" width="${barWidth}" height="${barMaxHeight}" rx="8" fill="url(#grad)"/>
    ${values}
    <text class="label" x="${x + barWidth / 2}" y="${chartBottom + 26}" text-anchor="middle">${m.label}</text>`;
  }).join('');

  const grid = Array.from({ length: 17 }, (_, i) =>
    `<line x1="${50 + i * 47}" y1="60" x2="${50 + i * 47}" y2="${chartBottom}" class="grid"/>`).join('');
  const dayLabels = days.map((d, k) =>
    `<text class="day show${k}" x="810" y="44" text-anchor="end">${names[k]} <tspan class="date">· ${d.label}</tspan></text>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="300" viewBox="0 0 850 300" role="img" aria-label="My GitHub activity over the last 3 days">
  <defs>
    <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6cc4ff"/>
      <stop offset="1" stop-color="#2d84e0"/>
    </linearGradient>
  </defs>
  <style>
    text { font-family: 'Segoe UI', Arial, sans-serif; }
    .title { font-size: 20px; font-weight: 800; fill: ${t.title}; letter-spacing: 2px; }
    .day { font-size: 16px; font-weight: 700; fill: ${t.day}; }
    .date { font-weight: 400; fill: ${t.muted}; }
    .label { font-size: 15px; fill: ${t.muted}; }
    .value { font-size: 18px; font-weight: 800; fill: ${t.value}; }
    .grid { stroke: ${t.grid}; stroke-opacity: ${t.gridOpacity}; }
    .bar { transform-box: fill-box; transform-origin: 50% 100%; animation-duration: 15s; animation-iteration-count: infinite; animation-timing-function: ease-in-out; }
    .ride { animation-duration: 15s; animation-iteration-count: infinite; animation-timing-function: ease-in-out; }
    .show0 { animation: show0 15s infinite; }
    .show1 { animation: show1 15s infinite; }
    .show2 { animation: show2 15s infinite; }
    @keyframes show0 { 0%, 27% { opacity: 1; } 31%, 96% { opacity: 0; } 100% { opacity: 1; } }
    @keyframes show1 { 0%, 29% { opacity: 0; } 33%, 60% { opacity: 1; } 64%, 100% { opacity: 0; } }
    @keyframes show2 { 0%, 62% { opacity: 0; } 66%, 93% { opacity: 1; } 97%, 100% { opacity: 0; } }${keyframes}
    @media (prefers-reduced-motion: reduce) { .bar, .ride, .show0, .show1, .show2 { animation: none; } .show0, .show1 { opacity: 0; } }
  </style>
  <rect x="10" y="10" width="830" height="280" rx="24" fill="${t.panel}"/>
  ${grid}
  <line x1="40" y1="${chartBottom}" x2="810" y2="${chartBottom}" stroke="${t.grid}" stroke-opacity="${t.axisOpacity}"/>
  <text class="title" x="40" y="44">ACTIVITY</text>
  ${dayLabels}
  ${bars}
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
