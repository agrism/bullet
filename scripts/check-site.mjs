/**
 * Validates built output in dist/:
 * - Unresolved template tokens ({{)
 * - Legacy wp-content references
 * - Valid JSON-LD structured data blocks
 * - All internal href, src, and srcset targets exist in dist/ or _redirects
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

function walkHtml(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkHtml(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

function loadRedirects() {
  const p = path.join(DIST_DIR, '_redirects');
  const set = new Set();
  if (!fs.existsSync(p)) return set;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [from] = trimmed.split(/\s+/);
    if (from) set.add(from);
  }
  return set;
}

function targetExists(rawUrl, redirects) {
  const clean = rawUrl.split('#')[0].split('?')[0];
  if (!clean || clean === '/') return fs.existsSync(path.join(DIST_DIR, 'index.html'));
  if (redirects.has(clean) || redirects.has(`${clean}/`)) return true;

  const rel = clean.replace(/^\/+/, '');
  const direct = path.join(DIST_DIR, rel);
  const asIndex = path.join(DIST_DIR, rel, 'index.html');
  return fs.existsSync(direct) || fs.existsSync(asIndex);
}

const htmlFiles = walkHtml(DIST_DIR);
const redirects = loadRedirects();
const errors = [];

for (const file of htmlFiles) {
  const relFile = path.relative(DIST_DIR, file);
  const html = fs.readFileSync(file, 'utf8');

  if (html.includes('{{')) {
    errors.push(`${relFile}: unresolved template token "{{"`);
  }
  if (html.includes('wp-content')) {
    errors.push(`${relFile}: legacy "wp-content" reference found`);
  }

  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)) {
    try {
      JSON.parse(m[1]);
    } catch (err) {
      errors.push(`${relFile}: invalid JSON-LD (${err.message})`);
    }
  }

  for (const m of html.matchAll(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/gi)) {
    if (!/^https?:\/\//i.test(m[1])) {
      errors.push(`${relFile}: canonical URL must be absolute ("${m[1]}")`);
    }
  }

  for (const m of html.matchAll(/(?:href|src)=["'](\/[^"']*)["']/g)) {
    if (m[1].startsWith('//')) continue;
    if (!targetExists(m[1], redirects)) {
      errors.push(`${relFile}: missing internal target "${m[1]}"`);
    }
  }

  for (const m of html.matchAll(/srcset=["']([^"']+)["']/g)) {
    for (const part of m[1].split(',')) {
      const candidate = part.trim().split(/\s+/)[0];
      if (candidate.startsWith('/') && !targetExists(candidate, redirects)) {
        errors.push(`${relFile}: missing srcset target "${candidate}"`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error('Site check failed:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(`Site check passed: ${htmlFiles.length} HTML files verified, 0 broken links/assets.`);
