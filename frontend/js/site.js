// المشترك بين كل الصفحات: الهيدر، الفوتر، الاتصال بالـ API
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const money = (v) => Number(v).toLocaleString('en-US');
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const day = (iso) => iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
export async function api(path, body, method) {
  let res;
  try {
    res = await fetch(`/api${path}`, { method: method || (body ? 'POST' : 'GET'), headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new Error('السيرفر مش بيرد. اتأكد إنه شغال وجرب تاني.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'حصلت مشكلة. جرب تاني.'), { status: res.status });
  return data;
}
export const store = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* التخزين مقفول */ } },
};
export const site = api('/site');

const NAV = [['/calculator', 'احسب التكلفة'], ['/projects', 'أعمالنا'], ['/#levels', 'المستويات'], ['/track', 'تابع طلبك']];
const header = $('#header'), footer = $('#footer');
if (header) header.innerHTML = `<div class="wrap bar"><a class="logo" href="/">محارة</a>
  <button class="menu-btn" aria-expanded="false" aria-controls="nav">القايمة</button>
  <nav id="nav">${NAV.map(([h, t]) => `<a href="${h}"${h === location.pathname ? ' aria-current="page"' : ''}>${t}</a>`).join('')}<a class="btn small" href="/#book">احجز معاينة</a></nav></div>`;
$('.menu-btn')?.addEventListener('click', (e) => { const o = $('#nav').classList.toggle('open'); e.target.setAttribute('aria-expanded', o); });
$('#nav')?.addEventListener('click', () => $('#nav').classList.remove('open'));
if (footer) site.then(({ company: c }) => {
  footer.innerHTML = `<div class="wrap foot"><div><p class="logo">محارة</p><p>${esc(c.fullName)}. ${esc(c.address)}.</p></div>
  <div><p><a href="tel:${esc(c.phone)}" dir="ltr">${esc(c.phone)}</a></p><p><a href="https://wa.me/${esc(c.whatsapp)}" rel="noopener">واتساب</a></p><p><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></p></div>
  <div><p>${esc(c.hours)}</p><p>بنشتغل في ${c.areas.map(esc).join('، ')}.</p></div></div>`;
}).catch(() => {});
