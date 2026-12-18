import { $, $$, api, day, esc, money, site, store } from './site.js';
import { mountRoom, stageSvg, STAGES } from './room.js';
import { openChat } from './chat.js';

// الأوضة
const COLORS = [['نيلي', '#2743A6'], ['جيري', '#E9ECE6'], ['زيتي', '#4F6F5B'], ['مشمشي', '#E3A36F'], ['طوبي', '#A6503B']];
const roomEl = $('#room'), range = $('#stage'), set = mountRoom(roomEl, { type: 'living', floor: 'wood', wall: COLORS[0][1] });
$('#stage-names').innerHTML = STAGES.map((n, i) => `<button type="button" data-i="${i}">${n}</button>`).join('');
$('#colors').innerHTML = COLORS.map(([n, c], i) => `<button type="button" style="--c:${c}" data-c="${c}" aria-label="${n}" title="${n}" aria-pressed="${!i}"></button>`).join('');
const show = (v) => { range.value = v; set(+v); $$('#stage-names button').forEach((b, i) => b.classList.toggle('on', i === Math.round(v))); range.setAttribute('aria-valuetext', STAGES[Math.round(v)]); $('#colors').classList.toggle('live', v > 3.4); };
let raf;
const glide = (to, ms) => { cancelAnimationFrame(raf); const from = +range.value, t0 = performance.now(); const step = (t) => { const k = Math.min(1, (t - t0) / ms); show(from + (to - from) * k); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
show(still ? 5 : 0); if (!still) setTimeout(() => { if (+range.value === 0) glide(5, 5200); }, 700);
range.addEventListener('pointerdown', () => cancelAnimationFrame(raf));
range.oninput = () => { cancelAnimationFrame(raf); show(+range.value); };
range.onchange = () => glide(Math.round(range.value), 180);
$('#stage-names').onclick = (e) => { const i = e.target.dataset.i; if (i) still ? show(+i) : glide(+i, 600); };
$('#colors').onclick = (e) => { const c = e.target.dataset.c; if (!c) return; roomEl.style.setProperty('--wall', c); $$('#colors button').forEach((b) => b.setAttribute('aria-pressed', b === e.target)); if (+range.value < 4) glide(5, 900); };

// الحاسبة السريعة
const quick = $('#quick');
let timer;
const readQuick = () => ({ size: +quick.size.value, state: quick.state.value, level: quick.level.value });
async function quickCalc() {
  $('#q-size').textContent = quick.size.value;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try { const e = await api('/estimate', readQuick()); $('#q-out').innerHTML = `<strong>${money(e.low)} – ${money(e.high)}</strong> جنيه<span>حوالي ${e.days} يوم شغل، بمتوسط ${money(e.perMeter)} جنيه للمتر</span>`; } catch (x) { $('#q-out').textContent = x.message; }
  }, 120);
}
quick.oninput = quickCalc; quickCalc();
quick.onsubmit = (e) => { e.preventDefault(); store.set('unit', readQuick()); location.href = '/calculator'; };

// أسعار المستويات في الجدول
Promise.all(['economy', 'lux', 'super'].map((level) => api('/estimate', { size: 120, state: 'brick', level }))).then((l) => l.forEach((e, i) => { $$('.lv-price')[i].textContent = `${money(e.perMeter)} جنيه`; })).catch(() => {});

api('/projects').then((list) => {
  $('#work').innerHTML = list.length ? list.slice(-3).map((p) => `<a class="work-item" href="/projects"><div class="room" style="--wall:${esc(p.room.wall)}">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.title)}">` : stageSvg(5, p.room)}</div><h3>${esc(p.title)}</h3><p>${esc(p.place)}، ${p.size} متر، ${p.days} يوم</p></a>`).join('') : '<p>الأعمال هتظهر هنا لما تضيفها من لوحة التحكم.</p>';
}).catch(() => {});

site.then((d) => {
  $('#faqs').innerHTML = d.faqs.map((f) => `<details><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join('');
  $('#book-form').visitSlot.innerHTML = d.slots.map((x) => `<option>${esc(x)}</option>`).join('');
  $('#areas').innerHTML = d.company.areas.map((a) => `<option value="${esc(a)}">`).join('');
}).catch(() => {});
$('#ask').onsubmit = (e) => { e.preventDefault(); openChat(e.target.q.value); e.target.reset(); };

// الحجز
const form = $('#book-form'), unit = store.get('bookUnit'), err = $('.form-error', form);
const iso = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA');
form.visitDate.min = iso(1); form.visitDate.max = iso(89);
if (unit) { $('#unit-note').hidden = false; $('#unit-note').textContent = `هنبعت مع الطلب مقايسة الشقة اللي حسبتها: ${unit.size} متر.`; }
form.onsubmit = async (e) => {
  e.preventDefault(); err.textContent = '';
  const b = $('button[type=submit]', form); b.disabled = true;
  try {
    const d = Object.fromEntries(new FormData(form));
    const r = await api('/requests', { ...d, unit });
    store.set('bookUnit', null);
    form.outerHTML = `<div class="booked" role="status"><h3>اتحجز يا ${esc(r.name)}</h3><p class="code">${esc(r.code)}</p><p>${day(r.visitDate)}، ${esc(r.visitSlot || '')}. هنكلمك نأكد الميعاد.</p><p>احتفظ بالكود عشان <a href="/track?code=${encodeURIComponent(r.code)}">تتابع طلبك</a>.</p></div>`;
  } catch (x) { err.textContent = x.message; b.disabled = false; }
};
