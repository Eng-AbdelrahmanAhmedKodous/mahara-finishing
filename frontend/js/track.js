import { $, api, day, esc } from './site.js';
import './chat.js';
const f = $('#track'), out = $('#result');
f.code.value = new URLSearchParams(location.search).get('code') || '';
f.onsubmit = async (e) => {
  e.preventDefault(); $('.form-error', f).textContent = ''; out.innerHTML = '';
  try {
    const r = await api('/track', { code: f.code.value, phone: f.phone.value });
    out.innerHTML = `<h2>${esc(r.statusName)}</h2><p>طلب ${esc(r.code)} باسم ${esc(r.name)}، ${esc(r.area)}. ${r.visitDate ? `المعاينة ${day(r.visitDate)}، ${esc(r.visitSlot || '')}.` : ''}</p><ol class="timeline">${r.events.map((x) => `<li><strong>${esc(x.name)}</strong> <time>${new Date(x.at.replace(' ', 'T') + 'Z').toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' })}</time></li>`).join('')}</ol>`;
  } catch (x) { $('.form-error', f).textContent = x.message; }
};
