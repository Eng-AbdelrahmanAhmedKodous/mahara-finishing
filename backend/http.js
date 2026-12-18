import { createReadStream, statSync } from 'node:fs';
import path from 'node:path';

export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

const SECURITY = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
};
export function sendJson(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY, ...headers });
  res.end(JSON.stringify(data));
}
export async function readJson(req, limit = 64 * 1024) {
  if (!(req.headers['content-type'] || '').startsWith('application/json')) throw new HttpError(415, 'البيانات لازم تكون JSON.');
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw new HttpError(413, 'الملف أكبر من المسموح.'); chunks.push(c); }
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (v === null || typeof v !== 'object' || Array.isArray(v)) throw 0;
    return v;
  } catch { throw new HttpError(400, 'البيانات المبعوتة مش مقروءة.'); }
}
// منع الطلبات الجاية من مواقع تانية (CSRF)
export function sameOrigin(req) {
  const o = req.headers.origin;
  if (!o) return;
  let host; try { host = new URL(o).host; } catch { /* origin: null */ }
  if (host !== req.headers.host) throw new HttpError(403, 'الطلب جاي من موقع تاني.');
}
const hits = new Map();
// ورا بروكسي الاستضافة: TRUST_PROXY=1 بياخد آخر عنوان ضافه البروكسي، فالعميل مايقدرش يزوره
const clientIp = (req) => (process.env.TRUST_PROXY === '1' && String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim()) || req.socket.remoteAddress;
export function rateLimit(req, name, max, windowMs) {
  const key = `${name}:${clientIp(req)}`, now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (list.length >= max) throw new HttpError(429, 'طلبات كتير ورا بعض. استنى شوية وجرب تاني.');
  list.push(now); hits.set(key, list);
}
setInterval(() => { const n = Date.now(); for (const [k, l] of hits) if (n - l.at(-1) > 36e5) hits.delete(k); }, 6e5).unref();

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
export function sendFile(res, base, rel, status = 200) {
  const file = path.resolve(base, '.' + path.posix.normalize('/' + rel));
  if (!file.startsWith(base + path.sep) || !TYPES[path.extname(file)]) return false;
  let st; try { st = statSync(file); } catch { return false; }
  if (!st.isFile()) return false;
  res.writeHead(status, { 'Content-Type': TYPES[path.extname(file)], 'Content-Length': st.size, 'Cache-Control': file.endsWith('.woff2') ? 'max-age=31536000' : 'no-cache', ...SECURITY });
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
  return true;
}
