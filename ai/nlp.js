// فهم العامية المصرية: تنضيف النص، أرقام بالكلام، واستخراج بيانات الشقة والحجز
import { cairoToday } from '../backend/requests.js';

export function normalize(s) {
  return String(s).toLowerCase()
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s+/.:-]/gu, ' ').replace(/\s+/g, ' ').trim();
}

const UNITS = { واحد: 1, واحده: 1, اتنين: 2, اثنين: 2, تلاته: 3, تلات: 3, تلت: 3, ثلاث: 3, ثلاثه: 3, اربع: 4, اربعه: 4, خمس: 5, خمسه: 5, ست: 6, سته: 6, سبع: 7, سبعه: 7, تمن: 8, تمانيه: 8, تسع: 9, تسعه: 9, عشر: 10, عشره: 10 };
const TENS = { عشرين: 20, تلاتين: 30, ثلاثين: 30, اربعين: 40, خمسين: 50, ستين: 60, سبعين: 70, تمانين: 80, ثمانين: 80, تسعين: 90 };
const HUNDREDS = { ميه: 100, مايه: 100, ميت: 100, متين: 200, ميتين: 200, تلتميه: 300, ربعميه: 400, خمسميه: 500, ستميه: 600, سبعميه: 700, تمنميه: 800, تسعميه: 900 };
const NUM = { ...UNITS, ...TENS, ...HUNDREDS };
const numOf = (w) => (Object.hasOwn(NUM, w) ? NUM[w] : 0);

// "ميه وعشرين متر" ← "120 متر"
export function wordsToNumbers(s) {
  const out = []; const w = s.split(' ');
  for (let i = 0; i < w.length; i++) {
    let n = numOf(w[i]);
    if (!n) { out.push(w[i]); continue; }
    let j = i + 1;
    while (j < w.length && w[j].startsWith('و') && w[j].length > 2) {
      const next = numOf(w[j].slice(1));
      if (!next || next >= 100) break;
      n += next; j++;
    }
    out.push(String(n)); i = j - 1;
  }
  return out.join(' ');
}

const DAYS = [['الاحد', 'الحد'], ['الاتنين', 'الاثنين'], ['التلات', 'الثلاثاء'], ['الاربع', 'الاربعاء'], ['الخميس'], ['الجمعه'], ['السبت']];
const addDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
function findDate(t) {
  const today = cairoToday();
  let m = /\b(\d{4}-\d{2}-\d{2})\b/.exec(t);
  if (m) return m[1];
  m = /(?:^|\s)(\d{1,2})\/(\d{1,2})(?:\s|$)/.exec(t);
  if (m && +m[1] >= 1 && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12) {
    const tail = `-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, y = +today.slice(0, 4);
    return `${y}${tail}` > today ? `${y}${tail}` : `${y + 1}${tail}`;
  }
  if (/بعد\s*بكر/.test(t)) return addDays(today, 2);
  if (/بكر[هاه]/.test(t)) return addDays(today, 1);
  const words = t.split(' ').map((w) => w.replace(/^[وب](?=ال)/, ''));
  const d = DAYS.findIndex((names) => names.some((n) => words.includes(n)));
  if (d < 0) return null;
  const now = new Date(`${today}T12:00:00Z`).getUTCDay();
  return addDays(today, (d - now + 7) % 7 || 7);
}

export function extract(raw, areas = []) {
  const text = normalize(raw), t = wordsToNumbers(text), e = {};
  let m;
  if ((m = /(?:^|\s)((?:\+?20|0020)?0?1[0125][\d -]{8,12})(?=\s|$)/.exec(t))) {
    const d = m[1].replace(/\D/g, '').replace(/^(0020|20)/, '').replace(/^(?=1)/, '0');
    if (/^01[0125]\d{8}$/.test(d)) e.phone = d;
  }
  if ((m = /\bmh-?([a-z0-9]{6})\b/.exec(t))) e.code = `MH-${m[1].toUpperCase()}`;
  const rest = e.phone ? t.replace(m?.[0] ?? '', ' ').replace(/[\d+][\d -]{9,}/, ' ') : t;

  if ((m = /(\d{2,4})\s*(?:متر|مترا|م2|م|m2|m)(?=\s|$|\.)/.exec(rest)) || (m = /مساح\S*\s+(?:\S+\s+)?(\d{2,4})/.exec(rest))) e.size = +m[1];
  if ((m = /(\d{1,2})\s*(?:اوض|غرف|نوم)/.exec(rest))) e.rooms = +m[1];
  else if (/(اوضتين|غرفتين)/.test(rest)) e.rooms = 2;
  else if (/(اوضه|غرفه) (1|واحده)/.test(rest)) e.rooms = 1;
  if ((m = /(\d)\s*حمام/.exec(rest))) e.baths = +m[1];
  else if (/حمامين/.test(rest)) e.baths = 2;
  else if (/حمام (1|واحد)/.test(rest) || (e.rooms && /(^|\s)و?حمام(\s|$)/.test(rest))) e.baths = 1;

  if (/نص\s*تشطيب|نصف\s*تشطيب|متمحر|ممحر|علي المحار/.test(t)) e.state = 'half';
  else if (/طوب|عالطوب|علي العضم|علي العظم/.test(t)) e.state = 'brick';
  else if (/تجديد|اجدد|نجدد|ارمم|ترميم|قديمه|اعاده تشطيب/.test(t)) e.state = 'renovate';
  if (/سوبر|فاخر|الترا|هاي لوكس/.test(t)) e.level = 'super';
  else if (/لوكس/.test(t)) e.level = 'lux';
  else if (/اقتصادي|ارخص (مستوي|حاجه)|علي قد/.test(t)) e.level = 'economy';

  e.extras = [['ac', /تكييف|تكيف/], ['kitchen_units', /مطبخ كامل|دواليب|مطبخ خشب/], ['smart', /سمارت/]].filter(([, r]) => r.test(t)).map(([k]) => k);

  if (/مليون ونص/.test(text)) e.budget = 1.5e6;
  else if (/نص مليون/.test(text)) e.budget = 5e5;
  else if ((m = /(\d+(?:\.\d+)?)\s*مليون/.exec(rest))) e.budget = +m[1] * 1e6;
  else if ((m = /(\d{2,4})\s*(?:الف|ك|k)(?=\s|$)/.exec(rest))) e.budget = +m[1] * 1e3;
  else if (/(^|\s)مليون/.test(text)) e.budget = 1e6;
  else if ((m = /(?:^|\s)(\d{6,7})(?:\s|$)/.exec(rest))) e.budget = +m[1];

  const date = findDate(text); if (date) e.date = date;
  if (/الصبح|صباح/.test(t)) e.slot = 0;
  else if (/الضهر|الظهر|العصر/.test(t)) e.slot = 1;
  else if (/بليل|بالليل|المغرب|العشا|المسا|مساء/.test(t)) e.slot = 2;
  if ((m = /(?:اسمي|انا اسمي)\s+(\p{L}+(?:\s+\p{L}+){0,2})/u.exec(text))) e.name = raw.trim().split(/\s+/).slice(raw.trim().split(/\s+/).findIndex((w) => normalize(w) === 'اسمي') + 1).slice(0, m[1].split(' ').length).join(' ').replace(/[،,.]+$/, '');
  const area = areas.find((a) => t.includes(normalize(a))); if (area) e.area = area;
  const bare = /^\s*(\d{1,4})\s*$/.exec(t); if (bare) e.bare = +bare[1];
  return { text, t, ...e };
}

export const isYes = (s) => /^(اه|ايوه|ايوا|اي|نعم|تمام|اكد|اكيد|ماشي|اوك|اوكي|ok|yes|موافق|صح|مظبوط|تمام اكد)( .{0,15})?$/.test(normalize(s));
export const isNo = (s) => /^(لا|لاء|لأ|مش|الغي|الغاء|كنسل|سيبك|بلاش|غلط)(\s|$)/.test(normalize(s));
