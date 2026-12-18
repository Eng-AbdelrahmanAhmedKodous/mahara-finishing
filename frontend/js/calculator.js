import { $, api, esc, money, site, store } from './site.js';
import './chat.js';
const form = $('#calc'), out = $('#sheet'), UNITS = { m2: 'متر', bath: 'حمام', door: 'باب', window: 'شباك', ac: 'تكييف', flat: 'شقة' };
let timer, last, seq = 0, touched = false;
const read = () => ({ size: +form.size.value, rooms: +form.rooms.value, baths: +form.baths.value, state: form.state.value, level: form.level.value, extras: [...form.querySelectorAll('[name=extras]:checked')].map((x) => x.value) });
const guess = () => { if (touched) return; const s = +form.size.value || 0; form.rooms.value = Math.min(12, Math.max(1, Math.round(s / 42))); form.baths.value = s >= 110 ? 2 : 1; };
async function calc() {
  const id = ++seq;
  try {
    const e = await api('/estimate', read()); if (id !== seq) return; last = e.unit;
    out.innerHTML = `<h2>مقايسة تقديرية</h2><p>${e.unit.size} متر، ${esc(e.stateName)}، تشطيب ${esc(e.levelName)}</p>
    <div class="table-scroll"><table><thead><tr><th>البند</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead><tbody>${e.items.map((i) => `<tr><td>${esc(i.name)}</td><td>${i.qty} ${UNITS[i.unit]}</td><td>${money(i.price)}</td><td>${money(i.total)}</td></tr>`).join('')}<tr><td colspan="3">إشراف هندسي (10%)</td><td>${money(e.supervision)}</td></tr></tbody></table></div>
    <div class="total"><span>من</span> <strong>${money(e.low)}</strong> <span>لـ</span> <strong>${money(e.high)}</strong> <span>جنيه</span></div>
    <p>حوالي ${e.days} يوم شغل. الأرقام تقديرية، والسعر النهائي بعد المعاينة ورفع المقاسات.</p>
    <div class="actions"><button class="btn" id="book" type="button">احجز معاينة بالمقايسة دي</button><button class="btn line" id="print" type="button">اطبعها</button></div>`;
    $('#book').onclick = () => { store.set('bookUnit', last); location.href = '/#book'; };
    $('#print').onclick = () => print();
  } catch (x) { if (id === seq) out.innerHTML = `<h2>مقايسة تقديرية</h2><p class="form-error">${esc(x.message)}</p>`; }
}
form.oninput = (e) => { if (e.target.name === 'rooms' || e.target.name === 'baths') touched = true; if (e.target.name === 'size') guess(); clearTimeout(timer); timer = setTimeout(calc, 150); };
form.onsubmit = (e) => e.preventDefault();
const u = store.get('unit'); if (u) { form.size.value = u.size; form.state.value = u.state; form.level.value = u.level; }
site.then((d) => { $('#extras').innerHTML = d.extras.map((x) => `<label class="check"><input type="checkbox" name="extras" value="${esc(x.key)}"> ${esc(x.name)}</label>`).join(''); }).catch(() => {});
guess(); calc();
