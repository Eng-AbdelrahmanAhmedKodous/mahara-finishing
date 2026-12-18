// npm test : بيشغل السيرفر على قاعدة بيانات مؤقتة ويختبر المسارات الأساسية
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'mahara-'));
process.env.ADMIN_PASSWORD = 'test-only'; process.env.PORT = '34517';
process.env.AI_API_KEY = '';
const { server } = await import('../backend/server.js');
const { db } = await import('../backend/db.js');
if (!server.listening) await new Promise((r) => server.once('listening', r));
after(() => { server.closeAllConnections(); server.close(); db.close(); });
const base = 'http://127.0.0.1:34517';
let cookie = '';
const call = async (p, body, method, headers = {}) => { const r = await fetch(`${base}/api${p}`, { method: method || (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', cookie, ...headers }, body: body && JSON.stringify(body) }); return { status: r.status, r, d: await r.json() }; };
const nextDay = (dow) => { const d = new Date(); do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() !== dow || d - Date.now() < 864e5 * 2); return d.toISOString().slice(0, 10); };
const visit = { name: 'تجربة', phone: '٠١٠١٢٣٤٥٦٧٨', area: 'بنها', visitDate: nextDay(0), visitSlot: '1 م – 4 م' };

test('الصفحات والحماية من الخروج بره الفولدر', async () => {
  for (const p of ['/', '/calculator', '/projects', '/track', '/admin', '/js/room.js']) assert.equal((await fetch(base + p)).status, 200, p);
  for (const p of ['/..%2f.env', '/%2e%2e/.env', '/.env', '/backend/db.js', '/nope']) assert.equal((await fetch(base + p)).status, 404, p);
});
test('الحاسبة', async () => {
  const a = (await call('/estimate', { size: 120, state: 'brick', level: 'lux' })).d;
  assert.equal(a.total, a.items.reduce((s, i) => s + i.total, 0) + a.supervision);
  const h = (await call('/estimate', { size: 120, state: 'half', level: 'lux' })).d;
  assert.ok(h.total < a.total && !h.items.some((i) => i.key === 'plaster'));
  assert.equal((await call('/estimate', { size: 5 })).status, 400);
  assert.equal((await call('/estimate', { size: 100, level: 'constructor' })).status, 400);
});
let code;
test('الحجز والمتابعة', async () => {
  const b = await call('/requests', { ...visit, unit: { size: 120, state: 'brick', level: 'lux' } });
  assert.equal(b.status, 200); code = b.d.code;
  assert.equal((await call('/track', { code, phone: '01012345678' })).d.status, 'new');
  assert.equal((await call('/track', { code, phone: '01099999999' })).status, 404);
  assert.equal((await call('/requests', { ...visit, phone: '123' })).status, 400);
  assert.equal((await call('/requests', { ...visit, visitDate: nextDay(5) })).status, 400);
});
test('المساعد بيفهم ويحسب ويحجز', async () => {
  let id; const say = async (message) => { const r = (await call('/chat', { message, conversationId: id })).d; id = r.conversationId; return r; };
  assert.equal((await say('شقة مية وعشرين متر على الطوب لوكس بكام؟')).cards[0].data.unit.size, 120);
  assert.equal((await say('طب لو سوبر لوكس؟')).cards[0].data.unit.level, 'super');
  assert.match((await say('فيه ضمان؟')).text, /ضمان/);
  await say('احجز معاينة'); await say('محمد علي'); await say('01012345678'); await say('بنها');
  assert.equal((await say('السبت العصر')).cards[0].type, 'visit');
  const r = (await call('/chat/confirm', { conversationId: id })).d;
  assert.equal(r.cards[0].type, 'booked');
  assert.equal((await call('/chat/confirm', { conversationId: id })).status, 409);
});
test('لوحة التحكم مقفولة وبتشتغل بعد الدخول', async () => {
  assert.equal((await call('/admin/requests')).status, 401);
  assert.equal((await call('/admin/login', { user: 'admin', password: 'x' })).status, 401);
  cookie = (await call('/admin/login', { user: 'admin', password: 'test-only' })).r.headers.get('set-cookie').split(';')[0];
  const list = (await call('/admin/requests')).d;
  assert.equal(list.length, 2);
  const row = list.find((r) => r.code === code);
  assert.equal((await call(`/admin/requests/${row.id}`, { status: 'scheduled', note: '' }, 'PUT')).status, 200);
  assert.equal((await call('/track', { code, phone: '01012345678' })).d.events.length, 2);
  assert.equal((await call(`/admin/requests/${row.id}`, { status: 'done' }, 'PUT', { Origin: 'http://evil.test' })).status, 403);
  const before = (await call('/estimate', { size: 100 })).d.total;
  const p = (await call('/admin/prices')).d.find((x) => x.key === 'paint');
  await call('/admin/prices', { items: [{ ...p, lux: p.lux + 100 }] }, 'PUT');
  assert.equal((await call('/estimate', { size: 100 })).d.total, before + 11000);
  assert.equal((await call('/admin/projects', { title: 'ت ج', place: 'بنها', size: 90, days: 30, level: 'lux', summary: 'وصف تجربة', image: 'data:image/png;base64,PHN2Zz4=' })).status, 400);
});
