import { all } from './db.js';

export const LEVELS = { economy: 'اقتصادي', lux: 'لوكس', super: 'سوبر لوكس' };
export const STATES = { brick: 'على الطوب', half: 'نص تشطيب', renovate: 'تجديد شقة قديمة' };
const SUPERVISION = 0.1; // إشراف هندسي

export class InputError extends Error {}

const int = (v, min, max, name) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new InputError(`${name} لازم تكون رقم من ${min} إلى ${max}.`);
  return n;
};

export function normalizeUnit(input = {}) {
  const size = int(input.size, 30, 1000, 'المساحة');
  const unit = {
    size,
    rooms: int(input.rooms ?? Math.max(1, Math.round(size / 42)), 1, 12, 'عدد الأوض'),
    baths: int(input.baths ?? (size >= 110 ? 2 : 1), 1, 8, 'عدد الحمامات'),
    state: input.state ?? 'brick',
    level: input.level ?? 'lux',
    extras: Array.isArray(input.extras) ? input.extras.map(String) : [],
  };
  if (!Object.hasOwn(STATES, unit.state)) throw new InputError('اختار حالة الشقة من القايمة.');
  if (!Object.hasOwn(LEVELS, unit.level)) throw new InputError('اختار مستوى التشطيب من القايمة.');
  return unit;
}

export function estimate(input) {
  const u = normalizeUnit(input);
  const qty = {
    m2: u.size, bath: u.baths, door: u.rooms + u.baths + 1, window: u.rooms + 2, ac: u.rooms + 1, flat: 1,
  };
  const items = all('SELECT * FROM price_items ORDER BY position')
    .filter((p) => p.states.split(',').includes(u.state) && (!p.optional || u.extras.includes(p.key)))
    .map((p) => ({ key: p.key, name: p.name, unit: p.unit, qty: qty[p.unit], price: p[u.level], total: qty[p.unit] * p[u.level], optional: !!p.optional }));
  const works = items.reduce((s, i) => s + i.total, 0);
  const supervision = Math.round(works * SUPERVISION);
  const total = works + supervision;
  const round = (n) => Math.round(n / 5000) * 5000;
  const days = Math.round((u.state === 'brick' ? 40 : u.state === 'half' ? 28 : 30)
    + u.size * { economy: 0.25, lux: 0.35, super: 0.5 }[u.level] + (u.baths - 1) * 4);
  return {
    unit: u, levelName: LEVELS[u.level], stateName: STATES[u.state],
    items, supervision, total, low: round(total * 0.92), high: round(total * 1.12),
    perMeter: Math.round(total / u.size), days,
  };
}
