import { $, $$, api, day, esc, money } from './site.js';
const main = $('#admin'), LEVELS = { economy: 'اقتصادي', lux: 'لوكس', super: 'سوبر لوكس' };
let info;
const when = (s) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' });
const toast = (t, bad) => { const el = $('#toast'); el.textContent = t; el.className = bad ? 'show bad' : 'show'; clearTimeout(toast.t); toast.t = setTimeout(() => { el.className = ''; }, 3500); };
const guard = async (fn, done) => { try { await fn(); if (done) toast(done); return true; } catch (e) { if (e.status === 401 && info) return loginView(); toast(e.message, true); } };
const opts = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');

function loginView() {
  info = null; $('#tabs').hidden = true;
  main.innerHTML = `<form class="login"><h1>لوحة التحكم</h1><label>اسم المستخدم<input name="user" value="admin" autocomplete="username" required></label><label>الباسورد<input name="password" type="password" autocomplete="current-password" required></label><p class="hint">الباسورد مكتوب في ملف <code>.env</code> جوه فولدر المشروع.</p><p class="form-error" role="alert"></p><button class="btn">ادخل</button></form>`;
  $('form', main).onsubmit = async (e) => { e.preventDefault(); try { await api('/admin/login', Object.fromEntries(new FormData(e.target))); start(); } catch (x) { $('.form-error', main).textContent = x.message; } };
}
const views = {
  async requests() {
    info = await api('/admin/overview');
    const rows = await api('/admin/requests');
    main.innerHTML = `<h1>الطلبات</h1><p>${info.total} طلب، منهم ${info.fromChat} عن طريق المساعد. ${info.chats} محادثة آخر 7 أيام.</p>
      <label class="inline">اعرض <select id="f"><option value="">كل الحالات</option>${Object.entries(info.statuses).map(([k, t]) => `<option value="${k}">${esc(t)} (${info.byStatus[k] || 0})</option>`).join('')}</select></label><div id="rows"></div>`;
    const draw = (f) => {
      const l = rows.filter((r) => !f || r.status === f);
      $('#rows').innerHTML = l.length ? l.map((r) => `<details class="req"><summary><b>${esc(r.name)}</b><span>${esc(r.area)}</span><span>${r.visit_date ? `${day(r.visit_date)} ${esc(r.visit_slot || '')}` : 'من غير ميعاد'}</span><span class="st ${r.status}">${esc(info.statuses[r.status])}</span></summary>
        <div><p><a href="tel:${esc(r.phone)}" dir="ltr">${esc(r.phone)}</a>، كود ${esc(r.code)}، ${r.source === 'assistant' ? 'من المساعد' : 'من الموقع'}، ${when(r.created_at)}</p>${r.message ? `<p>${esc(r.message)}</p>` : ''}${r.estimate ? `<p>${r.estimate.unit.size} متر، ${esc(r.estimate.stateName)}، ${esc(r.estimate.levelName)}: متوسط ${money(r.estimate.total)} جنيه</p>` : ''}
        <form data-id="${r.id}"><label>الحالة<select name="status">${opts(info.statuses, r.status)}</select></label><label>ملاحظة داخلية<textarea name="note" rows="2">${esc(r.admin_note)}</textarea></label><button class="btn small">احفظ</button> <button class="btn small line" type="button" data-del>امسح الطلب</button></form></div></details>`).join('') : '<p>مفيش طلبات هنا لسه. جرب تحجز معاينة من الموقع أو من المساعد.</p>';
    };
    draw(''); $('#f').onchange = (e) => draw(e.target.value);
    $('#rows').onsubmit = async (e) => { e.preventDefault(); const id = e.target.dataset.id; if (await guard(() => api(`/admin/requests/${id}`, Object.fromEntries(new FormData(e.target)), 'PUT'), 'اتحفظ')) open('requests'); };
    $('#rows').onclick = async (e) => { if (!e.target.matches('[data-del]')) return; if (confirm('تمسح الطلب ده نهائي؟') && await guard(() => api(`/admin/requests/${e.target.form.dataset.id}`, null, 'DELETE'), 'اتمسح')) open('requests'); };
  },
  async prices() {
    const rows = await api('/admin/prices'), U = { m2: 'متر', bath: 'حمام', door: 'باب', window: 'شباك', ac: 'تكييف', flat: 'شقة' };
    main.innerHTML = `<h1>الأسعار</h1><p>الحاسبة والمساعد بيحسبوا من الجدول ده على طول. السعر بالجنيه للوحدة.</p><form><div class="table-scroll"><table><thead><tr><th>البند</th><th>الوحدة</th>${Object.values(LEVELS).map((l) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr data-key="${esc(r.key)}"><td>${esc(r.name)}${r.optional ? ' (إضافي)' : ''}</td><td>${U[r.unit]}</td>${Object.keys(LEVELS).map((l) => `<td><input type="number" min="0" name="${l}" value="${r[l]}" aria-label="${esc(r.name)} ${LEVELS[l]}"></td>`).join('')}</tr>`).join('')}</tbody></table></div><button class="btn">احفظ الأسعار</button></form>`;
    $('form', main).onsubmit = (e) => { e.preventDefault(); const items = $$('tr[data-key]', main).map((t) => ({ key: t.dataset.key, ...Object.fromEntries($$('input', t).map((i) => [i.name, i.valueAsNumber])) })); guard(() => api('/admin/prices', { items }, 'PUT'), 'الأسعار اتحفظت'); };
  },
  async projects() {
    const rows = await api('/projects');
    main.innerHTML = `<h1>الأعمال</h1><form class="grid"><label>العنوان<input name="title" required></label><label>المكان<input name="place" required></label><label>المساحة بالمتر<input name="size" type="number" min="10" required></label><label>المدة بالأيام<input name="days" type="number" min="1" required></label><label>المستوى<select name="level">${opts(LEVELS, 'lux')}</select></label><label>صورة (لحد 4 ميجا)<input name="file" type="file" accept="image/jpeg,image/png,image/webp"></label><label>الرسم لو مفيش صورة<select name="type"><option value="living">ريسبشن</option><option value="bedroom">أوضة نوم</option><option value="kitchen">مطبخ</option><option value="bath">حمام</option></select></label><label>لون الحيطة<input name="wall" type="color" value="#2743a6"></label><label class="full">الوصف<textarea name="summary" rows="2" required></textarea></label><button class="btn">ضيف المشروع</button></form>
      <ul class="plain">${rows.map((p) => `<li><span><b>${esc(p.title)}</b>، ${esc(p.place)}، ${p.size} متر</span><button class="btn small line" data-id="${p.id}">امسح</button></li>`).join('')}</ul>`;
    $('form', main).onsubmit = async (e) => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)), f = d.file; delete d.file;
      if (f?.size > 4 * 1024 * 1024) return toast('الصورة أكبر من 4 ميجا.', true);
      const image = f?.size ? await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); }) : null;
      if (await guard(() => api('/admin/projects', { ...d, size: +d.size, days: +d.days, image, room: { type: d.type, wall: d.wall, floor: ['kitchen', 'bath'].includes(d.type) ? 'tile' : 'wood' } }), 'المشروع اتضاف')) open('projects');
    };
    $('ul', main).onclick = async (e) => { const id = e.target.dataset.id; if (id && confirm('تمسح المشروع ده؟') && await guard(() => api(`/admin/projects/${id}`, null, 'DELETE'), 'اتمسح')) open('projects'); };
  },
  async knowledge() {
    const rows = await api('/admin/faqs');
    const item = (f = {}) => `<details class="req"${f.id ? '' : ' id="new"'}><summary><b>${f.id ? esc(f.question) : 'ضيف سؤال جديد'}</b></summary><form data-id="${f.id || ''}"><label>السؤال<input name="question" value="${esc(f.question)}" required></label><label>الإجابة<textarea name="answer" rows="4" required>${esc(f.answer)}</textarea></label><label>كلمات تساعد المساعد يلاقيه<input name="keywords" value="${esc(f.keywords)}"></label><label class="check"><input type="checkbox" name="show"${f.show ? ' checked' : ''}> اعرضه في الصفحة الرئيسية</label><button class="btn small">احفظ</button>${f.id ? ' <button class="btn small line" type="button" data-del>امسح</button>' : ''}</form></details>`;
    main.innerHTML = `<h1>معلومات المساعد</h1><p>المساعد بيجاوب من الأسئلة دي. أي تعديل بيشتغل فوراً.</p>${item()}${rows.map(item).join('')}`;
    main.onsubmit = async (e) => { if (!e.target.matches('.req form')) return; e.preventDefault(); const id = e.target.dataset.id, d = Object.fromEntries(new FormData(e.target)); d.show = !!d.show; if (await guard(() => api(`/admin/faqs${id ? `/${id}` : ''}`, d, id ? 'PUT' : 'POST'), 'اتحفظ')) open('knowledge'); };
    main.onclick = async (e) => { if (e.target.matches('[data-del]') && confirm('تمسح السؤال ده؟') && await guard(() => api(`/admin/faqs/${e.target.form.dataset.id}`, null, 'DELETE'), 'اتمسح')) open('knowledge'); };
  },
  async chats() {
    const o = await api('/admin/overview'), rows = await api('/admin/chats');
    main.innerHTML = `<h1>المحادثات</h1><p>${o.model ? `المساعد شغال بموديل ${esc(o.model)}، ولو الخدمة وقعت بيرجع للمحرك المحلي.` : 'المساعد شغال بالمحرك المحلي. عشان تشغله بموديل لغوي كامل حط مفتاح في AI_API_KEY جوه ملف .env وشغل السيرفر تاني.'}</p>${rows.map((c) => `<details class="req" data-id="${c.id}"><summary><b>${esc(c.first)}</b><span>${c.n} رسالة</span><span>${when(c.created_at)}</span></summary><div class="transcript">بيتحمل…</div></details>`).join('') || '<p>مفيش محادثات لسه.</p>'}`;
    $$('details', main).forEach((d) => { d.ontoggle = () => { if (d.open) guard(async () => { const m = await api(`/admin/chats/${d.dataset.id}`); $('.transcript', d).innerHTML = m.map((x) => `<div class="msg ${x.role === 'user' ? 'user' : 'assistant'}"><p>${esc(x.text)}</p></div>`).join(''); }); }; });
  },
};
async function open(name) { main.onsubmit = main.onclick = null; $$('#tabs button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.v === name)); await guard(views[name]); }
async function start() { try { info = await api('/admin/overview'); } catch { return loginView(); } $('#tabs').hidden = false; open('requests'); }
$('#tabs').onclick = async (e) => { const v = e.target.dataset.v; if (v) open(v); else if (e.target.id === 'out') { await guard(() => api('/admin/logout', {})); loginView(); } };
start();
