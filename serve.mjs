// Local preview of dist/ at the same path the live site uses: `node build.mjs && node serve.mjs`.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');
const config = JSON.parse(fs.readFileSync(path.join(root, 'src', 'config.json'), 'utf8'));
const siteUrl = config.customDomain ? `https://${config.customDomain}` : config.siteUrl;
const base = new URL(siteUrl).pathname.replace(/\/$/, '');
const port = Number(process.env.PORT) || 8080;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (base && p === '/') { res.writeHead(302, { Location: base + '/' }); return res.end(); }
  if (base && p.startsWith(base)) p = p.slice(base.length) || '/';
  let file = path.join(dist, path.normalize(p));
  if (!file.startsWith(dist)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  const found = fs.existsSync(file);
  if (!found) file = path.join(dist, '404.html');
  res.writeHead(found ? 200 : 404, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Preview: http://localhost:${port}${base}/`));
