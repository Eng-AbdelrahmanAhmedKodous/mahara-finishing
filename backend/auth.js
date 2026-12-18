import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { config, production } from './config.js';
import { get, run } from './db.js';
import { HttpError } from './http.js';

const HOURS = 12;
const hash = (t) => createHash('sha256').update(t).digest('hex');
const salt = randomBytes(16);
const derive = (s) => scryptSync(String(s), salt, 32);
const expected = derive(`${config.adminUser}\0${config.adminPassword}`);
const cookie = (v, age) => `mahara_session=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${production ? '; Secure' : ''}`;
const tokenOf = (req) => /(?:^|;\s*)mahara_session=([\w-]+)/.exec(req.headers.cookie || '')?.[1];

export function login(user, password) {
  if (!timingSafeEqual(derive(`${user}\0${password}`), expected)) throw new HttpError(401, 'اسم المستخدم أو الباسورد غلط.');
  const token = randomBytes(32).toString('base64url');
  run('DELETE FROM sessions WHERE expires_at < ?', Date.now());
  run('INSERT INTO sessions VALUES (?,?)', hash(token), Date.now() + HOURS * 36e5);
  return cookie(token, HOURS * 3600);
}
export function logout(req) { const t = tokenOf(req); if (t) run('DELETE FROM sessions WHERE token_hash=?', hash(t)); return cookie('', 0); }
export function requireAdmin(req) {
  const t = tokenOf(req);
  if (!t || !get('SELECT 1 FROM sessions WHERE token_hash=? AND expires_at>?', hash(t), Date.now())) throw new HttpError(401, 'سجّل دخول الأول.');
}
