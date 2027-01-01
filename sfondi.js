// Sfondi disegnati in SVG e particelle leggere (neve, lucine, fuochi) su canvas.

export const TEMI = [
  { id: 'natale', nome: 'Notte di Natale', colore: '#0d1f45', particelle: 'neve' },
  { id: 'albero', nome: "Sotto l'albero", colore: '#7d1020', particelle: 'luci' },
  { id: 'bosco', nome: 'Bosco innevato', colore: '#0b3b36', particelle: 'neve' },
  { id: 'capodanno', nome: 'Capodanno', colore: '#2b1140', particelle: 'fuochi' },
];

// Casualità ripetibile: lo stesso disegno a ogni apertura.
const seme = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

const stelle = (r, n, col = '#fff') => Array.from({ length: n }, () =>
  `<circle cx="${(r() * 1200) | 0}" cy="${(r() * 420) | 0}" r="${(0.8 + r() * 1.8).toFixed(1)}" fill="${col}" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`).join('');

const pino = (x, y, h, c, ombra, neve) => {
  let s = `<rect x="${x - h * 0.035}" y="${y - h * 0.1}" width="${h * 0.07}" height="${h * 0.12}" fill="#4a2b1c"/>`;
  for (let i = 0; i < 3; i++) {
    const top = y - h + i * h * 0.25, b = top + h * 0.4, w = h * (0.17 + i * 0.075);
    s += `<path d="M${x} ${top}Q${x + w * 0.4} ${b - h * 0.08} ${x + w} ${b}Q${x} ${b + h * 0.05} ${x - w} ${b}Q${x - w * 0.4} ${b - h * 0.08} ${x} ${top}" fill="${c}"/>
    <path d="M${x} ${top}Q${x + w * 0.4} ${b - h * 0.08} ${x + w} ${b}Q${x + w * 0.5} ${b + h * 0.03} ${x + w * 0.1} ${b + h * 0.025}Z" fill="${ombra}"/>`;
    if (neve) s += `<path d="M${x} ${top}Q${x - w * 0.4} ${b - h * 0.08} ${x - w} ${b}Q${x - w * 0.55} ${b - h * 0.05} ${x - w * 0.3} ${b - h * 0.09}T${x} ${top + h * 0.1}Z" fill="${neve}"/>`;
  }
  return s;
};

const casa = (x, y, w, h, muro, ombra, r) => {
  const t = h * 0.62;
  let s = `<path d="M${x} ${y}V${y - h}H${x + w}V${y}Z" fill="${muro}"/><path d="M${x + w * 0.72} ${y}V${y - h}H${x + w}V${y}Z" fill="${ombra}"/>
  <path d="M${x + w * 0.7} ${y - h - t * 0.95}h${w * 0.12}v${t * 0.7}h-${w * 0.12}Z" fill="${ombra}"/>
  <path d="M${x - w * 0.1} ${y - h + 5}L${x + w / 2} ${y - h - t}L${x + w * 1.1} ${y - h + 5}Q${x + w * 0.85} ${y - h + 14} ${x + w * 0.62} ${y - h + 5}T${x + w * 0.2} ${y - h + 6}T${x - w * 0.1} ${y - h + 5}" fill="#eef3ff"/>
  <path d="M${x + w / 2} ${y - h - t}L${x + w * 1.1} ${y - h + 5}Q${x + w * 0.9} ${y - h + 12} ${x + w * 0.72} ${y - h + 7}Z" fill="#c3d0ee"/>`;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++)
    s += `<rect x="${x + w * (0.16 + i * 0.34)}" y="${y - h * (0.8 - j * 0.42)}" width="${w * 0.18}" height="${h * 0.24}" rx="2" fill="${r() > 0.25 ? '#ffd777' : '#51618f'}"/>`;
  return s;
};

const DISEGNI = {
  natale() {
    const r = seme(7);
    const muri = [['#a8473f', '#83332f'], ['#c98a4b', '#a36b36'], ['#6d7fb5', '#536497'], ['#b65f52', '#92483e'], ['#d3a765', '#ae8449']];
    let x = -30, case_ = '';
    for (let i = 0; x < 1220; i++) {
      const w = 74 + r() * 44;
      case_ += casa(x, 726 + Math.sin(x / 150) * 10, w, 74 + r() * 50, ...muri[i % 5], r);
      x += w + 16 + r() * 34;
    }
    return `<defs><linearGradient id="c1" x2="0" y2="1"><stop stop-color="#0a1737"/><stop offset="1" stop-color="#2d4f97"/></linearGradient></defs>
    <rect width="1200" height="800" fill="url(#c1)"/>${stelle(r, 90)}
    <g class="luna"><circle cx="985" cy="130" r="58" fill="#fff3cf"/><circle cx="966" cy="116" r="10" fill="#ecdba9"/><circle cx="1004" cy="146" r="15" fill="#ecdba9"/><circle cx="1000" cy="104" r="6" fill="#ecdba9"/></g>
    <path d="M0 610Q180 470 360 580T720 560T1200 540V800H0Z" fill="#355796"/><path d="M0 660Q240 560 480 640T960 610T1200 640V800H0Z" fill="#6f8ec6"/>
    ${case_}${pino(150, 752, 150, '#1f5f4c', '#174a3c', '#eef3ff')}${pino(640, 758, 180, '#1f5f4c', '#174a3c', '#eef3ff')}${pino(1060, 754, 150, '#1f5f4c', '#174a3c', '#eef3ff')}
    <path d="M0 735Q200 705 420 738T860 732T1200 726V800H0Z" fill="#eef3ff"/><path d="M0 772Q300 742 620 774T1200 762V800H0Z" fill="#cbd8f3"/>`;
  },
  albero() {
    const pal = (x, l, R, c, o) => `<path d="M${x} 0V${l}" stroke="#f0c65a" stroke-width="2"/><rect x="${x - 8}" y="${l - 5}" width="16" height="13" rx="3" fill="#f0c65a"/>
    <circle cx="${x}" cy="${l + R + 5}" r="${R}" fill="${c}"/><path d="M${x + R * 0.35} ${l + 5 + R * 0.06}A${R} ${R} 0 0 1 ${x - R * 0.7} ${l + 5 + R * 1.71}A${R * 1.12} ${R * 1.12} 0 0 0 ${x + R * 0.35} ${l + 5 + R * 0.06}" fill="${o}"/>
    <ellipse cx="${x - R * 0.36}" cy="${l + 5 + R * 0.6}" rx="${R * 0.17}" ry="${R * 0.27}" transform="rotate(35 ${x - R * 0.36} ${l + 5 + R * 0.6})" fill="#fff" opacity=".7"/>`;
    const pacco = (x, y, w, h, c, o, n) => `<path d="M${x} ${y}V${y - h}h${w}V${y}Z" fill="${c}"/><path d="M${x + w * 0.75} ${y}V${y - h}h${w * 0.25}V${y}Z" fill="${o}"/>
    <path d="M${x - 5} ${y - h}h${w + 10}v-${h * 0.18}h-${w + 10}Z" fill="${c}"/><path d="M${x + w * 0.42} ${y}v-${h * 1.18}h${w * 0.16}V${y}Z" fill="${n}"/>
    <path d="M${x + w / 2} ${y - h * 1.18}q-${w * 0.38}-${h * 0.46}-${w * 0.36}-${h * 0.08}T${x + w / 2} ${y - h * 1.18}q${w * 0.38}-${h * 0.46} ${w * 0.36}-${h * 0.08}T${x + w / 2} ${y - h * 1.18}" fill="none" stroke="${n}" stroke-width="7"/>`;
    const r = seme(11);
    let rami = '';
    for (let i = 0; i < 230; i++) {
      const x = r() * 1240 - 20, y = 34 + Math.sin(x / 95) * 15, a = 0.4 + r() * 2.3, l = 32 + r() * 40;
      rami += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l${(Math.cos(a) * l).toFixed(0)} ${(Math.sin(a) * l * 0.85).toFixed(0)}" stroke="${['#0f5a3f', '#177552', '#0b4631'][i % 3]}"/>`;
    }
    return `<defs><linearGradient id="c2" x2="0" y2="1"><stop stop-color="#8f1426"/><stop offset="1" stop-color="#66091a"/></linearGradient></defs>
    <rect width="1200" height="800" fill="url(#c2)"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${i * 100 + 50} 0V690" stroke="#ffffff0c" stroke-width="50"/>`).join('')}
    <rect y="690" width="1200" height="110" fill="#4a2115"/><rect y="690" width="1200" height="9" fill="#7a3d26"/>
    ${pal(95, 150, 34, '#e8b93f', '#bd8a1c')}${pal(255, 96, 26, '#1b7f5b', '#125c41')}${pal(1105, 160, 36, '#e8b93f', '#bd8a1c')}${pal(955, 100, 27, '#f2e7d2', '#cdbb99')}${pal(600, 80, 24, '#1b7f5b', '#125c41')}
    <g stroke-width="8" stroke-linecap="round">${rami}</g>
    ${pacco(40, 762, 130, 100, '#17694d', '#0f4f39', '#f0c65a')}${pacco(150, 778, 100, 66, '#f2e7d2', '#cdbb99', '#c62f3b')}${pacco(470, 770, 110, 70, '#d59d2b', '#ad7b19', '#8f1426')}${pacco(690, 776, 90, 88, '#17694d', '#0f4f39', '#f2e7d2')}${pacco(960, 772, 140, 82, '#f2e7d2', '#cdbb99', '#17694d')}${pacco(1075, 780, 100, 118, '#d59d2b', '#ad7b19', '#8f1426')}`;
  },
  bosco() {
    const r = seme(23);
    const fila = (n, y, h, c, o, nv) => Array.from({ length: n }, (_, i) => pino((i + 0.5) * (1200 / n) + (r() - 0.5) * 50, y + r() * 16, h * (0.75 + r() * 0.5), c, o, nv)).join('');
    return `<defs><linearGradient id="c3" x2="0" y2="1"><stop stop-color="#062a2b"/><stop offset="1" stop-color="#2f8574"/></linearGradient><linearGradient id="a3" x2="0" y2="1"><stop stop-color="#7ef0b8" stop-opacity="0"/><stop offset="1" stop-color="#7ef0b8" stop-opacity=".42"/></linearGradient></defs>
    <rect width="1200" height="800" fill="url(#c3)"/>${stelle(r, 80)}
    <path d="M0 210Q200 90 420 190T820 150T1200 230V40Q1000-20 800 30T400 50T0 20Z" fill="url(#a3)"/><path d="M200 340Q460 220 700 310T1200 330V190Q960 130 720 190T200 200Z" fill="url(#a3)" opacity=".7"/>
    ${fila(15, 640, 190, '#3f8f7d', '#357f6f')}<path d="M0 632Q300 600 600 632T1200 622V800H0Z" fill="#a5cfc4"/>
    ${fila(9, 706, 260, '#17614f', '#104a3d', '#dff3ec')}<path d="M0 702Q260 664 560 704T1200 690V800H0Z" fill="#dff3ec"/>
    ${pino(60, 790, 400, '#0c4438', '#07332a', '#f4fffb')}${pino(1150, 795, 440, '#0c4438', '#07332a', '#f4fffb')}<path d="M0 768Q300 738 620 770T1200 756V800H0Z" fill="#f4fffb"/>`;
  },
  capodanno() {
    const r = seme(41);
    const citta = (c, base, hh, luci) => {
      let x = -20, s = '';
      while (x < 1220) {
        const w = 46 + r() * 60, h = hh * (0.45 + r() * 0.75);
        s += `<path d="M${x} 800V${base - h}h${w}V800Z" fill="${c}"/>`;
        if (r() > 0.7) s += `<path d="M${x + w / 2} ${base - h}v-34" stroke="${c}" stroke-width="4"/>`;
        if (luci) for (let y = base - h + 14; y < 780; y += 22) for (let k = 9; k < w - 12; k += 16) if (r() > 0.55) s += `<path d="M${(x + k).toFixed(0)} ${y.toFixed(0)}h7v10h-7z" fill="${r() > 0.3 ? '#ffd777' : '#ff9fc4'}"/>`;
        x += w + 2;
      }
      return s;
    };
    const fuoco = (x, y, R, c) => Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2, d = R * (i % 2 ? 1 : 0.72), p = (k) => `${(x + Math.cos(a) * d * k).toFixed(0)} ${(y + Math.sin(a) * d * k + k * k * 10).toFixed(0)}`;
      return `<path d="M${p(0.3)}L${p(0.92)}" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><circle cx="${p(1).split(' ')[0]}" cy="${p(1).split(' ')[1]}" r="4" fill="${c}"/>`;
    }).join('');
    return `<defs><linearGradient id="c4" x2="0" y2="1"><stop stop-color="#1c0a30"/><stop offset="1" stop-color="#8a2f74"/></linearGradient></defs>
    <rect width="1200" height="800" fill="url(#c4)"/>${stelle(r, 60)}
    ${fuoco(210, 190, 120, '#ffd35a')}${fuoco(960, 170, 145, '#ff6fa5')}${fuoco(600, 120, 85, '#8fe3ff')}
    ${citta('#5e2360', 690, 190)}${citta('#2a0f3d', 740, 200, true)}`;
  },
};

// Ogni copia ha i propri id: un gradiente dentro una parte nascosta non si vedrebbe altrove.
let copie = 0;
export function disegno(id) {
  const k = `-${++copie}`;
  const svg = DISEGNI[id]().replace(/id="([ac]\d)"/g, `id="$1${k}"`).replace(/url\(#([ac]\d)\)/g, `url(#$1${k})`);
  return `<svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${svg}</svg>`;
}

// Babbo Natale sulla slitta che attraversa il cielo, davanti alla luna. Sta in un livello
// a parte, allineato al disegno, così l'animazione non ridisegna tutto lo sfondo.
const renna = (x, y, naso) => `<g transform="translate(${x} ${y})">
  <path d="M8 30L-2 44M16 32L14 46M38 32L46 44M44 29L58 38" stroke="#6b4226" stroke-width="4" stroke-linecap="round" fill="none"/>
  <ellipse cx="25" cy="26" rx="21" ry="10" fill="#9a6337"/><path d="M4 22l-7-5 9 1z" fill="#f3e3c8"/>
  <path d="M38 24L47 8l9 3-8 18z" fill="#9a6337"/><ellipse cx="55" cy="10" rx="11" ry="7" transform="rotate(18 55 10)" fill="#9a6337"/>
  <path d="M50 4Q46-8 38-10M47-4l-7 1M53 3Q54-9 62-13M54-6l7 0" stroke="#e8cf9a" stroke-width="2.5" stroke-linecap="round" fill="none"/>
  <circle cx="56" cy="8" r="1.6" fill="#24140a"/><circle cx="65" cy="14" r="${naso ? 4 : 2.4}" fill="${naso ? '#ff4136' : '#4a2b1c'}"/></g>`;

export const volo = (id) => (id !== 'natale' ? '' : `<div class="volo-cielo" aria-hidden="true"><div class="volo-corsa"><svg class="volo-slitta" viewBox="-6 -20 366 100">
  <path d="M82 48Q150 62 190 40T262 38T318 30" stroke="#f6c945" stroke-width="2" fill="none"/>
  <path d="M4 66Q8 76 22 76H80Q96 76 96 62" stroke="#f6c945" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M26 66v10M68 66v10" stroke="#f6c945" stroke-width="3"/>
  <ellipse cx="22" cy="32" rx="17" ry="20" transform="rotate(-20 22 32)" fill="#8a5a33"/><path d="M20 12l-5-9M22 12l6-8" stroke="#e8cf9a" stroke-width="3" stroke-linecap="round"/>
  <path d="M38 50Q36 24 55 22T72 50Z" fill="#d8303c"/><path d="M62 34l18 8" stroke="#d8303c" stroke-width="8" stroke-linecap="round"/><circle cx="81" cy="43" r="4" fill="#1f5f4c"/>
  <circle cx="57" cy="16" r="9" fill="#f1c7a3"/><path d="M48 17Q49 34 60 31T67 18Q58 24 48 17Z" fill="#fff"/>
  <path d="M47 12Q52-6 68 2L64 9Q58 6 56 11Z" fill="#d8303c"/><path d="M47 11Q57 6 67 12" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="69" cy="3" r="4" fill="#fff"/><circle cx="61" cy="15" r="1.4" fill="#24140a"/>
  <path d="M2 38Q4 66 30 66H78Q94 66 94 48Q86 54 78 44H34Q24 30 2 38Z" fill="#b71f2c" stroke="#f6c945" stroke-width="3"/>
  ${renna(130, 20)}${renna(205, 14)}${renna(282, 8, true)}</svg></div></div>`);

export function Particelle(canvas) {
  const cx = canvas.getContext('2d');
  const fermo = matchMedia('(prefers-reduced-motion: reduce)');
  let tipo = 'neve', L = 0, A = 0, pezzi = [], coriandoli = [], id = 0, prima = 0, prossimo = 0;
  const c = Math.random;

  function misura() {
    const d = Math.min(devicePixelRatio || 1, 2);
    L = innerWidth; A = innerHeight;
    canvas.width = L * d; canvas.height = A * d;
    cx.setTransform(d, 0, 0, d, 0, 0);
    semina();
  }
  function semina() {
    pezzi = [];
    if (tipo === 'neve') for (let i = 0; i < Math.min(90, L / 9); i++) pezzi.push({ x: c() * L, y: c() * A, r: 1 + c() * 2.6, v: 18 + c() * 34, f: c() * 6 });
    if (tipo === 'luci') {
      const n = Math.max(12, Math.round(L / 46));
      for (let i = 0; i <= n; i++) pezzi.push({ x: (i / n) * L, y: 20 + Math.abs(Math.sin(i * 0.75)) * 26, f: c() * 6, c: ['#ffd35a', '#ff6b5e', '#7fd6ff', '#8df0a6'][i % 4] });
    }
  }
  function scoppio(x, y, col, n, forza) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, v = forza * (0.6 + c() * 0.5);
      pezzi.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, d: 1.2 + c() * 0.7, c: col });
    }
  }
  function passo(t) {
    id = requestAnimationFrame(passo);
    if (t - prima < 30) return; // circa 30 fotogrammi al secondo bastano
    const dt = Math.min(0.06, (t - prima) / 1000);
    prima = t;
    cx.clearRect(0, 0, L, A);
    if (tipo === 'neve') {
      cx.fillStyle = '#ffffffc8';
      cx.beginPath();
      for (const p of pezzi) {
        p.y += p.v * dt; p.x += Math.sin(t / 1400 + p.f) * 0.35;
        if (p.y > A + 5) { p.y = -5; p.x = c() * L; }
        cx.moveTo(p.x + p.r, p.y); cx.arc(p.x, p.y, p.r, 0, 6.283);
      }
      cx.fill();
    } else if (tipo === 'luci') {
      for (const p of pezzi) {
        const k = 0.45 + 0.55 * Math.sin(t / 650 + p.f) ** 2;
        cx.fillStyle = p.c;
        cx.globalAlpha = k * 0.25; cx.beginPath(); cx.arc(p.x, p.y, 13, 0, 6.283); cx.fill();
        cx.globalAlpha = 0.4 + k * 0.6; cx.beginPath(); cx.arc(p.x, p.y, 5, 0, 6.283); cx.fill();
      }
      cx.globalAlpha = 1;
    } else if (tipo === 'fuochi') {
      if (t > prossimo) {
        prossimo = t + 1300 + c() * 1800;
        scoppio(L * (0.1 + c() * 0.8), A * (0.08 + c() * 0.3), ['#ffd35a', '#ff6fa5', '#8fe3ff', '#fff'][(c() * 4) | 0], 30, 110);
      }
      pezzi = pezzi.filter((p) => (p.t += dt) < p.d);
      for (const p of pezzi) {
        p.vy += 45 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt;
        cx.globalAlpha = 1 - p.t / p.d; cx.fillStyle = p.c; cx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      }
      cx.globalAlpha = 1;
    }
    if (coriandoli.length) {
      coriandoli = coriandoli.filter((p) => p.y < A + 20);
      for (const p of coriandoli) {
        p.vy += 260 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += Math.min(p.vy, 260) * dt; p.g += dt * p.s;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.g); cx.fillStyle = p.c;
        cx.fillRect(-5, -4 * Math.cos(p.g * 2), 10, 8 * Math.cos(p.g * 2)); cx.restore();
      }
    }
  }
  function gira() {
    cancelAnimationFrame(id);
    cx.clearRect(0, 0, L, A);
    if (!fermo.matches && !document.hidden) id = requestAnimationFrame(passo);
  }
  addEventListener('resize', misura);
  document.addEventListener('visibilitychange', gira);
  fermo.addEventListener?.('change', gira);
  misura(); gira();
  return {
    tema(t) { tipo = t; semina(); gira(); },
    festa() {
      if (fermo.matches) return;
      for (let i = 0; i < 130; i++) coriandoli.push({ x: L / 2 + (c() - 0.5) * L * 0.5, y: A * 0.5, vx: (c() - 0.5) * L * 0.9, vy: -200 - c() * 420, g: c() * 6, s: 2 + c() * 6, c: ['#f6c945', '#d8303c', '#fff', '#1b9a6c', '#7fd6ff'][i % 5] });
    },
  };
}
