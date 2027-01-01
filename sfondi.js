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
  // Capodanno a Bari, di notte: San Nicola sopra la città vecchia, il Teatro Margherita
  // sull'acqua e i lampioni del lungomare. I fuochi li lancia la parte animata.
  capodanno() {
    const r = seme(41);
    const f = (n) => n.toFixed(0);
    const finestra = (x, y, w = 9, h = 14, c = '#ffd27a') => `<path d="M${f(x)} ${f(y + h)}V${f(y + w / 2)}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${f(y + h)}Z" fill="${c}"/>`;
    const scoppio = (x, y, R, c) => `<circle cx="${x}" cy="${y}" r="${R * 1.5}" fill="${c}" opacity=".1"/>` + Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * Math.PI * 2, d = R * (i % 2 ? 1 : 0.68);
      const px = (k) => f(x + Math.cos(a) * d * k), py = (k) => f(y + Math.sin(a) * d * k + k * k * 12);
      return `<path d="M${px(0.35)} ${py(0.35)}L${px(0.9)} ${py(0.9)}" stroke="${c}" stroke-width="3" stroke-linecap="round" opacity=".8"/><circle cx="${px(1)}" cy="${py(1)}" r="3.5" fill="${c}"/>`;
    }).join('');

    // Case della città vecchia: intonaci caldi, tetti piatti, finestre accese.
    const muri = [['#e8a87c', '#b9765e'], ['#f0c38e', '#c08f68'], ['#d98b7f', '#a96265'], ['#efd3a6', '#bfa07c'], ['#c9907f', '#996669']];
    let case_ = '';
    for (let x = -30, i = 0; x < 1220; i++) {
      const w = 52 + r() * 46, h = 46 + r() * 52, [muro, ombra] = muri[i % 5], y = 692 - h;
      case_ += `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h + 10)}" rx="5" fill="${muro}"/><rect x="${f(x + w * 0.72)}" y="${f(y)}" width="${f(w * 0.28)}" height="${f(h + 10)}" rx="4" fill="${ombra}"/>
      <rect x="${f(x - 3)}" y="${f(y - 4)}" width="${f(w + 6)}" height="9" rx="4.5" fill="#f7e2c4"/>`;
      for (let yy = y + 14; yy < 670; yy += 28) for (let xx = x + 9; xx < x + w - 14; xx += 20) if (r() > 0.4) case_ += finestra(xx, yy);
      x += w - 2;
    }

    // Basilica di San Nicola: facciata a salienti, rosone, tre portali e le due torri diverse.
    const nicola = `<g>
      <circle cx="530" cy="600" r="150" fill="url(#a4)"/>
      <rect x="432" y="516" width="52" height="180" rx="4" fill="url(#c5)"/><path d="M428 518h60l-8-16h-44Z" fill="#f3dfc0"/>
      <rect x="578" y="496" width="54" height="200" rx="4" fill="url(#c5)"/><path d="M574 498L605 466L636 498Z" fill="#c8775c"/>
      ${finestra(448, 540, 18, 30)}${finestra(448, 590, 18, 30)}${finestra(596, 520, 18, 30)}${finestra(596, 574, 18, 30)}
      <path d="M472 696V570L494 558V536L532 500L570 536V558L592 570V696Z" fill="url(#c6)"/>
      <path d="M470 572L495 558V537L532 501L569 537V558L594 572" stroke="#fff0d2" stroke-width="6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="532" cy="558" r="17" fill="#ffd27a" stroke="#a96a4d" stroke-width="4"/><path d="M532 541v34M515 558h34M520 546l24 24M544 546l-24 24" stroke="#a96a4d" stroke-width="2"/>
      ${finestra(505, 590, 12, 26)}${finestra(547, 590, 12, 26)}
      <path d="M515 696V652a17 17 0 0 1 34 0V696Z" fill="#6b3a34"/><path d="M482 696V668a11 11 0 0 1 22 0V696Z M560 696V668a11 11 0 0 1 22 0V696Z" fill="#6b3a34"/></g>`;

    // Teatro Margherita: sul mare, rosso e crema, cupola al centro e due torrette.
    const torretta = (x) => `<rect x="${x}" y="592" width="44" height="106" rx="5" fill="#c9545a"/><rect x="${x - 4}" y="586" width="52" height="12" rx="6" fill="#f6e3c4"/>
      <path d="M${x + 2} 588q20-42 40 0Z" fill="#7fb3ad"/><path d="M${x + 22} 558v-14" stroke="#f6c945" stroke-width="4" stroke-linecap="round"/>${finestra(x + 13, 610, 18, 30)}${finestra(x + 13, 652, 18, 30)}`;
    const margherita = `<g>
      <circle cx="758" cy="640" r="140" fill="url(#a4)"/>
      <path d="M660 718v-22M700 718v-22M740 718v-22M780 718v-22M820 718v-22M856 718v-22" stroke="#7a4a55" stroke-width="10"/>
      <rect x="646" y="692" width="224" height="14" rx="7" fill="#f6e3c4"/>
      <rect x="672" y="620" width="172" height="76" rx="6" fill="#d9666a"/><rect x="668" y="612" width="180" height="14" rx="7" fill="#f6e3c4"/>
      ${[690, 718, 786, 814].map((x) => finestra(x, 642, 16, 36)).join('')}
      <rect x="722" y="584" width="72" height="112" rx="6" fill="#f0d9b6"/><path d="M714 590L758 562L802 590Z" fill="#f6e3c4"/>
      <path d="M728 566q30-66 60 0Z" fill="#7fb3ad"/><path d="M742 558q6-26 22-34" stroke="#bfe0d8" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M758 533v-18" stroke="#f6c945" stroke-width="4" stroke-linecap="round"/>
      ${finestra(742, 636, 32, 60)}${finestra(732, 598, 12, 22)}${finestra(752, 598, 12, 22)}${finestra(772, 598, 12, 22)}
      ${torretta(652)}${torretta(820)}</g>`;

    // Lampione del lungomare: palo in ghisa, due bracci e tre globi.
    const lampione = (x) => `<circle cx="${x}" cy="664" r="62" fill="url(#a4)"/>
      <path d="M${x} 792V668M${x - 26} 680q2 20 26 16q24 4 26-16" stroke="#17142e" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M${x - 11} 792h22l-5-18h-12Z" fill="#17142e"/>
      ${[[-26, 670], [0, 656], [26, 670]].map(([d, y]) => `<circle cx="${x + d}" cy="${y}" r="11" fill="#fff0bd"/><circle cx="${x + d - 3}" cy="${y - 3}" r="3.5" fill="#fff"/><path d="M${x + d - 7} ${y + 11}h14" stroke="#17142e" stroke-width="5" stroke-linecap="round"/>`).join('')}`;

    const riflessi = Array.from({ length: 70 }, () => {
      const y = 712 + r() * 44;
      return `<path d="M${f(r() * 1180)} ${f(y)}h${f(8 + r() * 30)}" stroke="${['#ffd27a', '#ffd27a', '#ff9fb2', '#8fd8ff'][(r() * 4) | 0]}" stroke-width="3" stroke-linecap="round" opacity="${(0.25 + r() * 0.5).toFixed(2)}"/>`;
    }).join('');

    return `<defs><linearGradient id="c4" x2="0" y2="1"><stop stop-color="#140a33"/><stop offset=".55" stop-color="#3d2470"/><stop offset="1" stop-color="#d4688a"/></linearGradient>
    <linearGradient id="c5" x2="1" y2="0"><stop stop-color="#f1cfa0"/><stop offset="1" stop-color="#b9806a"/></linearGradient>
    <linearGradient id="c6" x2="0" y2="1"><stop stop-color="#f7dcae"/><stop offset="1" stop-color="#d79b76"/></linearGradient>
    <linearGradient id="c7" x2="0" y2="1"><stop stop-color="#3b3a86"/><stop offset="1" stop-color="#121640"/></linearGradient>
    <radialGradient id="a4"><stop stop-color="#ffd890" stop-opacity=".55"/><stop offset="1" stop-color="#ffd890" stop-opacity="0"/></radialGradient></defs>
    <rect width="1200" height="800" fill="url(#c4)"/>${stelle(r, 70)}
    <g class="fermi">${scoppio(230, 200, 100, '#ffd35a')}${scoppio(950, 170, 125, '#ff6fa5')}${scoppio(610, 130, 70, '#8fe3ff')}</g>
    ${case_}${nicola}
    <rect y="686" width="1200" height="20" rx="8" fill="#8d6a72"/><rect y="700" width="1200" height="100" fill="url(#c7)"/>
    ${riflessi}${margherita}
    <path d="M0 756H1200V800H0Z" fill="#4b3a5c"/><rect y="750" width="1200" height="14" rx="7" fill="#c7a6a8"/>
    ${[130, 420, 642, 960, 1110].map(lampione).join('')}`;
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
// Ogni zampa ruota dall'anca (il primo punto); "fase" sfasa il galoppo tra una renna e l'altra.
const zampa = (tipo, d, ritardo) => `<path class="zampa ${tipo}" style="animation-delay:-${ritardo.toFixed(2)}s" d="${d}" stroke="#6b4226" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const renna = (x, y, fase, naso) => `<g transform="translate(${x} ${y})"><g class="galoppo" style="animation-delay:-${fase}s">
  ${zampa('dietro', 'M10 30L5 38L4 46', fase + 0.08)}${zampa('davanti', 'M39 31L43 38L44 46', fase + 0.08)}
  ${zampa('dietro', 'M17 32L13 40L12 47', fase)}${zampa('davanti', 'M34 32L37 40L38 47', fase)}
  <ellipse cx="25" cy="26" rx="21" ry="10" fill="#9a6337"/><path d="M4 22l-7-5 9 1z" fill="#f3e3c8"/>
  <path d="M38 24L47 8l9 3-8 18z" fill="#9a6337"/><ellipse cx="55" cy="10" rx="11" ry="7" transform="rotate(18 55 10)" fill="#9a6337"/>
  <path d="M50 4Q46-8 38-10M47-4l-7 1M53 3Q54-9 62-13M54-6l7 0" stroke="#e8cf9a" stroke-width="2.5" stroke-linecap="round" fill="none"/>
  <circle cx="56" cy="8" r="1.6" fill="#24140a"/><circle cx="65" cy="14" r="${naso ? 4 : 2.4}" fill="${naso ? '#ff4136' : '#4a2b1c'}"/></g></g>`;

export const volo = (id) => (id !== 'natale' ? '' : `<div class="volo-cielo" aria-hidden="true"><div class="volo-corsa"><svg class="volo-slitta" viewBox="-6 -20 366 100">
  <path d="M82 48Q150 62 190 40T262 38T318 30" stroke="#f6c945" stroke-width="2" fill="none"/>
  <path d="M4 66Q8 76 22 76H80Q96 76 96 62" stroke="#f6c945" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M26 66v10M68 66v10" stroke="#f6c945" stroke-width="3"/>
  <ellipse cx="22" cy="32" rx="17" ry="20" transform="rotate(-20 22 32)" fill="#8a5a33"/><path d="M20 12l-5-9M22 12l6-8" stroke="#e8cf9a" stroke-width="3" stroke-linecap="round"/>
  <path d="M38 50Q36 24 55 22T72 50Z" fill="#d8303c"/><path d="M62 34l18 8" stroke="#d8303c" stroke-width="8" stroke-linecap="round"/><circle cx="81" cy="43" r="4" fill="#1f5f4c"/>
  <circle cx="57" cy="16" r="9" fill="#f1c7a3"/><path d="M48 17Q49 34 60 31T67 18Q58 24 48 17Z" fill="#fff"/>
  <path d="M47 12Q52-6 68 2L64 9Q58 6 56 11Z" fill="#d8303c"/><path d="M47 11Q57 6 67 12" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="69" cy="3" r="4" fill="#fff"/><circle cx="61" cy="15" r="1.4" fill="#24140a"/>
  <path d="M2 38Q4 66 30 66H78Q94 66 94 48Q86 54 78 44H34Q24 30 2 38Z" fill="#b71f2c" stroke="#f6c945" stroke-width="3"/>
  ${renna(130, 20, 0)}${renna(205, 14, 0.22)}${renna(282, 8, 0.44, true)}</svg></div></div>`);

export function Particelle(canvas) {
  const cx = canvas.getContext('2d');
  const fermo = matchMedia('(prefers-reduced-motion: reduce)');
  let tipo = 'neve', L = 0, A = 0, pezzi = [], razzi = [], coriandoli = [], id = 0, prima = 0, prossimo = 0;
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
    razzi = [];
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
      // Ogni tanto parte un razzo dalla città; in cima esplode.
      if (t > prossimo) {
        prossimo = t + 700 + c() * 1100;
        const x = L * (0.12 + c() * 0.76), y = A * 0.74, meta = A * (0.08 + c() * 0.28);
        razzi.push({ x, y, meta, vx: (c() - 0.5) * 40, vy: -(y - meta) / (0.9 + c() * 0.4), c: ['#ffd35a', '#ff6fa5', '#8fe3ff', '#9dff9d', '#fff'][(c() * 5) | 0] });
      }
      cx.lineCap = 'round';
      razzi = razzi.filter((p) => {
        p.x += p.vx * dt; p.y += p.vy * dt;
        cx.strokeStyle = p.c; cx.lineWidth = 2.5;
        cx.globalAlpha = 0.5; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * 0.09, p.y - p.vy * 0.09); cx.stroke();
        cx.globalAlpha = 1; cx.fillStyle = '#fff'; cx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
        if (p.y > p.meta) return true;
        const forza = Math.min(190, Math.max(90, L * 0.15));
        scoppio(p.x, p.y, p.c, 44, forza);
        scoppio(p.x, p.y, '#fff2c0', 18, forza * 0.5);
        return false;
      });
      pezzi = pezzi.filter((p) => (p.t += dt) < p.d);
      for (const p of pezzi) {
        const px = p.x, py = p.y;
        p.vy += 55 * dt; p.vx *= 0.975; p.vy *= 0.975; p.x += p.vx * dt; p.y += p.vy * dt;
        cx.globalAlpha = 1 - p.t / p.d; cx.strokeStyle = p.c; cx.lineWidth = 2.5;
        cx.beginPath(); cx.moveTo(px - (p.x - px) * 2, py - (p.y - py) * 2); cx.lineTo(p.x, p.y); cx.stroke();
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
