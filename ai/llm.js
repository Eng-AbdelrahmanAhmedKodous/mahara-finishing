// موديل لغوي كامل عن طريق أي API متوافق مع OpenAI (Gemini / OpenAI / Groq / Ollama ...)
import { company, config } from '../backend/config.js';
import { LEVELS, STATES } from '../backend/estimate.js';
import { cairoToday, SLOTS } from '../backend/requests.js';
import { runTool, toolSpecs } from './tools.js';

export const llmReady = () => Boolean(config.ai.baseUrl && config.ai.model && config.ai.key);

const system = (state) => `إنت المساعد الآلي لشركة "${company.fullName}" في مصر. رد بالعامية المصرية، قصير وواضح، من غير Markdown. لو العميل كتب بلغة تانية رد بلغته.
النهارده ${cairoToday()} (يوم ${new Intl.DateTimeFormat('ar-EG', { weekday: 'long', timeZone: 'Africa/Cairo' }).format(new Date())}).
بيانات الشركة: تليفون ${company.phone}، العنوان ${company.address}، المواعيد ${company.hours}، المناطق ${company.areas.join('، ')}.
المستويات: ${Object.values(LEVELS).join('، ')}. الحالات: ${Object.values(STATES).join('، ')}. فترات المعاينة: ${SLOTS.join(' / ')}.
القواعد:
- أي سعر أو مدة لازم ييجوا من calculate_estimate أو compare_levels. ماتخمنش أرقام. وضّح إن السعر تقديري والنهائي بعد المعاينة.
- سياسات الشركة (ضمان، دفع، مدة) من search_knowledge بس. لو مش موجودة قول إنك مش متأكد وادّي رقم الشركة.
- للحجز اجمع الاسم والموبايل والمنطقة واليوم، سؤال أو اتنين في المرة، وبعدها نادِ prepare_visit. الحجز مايتأكدش غير لما العميل يدوس "تأكيد الحجز"، فماتقولش إنه اتأكد.
- الواجهة بتعرض نتيجة الأدوات ككارت، فماتكررش البنود كلها.
- خليك في موضوع التشطيب والشركة. ماتقولش إنك إنسان.
${state.unit ? `آخر شقة اتحسبت: ${JSON.stringify(state.unit)}` : ''}`;

async function call(messages) {
  const res = await fetch(`${config.ai.baseUrl}/chat/completions`, {
    method: 'POST', signal: AbortSignal.timeout(45000),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.ai.key}` },
    body: JSON.stringify({ model: config.ai.model, messages, tools: toolSpecs, tool_choice: 'auto' }),
  });
  if (!res.ok) throw new Error(`AI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const msg = (await res.json()).choices?.[0]?.message;
  if (!msg) throw new Error('AI: empty response');
  return msg;
}

export async function llmReply(history, state) {
  const messages = [{ role: 'system', content: system(state) }, ...history.map((m) => ({ role: m.role, content: m.text }))];
  const cards = new Map();
  for (let i = 0; i < 6; i++) {
    const msg = await call(messages);
    if (!msg.tool_calls?.length) {
      if (!msg.content?.trim()) throw new Error('AI: empty text');
      return { text: msg.content.trim(), chips: [], cards: [...cards.values()] };
    }
    messages.push(msg); // زي ما هي: Gemini بيحتاج توقيعات التفكير ترجعله
    for (const c of msg.tool_calls) {
      let args; try { args = JSON.parse(c.function.arguments || '{}'); } catch { args = {}; }
      const { result, card } = runTool(c.function.name, args, state);
      if (card) cards.set(card.type, card);
      messages.push({ role: 'tool', tool_call_id: c.id, content: JSON.stringify(result) });
    }
  }
  throw new Error('AI: too many tool calls');
}
