// Draws the neon SVG cards of the README. GitHub strips CSS and web fonts from Markdown,
// so both fonts are embedded in each SVG. Their licenses are in assets/fonts.

import { readFileSync } from 'node:fs';

const font = (name) => readFileSync(new URL(`../../assets/fonts/${name}.woff2`, import.meta.url)).toString('base64');
const TITLE_FONT = font('title');
const SUBTITLE_FONT = font('subtitle');
const ACCENTS = ['#22D3EE', '#A78BFA', '#F472B6', '#FBBF24', '#34D399', '#60A5FA'];
const WIDTH = 410;
const HEIGHT = 150;
const TEXT_X = 104;
const LINE_HEIGHT = 20;
const CHAR_WIDTH = 7.7; // average Nunito glyph at 15px

export const accent = (i) => ACCENTS[i % ACCENTS.length];
export const escapeXml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Dark glass panel with a neon border and a light running along it, inset so neighbours keep a gap.
function panel(width, height, color) {
  const frame = `x="8" y="8" width="${width - 16}" height="${height - 16}" rx="18"`;
  return `<rect ${frame} fill="url(#glass)"/><rect ${frame} fill="url(#glow)"/>
<rect ${frame} fill="none" stroke="${color}" stroke-opacity=".45" stroke-width="1.5"/>
<rect class="run" ${frame} fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" pathLength="100"/>`;
}

export function svg({ width, height, label, color, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(label)}">
<style>@font-face{font-family:Title;src:url(data:font/woff2;base64,${TITLE_FONT})}@font-face{font-family:Subtitle;src:url(data:font/woff2;base64,${SUBTITLE_FONT})}
.t{font-family:Title,ui-monospace,sans-serif;fill:#fff}.s{font-family:Subtitle,'Segoe UI',sans-serif;fill:#BDB4E6}
.run{stroke-dasharray:12 88;animation:run 7s linear infinite}.pulse{animation:pulse 2s ease-in-out infinite}
@keyframes run{to{stroke-dashoffset:-100}}@keyframes pulse{50%{opacity:.25}}
@media(prefers-reduced-motion:reduce){.run,.pulse{animation:none}}</style>
<defs><linearGradient id="glass" x2="1" y2="1"><stop stop-color="#1B1640"/><stop offset="1" stop-color="#0D0B22"/></linearGradient>
<radialGradient id="glow" cx="0.1" cy="0.2" r="0.7"><stop stop-color="${color}" stop-opacity=".3"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>
${panel(width, height, color)}
${body}
</svg>
`;
}

// Splits text into at most two lines, ending with an ellipsis when it does not fit.
export function wrap(text, maxChars) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const joined = `${lines.at(-1)} ${word}`.trim();
    if (joined.length <= maxChars) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines.length > 2 ? [lines[0], `${lines[1].slice(0, maxChars - 1)}…`] : lines;
}

function chips(labels, y, color) {
  let x = TEXT_X;
  return labels.map((label) => {
    const width = 20 + label.length * 6.8;
    const chip = `<rect x="${x}" y="${y}" width="${width}" height="22" rx="11" fill="${color}" fill-opacity=".16" stroke="${color}" stroke-opacity=".5"/><text class="t" x="${x + width / 2}" y="${y + 15.5}" font-size="12" text-anchor="middle" style="fill:${color}">${escapeXml(label)}</text>`;
    x += width + 8;
    return chip;
  }).join('');
}

// Icon and text block are both centred on the card's middle line, whatever the number of lines.
export function card({ name, emoji, about, tags, color }) {
  const lines = wrap(about, Math.floor((WIDTH - TEXT_X - 22) / CHAR_WIDTH));
  const middle = HEIGHT / 2;
  const top = middle - (22 + lines.length * LINE_HEIGHT + 32) / 2;
  const text = lines.map((line, i) => `<text class="s" x="${TEXT_X}" y="${top + 40 + i * LINE_HEIGHT}" font-size="15">${escapeXml(line)}</text>`).join('');
  return svg({ width: WIDTH, height: HEIGHT, label: `${name}: ${about}`, color, body: [
    `<rect x="28" y="${middle - 30}" width="60" height="60" rx="16" fill="${color}" fill-opacity=".16" stroke="${color}" stroke-width="1.5"/>`,
    `<text x="58" y="${middle + 10}" font-size="29" text-anchor="middle">${emoji}</text>`,
    `<text class="t" x="${TEXT_X}" y="${top + 16}" font-size="19">${escapeXml(name)}</text>`,
    text,
    chips(tags, top + 32 + lines.length * LINE_HEIGHT, color),
  ].join('\n') });
}

// Small browser window that links to a running site.
export function siteCard({ url, color }) {
  const address = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return svg({ width: WIDTH, height: HEIGHT, label: `Open ${address}`, color, body: `
<circle cx="32" cy="31" r="5" fill="#F472B6"/><circle cx="48" cy="31" r="5" fill="#FBBF24"/><circle cx="64" cy="31" r="5" fill="#34D399"/>
<rect x="80" y="20" width="304" height="22" rx="11" fill="#fff" fill-opacity=".08"/><text class="s" x="94" y="36" font-size="13">${escapeXml(address)}</text>
<path d="M8 52H402" stroke="${color}" stroke-opacity=".35"/>
<circle class="pulse" cx="136" cy="97" r="6" fill="#34D399"/><text class="t" x="154" y="104" font-size="21">Open live site →</text>` });
}

export function subheading({ label, color, width }) {
  return svg({ width, height: 54, label, color, body: `<text class="s" x="${width / 2}" y="32.5" font-size="17" text-anchor="middle" style="fill:${color}">${escapeXml(label)}</text>` });
}
