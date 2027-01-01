import * as G from './gioco.js';
import { TEMI, disegno, volo, Particelle } from './sfondi.js';
import * as S from './suoni.js';
import { Telefoni } from './telefoni.js';
import { $, el, euro, elenco, vincita } from './dom.js';

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const calmo = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- stato, salvato a ogni modifica ----------

const CHIAVE = 'tombola-v1';
let p = G.nuovaPartita();
let opz = { tema: 'natale', voce: true, cifre: false, effetti: true, ritmo: 8 };
try {
  const s = JSON.parse(localStorage.getItem(CHIAVE));
  if (s?.partita?.versione === 1) p = { ...p, ...s.partita };
  if (s?.opzioni) opz = { ...opz, ...s.opzioni };
} catch { /* primo avvio o memoria non disponibile */ }
function salva() {
  try { localStorage.setItem(CHIAVE, JSON.stringify({ partita: p, opzioni: opz })); } catch { /* si gioca lo stesso */ }
  telefoni?.aggiorna();
}
// Si crea più sotto, quando il resto del cartellone è pronto.
let telefoni = null;
// Vero mentre il numero estratto sta ancora girando sul palco.
let inGiro = false;

const particelle = Particelle($('particelle'));
function applicaTema(id) {
  const t = TEMI.find((x) => x.id === id) || TEMI[0];
  opz.tema = t.id;
  document.documentElement.dataset.tema = t.id;
  document.querySelector('meta[name=theme-color]').content = t.colore;
  $('sfondo').innerHTML = disegno(t.id) + volo(t.id);
  particelle.tema(t.particelle);
  document.querySelectorAll('.temi button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === t.id));
}
document.querySelectorAll('.temi').forEach((box) => {
  for (const t of TEMI) {
    const b = el('button', { type: 'button', 'data-id': t.id, onclick: () => { applicaTema(t.id); salva(); } });
    b.innerHTML = disegno(t.id);
    b.append(el('span', {}, t.nome));
    box.append(b);
  }
});

// ---------- preparazione ----------

function mostra(fase) {
  p.fase = fase;
  for (const id of ['preparazione', 'gioco', 'fine']) $(id).hidden = id !== fase;
  if (fase !== 'gioco') fermaAuto();
  if (fase === 'preparazione') disegnaPreparazione();
  if (fase === 'gioco') { inPausa = false; disegnaTabellone(); disegnaPremi(); tieniAcceso(); }
  if (fase === 'fine') disegnaFine();
  scrollTo(0, 0);
  salva();
}

const MODI = [
  { id: 'quote', nome: 'Montepremi', nota: 'Chi gioca paga le cartelle, i premi dipendono da quante se ne vendono' },
  { id: 'fissi', nome: 'Premi fissi', nota: 'Cartelle gratis, i premi li decidi tu' },
  { id: 'finti', nome: 'Euro finti', nota: 'Ognuno ha un budget virtuale, niente soldi veri' },
];
function scegliModo(id) {
  if (p.estratti.length || p.modo === id) return;
  const prima = p.modo;
  p.modo = id;
  // Con gli euro finti le cartelle si comprano: si parte da zero.
  if (id === 'finti') for (const g of p.partecipanti) { apriConto(g); g.cartelle = 0; }
  else if (prima === 'finti') for (const g of p.partecipanti) g.cartelle ||= 1;
  if (id === 'fissi') for (const g of p.partecipanti) if (g.telefono) g.cartelle = Math.min(g.cartelle, p.massimo);
  disegnaPreparazione();
  $(`modo-${id}`).focus();
}
$('modi').append(...MODI.map((m) => el('button', { type: 'button', id: `modo-${m.id}`, onclick: () => scegliModo(m.id) }, m.nome, el('small', {}, m.nota))));

// Chi non ha ancora un conto in euro finti riceve il budget di partenza.
const apriConto = (g, quanti = p.budget) => { if (g.ricevuti === undefined) G.ricarica(p, g.id, quanti); };
const finti = () => p.modo === 'finti';

// Il cartellone che gioca deve potersi pagare le sue sei cartelle.
function contoBanco() {
  if (!finti()) return true;
  if (p.cartelloneGioca && !p.banco.ricevuti) G.ricarica(p, G.CARTELLONE, p.budget);
  const basta = !p.banco.ricevuti || G.puoAvere(p, G.CARTELLONE) >= 6;
  if (!basta && !p.estratti.length) p.cartelloneGioca = false;
  return basta;
}
const comprato = () => p.partecipanti.some((g) => g.cartelle > 0);

function disegnaModo() {
  const fissi = p.modo === 'fissi';
  for (const m of MODI) {
    $(`modo-${m.id}`).setAttribute('aria-pressed', String(p.modo === m.id));
    $(`modo-${m.id}`).disabled = p.estratti.length > 0;
  }
  $('modo-bloccato').hidden = !p.estratti.length;
  $('riga-arrotonda').hidden = $('montepremi').hidden = fissi;
  $('riga-prezzo').hidden = fissi || finti();
  $('conti-finti').hidden = !finti();
  $('riga-massimo').hidden = $('da-preparare').hidden = !fissi;
  $('massimo').textContent = p.massimo;
  $('massimo-meno').disabled = p.massimo <= 1;
  $('massimo-piu').disabled = p.massimo >= 12;
  const banco = contoBanco();
  $('cartellone-gioca').checked = p.cartelloneGioca;
  $('cartellone-gioca').disabled = !banco && !p.cartelloneGioca;
  $('nota-banco').textContent = !finti() ? 'Vale come 6 cartelle di chi tiene il banco'
    : !banco ? 'Non ha abbastanza euro finti per 6 cartelle'
    : p.banco.ricevuti ? `Compra 6 cartelle. Restano ${euro(G.disponibile(p, G.CARTELLONE))} finti` : 'Compra 6 cartelle con il suo budget';
  if (!finti()) return;
  $('budget').textContent = euro(p.budget);
  $('budget-meno').disabled = p.budget <= 100;
  $('budget-piu').disabled = p.budget >= 5000;
  $('costo').textContent = euro(p.prezzo);
  $('costo-meno').disabled = comprato() || p.prezzo <= G.MONETA;
  $('costo-piu').disabled = comprato() || p.prezzo >= 500;
  $('nota-costo').textContent = comprato() ? 'Si cambia prima che qualcuno compri'
    : `Con ${euro(p.budget)} finti, ${Math.floor(p.budget / p.prezzo)} cartelle`;
  const quanti = p.partecipanti.filter((g) => g.cartelle > 0).length;
  $('comprato').textContent = `${p.serata ? `Partita ${p.serata + 1} della serata. ` : ''}${p.partecipanti.length ? `Hanno comprato in ${quanti} su ${p.partecipanti.length}.` : ''}`;
}
$('budget-meno').onclick = () => { p.budget = Math.max(100, p.budget - 50); disegnaPartecipanti(); };
$('budget-piu').onclick = () => { p.budget = Math.min(5000, p.budget + 50); disegnaPartecipanti(); };
const cambiaCosto = (d) => { p.prezzo = Math.min(500, Math.max(G.MONETA, Math.round(p.prezzo / G.MONETA) * G.MONETA + d)); disegnaPartecipanti(); };
$('costo-meno').onclick = () => cambiaCosto(-G.MONETA);
$('costo-piu').onclick = () => cambiaCosto(G.MONETA);

let daRicaricare = null;
function apriRicarica(g) {
  daRicaricare = g.id;
  $('dr-titolo').textContent = `Ricarica ${g.nome}`;
  $('d-ricarica').showModal();
}
$('dr-quanti').append(...[100, 200, 500].map((v) => el('button', { type: 'button', class: 'primario', onclick: () => {
  G.ricarica(p, daRicaricare, v);
  $('d-ricarica').close();
  disegnaPartecipanti();
} }, `+${euro(v)}`)));
$('dr-chiudi').onclick = () => $('d-ricarica').close();
function cambiaMassimo(d) {
  p.massimo = Math.min(12, Math.max(1, p.massimo + d));
  disegnaModo();
  salva();
}
$('massimo-meno').onclick = () => cambiaMassimo(-1);
$('massimo-piu').onclick = () => cambiaMassimo(1);

function disegnaPreparazione() {
  disegnaModo();
  $('prezzo').value = (p.prezzo / 100).toLocaleString('it-IT', { minimumFractionDigits: 2 });
  $('cartellone-gioca').checked = p.cartelloneGioca;
  $('inizia').textContent = p.estratti.length ? 'Riprendi la tombola' : 'Inizia la tombola';
  telefoni?.disegna();
  disegnaPartecipanti();
}

function disegnaPartecipanti() {
  $('partecipanti').replaceChildren(...p.partecipanti.map((g) => {
    // A partita iniziata le cartelle sul telefono sono già distribuite.
    const fisse = !!g.telefono && p.estratti.length > 0;
    const conto = finti();
    const min = conto ? 0 : 1;
    const max = conto ? G.puoAvere(p, g.id) : g.telefono ? 12 : 99;
    const cambia = (d) => { g.cartelle = Math.min(max, Math.max(min, g.cartelle + d)); disegnaPartecipanti(); };
    const dove = telefoni?.attivi ? (g.telefono ? 'telefono' : 'carta') : '';
    const resta = conto ? `${g.cartelle ? 'Restano ' : ''}${euro(G.disponibile(p, g.id))}${g.cartelle ? '' : ', non ha comprato'}` : '';
    return el('li', {},
      el('b', {}, g.nome, dove || resta ? el('small', {}, [resta, dove].filter(Boolean).join(' · ')) : null),
      conto ? el('button', { type: 'button', class: 'secondario ricarica', 'aria-label': `Ricarica ${g.nome}`, onclick: () => apriRicarica(g) }, 'Ricarica') : null,
      el('span', { class: 'passi' },
        el('button', { type: 'button', 'aria-label': `Una cartella in meno per ${g.nome}`, disabled: fisse || g.cartelle <= min, onclick: () => cambia(-1) }, '−'),
        el('output', { 'aria-label': 'Cartelle' }, String(g.cartelle)),
        el('button', { type: 'button', 'aria-label': `Una cartella in più per ${g.nome}`, disabled: fisse || g.cartelle >= max, onclick: () => cambia(1) }, '+')),
      el('button', { type: 'button', class: 'togli', 'aria-label': `Togli ${g.nome}`, onclick: () => {
        if ((fisse || conto) && !confirm(`Togliere ${g.nome}? ${conto ? 'Il suo conto in euro finti si cancella.' : 'Le sue cartelle spariscono dal suo telefono.'}`)) return;
        telefoni?.tolto(g);
        p.partecipanti = p.partecipanti.filter((x) => x !== g);
        disegnaPartecipanti();
      } }, '×'));
  }));
  $('esempio').hidden = p.partecipanti.length > 0;
  $('avviso').textContent = '';
  disegnaModo();
  disegnaQuote();
}

// Premi fissi: ogni premio è un importo oppure un oggetto scritto a mano.
const oggettiInPalio = () => G.premiAttivi(p).map((x) => G.oggetto(p, x.id)).filter(Boolean);
function disegnaDaPreparare() {
  $('da-preparare').replaceChildren('Da preparare', el('strong', {}, vincita(G.montepremi(p), oggettiInPalio())));
}
function aOggetto(id) {
  p.fissi[id] = { oggetto: id === 'tombola' ? 'Panettone' : 'Torrone', prima: p.fissi[id].importo };
  disegnaQuote();
  $(`oggetto-${id}`).select();
}
function aSoldi(id) {
  p.fissi[id] = { importo: p.fissi[id].prima || G.premiFissiIniziali()[id].importo };
  disegnaQuote();
}
function rigaFissa(x) {
  const on = G.attivo(p, x.id), f = p.fissi[x.id], cosa = f.oggetto !== undefined;
  const interr = x.id === 'tombola' ? el('span', { class: 'posto' })
    : el('input', { type: 'checkbox', role: 'switch', id: `premio-${x.id}`, 'aria-label': `Premio ${x.nome}`,
      onchange: (e) => { p.premi[x.id].attivo = e.target.checked; disegnaQuote(); $(`premio-${x.id}`).focus(); } });
  interr.checked = on;
  const passo = (d) => { G.cambiaImporto(p, x.id, d); disegnaQuote(); };
  return el('li', { class: on ? '' : 'spento' }, interr,
    el('span', { class: 'nome' }, x.nome, on ? el('button', { type: 'button', class: 'cambia', 'aria-label': `${x.nome}: ${cosa ? 'torna ai soldi' : 'metti un oggetto'}`,
      onclick: () => (cosa ? aSoldi(x.id) : aOggetto(x.id)) }, cosa ? 'Torna ai soldi' : 'Metti un oggetto') : null),
    !on ? el('span', { class: 'importo' }, 'Spento')
      : cosa ? el('input', { type: 'text', id: `oggetto-${x.id}`, maxlength: 24, autocomplete: 'off', enterkeyhint: 'done', value: f.oggetto, 'aria-label': `Oggetto per ${x.nome}`,
        oninput: (e) => { f.oggetto = e.target.value.trim(); disegnaDaPreparare(); salva(); },
        onchange: () => { if (!f.oggetto) aSoldi(x.id); },
        onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } })
      : el('span', { class: 'passi importo-fisso' },
        el('button', { type: 'button', 'aria-label': `Abbassa il premio ${x.nome}`, disabled: f.importo <= G.MONETA, onclick: () => passo(-1) }, '−'),
        el('output', {}, euro(f.importo)),
        el('button', { type: 'button', 'aria-label': `Alza il premio ${x.nome}`, onclick: () => passo(1) }, '+')));
}

function disegnaQuote() {
  $('lista-quote').classList.toggle('fissi', p.modo === 'fissi');
  if (p.modo === 'fissi') {
    $('lista-quote').replaceChildren(...G.PREMI.map(rigaFissa));
    disegnaDaPreparare();
    salva();
    return;
  }
  const { importi: imp, taglio } = G.conti(p), n = G.cartelle(p);
  $('montepremi').replaceChildren(finti() ? 'Montepremi in euro finti' : 'Montepremi', el('strong', {}, euro(G.montepremi(p))),
    `${n === 1 ? '1 cartella venduta' : `${n} cartelle vendute`}${finti() && p.riporto ? `, più ${euro(p.riporto)} della partita prima` : ''}`);
  $('arrotonda').value = String(p.passo);
  $('nota-taglio').textContent = n && taglio < p.passo ? `Con questo montepremi arrotondo a ${euro(taglio)}.`
    : n && Object.values(imp).some((v) => !v) ? 'Montepremi troppo basso per tutti i premi: disattivane qualcuno.'
    : 'La tombola prende la differenza, così il totale torna sempre.';
  $('lista-quote').replaceChildren(...G.PREMI.map((x) => {
    const on = G.attivo(p, x.id), fisso = x.id === 'tombola';
    const passo = (d) => { if (G.cambiaQuota(p, x.id, d)) disegnaQuote(); };
    const interr = el('input', { type: 'checkbox', role: 'switch', id: `premio-${x.id}`, 'aria-label': `Premio ${x.nome}`, disabled: fisso,
      onchange: (e) => {
        const ok = G.attivaPremio(p, x.id, e.target.checked);
        disegnaQuote();
        $(`premio-${x.id}`).focus();
        if (!ok) $('avviso').textContent = 'Per riattivare questo premio abbassa prima la quota di un altro.';
      } });
    interr.checked = on;
    return el('li', { class: on ? '' : 'spento' }, interr,
      el('span', { class: 'nome' }, x.nome, el('small', {}, x.nota)),
      fisso ? el('span', { class: 'resto' }, `${G.quota(p, x.id)}%`)
        : on ? el('span', { class: 'passi' },
          el('button', { type: 'button', 'aria-label': `Abbassa la quota di ${x.nome}`, onclick: () => passo(-1) }, '−'),
          el('output', {}, `${G.quota(p, x.id)}%`),
          el('button', { type: 'button', 'aria-label': `Alza la quota di ${x.nome}`, onclick: () => passo(1) }, '+')) : null,
      el('span', { class: 'importo' }, on ? euro(imp[x.id]) : 'Spento'));
  }));
  salva();
}

const nuovoId = () => 'g' + G.casuale(2 ** 32).toString(36);
$('aggiungi').addEventListener('submit', (e) => {
  e.preventDefault();
  const nome = $('nome').value.trim();
  if (!nome) return $('nome').focus();
  if (p.partecipanti.some((g) => g.nome.toLowerCase() === nome.toLowerCase())) {
    $('avviso').textContent = `${nome} c'è già: aumenta le sue cartelle oppure usa un altro nome.`;
    return;
  }
  const g = { id: nuovoId(), nome, cartelle: 1 };
  p.partecipanti.push(g);
  if (finti()) { apriConto(g); g.cartelle = 0; }
  $('nome').value = '';
  disegnaPartecipanti();
  $('nome').focus();
});
$('esempio').onclick = () => {
  p.partecipanti = [['Nonna Rosa', 4], ['Zio Carlo', 3], ['Giulia', 2], ['Marco', 3], ['Francesca', 2], ['Luca', 2]].map(([nome, cartelle]) => ({ id: nuovoId(), nome, cartelle }));
  if (finti()) for (const g of p.partecipanti) { apriConto(g); g.cartelle = 0; }
  disegnaPartecipanti();
};
$('prezzo').addEventListener('input', (e) => {
  const v = Math.round(parseFloat(e.target.value.replace(/\./g, e.target.value.includes(',') ? '' : '.').replace(',', '.')) * 100);
  p.prezzo = v > 0 && v <= 100000 ? v : 0;
  $('avviso').textContent = p.prezzo ? '' : 'Scrivi un prezzo tra 0,01 e 1.000 €.';
  disegnaQuote();
});
$('prezzo').addEventListener('blur', () => { if (!p.prezzo) p.prezzo = 20; disegnaPreparazione(); });
$('arrotonda').append(...G.TAGLI.slice().reverse().map((t) => el('option', { value: t }, euro(t))));
$('arrotonda').onchange = (e) => { p.passo = +e.target.value; disegnaQuote(); };
$('cartellone-gioca').onchange = (e) => { p.cartelloneGioca = e.target.checked; disegnaPartecipanti(); };

$('inizia').onclick = () => {
  if (!G.giocatori(p).length) { $('avviso').textContent = 'Aggiungi almeno un partecipante.'; $('nome').focus(); return; }
  if (!G.cartelle(p)) { $('avviso').textContent = 'Nessuno ha ancora cartelle: comprane almeno una.'; return; }
  S.sblocca();
  S.precarica();
  if (!p.estratti.length && opz.voce) S.parla('inizio');
  distribuisciCarte();
  mostra('gioco');
};

// Prima del primo numero, dà le cartelle a chi gioca dal telefono e non le ha ancora.
// Chi le ha già non le cambia, nemmeno ricaricando la pagina.
function distribuisciCarte() {
  if (p.estratti.length) return;
  const senza = p.partecipanti.filter((g) => g.telefono && g.carte?.length !== g.cartelle);
  if (senza.length) G.distribuisci({ partecipanti: senza });
}

// ---------- cartellone ----------

function disegnaTabellone() {
  const usciti = new Set(p.estratti), ultimo = p.estratti.at(-1);
  $('tabellone').replaceChildren(...G.GRIGLIE.map((g) => el('div', { class: 'griglia' },
    ...g.flat().map((n) => el('span', { id: `n${n}`, class: (usciti.has(n) ? 'uscito' : '') + (n === ultimo ? ' ultimo' : '') }, String(n))))));
  const num = $('numero');
  num.className = ultimo ? 'fatto' : 'attesa';
  num.textContent = ultimo ?? 'Pronti a estrarre';
  disegnaPalco();
}
// I tre numeri prima di quello grande.
function disegnaUltimi() {
  $('ultimi').replaceChildren(...p.estratti.slice(-4, -1).reverse().map((n) => el('span', {}, String(n))));
}
function disegnaPalco() {
  disegnaUltimi();
  const n = p.estratti.length;
  $('conto').replaceChildren(`${n} su 90`, el('small', {}, n === 90 ? 'Tutti usciti' : n === 1 ? 'uscito' : 'usciti'));
  disegnaComandi();
  $('ripeti').disabled = n === 0;
}

const voceNumero = (n) => {
  if (!opz.voce) return Promise.resolve();
  return S.parla(n, ...(opz.cifre && n > 10 ? String(n).split('') : []));
};

let occupato = false;
async function estrai() {
  if (inPausa || occupato || p.fase !== 'gioco' || p.estratti.length === 90 || document.querySelector('dialog[open]') || !$('festa').hidden) return;
  occupato = true;
  const via = performance.now();
  disegnaComandi();
  S.sblocca();
  try {
    distribuisciCarte();
    inGiro = true;
    const n = G.estrai(p);
    salva(); // salvato subito: ricaricare la pagina non fa perdere il numero
    disegnaUltimi(); // il numero di prima lascia il palco: va subito in elenco
    const num = $('numero');
    document.querySelector('#tabellone .ultimo')?.classList.remove('ultimo');
    if (!calmo.matches) {
      num.className = 'gira';
      if (opz.effetti) S.effetti.rullo();
      // Scorrono solo numeri non ancora usciti: quelli rimasti e quello appena estratto.
      const giro = [n, ...G.rimasti(p)];
      let visto = -1;
      for (let i = 0; i < 9; i++) {
        let k = G.casuale(giro.length);
        if (k === visto) k = (k + 1) % giro.length; // mai due volte di fila, se ce n'è più d'uno
        num.textContent = giro[(visto = k)];
        await pausa(75);
      }
    }
    num.textContent = n;
    num.className = 'esce';
    inGiro = false;
    telefoni?.subito();
    $('annuncio').textContent = `Numero ${n}`;
    if (opz.effetti) S.effetti.campanella();
    await pausa(250);
    annunciato = performance.now();
    rincorsa = annunciato - via;
    await Promise.all([voceNumero(n), pausa(1300)]);
    await vola(n);
    disegnaPalco();
    controllaCartellone();
  } finally {
    inGiro = false;
    occupato = false;
    disegnaComandi();
  }
  if (p.estratti.length === 90) fermaAuto();
  trovaVincite();
  programma();
}

// Il numero dorato si stacca dal palco e atterra nella sua casella.
async function vola(n) {
  const num = $('numero'), cella = $(`n${n}`);
  if (!cella || p.fase !== 'gioco') return;
  if (!calmo.matches && num.animate) {
    const a = num.getBoundingClientRect(), b = cella.getBoundingClientRect();
    const f = parseFloat(getComputedStyle(num).fontSize), scala = (parseFloat(getComputedStyle(cella).fontSize) * 1.2) / f;
    const v = el('div', { class: 'volo', 'aria-hidden': 'true' }, String(n));
    v.style.fontSize = f + 'px';
    document.body.append(v);
    num.className = 'fatto';
    const x2 = b.left + b.width / 2 - (a.width * scala) / 2, y2 = b.top + b.height / 2 - (a.height * scala) / 2;
    const xm = (a.left + x2) / 2, ym = Math.min(a.top, y2) + Math.abs(y2 - a.top) * 0.18;
    try {
      await Promise.race([v.animate([
        { transform: `translate(${a.left}px,${a.top}px) scale(1)` },
        { transform: `translate(${xm}px,${ym}px) scale(${0.35 + scala / 2})`, offset: 0.5 },
        { transform: `translate(${x2}px,${y2}px) scale(${scala})` },
      ], { duration: 850, easing: 'cubic-bezier(.45,.05,.4,1)' }).finished, pausa(1500)]);
    } finally { v.remove(); }
  }
  num.className = 'fatto';
  cella.classList.add('uscito', 'ultimo');
  if (opz.effetti) S.effetti.casella();
}

const avanti = () => (inPausa ? metti(false) : estrai());
$('estrai').onclick = avanti;
$('pausa').onclick = () => metti(true);
$('ripeti').onclick = () => { S.sblocca(); const n = p.estratti.at(-1); if (n && !occupato) voceNumero(n); };
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && p.fase === 'gioco' && !e.repeat && !e.target.closest('button,input,select,dialog')) { e.preventDefault(); avanti(); }
});

// ---------- estrazione automatica ----------

// Il tempo scelto va da un annuncio all'altro: si tolgono la parte già passata
// dall'ultimo annuncio e quella che serve a far girare il prossimo numero.
let auto = false, inPausa = false, timer = 0, annunciato = 0, rincorsa = 0;
function programma() {
  clearTimeout(timer);
  if (auto && !inPausa) timer = setTimeout(estrai, Math.max(0, opz.ritmo * 1000 - (performance.now() - annunciato) - rincorsa));
}
function fermaAuto() {
  auto = false;
  inPausa = false;
  clearTimeout(timer);
  disegnaComandi();
  telefoni?.aggiorna();
}
// In pausa il cartellone resta visibile, per controllare con calma le cartelle.
function metti(pausaSi) {
  inPausa = pausaSi;
  clearTimeout(timer);
  disegnaComandi();
  telefoni?.aggiorna();
  if (!pausaSi && auto && !occupato) estrai();
}
function disegnaComandi() {
  $('auto').setAttribute('aria-pressed', String(auto));
  $('auto').textContent = auto ? 'Ferma auto' : 'Automatico';
  $('pausa').disabled = inPausa || p.estratti.length === 90;
  $('in-pausa').hidden = !inPausa;
  $('estrai').textContent = inPausa ? 'Riprendi' : 'Estrai';
  $('estrai').disabled = !inPausa && (occupato || p.estratti.length === 90);
}
$('auto').onclick = () => {
  if (auto) return fermaAuto();
  if (p.estratti.length === 90) return;
  auto = true;
  inPausa = false;
  disegnaComandi();
  estrai();
};

// ---------- premi ----------

const nomeDi = (id) => G.giocatori(p).find((g) => g.id === id)?.nome ?? 'Partecipante tolto';
const valore = (id, imp = G.importi(p)) => G.oggetto(p, id) || euro(imp[id]);

function disegnaPremi() {
  const imp = G.importi(p), ora = G.premioInGioco(p);
  $('titolo-premi').textContent = ora ? `Si gioca per: ${ora.nome}` : 'Premi tutti assegnati';
  $('premi').replaceChildren(...G.premiAttivi(p).map((x) => {
    const v = p.vincite[x.id] || [];
    return el('li', {}, el('button', { class: v.length ? 'vinto' : x === ora ? 'in-gioco' : '', onclick: () => apriPremio(x) },
      el('span', {}, x.nome), el('b', {}, valore(x.id, imp)),
      el('small', {}, v.length ? v.map(nomeDi).join(', ') : x === ora ? 'Tocca per assegnare' : x.nota)));
  }));
  controllaCartellone();
}

// Con i telefoni il cartellone conosce le cartelle e trova da solo chi ha vinto.
function trovati() {
  const ora = G.premioInGioco(p);
  const alTelefono = p.partecipanti.filter((g) => g.telefono && g.carte?.length);
  if (!ora || !alTelefono.length || (ora.id === 'tombolino' && !G.assegnato(p, 'tombola'))) return null;
  const v = G.vincitori(p, ora.id, G.giocatori(p).filter((g) => g.telefono || g.id === G.CARTELLONE));
  if (!v.id.length) return null;
  const testo = `${elenco(v.id.map(nomeDi))} ${v.id.length > 1 ? 'hanno' : 'ha'} fatto ${ora.nome.toLowerCase()} con il ${p.estratti[v.momento - 1]}.`;
  return { premio: ora, id: v.id, testo, chiave: `${p.giro}:${ora.id}:${[...v.id].sort()}` };
}
const giaVisti = new Set(); // chiuse senza assegnare: non si riaprono da sole
function trovaVincite() {
  controllaCartellone();
  const t = trovati();
  if (!t || giaVisti.has(t.chiave) || p.fase !== 'gioco' || occupato || document.querySelector('dialog[open]') || !$('festa').hidden) return;
  apriPremio(t.premio);
}

function controllaCartellone() {
  const ora = G.premioInGioco(p), t = trovati();
  if (t) {
    $('suggerimento').replaceChildren(el('button', { type: 'button', onclick: () => apriPremio(t.premio) }, `${t.testo} Tocca per assegnare.`));
    return;
  }
  $('suggerimento').textContent = p.cartelloneGioca && ora && G.cartelloneHa(p, ora.id) ? `Il cartellone ha fatto ${ora.nome.toLowerCase()}!` : '';
}

let scelti = new Set(), premioAperto = null, sorteggio = '';
function apriPremio(x) {
  if (occupato) return;
  if (auto) metti(true);
  // I premi attivi si assegnano in ordine. Quelli già assegnati si possono correggere.
  const prima = G.premioInGioco(p);
  if (!G.assegnato(p, x.id) && prima && prima.id !== x.id) {
    $('suggerimento').textContent = `I premi si assegnano in ordine. Ora tocca a: ${prima.nome}.`;
    return;
  }
  premioAperto = x;
  scelti = new Set(p.vincite[x.id] || []);
  const t = trovati();
  const trovato = t?.premio.id === x.id ? t : null;
  if (trovato) {
    scelti = new Set(trovato.id);
    giaVisti.add(trovato.chiave);
  }
  const carta = p.partecipanti.some((g) => !g.telefono);
  $('dp-trovati').hidden = !trovato;
  $('dp-trovati').textContent = trovato
    ? `${trovato.testo}${carta ? ` Ha fatto ${x.nome.toLowerCase()} anche qualcuno con la cartella di carta? Aggiungilo qui.` : ''}` : '';
  $('dp-titolo').textContent = `${x.nome}, ${valore(x.id)}`;
  sorteggio = '';
  disegnaScelte();
  $('d-premio').showModal();
}
function disegnaScelte() {
  const x = premioAperto, gia = G.assegnato(p, x.id);
  const parti = G.conti({ ...p, vincite: { ...p.vincite, [x.id]: [...scelti] } }).parti[x.id] || [];
  // Quanto si sposta tra questo premio e quello ancora in palio, per dividere in parti uguali.
  const senza = { ...p, vincite: { ...p.vincite } };
  delete senza.vincite[x.id];
  const scarto = parti.length ? G.importi(senza)[x.id] - parti.reduce((a, b) => a + b, 0) : 0;
  const altro = x.id === 'tombola' || G.assegnato(p, 'tombola') ? 'tombolino' : 'tombola';
  const spiega = scarto > 0 ? `. ${euro(scarto)} ${altro === 'tombola' ? 'passano alla tombola' : 'passano al tombolino'}` : scarto < 0 ? `. ${euro(-scarto)} li mette ${altro === 'tombola' ? 'la tombola' : 'il tombolino'}` : '';
  const uguali = parti.every((v) => v === parti[0]);
  const cosa = G.oggetto(p, x.id), inTanti = !!cosa && scelti.size > 1;
  $('dp-sorte').hidden = !inTanti;
  $('dp-testo').textContent = inTanti ? `${scelti.size} vincitori per ${cosa}: si tira a sorte o lo dividete voi?`
    : sorteggio || (parti.length > 1
    ? `${parti.length} vincitori: ${uguali ? `${euro(parti[0])} a testa` : [...scelti].map((id, i) => `${nomeDi(id)} ${euro(parti[i])}`).join(', ')}${spiega}`
    : $('dp-trovati').hidden ? 'Chi ha vinto? Puoi scegliere più persone.' : '');
  $('dp-scelte').replaceChildren(...G.giocatori(p).filter((g) => g.cartelle > 0 || scelti.has(g.id)).map((g) => el('button', { type: 'button', 'aria-pressed': String(scelti.has(g.id)), 'data-g': g.id,
    onclick: () => { sorteggio = ''; scelti.has(g.id) ? scelti.delete(g.id) : scelti.add(g.id); disegnaScelte(); [...$('dp-scelte').children].find((b) => b.dataset.g === g.id)?.focus(); } }, g.nome)));
  $('dp-ok').textContent = inTanti ? 'Dividetelo voi' : gia ? (scelti.size ? 'Salva' : 'Annulla assegnazione') : 'Assegna';
  $('dp-ok').disabled = !gia && !scelti.size;
}
$('dp-sorte').onclick = () => {
  const tra = [...scelti], chi = tra[G.casuale(tra.length)];
  scelti = new Set([chi]);
  sorteggio = `Sorteggio tra ${elenco(tra.map(nomeDi))}: vince ${nomeDi(chi)}.`;
  disegnaScelte();
  $('dp-ok').focus();
};
$('dp-chiudi').onclick = () => $('d-premio').close();
$('dp-ok').onclick = async () => {
  const x = premioAperto, gia = G.assegnato(p, x.id);
  if (scelti.size) p.vincite[x.id] = [...scelti]; else delete p.vincite[x.id];
  salva();
  $('d-premio').close();
  disegnaPremi();
  if (gia || !scelti.size) return;
  S.sblocca();
  const f = $('festa');
  f.firstElementChild.textContent = `${x.nome}!`;
  f.lastElementChild.textContent = p.vincite[x.id].map(nomeDi).join(', ');
  f.hidden = false;
  particelle.festa();
  if (opz.effetti) S.effetti.fanfara();
  await pausa(700);
  if (opz.voce) S.parla(x.id);
  await pausa(2400);
  chiudiFesta();
};
function chiudiFesta() {
  if ($('festa').hidden) return;
  $('festa').hidden = true;
  if (p.fase !== 'gioco') return;
  if (!G.premioInGioco(p)) termina();
  else trovaVincite();
}
$('festa').onclick = chiudiFesta;

// ---------- fine ----------

function termina() {
  if (opz.voce) { S.sblocca(); S.parla('fine'); }
  mostra('fine');
  particelle.festa();
}
function disegnaFine() {
  const r = G.riepilogo(p), imp = G.importi(p);
  const resto = G.premiAttivi(p).filter((x) => !G.assegnato(p, x.id));
  const inOggetti = (premi) => premi.map((x) => G.oggetto(p, x.id)).filter(Boolean);
  const totale = `${vincita(G.montepremi(p), inOggetti(G.premiAttivi(p)))}${finti() ? ' finti' : ''}`;
  $('fine-sotto').textContent = `${p.estratti.length} numeri estratti, ${p.modo === 'fissi' ? 'in palio' : 'montepremi'} ${totale}`;
  $('classifica').replaceChildren(
    ...r.map((v) => el('li', {}, el('span', {}, nomeDi(v.id), el('small', {}, v.premi.join(', '))), el('b', {}, vincita(v.totale, v.oggetti)))),
    ...(resto.length ? [el('li', {}, el('span', {}, 'Non assegnati', el('small', {}, resto.map((x) => x.nome).join(', '))),
      el('b', {}, vincita(resto.reduce((s, x) => s + imp[x.id], 0), inOggetti(resto))))] : []));
  disegnaSerata();
}
const segno = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${euro(Math.abs(v))}`;
function disegnaSerata() {
  $('serata').hidden = !finti();
  if (!finti()) return;
  const c = G.classifica(p), n = p.serata + 1;
  $('serata-sotto').textContent = `${n === 1 ? '1 partita giocata' : `${n} partite giocate`}. Sono euro finti: non si incassano.`;
  $('classifica-serata').replaceChildren(...c.map((g, i) => el('li', {},
    el('span', {}, `${i + 1}. ${g.nome}`, el('small', {}, `ha ${euro(g.saldo)}`)), el('b', {}, segno(g.guadagno)))));
}
$('azzera').onclick = () => {
  if (!confirm('Azzerare la serata? Tutti tornano al budget di partenza.')) return;
  G.azzera(p);
  mostra('preparazione');
};
$('torna').onclick = () => mostra('gioco');
$('nuova').onclick = () => {
  // Restano nomi, prezzo e premi. Con gli euro finti si fissano i saldi e le cartelle si ricomprano.
  G.chiudiGiro(p);
  mostra('preparazione');
};

// ---------- menu ----------

for (const k of ['voce', 'cifre', 'effetti']) {
  $(`o-${k}`).checked = opz[k];
  $(`o-${k}`).onchange = (e) => { opz[k] = e.target.checked; if (k === 'voce' && !opz.voce) S.zitto(); salva(); };
}
// Stesso comando nella preparazione e nel menu.
const ritmi = [$('p-ritmo'), $('o-ritmo')];
function mostraRitmo() {
  for (const r of ritmi) {
    r.value = opz.ritmo;
    r.setAttribute('aria-valuetext', `${opz.ritmo} secondi`);
    r.parentElement.querySelector('output').textContent = `${opz.ritmo} secondi`;
  }
}
for (const r of ritmi) r.oninput = () => { opz.ritmo = +r.value; mostraRitmo(); salva(); };
mostraRitmo();
$('menu').onclick = () => {
  if (occupato) return;
  if (auto) metti(true);
  const vinti = Object.values(p.vincite).some((v) => v.length);
  $('modifica').disabled = vinti; // cambiare le cartelle cambierebbe importi già pagati
  $('modifica').textContent = vinti ? 'Partecipanti bloccati: premi già assegnati' : 'Modifica partecipanti e premi';
  $('d-menu').showModal();
};
$('dm-chiudi').onclick = () => $('d-menu').close();
$('modifica').onclick = () => { $('d-menu').close(); mostra('preparazione'); };
$('termina').onclick = () => { $('d-menu').close(); termina(); };
$('schermo').hidden = !document.fullscreenEnabled;
$('schermo').onclick = () => {
  $('d-menu').close();
  (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
};

// Lo schermo non si spegne durante la partita, dove il dispositivo lo permette.
let sveglia = null;
async function tieniAcceso() {
  try { if (p.fase === 'gioco' && !document.hidden && (!sveglia || sveglia.released)) sveglia = await navigator.wakeLock.request('screen'); } catch { /* non supportato */ }
}
document.addEventListener('visibilitychange', tieniAcceso);
// Dopo una ricarica a partita iniziata, il primo tocco riattiva l'audio.
addEventListener('pointerdown', () => { S.sblocca(); S.precarica(); }, { once: true });

applicaTema(opz.tema);
telefoni = Telefoni({
  partita: p,
  vista: () => ({ tema: opz.tema, inPausa, inGiro }),
  cambiato() {
    if (p.fase === 'gioco') { distribuisciCarte(); disegnaPremi(); }
    else if (p.fase === 'preparazione') disegnaPartecipanti();
    salva();
  },
});
$('telefoni').onclick = () => { S.sblocca(); telefoni.apri($('avviso-telefoni')); };
$('menu-telefoni').onclick = () => { $('d-menu').close(); telefoni.apri($('suggerimento')); };
mostra(p.fase);

if ('serviceWorker' in navigator && window.top === window && document.querySelector('link[rel=manifest]')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
