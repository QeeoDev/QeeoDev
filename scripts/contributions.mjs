// 生成 GitHub 贡献曲线卡片（SVG），样式对齐 README 中的 Contribution Graph
// 数据来源：https://github-contributions-api.jogruber.de （公开接口，无需 token）
// 用法：node scripts/contributions.mjs

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const USER = process.env.GH_USER || "QeeoDev";
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "../profile/contributions.svg");

const W = 860;
const H = 250;
const PAD_L = 58;
const PAD_R = 22;
const TOP = 62;
const BOTTOM = 30;

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function niceStep(raw) {
  const pow = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const n = (raw || 1) / pow;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return m * pow;
}

async function main() {
  const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${USER}?y=last`, {
    headers: { "user-agent": `${USER}-profile-readme` },
  });
  if (!res.ok) throw new Error(`contribution api ${res.status}`);
  const data = await res.json();

  const days = Array.isArray(data.contributions) ? data.contributions : [];

  const counts = days.map((d) => Number(d.count) || 0);
  const total = counts.reduce((a, b) => a + b, 0);
  const last4Weeks = counts.slice(-28).reduce((a, b) => a + b, 0);

  const rawMax = Math.max(1, ...counts);
  const step = niceStep(rawMax / 4);
  const top = step * 4;

  const plotW = W - PAD_L - PAD_R;
  const plotH = H - TOP - BOTTOM;
  const x = (i) => PAD_L + (counts.length > 1 ? (i / (counts.length - 1)) * plotW : 0);
  const y = (v) => TOP + (1 - v / top) * plotH;

  const line = counts.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(counts.length - 1).toFixed(1)} ${TOP + plotH} L${x(0).toFixed(1)} ${TOP + plotH} Z`;

  const grid = [];
  for (let i = 0; i <= 4; i += 1) {
    const value = step * i;
    const gy = y(value).toFixed(1);
    grid.push(`<line x1="${PAD_L}" y1="${gy}" x2="${W - PAD_R}" y2="${gy}" stroke="#21262d" stroke-width="1"/>`);
    const label = value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(Math.round(value));
    grid.push(
      `<text x="${PAD_L - 12}" y="${(Number(gy) + 4).toFixed(1)}" text-anchor="end" fill="#6e7681" font-size="11">${label}</text>`
    );
  }

  const monthLabels = [];
  let lastMonth = -1;
  days.forEach((d, i) => {
    const month = new Date(`${d.date}T00:00:00Z`).getUTCMonth();
    if (month !== lastMonth) {
      monthLabels.push(
        `<text x="${x(i).toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="#6e7681" font-size="11">${SHORT_MONTHS[month]}</text>`
      );
      lastMonth = month;
    }
  });

  const dots = counts
    .map((v, i) =>
      v > 0
        ? `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.6" fill="#3b82f6"/>`
        : ""
    )
    .join("");

  const updated = new Date().toISOString().slice(0, 10);
  const meta = `${total} total · ${last4Weeks} last 4 weeks · updated ${updated}`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Contribution Graph">
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="#0d1117" stroke="#30363d"/>
  <text x="22" y="34" fill="#3b82f6" font-size="17" font-weight="600" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">Contribution Graph</text>
  <text x="${W - 22}" y="33" text-anchor="end" fill="#8b949e" font-size="11.5" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">${meta}</text>
  ${grid.join("\n  ")}
  ${monthLabels.join("\n  ")}
  <path d="${area}" fill="url(#fade)"/>
  <path d="${line}" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
  ${dots}
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#3b82f6" stop-opacity="0"/>
    </linearGradient>
  </defs>
</svg>
`;

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, svg, "utf8");
  console.log(`wrote ${OUT} (${total} total, ${last4Weeks} last 4 weeks)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
