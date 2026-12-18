#!/usr/bin/env node
/**
 * Collects the licenses of every package the app ships with (production
 * dependencies and their transitive dependencies) into
 * src/generated/licenses.json, for the in-app "Open-Source Licenses" screen.
 *
 * Most open-source licenses (MIT, BSD, Apache-2.0, ISC) require the copyright
 * and license notice to be included with copies of the software, which is what
 * this file is for. Run it whenever dependencies change:
 *
 *   npm run licenses
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = join(root, 'src/generated/licenses.json');
const LICENSE_FILE = /^(licen[cs]e|copying)(\.(md|txt|markdown))?$/i;

/** Finds a package's directory as seen from `fromDir`, following Node's lookup. */
function resolvePackageDir(name, fromDir) {
  const require = createRequire(join(fromDir, 'noop.js'));
  try {
    return dirname(require.resolve(`${name}/package.json`));
  } catch {
    // Packages with an "exports" map that hides package.json: walk up manually.
    let dir = fromDir;
    for (;;) {
      const candidate = join(dir, 'node_modules', name);
      if (existsSync(join(candidate, 'package.json'))) return candidate;
      const parent = dirname(dir);
      if (parent === dir) return null;
      dir = parent;
    }
  }
}

function licenseName(pkg) {
  if (typeof pkg.license === 'string') return pkg.license;
  if (pkg.license?.type) return pkg.license.type;
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map((l) => l.type ?? l).join(' OR ');
  return 'UNKNOWN';
}

function repositoryUrl(pkg) {
  const repo = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url;
  if (!repo) return pkg.homepage;
  if (/^[\w-]+\/[\w.-]+$/.test(repo)) return `https://github.com/${repo}`;
  return repo.replace(/^git\+/, '').replace(/^git:\/\//, 'https://').replace(/\.git$/, '');
}

function licenseText(dir) {
  const file = readdirSync(dir).find((f) => LICENSE_FILE.test(f));
  return file ? readFileSync(join(dir, file), 'utf8').trim() : undefined;
}

const seen = new Map();

function visit(name, fromDir) {
  const dir = resolvePackageDir(name, fromDir);
  if (!dir) return;
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const key = `${pkg.name}@${pkg.version}`;
  if (seen.has(key)) return;
  seen.set(key, {
    name: pkg.name,
    version: pkg.version,
    license: licenseName(pkg),
    url: repositoryUrl(pkg),
    text: licenseText(dir),
  });
  const deps = { ...pkg.dependencies, ...pkg.optionalDependencies };
  for (const dep of Object.keys(deps)) visit(dep, dir);
}

const app = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
for (const dep of Object.keys(app.dependencies ?? {})) visit(dep, root);

// Many packages share an identical license text: store each text once.
const texts = [];
const packages = [...seen.values()]
  .sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))
  .map(({ text, ...rest }) => {
    if (!text) return rest;
    let index = texts.indexOf(text);
    if (index === -1) index = texts.push(text) - 1;
    return { ...rest, textIndex: index };
  });

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, `${JSON.stringify({ packages, texts })}\n`);

const missing = packages.filter((p) => p.textIndex === undefined).length;
console.log(
  `Wrote ${packages.length} packages (${texts.length} distinct license texts, ${missing} without a license file) to ${outFile}`,
);
