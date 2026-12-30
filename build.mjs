// Builds the bilingual static site from src/ into dist/. No dependencies: `node build.mjs`.
//
// Templates use:
//   {{path.to.value}}        a value from the context (config, strings, page); unknown names fail the build
//   {{url:pageId}}           the URL of a page in the current language
//   {{asset:file}}           the URL of a file in src/assets, with ?v=<hash of its content>
//   {{#if path}}…{{else}}…{{/if}}   shown when the value is not empty (not nested)
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, 'src');
const out = path.join(root, 'dist');
const LANGS = ['en', 'fr'];

const config = JSON.parse(fs.readFileSync(path.join(src, 'config.json'), 'utf8'));
const siteUrl = (config.customDomain ? `https://${config.customDomain}` : config.siteUrl).replace(/\/$/, '');
const base = new URL(siteUrl).pathname.replace(/\/$/, '');

const links = { ...config.links };

// The contact page shows the address as text and offers several ways to write, because many
// visitors have no email app and a mailto: link does nothing for them. The links go into
// href attributes as they are, so their & are written &amp;.
const to = encodeURIComponent(config.contactEmail);
const subject = encodeURIComponent('Senioren Launcher');
const email = config.contactEmail ? {
  address: config.contactEmail,
  mailto: `mailto:${config.contactEmail}?subject=${subject}`,
  gmail: `https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=${to}&amp;su=${subject}`,
  outlook: `https://outlook.live.com/mail/0/deeplink/compose?to=${to}&amp;subject=${subject}`,
  yahoo: `https://compose.mail.yahoo.com/?to=${to}&amp;subject=${subject}`,
} : { address: '', mailto: '', gmail: '', outlook: '', yahoo: '' };

// ---------- pages ----------
function readPage(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) throw new Error(`${file}: missing front matter`);
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  for (const k of ['id', 'title', 'description']) if (!meta[k]) throw new Error(`${file}: front matter needs ${k}`);
  meta.slug = meta.slug || '';
  return { ...meta, body: text.slice(m[0].length) };
}

const pages = {};   // pages[lang][id]
for (const lang of LANGS) {
  pages[lang] = {};
  for (const f of fs.readdirSync(path.join(src, 'pages', lang)).filter(f => f.endsWith('.html'))) {
    const p = readPage(path.join(src, 'pages', lang, f));
    p.lang = lang;
    pages[lang][p.id] = p;
  }
}
const ids = Object.keys(pages.en);
for (const lang of LANGS) for (const id of ids) {
  if (!pages[lang][id]) throw new Error(`page "${id}" has no ${lang} version`);
}

const pagePath = (lang, id) => {
  const slug = pages[lang][id].slug;
  return `/${lang}/${slug ? slug + '/' : ''}`;
};
const url = (lang, id) => base + pagePath(lang, id);
const absUrl = (lang, id) => siteUrl + pagePath(lang, id);

// ---------- templating ----------
const lookup = (ctx, name, where) => {
  const v = name.split('.').reduce((o, k) => (o == null ? undefined : o[k]), ctx);
  if (v === undefined) throw new Error(`${where}: unknown value {{${name}}}`);
  return v;
};

// Browsers keep a file for a while. The version changes with the content, so a new page never gets an old
// stylesheet. Line endings don't count: Windows and the publishing server give the same version.
const assetUrls = {};
function assetUrl(file) {
  return assetUrls[file] ??= `${base}/assets/${file}?v=${createHash('sha256')
    .update(fs.readFileSync(path.join(src, 'assets', file), 'latin1').replaceAll('\r\n', '\n')).digest('hex').slice(0, 8)}`;
}

function render(tpl, ctx, where) {
  tpl = tpl.replace(/\{\{#if ([\w.]+)\}\}([\s\S]*?)(?:\{\{else\}\}([\s\S]*?))?\{\{\/if\}\}/g,
    (_, name, yes, no = '') => (lookup(ctx, name, where) ? yes : no));
  return tpl.replace(/\{\{\s*([\w.:\/-]+)\s*\}\}/g, (_, expr) => {
    if (expr.startsWith('url:')) {
      const id = expr.slice(4);
      if (!pages[ctx.lang][id]) throw new Error(`${where}: no page "${id}"`);
      return url(ctx.lang, id);
    }
    if (expr.startsWith('asset:')) return assetUrl(expr.slice(6));
    return String(lookup(ctx, expr, where));
  });
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- write ----------
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(src, 'assets'), path.join(out, 'assets'), { recursive: true });

const layout = fs.readFileSync(path.join(src, 'layout.html'), 'utf8');
const NAV = ['families', 'download', 'organizations', 'about'];
const other = (lang) => LANGS.find(l => l !== lang);

for (const lang of LANGS) {
  const t = JSON.parse(fs.readFileSync(path.join(src, 'strings', `${lang}.json`), 'utf8'));
  for (const id of ids) {
    const page = pages[lang][id];
    // Setup help and pilot requests use a form when one is set, otherwise the contact page.
    const pageLinks = {
      ...links,
      setupHelp: config.forms.setupHelp || url(lang, 'contact'),
      orgContact: config.forms.organizations || url(lang, 'contact'),
    };
    const ctx = { lang, t, links: pageLinks, email, config, site: { url: siteUrl, base }, page: { ...page, title: esc(page.title), description: esc(page.description) } };
    const where = `${lang}/${id}`;
    const navLabel = (n) => t['nav' + n[0].toUpperCase() + n.slice(1)];
    const nav = NAV.map(n => `<li><a href="${url(lang, n)}"${n === id ? ' aria-current="page"' : ''}>${esc(navLabel(n))}</a></li>`).join('\n          ');
    const alternates = LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${absUrl(l, id)}">`).join('\n  ')
      + `\n  <link rel="alternate" hreflang="x-default" href="${siteUrl}/">`;
    const html = render(layout, {
      ...ctx,
      body: render(page.body, ctx, where),
      nav,
      alternates,
      canonical: absUrl(lang, id),
      otherLangUrl: url(other(lang), id),
      fullTitle: id === 'home' ? esc(t.siteName + ' — ' + page.title) : esc(page.title + ' — ' + t.siteName),
      donateCurrent: id === 'support' ? ' aria-current="page"' : '',
    }, where);
    const dir = path.join(out, pagePath(lang, id));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
  }
}

// Root: pick the visitor's language, with plain links when scripts are off.
const rootTpl = fs.readFileSync(path.join(src, 'root.html'), 'utf8');
const rootCtx = { lang: 'en', links, config, site: { url: siteUrl, base } };
fs.writeFileSync(path.join(out, 'index.html'), render(rootTpl, rootCtx, 'root'));
fs.writeFileSync(path.join(out, '404.html'), render(fs.readFileSync(path.join(src, '404.html'), 'utf8'), rootCtx, '404'));

const sitemap = ids.flatMap(id => LANGS.map(lang => `  <url>
    <loc>${absUrl(lang, id)}</loc>
${LANGS.map(l => `    <xhtml:link rel="alternate" hreflang="${l}" href="${absUrl(l, id)}"/>`).join('\n')}
  </url>`)).join('\n');
fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemap}
</urlset>
`);
fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`);
if (config.customDomain) fs.writeFileSync(path.join(out, 'CNAME'), config.customDomain + '\n');
fs.writeFileSync(path.join(out, '.nojekyll'), '');

console.log(`Built ${ids.length * LANGS.length} pages into dist/ for ${siteUrl}`);
