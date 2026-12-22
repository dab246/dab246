// Regenerates the project sections of README.md and their SVG cards from live GitHub and pub.dev data.
// Each section lives between <!-- NAME:START --> and <!-- NAME:END --> markers.
// Usage: GITHUB_TOKEN=... node .github/scripts/update-readme.mjs

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { accent, card, escapeXml, siteCard } from './cards.mjs';
import { detectStack } from './stack.mjs';

const README = 'README.md';
const CARDS = 'assets/cards';
const CONFIG = '.github/readme-config.json';
const API = 'https://api.github.com';
const SEARCH_DELAY_MS = 2100; // search API allows 30 requests/minute
const SEARCH_CAP = 1000; // search API returns at most 1000 results per query
const RETRY_STATUSES = new Set([202, 403, 429]); // 202: stats still computing; 403/429: rate limited
const MAX_ATTEMPTS = 5;

const cfg = JSON.parse(await readFile(CONFIG, 'utf8'));
const { user, org } = cfg;
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('GITHUB_TOKEN is required');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

// ---------- API clients ----------

function githubFetch(path) {
  return fetch(path.startsWith('http') ? path : API + path, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
}

const isRetryable = (res, attempt) => RETRY_STATUSES.has(res.status) && attempt < MAX_ATTEMPTS;
const retryDelayMs = (res, attempt) => (Number(res.headers.get('retry-after')) || 15 * attempt) * 1000;

async function readJson(res, path, allow404) {
  if (res.status === 404 && allow404) return null;
  if (!res.ok) throw new Error(`GitHub ${res.status} on ${path}: ${await res.text()}`);
  return res.json();
}

async function gh(path, { allow404 = false } = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await githubFetch(path);
    if (!isRetryable(res, attempt)) return readJson(res, path, allow404);
    await sleep(retryDelayMs(res, attempt));
  }
}

let lastSearch = 0;
async function search(q, page = 1, perPage = 100) {
  const params = new URLSearchParams({ q, per_page: String(perPage), page: String(page) });
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const wait = lastSearch + SEARCH_DELAY_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastSearch = Date.now();
    const res = await gh(`/search/issues?${params}`);
    if (!res.incomplete_results) return res;
  }
  throw new Error(`GitHub search kept timing out on: ${q}`); // better a failed run than missing projects
}

async function pub(path) {
  const res = await fetch(`https://pub.dev/api${path}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`pub.dev ${res.status} on ${path}`);
  return res.json();
}

// ---------- data collection ----------

const repoName = (url) => url.replace(`${API}/repos/`, '');

// Adds one page of search hits to `prs` (repo -> Set of PR urls) and counts hits per repo in `seen`.
function addSearchHits(items, prs, seen) {
  for (const it of items) {
    const repo = repoName(it.repository_url);
    prs.set(repo, (prs.get(repo) ?? new Set()).add(it.html_url));
    seen.set(repo, (seen.get(repo) ?? 0) + 1);
  }
}

// Runs one search query through all its pages and returns its total and per-repo hit counts.
async function searchAllPages(q, prs) {
  const seen = new Map();
  let total = 0;
  for (let page = 1; ; page++) {
    const res = await search(q, page);
    total = res.total_count;
    addSearchHits(res.items, prs, seen);
    const lastPage = res.items.length < 100 || page * 100 >= Math.min(total, SEARCH_CAP);
    if (lastPage) return { total, seen };
  }
}

// Collects every merged PR outside the user's own account. A single search stops at
// 1000 results, so the largest repos found are excluded and the search is repeated.
async function mergedPrsByRepo() {
  const base = `author:${user} type:pr is:merged is:public -user:${user}`;
  const prs = new Map();
  const excluded = [];
  for (let round = 0; round < 10; round++) {
    const q = [base, ...excluded.map((r) => `-repo:${r}`)].join(' ');
    const result = await searchAllPages(q, prs);
    if (result.total <= SEARCH_CAP) break;
    const biggest = [...result.seen].sort((a, b) => b[1] - a[1]).slice(0, 3);
    excluded.push(...biggest.map(([repo]) => repo));
  }
  return prs;
}

async function mergedPrCount(repo) {
  const res = await search(`repo:${repo} author:${user} type:pr is:merged is:public`, 1, 1);
  return res.total_count;
}

async function pubspecName(repo) {
  const file = await gh(`/repos/${repo}/contents/pubspec.yaml`, { allow404: true });
  if (!file?.content) return null;
  const pubspec = Buffer.from(file.content, 'base64').toString('utf8');
  return /^name:[ \t]*([a-z0-9_]+)/m.exec(pubspec)?.[1] ?? null;
}

async function pubPackage(repo) {
  const name = await pubspecName(repo);
  const pkg = name ? await pub(`/packages/${name}`) : null;
  if (!pkg) return null;
  const score = (await pub(`/packages/${name}/score`)) ?? {};
  return {
    name,
    version: pkg.latest?.version,
    likes: score.likeCount ?? 0,
    downloads: score.downloadCount30Days ?? 0,
  };
}

// The token may see private repositories when the script runs locally: they must never be published.
const isPublic = (info) => info.visibility === 'public' && info.private === false;

// PRs to other people's personal forks are not upstream work; popular forks still count.
function isListedContribution(info, isOrg) {
  if (!isPublic(info)) return false;
  if (isOrg) return !info.archived;
  return !info.fork || info.stargazers_count >= cfg.upstream.minForkStars;
}

async function contributedRepos(prs) {
  const out = [];
  for (const repo of prs.keys()) {
    const info = await gh(`/repos/${repo}`, { allow404: true });
    if (!info) continue;
    const isOrg = sameName(info.owner.login, org);
    if (isListedContribution(info, isOrg)) out.push({ repo, info, isOrg });
  }
  return out;
}

const byStars = (a, b) => b.info.stargazers_count - a.info.stargazers_count;
const byStarsThenSite = (a, b) => byStars(a, b) || Boolean(b.info.homepage) - Boolean(a.info.homepage);
const byStarsThenPrs = (a, b) => byStars(a, b) || b.prs - a.prs;

async function orgProjects(contributed) {
  const out = [];
  for (const c of contributed.filter((x) => x.isOrg)) {
    const prs = await mergedPrCount(c.repo);
    if (prs >= cfg.org_projects.minMergedPrs) out.push({ ...c, prs });
  }
  return out.sort(byStarsThenPrs).slice(0, cfg.org_projects.limit);
}

function upstreamProjects(contributed, prs) {
  return contributed
    .filter((c) => !c.isOrg)
    .map((c) => ({ ...c, prs: prs.get(c.repo).size }))
    .filter((c) => c.prs >= cfg.upstream.minMergedPrs)
    .sort(byStarsThenPrs)
    .slice(0, cfg.upstream.limit);
}

async function ownRepos() {
  const repos = [];
  for (let page = 1; ; page++) {
    const list = await gh(`/users/${user}/repos?type=owner&per_page=100&page=${page}`);
    repos.push(...list);
    if (list.length < 100) return repos;
  }
}

function isListedPersonal(info, exclude) {
  const hidden = [info.fork, info.archived, !isPublic(info), exclude.has(info.name.toLowerCase())];
  if (hidden.some(Boolean)) return false;
  return Boolean(info.description || override(info.full_name).description);
}

async function personalProjects() {
  const exclude = new Set(cfg.personal.exclude.map((n) => n.toLowerCase()));
  const packages = [];
  const apps = [];
  for (const info of await ownRepos()) {
    if (!isListedPersonal(info, exclude)) continue;
    const pkg = info.language === 'Dart' ? await pubPackage(info.full_name) : null;
    (pkg ? packages : apps).push({ info, pkg });
  }
  return { packages: packages.sort(byStars), apps: apps.sort(byStarsThenSite) };
}

// ---------- formatting ----------

const compact = (n) => (n < 1000 ? String(n) : `${Math.floor(n / 100) / 10}k`);
const override = (repo) => cfg.overrides[repo] ?? {};

// Rounded down hard (3947 -> "3k+", 164 -> "100+") so the cards do not change every day.
function roughCount(n) {
  if (n >= 1000) return `${Math.floor(n / 1000)}k+`;
  return n >= 100 ? `${Math.floor(n / 100) * 100}+` : String(n);
}

function pubTags(pkg) {
  return [`v${pkg.version}`, `${roughCount(pkg.downloads)} downloads/mo`];
}

// Two cards fit side by side on desktop, one on mobile.
const imageLink = (href, file, alt) =>
  `<a href="${escapeXml(href)}"><img src="${file}" width="400" alt="${escapeXml(alt)}" /></a>`;

// ---------- sections ----------

const cardFile = (repo, suffix = '') => `${CARDS}/${repo.replace('/', '--')}${suffix}.svg`;

// Writes the card of one project and returns the linked image that shows it.
async function projectCard({ info, pkg }, i) {
  const repo = info.full_name;
  const { emoji = '🔹', name = info.name, description } = override(repo);
  const about = (description ?? info.description ?? '').trim();
  const tags = [`★ ${compact(info.stargazers_count)}`, ...(pkg ? pubTags(pkg) : [])];
  const file = cardFile(repo);
  await writeFile(file, card({ name, emoji, about, tags, color: accent(i) }));
  const href = pkg ? `https://pub.dev/packages/${pkg.name}` : `https://github.com/${repo}`;
  return imageLink(href, file, `${name}: ${about}`);
}

async function siteLink({ info }, i) {
  const file = cardFile(info.full_name, '--site');
  await writeFile(file, siteCard({ url: info.homepage, color: accent(i) }));
  return imageLink(info.homepage, file, `Open the live ${info.name} site`);
}

async function cardGrid(projects) {
  return (await Promise.all(projects.map(projectCard))).join('\n');
}

// An app with a site starts a new row, so its site card always sits next to it.
async function appsSection(projects) {
  const cells = [];
  let column = 0;
  for (const [i, p] of projects.entries()) {
    const hasSite = Boolean(p.info.homepage);
    if (hasSite && column === 1) cells.push('<br />');
    cells.push(await projectCard(p, i));
    if (hasSite) cells.push(await siteLink(p, i));
    column = hasSite ? 0 : 1 - column;
  }
  return cells.join('\n');
}

// Technologies found in the code, then the tools that leave no trace in a repository.
function stackSection(detected) {
  const icons = [...new Set([...detected, ...cfg.stack.tools])];
  const src = `https://skillicons.dev/icons?i=${encodeURIComponent(icons.join(','))}&perline=9&theme=dark`;
  return `<img src="${escapeXml(src)}" alt="${icons.join(', ')}" />`;
}

function replaceSection(md, name, body) {
  const start = `<!-- ${name}:START -->`;
  const end = `<!-- ${name}:END -->`;
  const i = md.indexOf(start);
  const j = md.indexOf(end);
  if (i < 0 || j < i) throw new Error(`Missing ${start} / ${end} markers in ${README}`);
  return `${md.slice(0, i + start.length)}\n${body}\n${md.slice(j)}`;
}

// ---------- main ----------

async function main() {
  const prs = await mergedPrsByRepo();
  const contributed = await contributedRepos(prs);
  const orgRepos = await orgProjects(contributed);
  const upstream = upstreamProjects(contributed, prs);
  const { packages, apps } = await personalProjects();
  // One-off upstream fixes say little about the stack, so only own and org projects count.
  const stack = await detectStack(gh, [...orgRepos, ...packages, ...apps]);

  await rm(CARDS, { recursive: true, force: true });
  await mkdir(CARDS, { recursive: true });
  const sections = {
    ORG_PROJECTS: await cardGrid(orgRepos),
    UPSTREAM: await cardGrid(upstream),
    PACKAGES: await cardGrid(packages),
    APPS: await appsSection(apps),
    STACK: stackSection(stack),
  };

  const before = await readFile(README, 'utf8');
  const after = Object.entries(sections).reduce((md, [name, body]) => replaceSection(md, name, body), before);
  await writeFile(README, after);
  console.log(
    `README updated: ${orgRepos.length} ${org} projects, ${upstream.length} upstream, ` +
      `${packages.length} packages, ${apps.length} apps, stack: ${stack.join(' ')}`,
  );
}

await main();
