import { randomInt } from 'node:crypto';
import { all, get, run, tx } from './db.js';
import { estimate, InputError } from './estimate.js';

export const STATUSES = {
  new: 'استلمنا طلبك', contacted: 'اتواصلنا معاك', scheduled: 'ميعاد المعاينة اتأكد', quoted: 'المقايسة اتبعتت',
  in_progress: 'الشغل شغال في الشقة', done: 'اتسلمت', cancelled: 'اتلغى',
};
export const SLOTS = ['10 ص – 1 م', '1 م – 4 م', '4 م – 8 م'];

const digits = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\d+]/g, '');
export function cleanPhone(v) {
  const p = digits(v).replace(/^(\+?20|0020)(?=1)/, '0');
  if (!/^01[0125]\d{8}$/.test(p)) throw new InputError('اكتب رقم موبايل مصري صحيح، 11 رقم ويبدأ بـ 01.');
  return p;
}
export const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
export function cleanDate(v) {
  if (!v) return null;
  const d = new Date(`${v}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(+d) || d.toISOString().slice(0, 10) !== v) throw new InputError('التاريخ مش صحيح.');
  if (v <= cairoToday()) throw new InputError('اختار يوم من بكرة وطالع.');
  if (+d > Date.now() + 90 * 864e5) throw new InputError('اختار يوم خلال 3 شهور.');
  if (d.getUTCDay() === 5) throw new InputError('الجمعة إجازة، اختار يوم تاني.');
  return v;
}
const text = (v, min, max, label) => {
  const s = String(v ?? '').trim();
  if (s.length < min) throw new InputError(`اكتب ${label}.`);
  if (s.length > max) throw new InputError(`${label} أطول من ${max} حرف.`);
  return s;
};

export function validateRequest(b) {
  return {
    name: text(b.name, 2, 80, 'الاسم'), phone: cleanPhone(b.phone), area: text(b.area, 2, 120, 'المنطقة'),
    visitDate: cleanDate(b.visitDate), visitSlot: SLOTS.includes(b.visitSlot) ? b.visitSlot : null,
    message: text(b.message, 0, 1000, 'الملاحظات'),
    // السعر بيتحسب هنا من جديد، مش بناخده من المتصفح
    estimate: b.unit ? estimate(b.unit) : null,
  };
}

export function createRequest(body, source) {
  const r = validateRequest(body);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return tx(() => {
    let code;
    do code = 'MH-' + Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
    while (get('SELECT 1 FROM requests WHERE code=?', code));
    const { lastInsertRowid: id } = run(
      'INSERT INTO requests (code,name,phone,area,visit_date,visit_slot,message,estimate,source) VALUES (?,?,?,?,?,?,?,?,?)',
      code, r.name, r.phone, r.area, r.visitDate, r.visitSlot, r.message, r.estimate && JSON.stringify(r.estimate), source);
    run("INSERT INTO request_events (request_id,status) VALUES (?,'new')", id);
    return { code, name: r.name, area: r.area, visitDate: r.visitDate, visitSlot: r.visitSlot };
  });
}

export function trackRequest(code, phone) {
  const row = get('SELECT * FROM requests WHERE code=? AND phone=?', String(code ?? '').trim().toUpperCase(), cleanPhone(phone));
  if (!row) return null;
  return {
    code: row.code, name: row.name, area: row.area, visitDate: row.visit_date, visitSlot: row.visit_slot,
    status: row.status, statusName: STATUSES[row.status],
    events: all('SELECT status, created_at AS at FROM request_events WHERE request_id=? ORDER BY id', row.id)
      .map((e) => ({ ...e, name: STATUSES[e.status] })),
  };
}
