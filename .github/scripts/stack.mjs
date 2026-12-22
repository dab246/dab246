// Detects the tech stack from the code of the listed projects: languages, manifests and file paths.

const MIN_BYTES = 5000; // skips the few native lines every Flutter template ships with
const LANGUAGES = {
  Dart: 'dart', Kotlin: 'kotlin', Java: 'java', Swift: 'swift', TypeScript: 'ts', JavaScript: 'js',
  Python: 'py', Go: 'go', Rust: 'rust', HTML: 'html', CSS: 'css', Shell: 'bash',
};
const PATHS = [
  [/(^|\/)Dockerfile$/, 'docker'],
  [/^\.github\/workflows\//, 'githubactions'],
];
const MANIFESTS = {
  'pubspec.yaml': [[/^ +sdk: flutter$/m, 'flutter'], [/^ +(sqflite|drift|sqlite3)\w*:/m, 'sqlite']],
  'package.json': [
    [/"react"\s*:/, 'react'], [/"next"\s*:/, 'nextjs'], [/"vue"\s*:/, 'vue'], [/"vite"\s*:/, 'vite'],
    [/"tailwindcss"\s*:/, 'tailwind'], [/"express"\s*:/, 'express'], [/"better-sqlite3"\s*:/, 'sqlite'],
  ],
};

const matching = (rules, text) => rules.filter(([pattern]) => pattern.test(text)).map(([, icon]) => icon);

// Returns the skillicons.dev ids one project uses.
export function projectIcons({ languages, paths, manifests }) {
  const fromLanguages = Object.keys(languages).filter((l) => LANGUAGES[l] && languages[l] >= MIN_BYTES).map((l) => LANGUAGES[l]);
  const fromPaths = paths.flatMap((path) => matching(PATHS, path));
  const fromManifests = Object.entries(manifests).flatMap(([file, text]) => matching(MANIFESTS[file], text));
  return new Set([...fromLanguages, ...fromPaths, ...fromManifests]);
}

// Most starred technologies first: the stars of every project that uses it, then the number of projects.
export function rankIcons(projects) {
  const totals = new Map();
  for (const { stars, icons } of projects) {
    for (const icon of icons) {
      const t = totals.get(icon) ?? { stars: 0, projects: 0 };
      totals.set(icon, { stars: t.stars + stars, projects: t.projects + 1 });
    }
  }
  return [...totals].sort(([, a], [, b]) => b.stars - a.stars || b.projects - a.projects).map(([icon]) => icon);
}

async function readManifests(gh, repo, paths) {
  const files = Object.keys(MANIFESTS).filter((file) => paths.includes(file));
  const entries = await Promise.all(files.map(async (file) => {
    const { content } = await gh(`/repos/${repo}/contents/${file}`);
    return [file, Buffer.from(content, 'base64').toString('utf8')];
  }));
  return Object.fromEntries(entries);
}

export async function detectStack(gh, projects) {
  const found = [];
  for (const { info } of projects) {
    const repo = info.full_name;
    const languages = await gh(`/repos/${repo}/languages`);
    const tree = await gh(`/repos/${repo}/git/trees/${encodeURIComponent(info.default_branch)}?recursive=1`);
    const paths = tree.tree.map((entry) => entry.path);
    const manifests = await readManifests(gh, repo, paths);
    found.push({ stars: info.stargazers_count, icons: projectIcons({ languages, paths, manifests }) });
  }
  return rankIcons(found);
}
