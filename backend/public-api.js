import { randomUUID } from 'node:crypto';
import { company } from './config.js';
import { all, get, run } from './db.js';
import { estimate, LEVELS, STATES } from './estimate.js';
import { createRequest, trackRequest, SLOTS } from './requests.js';
import { HttpError, rateLimit, readJson } from './http.js';
import { chat, confirmVisit, engineName } from '../ai/assistant.js';

const project = (p) => ({ ...p, room: JSON.parse(p.room), levelName: LEVELS[p.level] });

export const publicApi = {
  'GET /api/site': () => ({
    company, slots: SLOTS, levels: LEVELS, states: STATES, engine: engineName(),
    extras: all('SELECT key,name FROM price_items WHERE optional=1 ORDER BY position'),
    faqs: all('SELECT question,answer FROM faqs WHERE show=1 ORDER BY id'),
  }),
  'GET /api/projects': () => all('SELECT * FROM projects ORDER BY id DESC').map(project),
  'POST /api/estimate': async (req) => estimate(await readJson(req)),
  'POST /api/requests': async (req) => {
    const body = await readJson(req);
    rateLimit(req, 'request', 10, 36e5);
    return createRequest(body, 'website');
  },
  'POST /api/track': async (req) => {
    rateLimit(req, 'track', 20, 6e5);
    const b = await readJson(req);
    const r = trackRequest(b.code, b.phone);
    if (!r) throw new HttpError(404, 'مفيش طلب بالكود والرقم دول. راجع الكود اللي وصلك بعد الحجز.');
    return r;
  },
  'POST /api/chat': async (req) => {
    rateLimit(req, 'chat', 40, 6e5);
    const b = await readJson(req);
    const message = String(b.message ?? '').trim();
    if (!message || message.length > 1500) throw new HttpError(400, 'اكتب رسالة لحد 1500 حرف.');
    let id = String(b.conversationId ?? '');
    if (!get('SELECT 1 FROM conversations WHERE id=?', id)) { id = randomUUID(); run('INSERT INTO conversations (id) VALUES (?)', id); }
    return { conversationId: id, ...(await chat(id, message)) };
  },
  'POST /api/chat/confirm': async (req) => {
    rateLimit(req, 'request', 10, 36e5);
    const b = await readJson(req);
    const r = confirmVisit(String(b.conversationId ?? ''));
    if (!r) throw new HttpError(409, 'مفيش حجز مستني تأكيد.');
    return r;
  },
};
