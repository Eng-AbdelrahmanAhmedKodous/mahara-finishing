// المحرك المحلي: بيشتغل من غير إنترنت. بيفهم القصد، يفتكر بيانات الشقة، يسأل عن الناقص، وينفذ بالأدوات.
import { company } from '../backend/config.js';
import { LEVELS, STATES } from '../backend/estimate.js';
import { cleanDate, SLOTS } from '../backend/requests.js';
import { extract, isNo } from './nlp.js';
import { search } from './knowledge.js';
import { runTool } from './tools.js';

const money = (n) => n.toLocaleString('en-US');
const START = ['احسبلي تكلفة شقتي', 'احجز معاينة', 'وريني شغلكم', 'إيه الفرق بين المستويات؟'];
const INTENTS = [
  ['track', /كود|اتابع|متابعه طلب|حاله الطلب|طلبي|mh-/],
  ['visit', /احجز|حجز|معاد|ميعاد|تعالو|تيجو|ابعتو(لي)? مهندس|عايز معاينه|عاوز معاينه/],
  ['compare', /قارن|مقارنه|الفرق في السعر|كل المستويات/],
  ['estimate', /تكلف|هتكلف|سعر|اسعار|بكام|بكم|كام جنيه|احسب|مقايسه|يكلفني|هيكلف|حسبه|كام المتر|عايز اشطب|عاوز اشطب|نشطب|اشطب/],
  ['projects', /شغلكم|اعمالكم|سابقه|(^| )(ال)?صور|مشاريع|مشروعات|نماذج/],
  ['contact', /رقمكم|تليفون|موبايلكم|واتس|عنوان|فينكم|انتو فين|مقركم|مكانكم|مواعيدكم|اكلم حد|خدمه العملاء|موظف|مناطق|بتشتغلو فين/],
  ['thanks', /شكرا|متشكر|تسلم|ميرسي|thanks/],
  ['hello', /^(السلام|سلام|اهلا|هاي|مرحبا|صباح|مساء|ازيك|الو|hi|hello|يا باشا)/],
  ['who', /انت مين|انت بوت|روبوت|ذكاء|بتعمل ايه|تقدر تعمل ايه|تساعدني ازاي/],
];
const reply = (text, chips = [], cards = []) => ({ text, chips, cards });

const ASK = {
  size: ['الشقة مساحتها كام متر؟', ['90 متر', '120 متر', '150 متر', '200 متر']],
  state: ['وحالتها إيه دلوقتي؟', ['على الطوب', 'نص تشطيب', 'تجديد شقة قديمة']],
  level: ['تحب أنهي مستوى؟', ['اقتصادي', 'لوكس', 'سوبر لوكس', 'قارن بينهم']],
  name: ['أكتب الحجز باسم مين؟', []],
  phone: ['ورقم موبايلك؟ المهندس هيكلمك عليه قبل ما ييجي.', []],
  area: ['الشقة في أنهي منطقة؟', company.areas.slice(0, 4)],
  date: [`أنهي يوم وساعة يناسبوك؟ (${company.hours})`, ['بكرة الصبح', 'السبت العصر', 'الاتنين بالليل']],
  code: ['اكتبلي كود الطلب، شكله MH-XXXXXX، ومعاه رقم الموبايل اللي حجزت بيه.', []],
  trackPhone: ['ورقم الموبايل اللي حجزت بيه؟', []],
};
const rooms = (n) => (n === 1 ? 'أوضة واحدة' : n === 2 ? 'أوضتين' : n <= 10 ? `${n} أوض` : `${n} أوضة`);
const baths = (n) => (n === 1 ? 'حمام واحد' : n === 2 ? 'حمامين' : `${n} حمامات`);
const ask = (s, key, lead = '', cards = []) => { s.pending = key; return reply(`${lead}${lead ? '\n' : ''}${ASK[key][0]}`, ASK[key][1], cards); };

function estimateStep(s, lead) {
  s.flow = 'estimate';
  const missing = ['size', 'state', 'level'].find((k) => !s.slots[k]);
  if (missing) return ask(s, missing, lead);
  const { result, card } = runTool('calculate_estimate', s.slots, s);
  if (result.error) { delete s.slots.size; return ask(s, 'size', result.error); }
  s.flow = s.pending = null; s.estimated = true;
  return reply(`شقة ${result.unit.size} متر ${result.stateName}، تشطيب ${result.levelName}: من ${money(result.low)} لـ ${money(result.high)} جنيه، وحوالي ${result.days} يوم شغل.\nحسبتها على ${rooms(result.unit.rooms)} و${baths(result.unit.baths)}. لو العدد مختلف قولّي وأعيد الحساب. السعر النهائي بيطلع بعد المعاينة.`,
    ['احجز معاينة', 'قارن بين المستويات', 'إزاي أوفّر؟'], [card]);
}
function compareStep(s) {
  s.flow = 'compare';
  const missing = ['size', 'state'].find((k) => !s.slots[k]);
  if (missing) return ask(s, missing, 'عشان أقارن بالأرقام محتاج أعرف:');
  const { result, card } = runTool('compare_levels', s.slots, s);
  if (result.error) { delete s.slots.size; return ask(s, 'size', result.error); }
  s.flow = s.pending = null; s.estimated = true;
  let text = `دي التلات مستويات لنفس الشقة (${s.slots.size} متر، ${STATES[s.slots.state]}):`;
  if (s.budget) {
    const fit = result.filter((r) => r.total <= s.budget).at(-1);
    text = fit
      ? `بميزانية ${money(s.budget)} جنيه، أعلى مستوى يناسبك هو ${fit.levelName}: متوسطه ${money(fit.total)} جنيه.`
      : `ميزانية ${money(s.budget)} جنيه أقل من متوسط الاقتصادي للشقة دي (${money(result[0].total)}). ممكن نقسم الشغل على مرحلتين ونبدأ بالتأسيس والحمامات.`;
    delete s.budget;
  }
  return reply(text, ['احسب الاقتصادي', 'احسب اللوكس', 'احجز معاينة'], [card]);
}
function visitStep(s, lead = '') {
  s.flow = 'visit';
  const missing = ['name', 'phone', 'area', 'date'].find((k) => !s.visit[k]);
  if (missing) return ask(s, missing, lead);
  const v = s.visit;
  const { result, card } = runTool('prepare_visit', { name: v.name, phone: v.phone, area: v.area, visitDate: v.date, visitSlot: SLOTS[v.slot ?? 0] }, s);
  if (result.error) { delete v.date; return ask(s, 'date', result.error); }
  s.flow = s.pending = null;
  return reply('راجع البيانات، ولو مظبوطة دوس تأكيد أو اكتب "أكد".', ['أكد', 'غيّر الميعاد', 'إلغاء'], [card]);
}
function trackStep(s) {
  s.flow = 'track';
  if (!s.track.code) return ask(s, 'code');
  if (!s.track.phone) return ask(s, 'trackPhone');
  const { result, card } = runTool('track_request', s.track, s);
  s.flow = s.pending = null; s.track = {};
  return result.error ? reply(`${result.error} راجع الكود وابعته تاني.`, ['أتابع طلبي', 'أكلم حد من الشركة'])
    : reply(`طلبك ${result.code} حالته: ${result.statusName}.`, START.slice(0, 2), [card]);
}
const steps = { estimate: estimateStep, compare: compareStep, visit: visitStep, track: trackStep };

export function localReply(message, s) {
  s.slots ??= {}; s.visit ??= {}; s.track ??= {};
  const e = extract(message, company.areas);
  const before = JSON.stringify(s.slots), pendingBefore = s.pending;
  let filled = false;

  // 1) خزّن أي بيانات اتقالت في الكلام
  for (const k of ['size', 'rooms', 'baths', 'state', 'level']) if (e[k]) { s.slots[k] = e[k]; if (s.pending === k) filled = true; }
  if (e.extras.length) s.slots.extras = [...new Set([...(s.slots.extras || []), ...e.extras])];
  if (e.budget && s.pending !== 'phone') s.budget = e.budget;
  if (s.pending === 'size' && e.bare) { s.slots.size = e.bare; filled = true; }
  if (s.flow === 'track' || e.code) { if (e.code) { s.track.code = e.code; filled = true; } if (e.phone) { s.track.phone = e.phone; filled = true; } }
  else for (const k of ['name', 'phone', 'area']) if (e[k]) { s.visit[k] = e[k]; if (s.pending === k) filled = true; }
  if (e.date && s.flow !== 'track') {
    try { s.visit.date = cleanDate(e.date); if (e.slot !== undefined) s.visit.slot = e.slot; if (s.pending === 'date') filled = true; }
    catch (err) { if (s.flow === 'visit') return ask(s, 'date', err.message); }
  }
  if (isNo(message) && (s.flow || s.pendingVisit)) { s.flow = s.pending = null; delete s.pendingVisit; return reply('تمام، لغيتها. تحب أساعدك في إيه تاني؟', START); }
  if (/غير (ال)?(معاد|ميعاد|يوم)/.test(e.text)) { delete s.pendingVisit; delete s.visit.date; delete s.visit.slot; return visitStep(s); }

  // 2) اعرف القصد
  const intent = INTENTS.find(([, r]) => r.test(e.text))?.[0];
  const hit = search(message, 1)[0];
  const question = /(ايه|ازاي|هل|فيه|ليه|كام|امتي|قد ايه|ولا|افضل|احسن|انسب)/.test(e.text) || message.includes('؟');

  // 3) الاسم والمنطقة كلام حر: خدهم لو الرد مش سؤال
  if (!filled && (s.pending === 'name' || s.pending === 'area') && !question && !intent) {
    const v = message.trim().replace(/^(اسمي|أنا|انا|في|فى)\s+/, '');
    if (v.length >= 2 && v.length <= 80 && /\p{L}{2}/u.test(v)) { s.visit[s.pending] = v; filled = true; }
  }
  if (filled && s.flow && !(intent === 'compare' && s.flow === 'estimate')) return steps[s.flow](s);

  // 4) سؤال عن معلومة: جاوب وارجع كمل من مكان ما وقفنا
  const strong = hit && hit.score > 2.2;
  const followUp = s.estimated && !s.flow && JSON.stringify(s.slots) !== before && !/فرق|يعني ايه/.test(e.text);
  if (followUp && !intent) return estimateStep(s);
  if (strong && question && !e.size && !['compare', 'track', 'projects', 'contact'].includes(intent) && !/سعر|بكام|تكلف|احسب/.test(e.text)) {
    if (s.flow && pendingBefore) return ask(s, pendingBefore, `${hit.answer}\n`);
    return reply(hit.answer, ['احسبلي تكلفة شقتي', 'احجز معاينة']);
  }

  switch (intent) {
    case 'track': return trackStep(s);
    case 'visit': return visitStep(s, 'المعاينة الأولى مجانية.');
    case 'compare': return compareStep(s);
    case 'estimate': return s.budget && !e.level ? compareStep(s) : estimateStep(s);
    case 'projects': {
      const { result, card } = runTool('show_projects', { level: e.level }, s);
      return result.length ? reply('دي نماذج من الأعمال. باقي الأعمال في صفحة "أعمالنا".', ['احسبلي تكلفة شقتي', 'احجز معاينة'], [card]) : reply('لسه مفيش أعمال منشورة.', START);
    }
    case 'contact': return reply(`كلمنا على ${company.phone} أو ابعت واتساب.\nالعنوان: ${company.address}. المواعيد: ${company.hours}.\nبنشتغل في: ${company.areas.join('، ')}.`, ['احجز معاينة']);
  }
  if (s.budget && (e.budget || s.slots.size)) return compareStep(s);
  // بيانات الشقة اتغيرت بعد حساب سابق، أو اتقالت من غير سؤال
  if (JSON.stringify(s.slots) !== before && (s.estimated || e.size)) return estimateStep(s);
  if (s.flow && s.pending) {
    const lead = s.pending === 'phone' ? 'الرقم ده مش كامل. محتاج رقم مصري 11 رقم يبدأ بـ 01.' : s.pending === 'code' ? 'مش لاقي كود في الرسالة.' : 'مافهمتش الرد ده.';
    return ask(s, s.pending, lead);
  }
  if (intent === 'thanks') return reply('العفو. لو احتجت حاجة تانية اكتبلي.', START.slice(0, 2));
  if (intent === 'hello') return reply(`أهلاً بيك في ${company.name}. أقدر أحسبلك تكلفة التشطيب، أحجزلك معاينة، أو أجاوبك على أي سؤال.`, START);
  if (intent === 'who') return reply('أنا المساعد الآلي بتاع الشركة، مش موظف. بحسب تكلفة الشقة، بقارن المستويات، بحجز المعاينات، وبتابع الطلبات.', START);
  if (hit && hit.score > 1.3) return reply(hit.answer, ['احسبلي تكلفة شقتي', 'احجز معاينة']);
  return reply(`مش متأكد إني فهمت. جرب تكتبها بشكل تاني، زي "شقة 120 متر على الطوب لوكس بكام؟"، أو كلمنا على ${company.phone}.`, START);
}
