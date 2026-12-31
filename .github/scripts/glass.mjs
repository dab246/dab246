// Draws the Liquid Glass SVGs of the README. GitHub strips CSS from Markdown, so the effect lives in
// the images: each pane shows a blurred copy of its backdrop, a magnified edge and a specular rim.

const FONT = "-apple-system,BlinkMacSystemFont,'SF Pro Display','Segoe UI','Noto Sans',Helvetica,Arial,sans-serif";
const TINTS = [['#4DA8FF', '#0A6CFF'], ['#8E8CFF', '#5250D8'], ['#5CD0F5', '#1C8FC4'], ['#5AD8C8', '#14958A']];

export const THEMES = {
  light: {
    ink: '#10233F', soft: '#465A75', base: ['#EDF4FD', '#DCE8F8'], pane: '#FFFFFF', paneOpacity: 0.5,
    rim: [1, 0.35, 0.95], edge: '#9DB6D6', shadow: '#33557F', shadowOpacity: 0.22, glow: 0.3, gloss: 0.45, barOpacity: 0.74, bar: '#FFFFFF',
    wall: ['#CFE4FF', '#E3DEFF'], waves: ['#7FB8FF', '#A79BFF', '#7FDDE8', '#4D94FF'],
  },
  dark: {
    ink: '#F5F9FF', soft: '#A9B8CC', base: ['#1A2434', '#111926'], pane: '#A9C6F0', paneOpacity: 0.1,
    rim: [0.7, 0.1, 0.45], edge: '#3A4A61', shadow: '#000000', shadowOpacity: 0.45, glow: 0.34, gloss: 0.13, barOpacity: 0.78, bar: '#0F1A2E',
    wall: ['#0B1C3D', '#1C1646'], waves: ['#1E62D0', '#5B49C9', '#17849A', '#0F48B0'],
  },
};

const ICONS = {
  box: '<path d="M12 2.5l8.5 4.7v9.6L12 21.5l-8.5-4.7V7.2zM3.5 7.2L12 12l8.5-4.8M12 12v9.5"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  chart: '<path d="M5 20v-8M12 20V4M19 20v-12"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2.5"/><path d="M9.5 2v4M14.5 2v4M9.5 18v4M14.5 18v4M2 9.5h4M2 14.5h4M18 9.5h4M18 14.5h4"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.5 2"/>',
  code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
  crown: '<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z"/>',
  document: '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7zM14 2v5h5M9 13h6M9 17h4"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c5 5.5 5 13.5 0 19c-5-5.5-5-13.5 0-19"/>',
  layers: '<path d="M12 2.5l9.5 5-9.5 5-9.5-5zM2.5 12l9.5 5 9.5-5M2.5 16.5l9.5 5 9.5-5"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M2.5 7L12 13.5 21.5 7"/>',
  network: '<circle cx="12" cy="4.5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7v5M12 12l-5.5 5M12 12l5.5 5"/>',
  pen: '<path d="M4 20l1-5L16.5 3.5a2.1 2.1 0 0 1 3.5 3L8.5 19zM14 6l4 3.5"/>',
  ruler: '<rect x="2" y="7.5" width="20" height="9" rx="2"/><path d="M6.5 7.5v3.5M10 7.5v5M14 7.5v3.5M17.5 7.5v5"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8 16M14.5 14.5L20 20M8 8l4 4"/>',
  shield: '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6zM8.5 12l2.5 2.5 4.5-5"/>',
  tag: '<path d="M3 3h9l9 9-9 9-9-9zM7.5 7.5v.01"/>',
  text: '<path d="M4 7V4h16v3M12 4v16M9 20h6"/>',
};

const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => HTML_ENTITIES[c]).replace(/\s+/g, ' ').trim();

function svg({ width, height, label, defs = '', body, t }) {
  const [top, middle, bottom] = t.rim;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(label)}">
<style>text{font-family:${FONT};fill:${t.ink}}.s{fill:${t.soft}}</style>
<defs><linearGradient id="rim" x2="1" y2="1"><stop stop-color="#fff" stop-opacity="${top}"/><stop offset=".5" stop-color="#fff" stop-opacity="${middle}"/><stop offset="1" stop-color="#fff" stop-opacity="${bottom}"/></linearGradient>
<linearGradient id="gloss" x2="0" y2="1"><stop stop-color="#fff" stop-opacity="${t.gloss}"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="base" x2="1" y2="1"><stop stop-color="${t.base[0]}"/><stop offset="1" stop-color="${t.base[1]}"/></linearGradient>
<filter id="blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="soften" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5"/></filter>
<filter id="shadow" x="-20%" y="-30%" width="140%" height="170%"><feGaussianBlur stdDeviation="5"/></filter>
${defs}</defs>
${body}
</svg>
`;
}

// One glass pane over the element with id "back". The rim band shows the backdrop magnified, as a lens edge does.
function pane({ id, x, y, w, h, r, t, opacity = t.paneOpacity }) {
  const box = (inset) => `x="${x + inset}" y="${y + inset}" width="${w - 2 * inset}" height="${h - 2 * inset}" rx="${r - inset}"`;
  const [cx, cy] = [x + w / 2, y + h / 2];
  return `<clipPath id="${id}o"><rect ${box(0)}/></clipPath><clipPath id="${id}i"><rect ${box(5)}/></clipPath>
<rect ${box(1)} transform="translate(0 4)" fill="${t.shadow}" fill-opacity="${t.shadowOpacity}" filter="url(#shadow)"/>
<g clip-path="url(#${id}o)"><use href="#back" transform="translate(${cx} ${cy}) scale(1.14) translate(${-cx} ${-cy})" filter="url(#soften)"/><g clip-path="url(#${id}i)"><use href="#back" filter="url(#blur)"/></g></g>
<rect ${box(0)} fill="${t.pane}" fill-opacity="${opacity}"/><rect ${box(0)} fill="url(#gloss)"/>
<rect ${box(0.75)} fill="none" stroke="${t.edge}" stroke-opacity=".5" stroke-width="1.5"/><rect ${box(1.25)} fill="none" stroke="url(#rim)" stroke-width="1.5"/>`;
}

function appIcon({ icon, x, y, size, tint }) {
  const scale = (size * 0.5) / 24;
  return `<linearGradient id="tint" x2="0" y2="1"><stop stop-color="${tint[0]}"/><stop offset="1" stop-color="${tint[1]}"/></linearGradient>
<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * 0.27}" fill="url(#tint)"/><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * 0.27}" fill="url(#gloss)"/>
<rect x="${x + 0.75}" y="${y + 0.75}" width="${size - 1.5}" height="${size - 1.5}" rx="${size * 0.26}" fill="none" stroke="url(#rim)" stroke-opacity=".8" stroke-width="1.5"/>
<g transform="translate(${x + size / 4} ${y + size / 4}) scale(${scale})" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[icon]}</g>`;
}

// Splits text into at most two lines, ending with an ellipsis when it does not fit.
export function wrap(text, maxChars) {
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    const joined = `${lines.at(-1)} ${word}`.trim();
    if (joined.length <= maxChars) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines.length > 2 ? [lines[0], `${lines[1].slice(0, maxChars - 1)}…`] : lines;
}

export function tile({ name, about, icon = 'code', note = '', index, t }) {
  const [width, height] = [400, 100];
  const tint = TINTS[index % TINTS.length];
  const lines = wrap(about, 42);
  const top = lines.length > 1 ? 38 : 46;
  const text = lines.map((line, i) => `<text class="s" x="88" y="${top + 21 + i * 18}" font-size="13.5">${escapeHtml(line)}</text>`).join('');
  return svg({ width, height, t, label: `${name}: ${about}`,
    defs: `<g id="back"><rect width="${width}" height="${height}" fill="url(#base)"/><circle cx="52" cy="50" r="46" fill="${tint[0]}" fill-opacity="${t.glow}"/><circle cx="372" cy="96" r="44" fill="${tint[1]}" fill-opacity="${t.glow * 0.6}"/></g>`,
    body: `${pane({ id: 'p', x: 8, y: 5, w: 384, h: 84, r: 24, t, opacity: t.paneOpacity * 0.6 })}
${appIcon({ icon, x: 24, y: 22, size: 50, tint })}
<text x="88" y="${top}" font-size="16.5" font-weight="650">${escapeHtml(name)}</text>
${note && `<text class="s" x="374" y="${top}" font-size="13" text-anchor="end">${escapeHtml(note)}</text>`}${text}` });
}

// Screenshot with a glass bar over it. Images inside an SVG must be embedded: external files are not loaded.
export function preview({ url, screenshot, t }) {
  const address = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return svg({ width: 400, height: 244, t, label: `Open ${address}`,
    defs: `<clipPath id="shot"><rect x="8" y="5" width="384" height="222" rx="24"/></clipPath><g id="back"><image href="data:image/webp;base64,${screenshot.toString('base64')}" x="8" y="5" width="394.7" height="222"/></g>`,
    body: `<rect x="9" y="9" width="382" height="222" rx="24" fill="${t.shadow}" fill-opacity="${t.shadowOpacity}" filter="url(#shadow)"/>
<g clip-path="url(#shot)"><use href="#back"/></g><rect x="8.75" y="5.75" width="382.5" height="220.5" rx="23.5" fill="none" stroke="${t.edge}" stroke-width="1.5"/>
${pane({ id: 'p', x: 22, y: 172, w: 356, h: 42, r: 21, t: { ...t, pane: t.bar }, opacity: t.barOpacity })}
<text x="42" y="198" font-size="14.5" font-weight="600">${escapeHtml(address)}</text><path d="M350 199l9-9M352 190h7v7" fill="none" stroke="${t.ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` });
}

export function pill({ label, icon, t }) {
  const width = 64 + label.length * 8.5;
  return svg({ width, height: 54, t, label,
    defs: `<g id="back"><rect width="${width}" height="54" fill="url(#base)"/><circle cx="24" cy="10" r="26" fill="${t.waves[0]}" fill-opacity="${t.glow}"/></g>`,
    body: `${pane({ id: 'p', x: 4, y: 3, w: width - 8, h: 40, r: 20, t })}
<g transform="translate(20 15) scale(.67)" fill="none" stroke="${t.ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[icon]}</g><text x="45" y="28.5" font-size="15" font-weight="600">${escapeHtml(label)}</text>` });
}

// Flowing shapes that give the panes something to refract.
function wallpaper(width, height, t) {
  const waves = [
    'M0 150C150 60 260 250 430 150S700 20 846 110V0H0Z', 'M300 250C380 120 520 190 600 90S760 10 846 40V250Z',
    'M0 250C70 170 190 190 260 250Z', 'M520 250C600 170 700 220 846 130V250Z',
  ];
  const paths = waves.map((d, i) => `<path d="${d}" fill="url(#w${i})"/>`).join('');
  const gradients = t.waves.map((c, i) => `<linearGradient id="w${i}" x2="1" y2="1"><stop stop-color="${c}" stop-opacity=".85"/><stop offset="1" stop-color="${c}" stop-opacity=".15"/></linearGradient>`).join('');
  return `${gradients}<linearGradient id="wall" x2="1" y2="1"><stop stop-color="${t.wall[0]}"/><stop offset="1" stop-color="${t.wall[1]}"/></linearGradient><clipPath id="screen"><rect width="${width}" height="${height}" rx="32"/></clipPath><g id="back"><rect x="-60" y="-60" width="${width + 120}" height="${height + 120}" fill="url(#wall)"/>${paths}</g>`;
}

function mailRows({ x, y, w, rows, t }) {
  return Array.from({ length: rows }, (_, i) => {
    const top = y + i * 25;
    const color = i ? t.ink : '#0A84FF';
    return `<g fill="${color}" fill-opacity="${i ? 0.4 : 1}"><circle cx="${x + 7}" cy="${top + 7}" r="7"/><rect x="${x + 22}" y="${top}" width="${(w - 22) * (i % 2 ? 0.5 : 0.7)}" height="5" rx="2.5"/></g><rect x="${x + 22}" y="${top + 9}" width="${w - 22}" height="4" rx="2" fill="${t.ink}" fill-opacity=".18"/>`;
  }).join('');
}

export function banner({ name, role, place, t }) {
  const [width, height] = [846, 250];
  return svg({ width, height, t, label: `${name}, ${role}, ${place}`, defs: wallpaper(width, height, t),
    body: `<g clip-path="url(#screen)"><use href="#back"/>
${pane({ id: 'a', x: 32, y: 44, w: 470, h: 162, r: 36, t })}
${pane({ id: 'b', x: 540, y: 36, w: 222, h: 160, r: 24, t })}
${mailRows({ x: 560, y: 62, w: 150, rows: 5, t })}
${pane({ id: 'c', x: 706, y: 62, w: 98, h: 162, r: 24, t, opacity: t.paneOpacity * 1.3 })}
<rect x="742" y="72" width="26" height="6" rx="3" fill="${t.ink}" fill-opacity=".55"/>${mailRows({ x: 720, y: 92, w: 70, rows: 4, t })}</g>
<text x="64" y="112" font-size="50" font-weight="700" letter-spacing="-1">${escapeHtml(name)}</text>
<text x="66" y="146" font-size="18.5" font-weight="600">${escapeHtml(role)}</text>
<text class="s" x="66" y="173" font-size="16">${escapeHtml(place)}</text>` });
}

// `icons` is the SVG sheet returned by skillicons.dev, shown on a glass dock.
export function dock({ icons, label, t }) {
  const [, w, h] = /viewBox="0 0 (\d{1,5}) (\d{1,5})"/.exec(icons).map(Number);
  const width = 846;
  const inner = width - 72;
  const innerHeight = Math.round((inner * h) / w);
  const height = innerHeight + 62;
  const sheet = icons.replace(/<svg[^>]{0,500}>/, `<svg x="36" y="26" width="${inner}" height="${innerHeight}" viewBox="0 0 ${w} ${h}" fill="none">`);
  return svg({ width, height, t, label,
    defs: `<g id="back"><rect width="${width}" height="${height}" fill="url(#base)"/><circle cx="120" cy="20" r="110" fill="${t.waves[0]}" fill-opacity="${t.glow}"/><circle cx="700" cy="${height}" r="130" fill="${t.waves[1]}" fill-opacity="${t.glow}"/></g>`,
    body: `${pane({ id: 'p', x: 8, y: 5, w: width - 16, h: height - 20, r: 34, t, opacity: t.paneOpacity * 0.6 })}\n${sheet}` });
}
