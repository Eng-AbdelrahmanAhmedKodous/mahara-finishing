import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { UPLOADS, config } from './config.js';
import { all, get, run, tx } from './db.js';
import { InputError, LEVELS } from './estimate.js';
import { STATUSES } from './requests.js';
import { HttpError, rateLimit, readJson } from './http.js';
import { login, logout } from './auth.js';
import { engineName } from '../ai/assistant.js';

const str = (v, min, max, label) => { const s = String(v ?? '').trim(); if (s.length < min || s.length > max) throw new InputError(`راجع خانة ${label}.`); return s; };
const num = (v, min, max, label) => { const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) throw new InputError(`راجع رقم ${label}.`); return n; };
const changed = (r) => { if (!r.changes) throw new HttpError(404, 'العنصر ده مش موجود.'); return { ok: true }; };

function saveImage(dataUrl) {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) throw new InputError('الصورة لازم تكون JPG أو PNG أو WebP.');
  const buf = Buffer.from(m[2], 'base64');
  const ok = { png: buf.subarray(0, 4).toString('hex') === '89504e47', jpeg: buf.subarray(0, 3).toString('hex') === 'ffd8ff', webp: buf.subarray(8, 12).toString() === 'WEBP' }[m[1]];
  if (!ok) throw new InputError('الملف ده مش صورة سليمة.');
  const name = `${randomUUID()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  writeFileSync(path.join(UPLOADS, name), buf);
  return `/uploads/${name}`;
}
const projectFields = (b) => {
  if (!Object.hasOwn(LEVELS, b.level)) throw new InputError('اختار المستوى.');
  const r = b.room || {};
  const room = {
    type: ['living', 'bedroom', 'kitchen', 'bath'].includes(r.type) ? r.type : 'living',
    floor: ['wood', 'tile', 'herring'].includes(r.floor) ? r.floor : 'wood',
    wall: /^#[0-9a-f]{6}$/i.test(r.wall) ? r.wall : '#2743A6', trim: '#F5F7F4',
  };
  return [str(b.title, 2, 80, 'العنوان'), str(b.place, 2, 80, 'المكان'), num(b.size, 10, 2000, 'المساحة'), b.level, num(b.days, 1, 1000, 'المدة'), str(b.summary, 5, 600, 'الوصف'), JSON.stringify(room)];
};
const faqFields = (b) => [str(b.question, 3, 200, 'السؤال'), str(b.answer, 3, 1500, 'الإجابة'), str(b.keywords, 0, 300, 'الكلمات'), b.show ? 1 : 0];

export const loginApi = {
  'POST /api/admin/login': async (req) => {
    rateLimit(req, 'login', 8, 9e5);
    const b = await readJson(req);
    return { __headers: { 'Set-Cookie': login(b.user, b.password) }, ok: true };
  },
};
// كل المسارات دي بتعدي على requireAdmin في server.js
export const adminApi = {
  'POST /api/admin/logout': (req) => ({ __headers: { 'Set-Cookie': logout(req) }, ok: true }),
  'GET /api/admin/overview': () => ({
    engine: engineName(), model: config.ai.key ? config.ai.model : null, statuses: STATUSES,
    byStatus: Object.fromEntries(all('SELECT status, count(*) n FROM requests GROUP BY status').map((r) => [r.status, r.n])),
    chats: get("SELECT count(DISTINCT conversation_id) n FROM messages WHERE created_at > datetime('now','-7 days')").n,
    fromChat: get("SELECT count(*) n FROM requests WHERE source='assistant'").n,
    total: get('SELECT count(*) n FROM requests').n,
  }),
  'GET /api/admin/requests': () => all('SELECT * FROM requests ORDER BY id DESC LIMIT 500').map((r) => ({ ...r, estimate: r.estimate && JSON.parse(r.estimate) })),
  'PUT /api/admin/requests/:id': async (req, id) => {
    const b = await readJson(req);
    if (!Object.hasOwn(STATUSES, b.status)) throw new InputError('اختار حالة من القايمة.');
    const old = get('SELECT status FROM requests WHERE id=?', id);
    if (!old) throw new HttpError(404, 'الطلب ده مش موجود.');
    tx(() => {
      run('UPDATE requests SET status=?, admin_note=? WHERE id=?', b.status, str(b.note, 0, 1000, 'الملاحظة'), id);
      if (old.status !== b.status) run('INSERT INTO request_events (request_id,status) VALUES (?,?)', id, b.status);
    });
    return { ok: true };
  },
  'DELETE /api/admin/requests/:id': (req, id) => changed(run('DELETE FROM requests WHERE id=?', id)),
  'GET /api/admin/prices': () => all('SELECT * FROM price_items ORDER BY position'),
  'PUT /api/admin/prices': async (req) => {
    const b = await readJson(req);
    if (!Array.isArray(b.items)) throw new InputError('مفيش أسعار مبعوتة.');
    tx(() => b.items.forEach((i) => changed(run('UPDATE price_items SET economy=?, lux=?, super=? WHERE key=?',
      ...['economy', 'lux', 'super'].map((l) => num(i[l], 0, 1e7, LEVELS[l])), String(i.key)))));
    return { ok: true };
  },
  'POST /api/admin/projects': async (req) => {
    const b = await readJson(req, 6 * 1024 * 1024);
    const f = projectFields(b);
    run('INSERT INTO projects (title,place,size,level,days,summary,room,image) VALUES (?,?,?,?,?,?,?,?)', ...f, b.image ? saveImage(b.image) : null);
    return { ok: true };
  },
  'DELETE /api/admin/projects/:id': (req, id) => changed(run('DELETE FROM projects WHERE id=?', id)),
  'GET /api/admin/faqs': () => all('SELECT * FROM faqs ORDER BY id'),
  'POST /api/admin/faqs': async (req) => { run('INSERT INTO faqs (question,answer,keywords,show) VALUES (?,?,?,?)', ...faqFields(await readJson(req))); return { ok: true }; },
  'PUT /api/admin/faqs/:id': async (req, id) => changed(run('UPDATE faqs SET question=?,answer=?,keywords=?,show=? WHERE id=?', ...faqFields(await readJson(req)), id)),
  'DELETE /api/admin/faqs/:id': (req, id) => changed(run('DELETE FROM faqs WHERE id=?', id)),
  'GET /api/admin/chats': () => all(`SELECT c.id, c.created_at, count(m.id) n, (SELECT text FROM messages WHERE conversation_id=c.id AND role='user' ORDER BY id LIMIT 1) first
    FROM conversations c JOIN messages m ON m.conversation_id=c.id GROUP BY c.id ORDER BY max(m.id) DESC LIMIT 100`),
  'GET /api/admin/chats/:id': (req, id) => all('SELECT role,text,engine,created_at FROM messages WHERE conversation_id=? ORDER BY id', id),
};
