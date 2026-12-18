import http from 'node:http';
import { config, production, FRONTEND, UPLOADS } from './config.js';
import { publicApi } from './public-api.js';
import { adminApi, loginApi } from './admin-api.js';
import { requireAdmin } from './auth.js';
import { InputError } from './estimate.js';
import { HttpError, sameOrigin, sendFile, sendJson } from './http.js';
import { engineName } from '../ai/assistant.js';

const PAGES = { '/': 'index.html', '/calculator': 'calculator.html', '/projects': 'projects.html', '/track': 'track.html', '/admin': 'admin.html' };

async function handleApi(req, res, pathname) {
  const exact = `${req.method} ${pathname}`;
  let handler = publicApi[exact] || loginApi[exact], id;
  if (!handler && pathname.startsWith('/api/admin/')) {
    requireAdmin(req);
    handler = adminApi[exact];
    const m = /^(.+)\/([\w-]+)$/.exec(pathname);
    if (!handler && m) { handler = adminApi[`${req.method} ${m[1]}/:id`]; id = m[2]; }
  }
  if (!handler) throw new HttpError(404, 'المسار ده مش موجود.');
  if (req.method !== 'GET') sameOrigin(req);
  const result = await handler(req, id);
  const headers = result?.__headers;
  if (headers) delete result.__headers;
  sendJson(res, 200, result, headers);
}

export const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname);
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'الطريقة دي مش مسموحة.');
    if (pathname.startsWith('/uploads/') && sendFile(res, UPLOADS, pathname.slice(9))) return;
    if (sendFile(res, FRONTEND, PAGES[pathname] || decodeURIComponent(pathname))) return;
    if (!sendFile(res, FRONTEND, '404.html', 404)) sendJson(res, 404, { error: 'الصفحة مش موجودة.' });
  } catch (e) {
    if (res.headersSent) return res.destroy();
    if (e instanceof InputError) return sendJson(res, 400, { error: e.message });
    if (e instanceof HttpError) return sendJson(res, e.status, { error: e.message });
    if (e instanceof URIError) return sendJson(res, 400, { error: 'العنوان مش صحيح.' });
    console.error(e);
    sendJson(res, 500, { error: 'حصلت مشكلة في السيرفر. جرب تاني.' });
  }
});
server.on('error', (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.error(`\n  البورت ${config.port} مشغول. اقفل البرنامج اللي مستخدمه أو غيّر PORT في ملف .env\n`);
  process.exit(1);
});
// على جهازك: محلي بس. على الاستضافة (NODE_ENV=production): مفتوح للبروكسي بتاعها
server.listen(config.port, process.env.HOST || (production ? '0.0.0.0' : '127.0.0.1'), () => {
  const { port } = server.address();
  console.log(`\n  Mahara is running:  http://localhost:${port}\n  Admin panel:        http://localhost:${port}/admin   (password in .env)\n  AI engine:          ${engineName()}\n`);
});
