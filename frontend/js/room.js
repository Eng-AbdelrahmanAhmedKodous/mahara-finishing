// رسم الأوضة بالكود: نفس الأوضة في 6 مراحل، ولون الحيطة بيتغير بمتغير CSS اسمه --wall
let n = 0;
const S = (v) => 1 / (1.3333 - 0.3333 * v);
const P = (u, v) => [600 + (u - 0.5) * 1200 * S(v), 430 + 170 * ((S(v) - 0.75) / 0.25)];
const poly = (pts, fill, extra = '') => `<polygon points="${pts.map((p) => p.map((x) => x.toFixed(1)).join()).join(' ')}" fill="${fill}" ${extra}/>`;
const R = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const line = (a, b, c, w = 1.5) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${c}" stroke-width="${w}"/>`;
const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); };
const BACK = [[150, 70], [1050, 70], [1050, 430], [150, 430]];
const LEFT = [[0, 0], [150, 70], [150, 430], [0, 600]];
const RIGHT = [[1200, 0], [1050, 70], [1050, 430], [1200, 600]];
const CEIL = [[0, 0], [1200, 0], [1050, 70], [150, 70]];
const FLOOR = [[150, 430], [1050, 430], [1200, 600], [0, 600]];
const shell = (wall, ceil, floor) => poly(CEIL, ceil) + poly(FLOOR, floor) + poly(BACK, wall) + poly(LEFT, wall) + poly(RIGHT, wall)
  + poly(LEFT, '#000', 'opacity=".16"') + poly(RIGHT, '#000', 'opacity=".09"');

function bricks(id) {
  let extra = '';
  for (let r = 0; r < 15; r++) for (let c = 0; c < 16; c++) {
    const k = rnd(r * 31 + c); if (k < 0.55) continue;
    const x = 150 + c * 60 - (r % 2 ? 30 : 0);
    if (x < 150 || x > 990) continue;
    extra += R(x + 1.5, 71.5 + r * 24, 57, 21, k > 0.8 ? '#8E3F2A' : '#CC7350', 'opacity=".55"');
  }
  return `<defs><pattern id="b${id}" width="60" height="48" x="150" y="70" patternUnits="userSpaceOnUse">${R(0, 0, 60, 48, '#BDB2A4')}${R(1.5, 1.5, 57, 21, '#B0543A')}${R(-28.5, 25.5, 57, 21, '#B0543A')}${R(31.5, 25.5, 57, 21, '#A94F36')}</pattern></defs>`
    + shell(`url(#b${id})`, '#9BA19E', '#868C89') + extra
    + R(150, 70, 900, 34, '#A4AAA7') + R(150, 70, 40, 360, '#A4AAA7') + R(1010, 70, 40, 360, '#A4AAA7'); // كمرة وعمودين
}
const windowHole = (frame) => R(770, 130, 190, 170, '#A9D0DE') + `<path d="M770 262l40-18 34 12 46-26 70 22v48H770z" fill="#7F9C94"/>` + R(800, 225, 22, 60, '#D7D3C4') + R(850, 205, 30, 80, '#C9C3B1') + R(900, 235, 26, 50, '#DAD5C7')
  + (frame ? `<rect x="770" y="130" width="190" height="170" fill="none" stroke="${frame}" stroke-width="9"/>${line([865, 130], [865, 300], frame, 8)}${R(758, 300, 214, 10, frame)}` : `<rect x="770" y="130" width="190" height="170" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="6"/>`);

const pipes = () => `<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="7"><path d="M260 104V350M260 220H400V350M400 220H560V150M560 104V150M700 104V350M700 180H640" stroke="#E8A21C"/><path d="M1000 104V390H880V350" stroke="#2F6FC2"/><path d="M984 104V376H850V350" stroke="#C43D3D"/></g>`
  + [[260, 350], [400, 350], [560, 150], [700, 350], [640, 180]].map(([x, y]) => R(x - 15, y - 12, 30, 24, '#E9EDEA', 'stroke="#59605D" stroke-width="2.5"')).join('')
  + [[880, 345], [850, 345]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="#C9CDCB" stroke="#59605D" stroke-width="2"/>`).join('');
const sockets = (c) => [[260, 350], [700, 350], [640, 180]].map(([x, y]) => R(x - 13, y - 10, 26, 20, c, 'rx="2" stroke="#000" stroke-opacity=".2"')).join('');
const plaster = () => {
  let s = shell('#B7BCB8', '#AEB3B0', '#868C89');
  for (let i = 0; i < 46; i++) s += `<path d="M${170 + rnd(i) * 800} ${90 + rnd(i + 99) * 310}q${30 + rnd(i + 5) * 40} ${-14 + rnd(i + 7) * 28} ${80 + rnd(i + 3) * 40} 0" stroke="${i % 2 ? '#C6CAC7' : '#A6ACA8'}" stroke-width="${3 + rnd(i + 1) * 6}" fill="none" opacity=".55"/>`;
  return s;
};

function floorArt(kind) {
  let s = '';
  if (kind === 'tile') {
    s += poly(FLOOR, '#D9DEDB');
    for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) if (rnd(i * 7 + j) > 0.6) s += poly([P(i / 12, j / 5), P((i + 1) / 12, j / 5), P((i + 1) / 12, (j + 1) / 5), P(i / 12, (j + 1) / 5)], '#CCD3CF');
    for (let i = 1; i < 12; i++) s += line(P(i / 12, 0), P(i / 12, 1), '#A9B1AD');
    for (let j = 1; j < 5; j++) s += line(P(0, j / 5), P(1, j / 5), '#A9B1AD');
  } else if (kind === 'herring') {
    s += poly(FLOOR, '#A9743F');
    const C = 18, D = 10;
    for (let j = -1; j < D; j++) for (let i = 0; i < C; i++) {
      const cl = (v) => Math.min(1, Math.max(0, v)), up = i % 2, a = cl((j + (up ? 0 : 1)) / D), b = cl((j + (up ? 1 : 0)) / D), h = 1 / D;
      s += poly([P(i / C, a), P((i + 1) / C, b), P((i + 1) / C, cl(b + h)), P(i / C, cl(a + h))], ['#B98148', '#9C6835', '#C18B52', '#A87441'][(i + j * 3 + 4) % 4], 'stroke="#7E5228" stroke-width=".8"');
    }
  } else {
    s += poly(FLOOR, '#B88955');
    for (let i = 0; i < 18; i++) {
      s += poly([P(i / 18, 0), P((i + 1) / 18, 0), P((i + 1) / 18, 1), P(i / 18, 1)], ['#B88955', '#AB7B48', '#C29563'][Math.floor(rnd(i + 4) * 3)]);
      s += line(P(i / 18, 0), P(i / 18, 1), '#7F592F', 1);
      for (const k of [rnd(i) * 0.5, 0.5 + rnd(i + 50) * 0.45]) s += line(P(i / 18, k), P((i + 1) / 18, k), '#7F592F', 1);
    }
  }
  return s;
}
const painted = (o) => shell('var(--wall)', '#F7F9F6', '#999') + floorArt(o.floor)
  + poly([[90, 12], [1110, 12], [1010, 58], [190, 58]], '#E6EAE6') + poly([[130, 18], [1070, 18], [985, 52], [215, 52]], '#FFFDF2')
  + [280, 440, 600, 760, 920].map((x) => `<ellipse cx="${x}" cy="35" rx="13" ry="4.5" fill="#F8DE8C"/>`).join('')
  + R(150, 418, 900, 12, '#F7F9F6') + poly([[150, 418], [150, 430], [0, 600], [0, 582]], '#DDE2DE') + poly([[1050, 418], [1050, 430], [1200, 600], [1200, 582]], '#E6EAE7');
const shadow = (cx, cy, rx, ry = 12) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" opacity=".2"/>`;
const plant = (x, y) => shadow(x, y, 36, 8) + `<g fill="none" stroke="#2F6B4F" stroke-width="13" stroke-linecap="round"><path d="M${x} ${y - 55}q-12-60-46-82M${x} ${y - 55}q-2-70 6-118M${x} ${y - 55}q12-52 48-76M${x} ${y - 55}q-26-30-50-28M${x} ${y - 55}q24-28 48-22"/></g>` + `<path d="M${x - 27} ${y - 58}h54l-8 58h-38z" fill="#E9EDEA"/><path d="M${x - 27} ${y - 58}h54l-2 12h-50z" fill="#CDD4D0"/>`;
const curtains = () => line([740, 112], [990, 112], '#3B3F3D', 5) + [742, 944].map((x) => R(x, 112, 46, 306, '#F3F1E6') + [12, 24, 36].map((d) => line([x + d, 112], [x + d, 418], '#D6D3C4', 3)).join('')).join('');

const FURNITURE = {
  living: () => curtains() + poly([P(0.24, 0.3), P(0.76, 0.3), P(0.8, 0.92), P(0.2, 0.92)], '#E7E4D8') + poly([P(0.27, 0.37), P(0.73, 0.37), P(0.765, 0.85), P(0.235, 0.85)], 'none', 'stroke="#C9A24A" stroke-width="4"')
    + R(452, 140, 108, 140, '#F7F9F6', 'stroke="#3B3F3D" stroke-width="5"') + `<path d="M472 250q34-76 68-20v30h-68z" fill="#C4563B"/><circle cx="522" cy="178" r="13" fill="#E8A21C"/>`
    + shadow(560, 478, 225) + R(350, 318, 420, 96, '#33413C', 'rx="16"') + R(368, 378, 384, 66, '#42534D', 'rx="10"') + line([560, 380], [560, 442], '#33413C', 3) + R(330, 350, 46, 118, '#3A4A44', 'rx="14"') + R(744, 350, 46, 118, '#3A4A44', 'rx="14"') + R(370, 442, 380, 22, '#2B3733') + R(392, 338, 66, 56, '#E8A21C', 'rx="9" transform="rotate(-8 425 366)"') + R(668, 340, 62, 54, '#EEF1EE', 'rx="9" transform="rotate(9 700 366)"')
    + shadow(575, 548, 118, 10) + `<ellipse cx="575" cy="502" rx="112" ry="20" fill="#8A5A2D"/><ellipse cx="575" cy="497" rx="112" ry="20" fill="#B27B44"/><path d="M500 512l-12 36M650 512l12 36" stroke="#6E4522" stroke-width="7"/><path d="M552 480h30v12a8 8 0 01-8 6h-14a8 8 0 01-8-6z" fill="#F7F9F6"/>`
    + shadow(268, 470, 32, 7) + line([268, 250], [268, 468], '#2B2F2D', 6) + `<path d="M236 250l14-56h36l14 56z" fill="#F8DE8C"/>` + plant(900, 486),
  bedroom: () => curtains() + shadow(560, 560, 270, 14) + R(352, 250, 416, 130, '#7A5632', 'rx="8"') + [0, 1, 2, 3].map((i) => line([352 + 83 * (i + 1), 254], [352 + 83 * (i + 1), 376], '#5F4225', 3)).join('')
    + poly([[366, 372], [754, 372], [806, 545], [314, 545]], '#F4F6F3') + R(392, 340, 146, 52, '#FFFFFF', 'rx="16" stroke="#CFD6D2" stroke-width="2"') + R(582, 340, 146, 52, '#FFFFFF', 'rx="16" stroke="#CFD6D2" stroke-width="2"')
    + poly([[347, 432], [773, 432], [812, 562], [308, 562]], '#2F5E67') + poly([[347, 432], [773, 432], [777, 450], [343, 450]], '#E8A21C')
    + R(252, 360, 80, 84, '#8E6740') + line([252, 400], [332, 400], '#5F4225', 3) + line([292, 320], [292, 360], '#2B2F2D', 5) + `<path d="M266 322l10-42h32l10 42z" fill="#F8DE8C"/>` + R(500, 130, 120, 84, '#F7F9F6', 'stroke="#3B3F3D" stroke-width="5"') + `<path d="M508 206l34-44 24 26 16-18 30 36z" fill="#5E8B7E"/>`,
  kitchen: (o) => R(250, 110, 470, 92, o.trim) + [367, 485, 602].map((x) => line([x, 110], [x, 202], '#0003', 3)).join('') + R(250, 206, 470, 88, '#EEF1EE') + Array.from({ length: 11 }, (_, i) => line([250 + i * 43, 206], [250 + i * 43, 294], '#C3CBC7', 1.5)).join('') + line([250, 250], [720, 250], '#C3CBC7', 1.5)
    + R(240, 294, 500, 14, '#2E3432') + R(250, 308, 480, 122, o.trim) + [346, 442, 538, 634].map((x) => line([x, 308], [x, 430], '#0003', 3) + R(x - 34, 320, 22, 5, '#E8A21C')).join('') + R(440, 310, 96, 86, '#2B2F2D', 'rx="4"') + R(452, 338, 72, 46, '#59605D', 'rx="3"')
    + `<path d="M620 294v-36q0-14 16-14t16 14" fill="none" stroke="#C9CDCB" stroke-width="6"/>` + shadow(570, 566, 250, 13) + R(345, 440, 450, 18, '#F7F9F6') + R(365, 458, 410, 106, '#B27B44') + Array.from({ length: 13 }, (_, i) => line([365 + i * 33, 458], [365 + i * 33, 564], '#8A5A2D', 2)).join('')
    + [450, 570, 690].map((x) => line([x, 40], [x, 130 + 60], '#2B2F2D', 2.5) + `<path d="M${x - 24} 212q24-44 48 0z" fill="#E8A21C"/>`).join('') + `<path d="M530 440q0-26 34-26t34 26z" fill="#2F6F73"/><circle cx="552" cy="416" r="10" fill="#C4563B"/><circle cx="574" cy="412" r="11" fill="#E8A21C"/>`,
  bath: () => Array.from({ length: 10 }, (_, i) => line([150, 250 + i * 18], [1050, 250 + i * 18], '#ffffff66', 1.5)).join('') + R(150, 244, 900, 7, '#F7F9F6')
    + `<ellipse cx="440" cy="190" rx="66" ry="78" fill="#DCEBEC" stroke="#C9A24A" stroke-width="7"/><path d="M408 216l50-74M430 236l46-68" stroke="#fff" stroke-width="6" opacity=".7"/>`
    + shadow(440, 462, 120) + R(330, 330, 220, 118, '#A9743F') + line([440, 330], [440, 448], '#7E5228', 3) + R(318, 314, 244, 20, '#F7F9F6') + `<path d="M385 296h110q0 24-28 24h-54q-28 0-28-24z" fill="#fff" stroke="#CFD6D2" stroke-width="2"/><path d="M440 296v-28q0-9 22-9" fill="none" stroke="#C9A24A" stroke-width="7"/>`
    + shadow(770, 540, 190, 14) + `<path d="M590 420h360q0 104-70 112H660q-70-8-70-112z" fill="#F7F9F6"/><rect x="576" y="408" width="388" height="18" rx="9" fill="#fff" stroke="#CFD6D2" stroke-width="2"/><path d="M930 408v-66q0-12-26-12" fill="none" stroke="#C9A24A" stroke-width="8"/>` + R(640, 408, 70, 74, '#E8A21C') + plant(270, 520),
};

export const STAGES = ['على الطوب', 'التأسيس', 'المحارة', 'الأرضيات', 'الدهانات', 'الفرش'];
export function stageSvg(stage, opt = {}) {
  const o = { type: 'living', floor: 'wood', trim: '#F5F7F4', ...opt }, id = ++n, win = o.type === 'living' || o.type === 'bedroom';
  const body = [
    () => bricks(id) + windowHole(),
    () => bricks(id) + windowHole() + pipes(),
    () => plaster() + windowHole() + [[260, 350], [400, 350], [700, 350], [640, 180]].map(([x, y]) => R(x - 13, y - 10, 26, 20, '#6C7370')).join(''),
    () => plaster() + floorArt(o.floor) + windowHole('#4A504E'),
    () => painted(o) + (win ? windowHole('#F7F9F6') : '') + (win ? sockets('#F7F9F6') : ''),
    () => painted(o) + (win ? windowHole('#F7F9F6') : '') + (win ? sockets('#F7F9F6') : '') + FURNITURE[o.type](o),
  ][stage]();
  return `<svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;
}
// بيركّب كل المراحل فوق بعض ويرجّع دالة set(0..stages-1) بتكشف من اليمين للشمال
export function mountRoom(el, opt = {}, stages = [0, 1, 2, 3, 4, 5]) {
  el.classList.add('room');
  if (opt.wall) el.style.setProperty('--wall', opt.wall);
  el.innerHTML = stages.map((s) => `<div class="room-layer">${stageSvg(s, opt)}</div>`).join('') + '<div class="room-edge"></div>';
  const layers = [...el.querySelectorAll('.room-layer')], edge = el.querySelector('.room-edge');
  return (v) => {
    layers.forEach((l, i) => { const f = Math.max(0, Math.min(1, v - i + 1)); l.style.clipPath = i ? `inset(0 0 0 ${(1 - f) * 100}%)` : ''; l.style.visibility = f === 0 || v - i >= 1 ? 'hidden' : ''; });
    const f = v % 1; edge.style.left = `${(1 - f) * 100}%`; edge.hidden = f < 0.005;
  };
}
