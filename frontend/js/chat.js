import { $, api, day, esc, money, site, store } from './site.js';
import { stageSvg } from './room.js';

const root = document.createElement('div');
root.className = 'chat';
root.innerHTML = `<button class="chat-open" aria-expanded="false">اسأل المساعد</button>
<section class="chat-panel" role="dialog" aria-label="مساعد محارة" hidden>
  <header><div><strong>مساعد محارة</strong><span>مساعد آلي، بيحسب ويحجز ويجاوب</span></div><button class="chat-new" type="button">محادثة جديدة</button><button class="chat-close" type="button" aria-label="اقفل">✕</button></header>
  <div class="chat-log" aria-live="polite"></div>
  <form><button class="chat-mic" type="button" hidden aria-label="اتكلم بدل ما تكتب"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg></button>
  <input name="m" autocomplete="off" maxlength="1500" placeholder="مثلاً: شقة 120 متر على الطوب بكام؟" aria-label="رسالتك"><button class="btn" type="submit">ابعت</button></form>
</section>`;
document.body.append(root);
const panel = $('.chat-panel', root), opener = $('.chat-open', root), log = $('.chat-log', root), form = $('form', root), input = form.elements.m;
let s = store.get('chat') || { id: null, log: [] }, busy = false;

const card = {
  estimate: (d) => `<table><caption>${d.unit.size} متر، ${esc(d.stateName)}، ${esc(d.levelName)}</caption>${d.items.map((i) => `<tr><td>${esc(i.name)}</td><td>${money(i.total)}</td></tr>`).join('')}<tr><td>إشراف هندسي</td><td>${money(d.supervision)}</td></tr><tr class="sum"><td>المتوسط</td><td>${money(d.total)} ج</td></tr></table>`,
  compare: (d) => `<table><tr><th>المستوى</th><th>المتوسط</th><th>المتر</th><th>المدة</th></tr>${d.levels.map((l) => `<tr><td>${esc(l.levelName)}</td><td>${money(l.total)}</td><td>${money(l.perMeter)}</td><td>${l.days} يوم</td></tr>`).join('')}</table>`,
  projects: (d) => `<div class="chat-projects">${d.map((p) => `<a href="/projects"><div class="room" style="--wall:${esc(p.room.wall)}">${p.image ? `<img src="${esc(p.image)}" alt="">` : stageSvg(5, p.room)}</div>${esc(p.title)}<small>${esc(p.place)}، ${p.size} متر</small></a>`).join('')}</div>`,
  visit: (d, live) => `<dl><dt>الاسم</dt><dd>${esc(d.name)}</dd><dt>الموبايل</dt><dd dir="ltr">${esc(d.phone)}</dd><dt>المنطقة</dt><dd>${esc(d.area)}</dd><dt>الميعاد</dt><dd>${day(d.visitDate)}، ${esc(d.visitSlot || 'أي وقت')}</dd></dl>${live ? '<button class="btn" data-confirm>تأكيد الحجز</button>' : ''}`,
  booked: (d) => `<p class="code">${esc(d.code)}</p><a href="/track?code=${encodeURIComponent(d.code)}">تابع الطلب</a>`,
  track: (d) => `<dl><dt>${esc(d.code)}</dt><dd>${esc(d.statusName)}</dd></dl>`,
};
function render() {
  const list = s.log.length ? s.log : [{ role: 'assistant', text: 'أهلاً. اكتبلي مساحة شقتك وحالتها وأنا أحسبلك التكلفة، أو اسأل عن أي حاجة في التشطيب.', chips: ['شقة 120 متر على الطوب بكام؟', 'احجز معاينة', 'فيه ضمان؟'] }];
  log.innerHTML = list.map((m, i) => { const last = i === list.length - 1; return `<div class="msg ${m.role}">${m.text ? `<p>${esc(m.text)}</p>` : ''}${(m.cards || []).map((c) => `<div class="chat-card">${card[c.type]?.(c.data, last) ?? ''}</div>`).join('')}</div>${last && m.chips?.length ? `<div class="chips">${m.chips.map((c) => `<button type="button">${esc(c)}</button>`).join('')}</div>` : ''}`; }).join('')
    + (busy ? '<div class="msg assistant typing" aria-label="بيكتب"><i></i><i></i><i></i></div>' : '');
  log.scrollTop = log.scrollHeight;
}
async function send(text, confirm) {
  if (busy || !text.trim()) return;
  s.log.push({ role: 'user', text }); busy = true; render();
  try {
    const r = await api(confirm ? '/chat/confirm' : '/chat', confirm ? { conversationId: s.id } : { conversationId: s.id, message: text });
    s.id = r.conversationId || s.id;
    s.log.push({ role: 'assistant', text: r.text, cards: r.cards, chips: r.chips });
  } catch (e) { s.log.push({ role: 'assistant', text: e.message, chips: confirm ? [] : [text] }); }
  busy = false; s.log = s.log.slice(-40); store.set('chat', s); render();
}
export function openChat(text) { panel.hidden = false; opener.setAttribute('aria-expanded', 'true'); root.classList.add('open'); render(); input.focus(); if (text) send(text); }
function close() { panel.hidden = true; opener.setAttribute('aria-expanded', 'false'); root.classList.remove('open'); opener.focus(); }
opener.onclick = () => openChat();
$('.chat-close', root).onclick = close;
$('.chat-new', root).onclick = () => { if (busy) return; s = { id: null, log: [] }; store.set('chat', null); render(); };
panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
form.onsubmit = (e) => { e.preventDefault(); if (busy) return; const t = input.value; input.value = ''; send(t); };
log.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; b.matches('[data-confirm]') ? send('تأكيد الحجز', true) : send(b.textContent); };
site.catch(() => {});

const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Speech) {
  const mic = $('.chat-mic', root); mic.hidden = false;
  const rec = new Speech(); rec.lang = 'ar-EG';
  rec.onresult = (e) => { input.value = e.results[0][0].transcript; input.focus(); };
  rec.onstart = () => mic.classList.add('on'); rec.onend = () => mic.classList.remove('on');
  rec.onerror = () => { input.placeholder = 'الميكروفون مش متاح، اكتب رسالتك'; };
  mic.onclick = () => { mic.classList.contains('on') ? rec.stop() : rec.start(); };
}
