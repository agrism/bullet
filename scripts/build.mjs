/**
 * Zero-dependency static site generator for bullet.legal.
 * Builds src/ into dist/ with partial expansion, HTML/CSS minification,
 * staging/production robots control, and sitemap.xml generation.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const IS_STAGING = process.env.IS_STAGING !== 'false';
const DEFAULT_URL = IS_STAGING ? 'https://bullet.kilograms.lv' : 'https://bullet.legal';
const RAW_SITE_URL = (process.env.SITE_URL || DEFAULT_URL).trim().replace(/\/+$/, '');
const SITE_URL = /^https?:\/\//i.test(RAW_SITE_URL) ? RAW_SITE_URL : `https://${RAW_SITE_URL}`;
const BUILD_DATE = new Date().toISOString().split('T')[0];

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function walkFiles(dir, extFilter = null) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, extFilter));
    } else if (!extFilter || entry.name.endsWith(extFilter)) {
      results.push(fullPath);
    }
  }
  return results;
}

function loadPartials(partialsDir) {
  const partials = {};
  for (const filePath of walkFiles(partialsDir, '.html')) {
    const name = path.relative(partialsDir, filePath).replace(/\.html$/, '').replace(/\\/g, '/');
    partials[name] = fs.readFileSync(filePath, 'utf8');
  }
  return partials;
}

function expandPartials(html, partials, depth = 0) {
  if (depth > 5) throw new Error('Partial nesting exceeded max depth (5).');
  let hasMatch = false;
  const out = html.replace(/\{\{>\s*([a-zA-Z0-9_/-]+)\s*\}\}/g, (_, name) => {
    if (!(name in partials)) {
      throw new Error(`Missing partial: "${name}"`);
    }
    hasMatch = true;
    return partials[name];
  });
  return hasMatch ? expandPartials(out, partials, depth + 1) : out;
}

function resolveKey(context, keyPath) {
  return keyPath.split('.').reduce((acc, key) => (acc && key in acc ? acc[key] : undefined), context);
}

function interpolate(template, context) {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (match, keyPath) => {
    const val = resolveKey(context, keyPath);
    return val === undefined || val === null ? '' : String(val);
  });
}

function parsePage(rawContent, filePath) {
  const metaMatch = rawContent.match(/^<!--meta\s*\n([\s\S]*?)\n-->\s*/);
  if (!metaMatch) {
    return { meta: {}, body: rawContent };
  }
  try {
    const meta = JSON.parse(metaMatch[1]);
    return { meta, body: rawContent.slice(metaMatch[0].length) };
  } catch (err) {
    throw new Error(`Invalid JSON frontmatter in ${filePath}: ${err.message}`);
  }
}

function resolveRoute(relPagePath) {
  const normalized = relPagePath.replace(/\\/g, '/');
  if (normalized === '404.html') {
    return { urlPath: '/404.html', outRelPath: '404.html', includeInSitemap: false };
  }
  if (normalized === 'index.html') {
    return { urlPath: '/', outRelPath: 'index.html', includeInSitemap: true };
  }
  if (normalized.endsWith('/index.html')) {
    const dir = normalized.slice(0, -'index.html'.length);
    return { urlPath: `/${dir}`, outRelPath: normalized, includeInSitemap: true };
  }
  const slugDir = normalized.replace(/\.html$/, '');
  return {
    urlPath: `/${slugDir}/`,
    outRelPath: `${slugDir}/index.html`,
    includeInSitemap: true,
  };
}

function minifyHtml(html) {
  const preserved = [];
  const placeholder = (i) => `__PRESERVED_BLOCK_${i}__`;

  // Preserve pre, textarea, script, and style contents untouched
  let safe = html.replace(/<(pre|textarea|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (match) => {
    const idx = preserved.length;
    preserved.push(match);
    return placeholder(idx);
  });

  safe = safe
    .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return safe.replace(/__PRESERVED_BLOCK_(\d+)__/g, (_, i) => preserved[Number(i)]);
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s*([{}:;,>+~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function copyAssets(srcAssetsDir, distAssetsDir) {
  for (const filePath of walkFiles(srcAssetsDir)) {
    const fileName = path.basename(filePath);
    if (fileName === '.gitkeep') continue;
    const rel = path.relative(srcAssetsDir, filePath);
    const targetPath = path.join(distAssetsDir, rel);
    ensureDir(path.dirname(targetPath));

    if (fileName.endsWith('.css')) {
      const css = fs.readFileSync(filePath, 'utf8');
      fs.writeFileSync(targetPath, minifyCss(css), 'utf8');
    } else {
      fs.copyFileSync(filePath, targetPath);
    }
  }
}

function writePlatformFiles(sitemapEntries) {
  // _redirects
  const redirectsSrc = path.join(SRC_DIR, '_redirects');
  if (fs.existsSync(redirectsSrc)) {
    fs.copyFileSync(redirectsSrc, path.join(DIST_DIR, '_redirects'));
  }

  // _headers (append noindex header in staging mode)
  const headersSrc = path.join(SRC_DIR, '_headers');
  let headersContent = fs.existsSync(headersSrc) ? fs.readFileSync(headersSrc, 'utf8') : '';
  if (IS_STAGING) {
    headersContent += '\n/*\n  X-Robots-Tag: noindex, nofollow\n';
  }
  fs.writeFileSync(path.join(DIST_DIR, '_headers'), headersContent.trimStart(), 'utf8');

  // robots.txt
  const robotsTxt = IS_STAGING
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
  fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf8');

  // sitemap.xml
  const sorted = [...sitemapEntries].sort((a, b) => a.loc.localeCompare(b.loc));
  const urlsXml = sorted
    .map(
      (u) =>
        `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
}

function build() {
  const t0 = performance.now();
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  ensureDir(DIST_DIR);

  const site = JSON.parse(fs.readFileSync(path.join(SRC_DIR, 'data', 'site.json'), 'utf8'));
  const partials = loadPartials(path.join(SRC_DIR, 'partials'));
  const defaultLayout = fs.readFileSync(path.join(SRC_DIR, 'layouts', 'base.html'), 'utf8');
  const inlineStyles = minifyCss(fs.readFileSync(path.join(SRC_DIR, 'assets', 'css', 'style.css'), 'utf8'));

  const pageFiles = walkFiles(path.join(SRC_DIR, 'pages'), '.html');
  const sitemapEntries = [];

  for (const filePath of pageFiles) {
    const relPagePath = path.relative(path.join(SRC_DIR, 'pages'), filePath);
    const raw = fs.readFileSync(filePath, 'utf8');
    const { meta, body } = parsePage(raw, filePath);
    const { urlPath, outRelPath, includeInSitemap } = resolveRoute(relPagePath);

    const layoutName = meta.layout || 'base';
    const layoutPath = path.join(SRC_DIR, 'layouts', `${layoutName}.html`);
    const layoutHtml = layoutName === 'base' ? defaultLayout : fs.readFileSync(layoutPath, 'utf8');

    const isNoindex = IS_STAGING || meta.noindex === true;
    const robotsMeta = isNoindex
      ? '<meta name="robots" content="noindex, nofollow">'
      : '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">';

    const canonical = `${SITE_URL}${urlPath}`;
    const context = {
      site,
      siteUrl: SITE_URL,
      isStaging: IS_STAGING,
      title: meta.title || site.brandName,
      description: meta.description || '',
      ogType: meta.ogType || 'website',
      bodyClass: meta.bodyClass || '',
      headerClass: meta.headerClass || '',
      headExtra: meta.headExtra || '',
      inlineStyles,
      canonical,
      robotsMeta,
    };

    const expandedBody = interpolate(expandPartials(body, partials), context);
    const fullLayout = expandPartials(layoutHtml, partials).replace('{{content}}', () => expandedBody);
    const rendered = interpolate(fullLayout, context);
    const minified = minifyHtml(rendered);

    const outPath = path.join(DIST_DIR, outRelPath);
    ensureDir(path.dirname(outPath));
    fs.writeFileSync(outPath, minified, 'utf8');

    if (includeInSitemap && !meta.noindex) {
      sitemapEntries.push({
        loc: canonical,
        lastmod: meta.lastmod || BUILD_DATE,
        priority: meta.priority || '0.8',
      });
    }
  }

  copyAssets(path.join(SRC_DIR, 'assets'), path.join(DIST_DIR, 'assets'));

  // Append content hash query string to CSS/JS references for safe immutable caching
  const assetHashes = {};
  for (const dirName of ['css', 'js']) {
    const dir = path.join(DIST_DIR, 'assets', dirName);
    for (const f of walkFiles(dir)) {
      const rel = '/assets/' + path.relative(path.join(DIST_DIR, 'assets'), f).split(path.sep).join('/');
      assetHashes[rel] = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 8);
    }
  }
  for (const htmlFile of walkFiles(DIST_DIR, '.html')) {
    let html = fs.readFileSync(htmlFile, 'utf8');
    html = html.replace(/(\/assets\/(?:css|js)\/[^"'?]+\.(?:css|js))(?=['"])/g, (m, assetPath) => {
      return assetHashes[assetPath] ? `${assetPath}?v=${assetHashes[assetPath]}` : m;
    });
    fs.writeFileSync(htmlFile, html, 'utf8');
  }

  writePlatformFiles(sitemapEntries);

  const elapsedMs = (performance.now() - t0).toFixed(1);
  console.log(
    `Built ${pageFiles.length} page(s) -> dist/ in ${elapsedMs}ms [${IS_STAGING ? 'STAGING noindex' : 'PRODUCTION'} | ${SITE_URL}]`
  );
}

build();
