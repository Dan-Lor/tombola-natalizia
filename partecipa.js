// L'app del telefono: legge la partita pubblicata dal cartellone. L'unica cosa
// che scrive è l'iscrizione. I segni e le preferenze restano sul telefono.
import { momento } from './gioco.js';
import { TEMI, disegno, volo, Particelle } from './sfondi.js';
import * as S from './suoni.js';
import { chiama, ascolta } from './rete.js';
import { $, el, euro, elenco, vincita } from './dom.js';

const CHIAVE = 'tombola-partecipa';
const pulisci = (c) => (c || '').trim().toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 6);

let io = { codice: '', id: null, chiave: null, giro: 0, segnati: {}, automatico: false, voce: false, festeggiati: [] };
try { io = { ...io, ...JSON.parse(localStorage.getItem(CHIAVE)) }; } catch { /* primo ingresso */ }
const salva = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(io)); } catch { /* vale fino alla chiusura */ } };

let dati = null;       // { versione, stato, tu }
let partita = null;    // prima di iscriversi: { versione, fase, prezzo }
let guaio = null;      // 'partita_non_trovata' | 'iscrizione_non_trovata'
let chiede = false;    // "Chiedi di nuovo" dopo un rifiuto
let canale = null, inLettura = false, ancora = false, prossima = 0, mancaDa = 0;

// ---------- indirizzo: #codice oppure #codice.id.chiave ----------

function daIndirizzo() {
  const [c, id, chiave] = decodeURIComponent(location.hash.slice(1)).split('.');
  const codice = pulisci(c);
  if (id && chiave) {
    entra(codice, id, chiave);
    history.replaceState(null, '', `#${codice}`); // la chiave non resta nella barra
  } else if (codice && codice !== io.codice) entra(codice, null, null);
  else if (!codice && io.codice) history.replaceState(null, '', `#${io.codice}`);
}
// Un codice nuovo, o un QR personale: si riparte da capo.
function entra(codice, id, chiave) {
  io = { ...io, codice, id, chiave, giro: 0, segnati: {}, festeggiati: [] };
  salva();
  dati = partita = guaio = null;
  chiede = false;
  $('festa-tel').hidden = true;
}

// ---------- collegamento ----------

function collega() {
  canale?.chiudi();
  canale = null;
  if (io.codice && window.supabase) canale = ascolta(io.codice, { stato: leggi }, leggi);
}

// Una lettura alla volta: un segnale arrivato intanto ne accoda una sola.
async function leggi() {
  clearTimeout(prossima);
  if (!io.codice || document.hidden || guaio === 'partita_non_trovata') return;
  if (inLettura) { ancora = true; return; }
  inLettura = true;
  const { codice, id, chiave } = io;
  const stessa = () => io.codice === codice && io.id === id && io.chiave === chiave;
  try {
    const r = await chiama('leggi_partita', id ? { codice, id, chiave, da: dati?.versione ?? -1 } : { codice });
    mancaDa = 0;
    if (stessa()) {
      guaio = null;
      if (!id) partita = r;
      else if (r.stato && !(dati && r.versione < dati.versione)) arriva(r);
      disegna();
    }
  } catch (err) {
    if (stessa() && ['partita_non_trovata', 'iscrizione_non_trovata'].includes(err.message)) {
      mancaDa = 0;
      guaio = err.message;
      disegna();
    } else mancaDa ||= Date.now();
  } finally {
    inLettura = false;
    if (ancora) { ancora = false; leggi(); }
    else prossima = setTimeout(leggi, canale?.attivo ? 20000 : 4000);
  }
}

function torna() {
  if (document.hidden) return;
  canale?.risveglia();
  leggi();
  tieniAcceso();
}
document.addEventListener('visibilitychange', torna);
addEventListener('pageshow', torna);
addEventListener('online', torna);
addEventListener('offline', () => { mancaDa ||= Date.now(); });
addEventListener('hashchange', () => { daIndirizzo(); collega(); disegna(); leggi(); });
setInterval(() => { $('rete').hidden = !mancaDa || Date.now() - mancaDa < 8000; }, 1000);

// ---------- novità dal cartellone ----------

function arriva(r) {
  const prima = dati?.stato, s = r.stato;
  dati = r;
  if (s.giro && s.giro !== io.giro) {
    io.giro = s.giro;
    io.segnati = {};
    io.festeggiati = [];
    salva();
    $('festa-tel').hidden = true;
  }
  if (s.tema) applicaTema(s.tema);
  if (!prima || prima.giro !== s.giro) return;
  const n = s.estratti?.at(-1);
  if (n && s.estratti.length === (prima.estratti?.length || 0) + 1 && io.voce) S.parla(n);
  // Quando vince un altro: un avviso di pochi secondi.
  for (const x of s.premi || []) {
    const v = x.vincitori.filter((g) => g.id !== io.id);
    if (v.length && !prima.premi?.find((y) => y.id === x.id)?.vincitori.length && v.length === x.vincitori.length) {
      avvisa(`${x.nome} a ${elenco(v.map((g) => g.nome))}`);
    }
  }
}

let timerAvviso = 0;
function avvisa(testo) {
  $('avvisino').textContent = testo;
  $('avvisino').hidden = false;
  clearTimeout(timerAvviso);
  timerAvviso = setTimeout(() => { $('avvisino').hidden = true; }, 4000);
}

let tema = '';
function applicaTema(id) {
  const t = TEMI.find((x) => x.id === id) || TEMI[0];
  if (t.id === tema) return;
  tema = t.id;
  document.documentElement.dataset.tema = t.id;
  document.querySelector('meta[name=theme-color]').content = t.colore;
  $('sfondo').innerHTML = disegno(t.id) + volo(t.id);
}

// ---------- schermate ----------

let vista = '', firmaCarte = '';
// La schermata si ricostruisce solo quando cambia: chi sta scrivendo non perde niente.
function mostra(chiave, costruisci, aggiorna) {
  if (vista !== chiave) {
    vista = chiave;
    firmaCarte = '';
    $('d-usciti')?.close();
    $('d-nome')?.close();
    $('vista').replaceChildren(...costruisci());
    scrollTo(0, 0);
  }
  aggiorna?.();
}
// ---------- il proprio nome ----------

const bottoneNome = () => el('button', { type: 'button', id: 'cambia-nome', class: 'secondario', onclick: apriNome }, 'Cambia nome');
function apriNome() {
  const campo = el('input', { id: 'nuovo-nome', maxlength: 24, autocomplete: 'nickname', enterkeyhint: 'done', value: dati.tu.nome });
  const errore = el('p', { class: 'errore', role: 'alert' });
  const invio = el('button', { class: 'primario' }, 'Salva');
  const d = el('dialog', { id: 'd-nome', 'aria-label': 'Cambia nome', onclose: () => d.remove() },
    el('form', { class: 'stretto', onsubmit: async (e) => {
      e.preventDefault();
      const nome = campo.value.trim();
      if (!nome) return campo.focus();
      invio.disabled = true;
      errore.textContent = '';
      try {
        const { codice, id, chiave } = io;
        await chiama('cambia_nome', { codice, id, chiave, nome });
        d.close();
        avvisa(dati?.tu.esito === 'attesa' ? 'Nome cambiato' : 'Fatto: il cartellone aggiorna il nome');
        if (dati) dati.versione = -1; // rilegge tutto, anche se il cartellone non ha pubblicato
        leggi();
      } catch (err) {
        errore.textContent = ERRORI[err.message] || 'Non riesco a collegarmi. Controlla la rete e riprova.';
        invio.disabled = false;
      }
    } },
    el('h2', {}, 'Il tuo nome'), el('label', { class: 'campo' }, 'Come vuoi comparire', campo), errore,
    el('div', { class: 'azioni' }, el('button', { type: 'button', class: 'secondario', onclick: () => d.close() }, 'Annulla'), invio)));
  document.body.append(d);
  d.showModal();
}

const testata = (titolo, testo) => el('header', {}, el('h1', {}, titolo), testo ? el('p', {}, testo) : null);
const schermata = (titolo, testo, ...altro) => () => [el('div', { class: 'stretto' }, testata(titolo, testo), ...altro)];
const quante = (n) => (n === 1 ? '1 cartella' : `${n} cartelle`);

function disegna() {
  schermo();
  const tu = dati?.tu;
  // Il pulsante c'è quando si è dentro la partita.
  $('cambia-nome')?.toggleAttribute('hidden', !tu || tu.esito === 'rifiutata');
}
function schermo() {
  const s = dati?.stato, tu = dati?.tu;
  if (!io.codice) return mostra('codice', chiediCodice);
  if (guaio === 'partita_non_trovata' || s?.fase === 'chiusa' || (!io.id && partita?.fase === 'chiusa')) {
    return mostra('finita', schermata('Questa partita è finita.', 'Inquadra il QR nuovo sul cartellone.'));
  }
  if (guaio === 'iscrizione_non_trovata') {
    return mostra('altrove', schermata('Le tue cartelle sono su un altro telefono.', '',
      el('button', { class: 'primario avanti', onclick: ricomincia }, 'Entra di nuovo')));
  }
  if (!io.id || chiede) {
    if (!partita && !dati) return mostra('attendi', schermata('Un momento…', 'Cerco la partita.'));
    return mostra(`iscrizione ${gratis()} ${finti()}`, iscrizione, aggiornaTotale);
  }
  if (!tu) return mostra('attendi', schermata('Un momento…', 'Cerco le tue cartelle.'));
  if (tu.esito === 'rifiutata') {
    return mostra('rifiutata', schermata('Niente da fare, per ora', 'Chi conduce non ha confermato le tue cartelle. Parlane di persona.',
      el('button', { class: 'primario avanti', onclick: () => { chiede = true; disegna(); } }, 'Chiedi di nuovo')));
  }
  if (tu.esito === 'attesa' && finti()) {
    return mostra(`attesa finti ${s.fase} ${tu.nome}`, schermata(`Aspetta un attimo, ${tu.nome}`, 'Chi conduce ti fa entrare e ti dà gli euro finti.',
      s.fase === 'gioco' ? el('p', {}, 'La partita è già iniziata, entri nella prossima.') : null, bottoneNome()));
  }
  if (tu.esito === 'attesa') {
    const testo = `Hai chiesto ${quante(Math.min(tu.richieste, massimo()))}.`;
    return mostra(`attesa ${s.fase} ${s.modo} ${s.massimo} ${s.prezzo} ${tu.nome} ${tu.richieste}`, schermata(`Aspetta un attimo, ${tu.nome}`, testo,
      gratis() ? el('p', {}, 'Le cartelle sono gratis. Chi conduce ti fa entrare.')
        : el('section', {}, el('p', {}, 'Dai ', el('b', { class: 'grande' }, euro(tu.richieste * s.prezzo)), ' a chi tiene il banco.')),
      s.fase === 'gioco' ? el('p', {}, 'La partita è già iniziata, entri nella prossima.') : null, riquadroCartelle(s, tu), bottoneNome()));
  }
  if (s.fase === 'fine') {
    if (finti()) ricordaPartita(s, tu);
    return mostra(`fine ${JSON.stringify([tu.nome, s.premi, s.classifica, tu.saldo])}`, () => fine(s, tu));
  }
  if (finti() && s.fase === 'gioco' && !tu.cartelle && tu.saldo != null) return mostra(`guarda ${s.giro}`, () => gioco(true), aggiornaGioco);
  if (finti() && s.fase === 'preparazione' && !s.estratti.length && tu.saldo != null) {
    const attesa = inAttesaDi(s, tu);
    return mostra(`compra ${JSON.stringify([tu.nome, tu.cartelle, tu.saldo, s.prezzo, s.giro, s.montepremi, s.premi, io.cambia, io.scelto, attesa])}`, () => compra(s, tu, attesa));
  }
  if (s.fase === 'gioco' && tu.carte?.length) return mostra(`gioco ${s.giro}`, gioco, aggiornaGioco);
  if (s.fase === 'gioco') return mostra(`prossima ${tu.nome}`, schermata(`Ci sei, ${tu.nome}!`, 'La partita è già iniziata, entri nella prossima.', bottoneNome()));
  return mostra(`ci-sei ${JSON.stringify([tu.nome, tu.cartelle, tu.chieste, s.prezzo, s.modo, s.massimo, s.estratti.length, s.premi])}`, () => ciSei(s, tu));
}

function chiediCodice() {
  const campo = el('input', { id: 'codice', autocomplete: 'off', autocapitalize: 'characters', maxlength: 6, spellcheck: 'false' });
  const form = el('form', { class: 'stretto', onsubmit: (e) => {
    e.preventDefault();
    const c = pulisci(campo.value);
    if (c.length === 6) location.hash = c; else campo.focus();
  } }, testata('Entra nella tombola', 'Inquadra il QR sul cartellone, oppure scrivi il codice.'),
  el('label', { class: 'campo' }, 'Codice partita', campo), el('button', { class: 'primario avanti' }, 'Avanti'));
  return [form];
}

const ERRORI = {
  nome_non_valido: 'Scrivi un nome di al massimo 24 lettere.',
  partita_piena: 'Ci sono già troppi telefoni in questa partita.',
  partita_iniziata: 'La partita è già iniziata: le cartelle si cambiano alla prossima.',
};
let scelte = 1;

// Il contatore delle cartelle (da 1 al massimo): chiama "cambia" a ogni variazione, anche subito.
function contatore(iniziale, cambia, max = () => 12) {
  let n = Math.min(max(), Math.max(1, iniziale));
  const numero = el('output', { 'aria-live': 'polite' });
  const meno = el('button', { type: 'button', 'aria-label': 'Una cartella in meno', onclick: () => porta(n - 1) }, '−');
  const piu = el('button', { type: 'button', 'aria-label': 'Una cartella in più', onclick: () => porta(n + 1) }, '+');
  function porta(x) {
    n = Math.min(max(), Math.max(1, x));
    numero.textContent = n;
    meno.disabled = n === 1;
    piu.disabled = n >= max();
    cambia(n);
  }
  return { nodo: el('span', { class: 'passi' }, meno, numero, piu), avvia: () => porta(n) };
}
const prezzo = () => dati?.stato.prezzo ?? partita?.prezzo ?? 0;
// Con i premi fissi le cartelle sono gratis, fino a un massimo a testa.
const gratis = () => (dati?.stato.modo ?? partita?.modo) === 'fissi';
const massimo = () => (gratis() ? dati?.stato.massimo ?? partita?.massimo ?? 3 : 12);
const finti = () => (dati?.stato.modo ?? partita?.modo) === 'finti';
const premiInPalio = () => dati?.stato.premi ?? partita?.premi ?? [];

function iscrizione() {
  scelte = Math.min(massimo(), Math.max(1, dati?.tu.richieste || (gratis() ? massimo() : 1)));
  // Se chi conduce cambia modo mentre si scrive, il nome resta.
  const scritto = $('nome')?.value;
  const nome = el('input', { id: 'nome', maxlength: 24, autocomplete: 'given-name', enterkeyhint: 'done', value: scritto || dati?.tu.nome || '' });
  const errore = el('p', { class: 'errore', role: 'alert' });
  const invio = el('button', { class: 'primario avanti' }, finti() ? 'Chiedi di entrare' : 'Chiedi le cartelle');
  const conta = contatore(scelte, (n) => { scelte = n; scriviTotale(); }, massimo);
  contaIscrizione = conta;
  return [el('form', { class: 'stretto', onsubmit: async (e) => {
    e.preventDefault();
    if (!nome.value.trim()) return nome.focus();
    invio.disabled = true;
    errore.textContent = '';
    try {
      const codice = io.codice;
      const r = await chiama('iscriviti', { codice, nome: nome.value, cartelle: finti() ? 1 : scelte });
      if (io.codice !== codice) return;
      io = { ...io, id: r.id, chiave: r.chiave };
      salva();
      dati = null;
      chiede = false;
      disegna();
      leggi();
    } catch (err) {
      if (err.message === 'partita_non_trovata') { guaio = err.message; disegna(); }
      errore.textContent = ERRORI[err.message] || 'Non riesco a collegarmi. Controlla la rete e riprova.';
      invio.disabled = false;
    }
  } },
  testata('Entra nella tombola', gratis() ? 'Oggi le cartelle sono gratis.' : finti() ? 'Oggi si gioca con euro finti. Scrivi il tuo nome.' : 'Scrivi il tuo nome e scegli quante cartelle vuoi.'),
  el('section', {},
    el('label', { class: 'campo' }, 'Il tuo nome', nome),
    el('div', { class: 'riga', hidden: finti() },
      el('span', {}, el('b', {}, 'Cartelle'), el('small', { id: 'una' })),
      conta.nodo),
    gratis() || finti() ? null : el('p', { class: 'totale' }, 'Da dare a chi tiene il banco', el('b', { id: 'totale' }))),
  gratis() ? el('section', {}, el('h2', {}, 'Si vince'), el('div', { id: 'si-vince' })) : null,
  errore, invio)];
}
let contaIscrizione = null;
function aggiornaTotale() {
  // Riporta il contatore entro il massimo del momento e riscrive il resto.
  contaIscrizione.avvia();
}
function scriviTotale() {
  $('una').textContent = gratis() ? `Fino a ${massimo()} a testa` : `${euro(prezzo())} l'una`;
  if (gratis()) $('si-vince').replaceChildren(listaPremi(premiInPalio()));
  else if (!finti()) $('totale').textContent = euro(scelte * prezzo());
}

// ---------- cambiare il numero di cartelle ----------

// Si può finché non si estrae. Chi è già dentro aspetta la conferma di chi conduce.
function riquadroCartelle(s, tu) {
  const attesa = tu.esito === 'attesa';
  // Chi conduce può averne date più del massimo: restano.
  const ora = attesa ? Math.min(tu.richieste, massimo()) : tu.cartelle;
  if (finti()) return null; // con gli euro finti si compra, senza conferma
  const inSospeso = !attesa && tu.chieste && tu.chieste !== tu.cartelle ? tu.chieste : null;
  if (!attesa && (s.fase !== 'preparazione' || s.estratti.length)) return null;
  const stato = el('p', { class: 'stato-cartelle', role: 'status' });
  const errore = el('p', { class: 'errore', role: 'alert' });
  let n = inSospeso || ora;
  const invio = el('button', { type: 'button', class: 'primario', onclick: async () => {
    invio.disabled = true;
    errore.textContent = '';
    try {
      const { codice, id, chiave } = io;
      await chiama('cambia_cartelle', { codice, id, chiave, cartelle: n });
      if (dati) dati.versione = -1;
      leggi();
    } catch (err) {
      errore.textContent = ERRORI[err.message] || 'Non riesco a collegarmi. Controlla la rete e riprova.';
      invio.disabled = false;
    }
  } }, attesa ? 'Cambia la richiesta' : 'Chiedi il cambio');
  const conta = contatore(n, (x) => {
    n = x;
    const diff = (x - ora) * s.prezzo;
    invio.hidden = x === (inSospeso || ora);
    invio.disabled = false;
    stato.textContent = x !== (inSospeso || ora)
      ? (gratis() ? (x === ora ? `Restano ${quante(ora)}.` : '') : attesa ? `In tutto ${euro(x * s.prezzo)}.` : x === ora ? `Restano ${quante(ora)}.` : diff > 0 ? `${euro(diff)} in più da dare al banco.` : `${euro(-diff)} da riavere dal banco.`)
      : inSospeso ? `Hai chiesto ${quante(inSospeso)}: aspetta che chi conduce confermi.` : '';
  }, () => Math.max(massimo(), ora));
  conta.avvia();
  return el('section', {}, el('div', { class: 'riga' }, el('b', {}, 'Le tue cartelle'), conta.nodo), stato, errore, invio);
}

// ---------- euro finti ----------

const soldiFinti = (c) => `${euro(c)} finti`;
const AVVISO_FINTI = 'Sono euro finti: servono solo a giocare e non si incassano.';
let timerCompra = 0;
// La richiesta di acquisto non ancora vista dal cartellone.
function inAttesaDi(s, tu) {
  const m = io.mossa;
  if (!m || m.codice !== io.codice || m.id !== io.id || m.giro !== s.giro || tu.applicata >= m.n) return '';
  const tardi = Date.now() - m.quando > 8000;
  if (!tardi) { clearTimeout(timerCompra); timerCompra = setTimeout(disegna, 8200 - (Date.now() - m.quando)); }
  return tardi ? 'Chi conduce non è collegato, riprovo…' : 'Un attimo…';
}
const ARTICOLI = { Ambo: 'l’ambo', Terno: 'il terno', Quaterna: 'la quaterna', Quintina: 'la quintina', Tombola: 'la tombola', Tombolino: 'il tombolino' };
function ricordaPartita(s, tu) {
  const miei = s.premi.flatMap((x) => x.vincitori.filter((g) => g.id === io.id).map((g) => ({ nome: x.nome, importo: g.importo })));
  io.ultima = { codice: io.codice, giro: s.giro, cartelle: tu.cartelle, vinto: miei.reduce((a, g) => a + g.importo, 0), premi: miei.map((g) => ARTICOLI[g.nome] || g.nome) };
  salva();
}

// Quante cartelle comprare. Il saldo che arriva ha già tolto quelle prese.
function compra(s, tu, attesa) {
  const conto = tu.saldo + tu.cartelle * s.prezzo;
  const max = Math.min(12, Math.floor(conto / s.prezzo));
  const ultima = io.ultima?.codice === io.codice && io.ultima.giro < s.giro ? io.ultima : null;
  const deciso = !io.cambia && (tu.cartelle > 0 || io.scelto === `${io.codice}:${io.id}:${s.giro}`);
  const errore = el('p', { class: 'errore', role: 'alert' });
  const manda = async (n, bottone) => {
    bottone.disabled = true;
    errore.textContent = '';
    try {
      const { codice, id, chiave } = io;
      const mossa = await chiama('compra', { codice, id, chiave, cartelle: n, giro: s.giro });
      io.mossa = { codice, id, giro: s.giro, n: mossa, quando: Date.now() };
      io.scelto = `${codice}:${id}:${s.giro}`;
      io.cambia = false;
      salva();
      if (dati) dati.versione = -1;
      disegna();
      leggi();
    } catch {
      errore.textContent = 'Non riesco a collegarmi. Controlla la rete e riprova.';
      bottone.disabled = false;
    }
  };
  const saldo = el('section', {}, el('p', { class: 'totale saldo' }, 'I tuoi euro finti', el('b', {}, euro(tu.saldo))));
  // Finché nessuno compra i premi sono a zero: inutile elencarli.
  const premi = s.montepremi ? el('section', {}, el('h2', {}, 'Si gioca per'), listaPremi(s.premi || [])) : el('p', {}, 'I premi crescono con le cartelle comprate.');
  const altro = [el('p', {}, AVVISO_FINTI), bottoneNome()];
  if (attesa) return schermata(attesa, 'Sto dicendo al cartellone cosa hai scelto.', saldo, ...altro)();
  if (!max) return schermata('Hai finito gli euro finti.', 'Chiedi una ricarica a chi conduce.', saldo, premi, ...altro)();
  if (deciso) {
    const riga = interruttore('auto', 'Segna i numeri in automatico', io.automatico, automatico);
    riga.className = 'riga riquadro';
    return schermata(tu.cartelle ? `Ci sei, ${tu.nome}!` : `Questa la salti, ${tu.nome}.`,
      tu.cartelle ? `Hai ${quante(tu.cartelle)}. ${tu.cartelle === 1 ? 'Compare' : 'Compaiono'} qui appena si comincia.` : 'Puoi ancora cambiare idea finché non si comincia.',
      saldo, el('button', { type: 'button', class: 'secondario', onclick: () => { io.cambia = true; salva(); disegna(); } }, 'Cambia'),
      premi, riga, ...altro)();
  }
  const resta = el('b', {});
  const compraBottone = el('button', { type: 'button', class: 'primario avanti' });
  let n = 1;
  const conta = contatore(tu.cartelle || ultima?.cartelle || 3, (x) => {
    n = x;
    resta.textContent = euro(conto - x * s.prezzo);
    compraBottone.textContent = `Compra ${quante(x)}`;
  }, () => max);
  compraBottone.onclick = () => manda(n, compraBottone);
  conta.avvia();
  const salto = el('button', { type: 'button', class: 'secondario', onclick: (e) => manda(0, e.currentTarget) }, 'Questa la salto');
  const detto = !ultima ? 'Hai ricevuto il tuo budget per la serata.'
    : ultima.vinto ? `Nell’ultima partita hai vinto ${soldiFinti(ultima.vinto)} con ${ultima.premi.join(' e ')}.` : 'Nell’ultima partita non hai vinto.';
  return schermata(ultima ? 'Si rigioca?' : `Ci sei, ${tu.nome}!`, detto,
    el('section', {},
      el('p', { class: 'totale saldo' }, 'I tuoi euro finti', el('b', {}, euro(conto))),
      el('div', { class: 'riga' }, el('span', {}, el('b', {}, 'Cartelle'), el('small', {}, `${euro(s.prezzo)} l'una`)), conta.nodo),
      el('p', { class: 'totale' }, 'Ti restano', resta)),
    errore, compraBottone, salto, premi, ...altro)();
}

function ricomincia() {
  entra(io.codice, null, null);
  disegna();
  leggi();
}

const interruttore = (id, testo, valore, cambia) => {
  const i = el('input', { type: 'checkbox', role: 'switch', id, onchange: (e) => cambia(e.target.checked) });
  i.checked = valore;
  return el('label', {}, el('span', {}, testo), i);
};
function automatico(si) {
  // Spegnendolo restano segnati i numeri usciti fin qui.
  if (!si) io.segnati = Object.fromEntries((dati.tu.carte || []).map((c, i) => [i, c.flat().filter((n) => n && dati.stato.estratti.includes(n))]));
  io.automatico = si;
  salva();
}

const listaPremi = (premi, conNomi) => el('ul', { class: 'premi' }, ...premi.map((x) => el('li', {},
  el('span', {}, x.nome, conNomi ? el('small', {}, x.vincitori.map((g) => g.nome).join(', ') || 'non assegnato') : null),
  el('b', {}, x.oggetto || euro(x.importo)))));

function ciSei(s, tu) {
  const riga = interruttore('auto', 'Segna i numeri in automatico', io.automatico, automatico);
  riga.className = 'riga riquadro';
  return schermata(`Ci sei, ${tu.nome}!`, `Hai ${quante(tu.cartelle)}. ${tu.cartelle === 1 ? 'Compare' : 'Compaiono'} qui appena si comincia.`,
    el('section', {}, el('h2', {}, 'Si gioca per'), listaPremi(s.premi || [])), riquadroCartelle(s, tu), riga, bottoneNome())();
}

function fine(s, tu) {
  const miei = (s.premi || []).flatMap((x) => x.vincitori.filter((g) => g.id === io.id).map((g) => ({ importo: g.importo, oggetto: x.oggetto })));
  const vinto = miei.reduce((a, g) => a + g.importo, 0), cose = miei.map((g) => g.oggetto).filter(Boolean);
  const conto = finti() && tu.saldo != null;
  return schermata('Buone feste!', vinto || cose.length ? `Hai vinto in tutto ${vincita(vinto, cose)}${conto ? ' finti' : ''}, ${tu.nome}.` : `Questa volta niente, ${tu.nome}.`,
    el('section', {}, el('h2', {}, 'Premi'), listaPremi(s.premi || [], true)),
    conto ? el('section', {}, el('p', { class: 'totale saldo' }, 'I tuoi euro finti', el('b', {}, euro(tu.saldo)))) : null,
    conto && s.classifica ? el('section', {}, el('h2', {}, 'Classifica della serata'), el('ul', { class: 'premi' }, ...s.classifica.map((g, i) => el('li', {},
      el('span', {}, `${i + 1}. ${g.nome}`, el('small', {}, `ha ${euro(g.saldo)}`)),
      el('b', {}, `${g.guadagno > 0 ? '+' : g.guadagno < 0 ? '−' : ''}${euro(Math.abs(g.guadagno))}`))))) : null,
    el('p', {}, conto ? `${AVVISO_FINTI} Resta qui: se si rigioca scegli le cartelle.` : 'Resta qui: se si rigioca entri da solo.'), bottoneNome())();
}

// ---------- la partita ----------

function gioco(guarda = false) {
  return [
    el('div', { id: 'alto' },
      el('div', { id: 'numeri' },
        el('div', { id: 'precedenti', 'aria-label': 'Numeri precedenti' }),
        el('div', { id: 'ultimo', 'aria-live': 'polite' }),
        el('div', { id: 'destra' }, el('span', { id: 'quanti' }),
          el('button', { class: 'secondario', onclick: () => { griglia(); $('d-usciti').showModal(); } }, 'Usciti'))),
      el('p', { id: 'premio' }),
      el('p', { id: 'mio-saldo', hidden: true }),
      el('div', { id: 'sotto' },
        interruttore('auto', 'Automatico', io.automatico, (si) => { automatico(si); aggiornaGioco(); }),
        interruttore('voce', 'Voce', io.voce, (si) => {
          io.voce = si;
          salva();
          if (si) { S.sblocca(); S.precarica(); } else S.zitto();
        }))),
    guarda ? el('section', {}, el('h2', {}, 'Questa la guardi'), el('p', {}, 'Non hai cartelle in questa partita: segui i numeri e i premi.'), el('div', { id: 'guarda-premi' })) : null,
    el('div', { id: 'cartelle' }),
    bottoneNome(),
    el('dialog', { id: 'd-usciti', 'aria-label': 'Numeri usciti' }, el('h2', {}, 'Numeri usciti'), el('div', { id: 'griglia' }),
      el('div', { class: 'azioni' }, el('button', { class: 'primario', onclick: () => $('d-usciti').close() }, 'Chiudi'))),
  ].filter(Boolean);
}

function griglia() {
  const usciti = new Set(dati.stato.estratti);
  $('griglia').replaceChildren(...Array.from({ length: 90 }, (_, i) => el('span', { class: usciti.has(i + 1) ? 'uscito' : '' }, String(i + 1))));
}

function aggiornaGioco() {
  const { stato: s, tu } = dati;
  const u = $('ultimo'), n = s.estratti.at(-1);
  const testo = String(n ?? 'Pronti a estrarre');
  if (u.textContent !== testo) {
    u.textContent = testo;
    u.className = '';
    void u.offsetWidth; // fa ripartire l'animazione
    u.className = n ? 'nuovo' : 'attesa';
  }
  $('precedenti').replaceChildren(...s.estratti.slice(-4, -1).reverse().map((x) => el('span', {}, String(x))));
  $('quanti').textContent = `${s.estratti.length} su 90`;
  const ora = s.premi.find((x) => x.id === s.inGioco);
  $('premio').replaceChildren(
    el('span', {}, ora ? `Si gioca per: ${ora.nome}` : 'Premi tutti assegnati', s.inPausa ? ' · Gioco in pausa' : ''),
    el('b', {}, ora ? ora.oggetto || euro(ora.importo) : ''));
  if ($('d-usciti').open) griglia();
  const conto = finti() && tu.saldo != null;
  $('mio-saldo').hidden = !conto;
  if (conto) $('mio-saldo').textContent = `I tuoi euro finti: ${euro(tu.saldo)}`;
  $('guarda-premi')?.replaceChildren(listaPremi(s.premi, true));

  const firma = JSON.stringify(tu.carte);
  if (firma !== firmaCarte) {
    firmaCarte = firma;
    $('cartelle').replaceChildren(...tu.carte.map((carta, i) => el('section', { class: 'cartella', 'aria-label': `Cartella ${i + 1}` },
      el('h2', {}, `Cartella ${i + 1}`),
      el('div', { class: 'caselle' }, ...carta.flat().map((x) => (x
        ? el('button', { type: 'button', 'data-c': i, 'data-n': x, onclick: (e) => tocca(e.currentTarget, i, x) }, String(x))
        : el('span', { 'aria-hidden': 'true' }))))))); 
  }
  const usciti = new Set(s.estratti);
  for (const b of $('cartelle').querySelectorAll('button')) {
    const x = +b.dataset.n;
    const si = usciti.has(x) && (io.automatico || !!io.segnati[b.dataset.c]?.includes(x));
    b.setAttribute('aria-pressed', String(si));
  }
  festeggia();
}

function tocca(b, i, n) {
  if (!dati.stato.estratti.includes(n)) {
    b.classList.remove('trema');
    void b.offsetWidth;
    b.classList.add('trema');
    return avvisa(`Il ${n} non è ancora uscito`);
  }
  if (io.automatico) return;
  const v = new Set(io.segnati[i] || []);
  v.has(n) ? v.delete(n) : v.add(n);
  io.segnati[i] = [...v];
  salva();
  b.setAttribute('aria-pressed', String(v.has(n)));
}

// ---------- festa ----------

const RIGHE = ['prima', 'seconda', 'terza'];
const SERVE = { ambo: 2, terno: 3, quaterna: 4, quintina: 5 };
// Quale cartella (e riga) ha fatto il premio: quella che ci è arrivata per prima.
function dove(premio) {
  const { estratti } = dati.stato;
  const carte = dati.tu.carte.map((c, i) => ({ c, i, t: momento(c, estratti, premio) }))
    .filter((x) => x.t < Infinity).sort((a, b) => a.t - b.t);
  const ho = (id) => dati.stato.premi.find((x) => x.id === id)?.vincitori.some((g) => g.id === io.id);
  const x = carte[premio === 'tombolino' && ho('tombola') && carte.length > 1 ? 1 : 0];
  if (!x) return '';
  if (!(premio in SERVE)) return `Cartella ${x.i + 1}`;
  const usciti = new Set(estratti.slice(0, x.t));
  const r = x.c.findIndex((riga) => riga.filter((n) => usciti.has(n)).length >= SERVE[premio]);
  return `Cartella ${x.i + 1}, ${RIGHE[r]} riga`;
}

let particelle = null;
function festeggia() {
  if (!$('festa-tel').hidden) return;
  const x = dati.stato.premi.find((p) => p.vincitori.some((g) => g.id === io.id) && !io.festeggiati.includes(p.id));
  if (!x) return;
  io.festeggiati.push(x.id); // una volta per premio e giro
  salva();
  const mio = x.vincitori.find((g) => g.id === io.id);
  const altri = x.vincitori.filter((g) => g !== mio).map((g) => g.nome);
  $('ft-premio').textContent = `${x.nome}!`;
  $('ft-quanto').textContent = `Hai vinto ${x.oggetto || (finti() ? soldiFinti(mio.importo) : euro(mio.importo))}${x.oggetto && altri.length ? ', da dividere' : ''}`;
  $('ft-dove').textContent = [dove(x.id), altri.length ? `insieme a ${elenco(altri)}` : ''].filter(Boolean).join(', ');
  $('d-usciti')?.close();
  $('festa-tel').hidden = false;
  $('ft-chiudi').focus();
  if (!particelle) {
    particelle = Particelle($('particelle'));
    particelle.tema('niente'); // solo coriandoli, per la batteria
  }
  particelle.festa();
}
$('ft-chiudi').onclick = () => {
  $('festa-tel').hidden = true;
  if (dati?.stato.fase === 'gioco') festeggia();
};

// Lo schermo non si spegne durante la partita, dove il dispositivo lo permette.
let sveglia = null;
async function tieniAcceso() {
  try { if (dati?.stato.fase === 'gioco' && !document.hidden && (!sveglia || sveglia.released)) sveglia = await navigator.wakeLock.request('screen'); } catch { /* non supportato */ }
}
// L'audio e lo schermo acceso si sbloccano solo con un tocco.
addEventListener('pointerdown', () => { if (io.voce) { S.sblocca(); S.precarica(); } tieniAcceso(); });

daIndirizzo();
applicaTema('natale');
collega();
disegna();
leggi();
