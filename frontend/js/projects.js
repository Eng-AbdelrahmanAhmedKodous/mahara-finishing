import { $, api, esc } from './site.js';
import { mountRoom } from './room.js';
import './chat.js';
const list = $('#list'); let all = [];
function draw(level) {
  const rows = all.filter((p) => !level || p.level === level);
  list.innerHTML = rows.length ? '' : '<p>مفيش أعمال في المستوى ده لسه.</p>';
  for (const p of rows) {
    const a = document.createElement('article'); a.className = 'project';
    a.innerHTML = `<div class="stagebox"></div>${p.image ? '' : `<label class="ba">قبل<input type="range" min="0" max="1" step="0.01" value="0.62" aria-label="قبل وبعد: ${esc(p.title)}">بعد</label>`}<h2>${esc(p.title)}</h2><p class="facts">${esc(p.place)}، ${p.size} متر، ${esc(p.levelName)}، ${p.days} يوم</p><p>${esc(p.summary)}</p>`;
    const box = $('.stagebox', a);
    if (p.image) { box.classList.add('room'); box.innerHTML = `<img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy">`; }
    else { const set = mountRoom(box, p.room, [0, 5]); set(0.62); $('input', a).oninput = (e) => set(+e.target.value); }
    list.append(a);
  }
}
$('#filter').onchange = (e) => draw(e.target.value);
api('/projects').then((d) => { all = d; draw(''); }).catch((e) => { list.textContent = e.message; });
