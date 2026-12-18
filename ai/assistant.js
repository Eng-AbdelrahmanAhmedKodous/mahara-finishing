// مدير المحادثة: بيحفظ الذاكرة في قاعدة البيانات، يختار المحرك، ويأكد الحجوزات.
import { config } from '../backend/config.js';
import { all, get, run } from '../backend/db.js';
import { createRequest } from '../backend/requests.js';
import { InputError } from '../backend/estimate.js';
import { isYes } from './nlp.js';
import { llmReady, llmReply } from './llm.js';
import { localReply } from './local-engine.js';

export const engineName = () => (llmReady() ? `llm (${config.ai.model})` : 'local');
const load = (id) => { const r = get('SELECT state FROM conversations WHERE id=?', id); return r && JSON.parse(r.state); };
const save = (id, s) => run('UPDATE conversations SET state=? WHERE id=?', JSON.stringify(s), id);
const log = (id, role, text, engine = null) => run('INSERT INTO messages (conversation_id,role,text,engine) VALUES (?,?,?,?)', id, role, text, engine);

function book(id, state) {
  const booked = createRequest(state.pendingVisit, 'assistant');
  delete state.pendingVisit; state.visit = {};
  save(id, state);
  const answer = { text: `اتحجز. كود طلبك ${booked.code}، احتفظ بيه عشان تتابع الطلب. هنكلمك نأكد الميعاد.`, chips: [], cards: [{ type: 'booked', data: booked }], engine: 'system' };
  log(id, 'assistant', answer.text, 'system');
  return answer;
}
export function confirmVisit(id) {
  const state = load(id);
  if (!state?.pendingVisit) return null;
  log(id, 'user', 'تأكيد الحجز');
  return book(id, state);
}

export async function chat(id, message) {
  const state = load(id);
  log(id, 'user', message);
  if (state.pendingVisit && isYes(message)) {
    try { return book(id, state); } catch (e) { if (!(e instanceof InputError)) throw e; delete state.pendingVisit; delete state.visit?.date; }
  }
  let answer, engine = 'local';
  if (llmReady()) {
    const history = all('SELECT role,text FROM (SELECT id,role,text FROM messages WHERE conversation_id=? ORDER BY id DESC LIMIT 20) ORDER BY id', id);
    while (history[0]?.role !== 'user') history.shift();
    try { answer = await llmReply(history, state); engine = 'llm'; } catch (e) { console.warn('LLM failed, using the local engine:', e.message); }
  }
  answer ??= localReply(message, state);
  save(id, state);
  log(id, 'assistant', answer.text, engine);
  return { ...answer, engine };
}
