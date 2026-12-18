// الأدوات اللي المساعد بينفذ بيها شغل حقيقي. المحرك المحلي والموديل اللغوي بيستخدموا نفس الأدوات.
import { all } from '../backend/db.js';
import { estimate, InputError, LEVELS, STATES } from '../backend/estimate.js';
import { SLOTS, trackRequest, validateRequest } from '../backend/requests.js';
import { search } from './knowledge.js';

const unitProps = {
  size: { type: 'integer', description: 'المساحة بالمتر' },
  rooms: { type: 'integer', description: 'عدد أوض النوم' },
  baths: { type: 'integer' },
  state: { type: 'string', enum: Object.keys(STATES), description: 'brick=على الطوب, half=نص تشطيب, renovate=تجديد' },
  extras: { type: 'array', items: { type: 'string', enum: ['kitchen_units', 'ac', 'smart'] } },
};
const level = { type: 'string', enum: Object.keys(LEVELS) };
const fn = (name, description, properties, required = []) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } });

export const toolSpecs = [
  fn('calculate_estimate', 'احسب تكلفة ومدة التشطيب. لازم تعرف المساحة والحالة والمستوى الأول.', { ...unitProps, level }, ['size', 'state', 'level']),
  fn('compare_levels', 'قارن تكلفة التلات مستويات لنفس الشقة، أو شوف أنهي مستوى يناسب ميزانية.', unitProps, ['size', 'state']),
  fn('search_knowledge', 'ابحث في معلومات الشركة: ضمان، دفع، مدة، خامات، معاينة، نصايح.', { query: { type: 'string' } }, ['query']),
  fn('show_projects', 'اعرض أعمال سابقة للعميل.', { level }),
  fn('prepare_visit', 'جهّز حجز معاينة وقت ما يبقى معاك كل البيانات. ده مش تأكيد: العميل لازم يدوس تأكيد.', {
    name: { type: 'string' }, phone: { type: 'string' }, area: { type: 'string', description: 'المنطقة أو العنوان' },
    visitDate: { type: 'string', description: 'YYYY-MM-DD، مش جمعة' }, visitSlot: { type: 'string', enum: SLOTS }, message: { type: 'string' },
  }, ['name', 'phone', 'area', 'visitDate']),
  fn('track_request', 'اعرف حالة طلب بكود الطلب ورقم الموبايل.', { code: { type: 'string' }, phone: { type: 'string' } }, ['code', 'phone']),
];

// بترجع { result: للموديل, card: للواجهة }. state بيتحفظ مع المحادثة.
export function runTool(name, args, state) {
  try {
    switch (name) {
      case 'calculate_estimate': {
        const e = estimate(args);
        state.unit = e.unit;
        return { result: e, card: { type: 'estimate', data: e } };
      }
      case 'compare_levels': {
        const list = Object.keys(LEVELS).map((l) => estimate({ ...args, level: l }));
        const brief = list.map(({ levelName, low, high, total, perMeter, days, unit }) => ({ level: unit.level, levelName, low, high, total, perMeter, days }));
        return { result: brief, card: { type: 'compare', data: { size: list[0].unit.size, stateName: list[0].stateName, levels: brief } } };
      }
      case 'search_knowledge': return { result: search(String(args.query ?? '')) };
      case 'show_projects': {
        let rows = all('SELECT id,title,place,size,level,days,room,image FROM projects ORDER BY id DESC');
        if (args.level && rows.some((r) => r.level === args.level)) rows = rows.filter((r) => r.level === args.level);
        rows = rows.slice(0, 3).map((r) => ({ ...r, room: JSON.parse(r.room), levelName: LEVELS[r.level] }));
        return { result: rows.map(({ room, image, ...r }) => r), card: { type: 'projects', data: rows } };
      }
      case 'prepare_visit': {
        const body = { ...args, unit: state.unit };
        const v = validateRequest(body);
        state.pendingVisit = { name: v.name, phone: v.phone, area: v.area, visitDate: v.visitDate, visitSlot: v.visitSlot, message: v.message, unit: state.unit };
        return { result: { ok: true, waiting_for_customer_confirmation: true }, card: { type: 'visit', data: state.pendingVisit } };
      }
      case 'track_request': {
        const r = trackRequest(args.code, args.phone);
        return r ? { result: r, card: { type: 'track', data: r } } : { result: { error: 'مفيش طلب بالكود والرقم دول.' } };
      }
      default: return { result: { error: 'أداة مش معروفة.' } };
    }
  } catch (e) {
    if (e instanceof InputError) return { result: { error: e.message } };
    throw e;
  }
}
