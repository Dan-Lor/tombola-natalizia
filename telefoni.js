// I telefoni visti dal cartellone: pubblica la partita, raccoglie le richieste e
// mostra i QR. Il cartellone non aspetta mai la rete: se manca, si gioca lo stesso.
import * as G from './gioco.js';
import qrcode from './librerie/qrcode.mjs';
import { chiama, ascolta } from './rete.js';
import { $, el, euro } from './dom.js';

const CHIAVE = 'tombola-telefoni';
const ATTESE = [2000, 5000, 10000, 15000];
const NON_RISPONDE = 'Il collegamento con i telefoni non risponde. Controlla la rete e riprova, oppure gioca con le cartelle di carta.';

// ctx: partita, vista() -> { tema, inPausa, inGiro }, cambiato() dopo ogni modifica ai partecipanti.
export function Telefoni(ctx) {
  const p = ctx.partita;
  let tel = null; // { codice, segreto, rifiutati: [{ id, nome }] }. Il segreto non si mostra mai.
  try { tel = JSON.parse(localStorage.getItem(CHIAVE)); } catch { /* memoria non disponibile */ }
  let canale = null, righe = [], avviso = '';
  let invio = null, timer = 0, errori = 0, timerAvviso = 0, ultimoStato = '', ultimiIscritti = '';

  const ricorda = () => {
    try { tel ? localStorage.setItem(CHIAVE, JSON.stringify(tel)) : localStorage.removeItem(CHIAVE); } catch { /* si gioca lo stesso */ }
  };
  const nomeDi = (id) => G.giocatori(p).find((g) => g.id === id)?.nome ?? 'Partecipante tolto';

  // Chi era al telefono resta in elenco come cartella di carta.
  function diCarta() {
    for (const g of p.partecipanti) { delete g.telefono; delete g.carte; delete g.mossa; }
  }
  if (!tel) diCarta();

  // ---------- pubblicare ----------

  function foto(chiusa) {
    const { tema, inPausa, inGiro } = ctx.vista();
    // Finché il numero gira sul palco i telefoni non lo vedono.
    const q = inGiro ? { ...p, estratti: p.estratti.slice(0, -1) } : p;
    const { importi, parti } = G.conti(p);
    const ferma = p.fase === 'preparazione' && q.estratti.length > 0;
    return {
      giro: p.giro,
      fase: chiusa ? 'chiusa' : ferma ? 'gioco' : p.fase,
      tema,
      modo: p.modo,
      massimo: p.massimo,
      budget: p.budget,
      riporto: p.riporto,
      ...(p.modo === 'finti' && p.fase === 'fine' ? { classifica: G.classifica(p).map(({ id, nome, saldo, guadagno }) => ({ id, nome, saldo, guadagno })) } : {}),
      prezzo: p.prezzo,
      montepremi: G.montepremi(p),
      inPausa: inPausa || ferma,
      estratti: q.estratti,
      premi: G.premiAttivi(p).map((x) => ({ id: x.id, nome: x.nome, importo: importi[x.id], oggetto: G.oggetto(p, x.id),
        vincitori: (p.vincite[x.id] || []).map((id, i) => ({ id, nome: nomeDi(id), importo: parti[x.id][i] })) })),
      inGioco: G.premioInGioco(p)?.id ?? null,
    };
  }
  const iscritti = () => [
    ...p.partecipanti.filter((g) => g.telefono).map((g) => ({ id: g.id, esito: 'accettata', nome: g.nome, cartelle: g.cartelle,
      carte: g.carte?.length === g.cartelle ? g.carte : [],
      ...(p.modo === 'finti' ? { saldo: G.disponibile(p, g.id), applicata: g.mossa || 0 } : {}) })),
    ...tel.rifiutati.map((r) => ({ id: r.id, esito: 'rifiutata', nome: r.nome, cartelle: 0, carte: [] })),
  ];

  function segnalaGuasto() {
    timerAvviso ||= setTimeout(() => { $('non-aggiornati').hidden = false; }, 5000);
  }
  function tuttoBene() {
    errori = 0;
    clearTimeout(timerAvviso);
    timerAvviso = 0;
    $('non-aggiornati').hidden = true;
  }

  // Un invio alla volta, sempre con lo stato più recente.
  function invia() {
    clearTimeout(timer);
    timer = 0;
    if (!tel || invio) return invio;
    const stato = foto(), lista = iscritti();
    const s = JSON.stringify(stato), l = JSON.stringify(lista);
    if (s === ultimoStato && l === ultimiIscritti) { tuttoBene(); return null; }
    const { codice, segreto } = tel;
    invio = chiama('pubblica', { codice, segreto, stato, iscritti: l === ultimiIscritti ? [] : lista })
      .then(() => {
        ultimoStato = s;
        ultimiIscritti = l;
        tuttoBene();
        invio = null;
        invia();
        return true;
      }, (err) => {
        invio = null;
        if (err.message === 'partita_non_trovata') return persa();
        segnalaGuasto();
        timer = setTimeout(invia, ATTESE[Math.min(errori++, ATTESE.length - 1)]);
        return false;
      });
    return invio;
  }
  function aggiorna() {
    if (!tel || errori) return; // dopo un guasto ci pensa il tentativo già programmato
    clearTimeout(timer);
    if (p.fase === 'preparazione') timer = setTimeout(invia, 400);
    else invia();
  }

  function dimentica() {
    clearTimeout(timer);
    tuttoBene();
    canale?.chiudi();
    canale = null;
    tel = null;
    righe = [];
    ricorda();
  }
  // La partita non c'è più sul server (ferma da 7 giorni): si ricomincia da un QR nuovo.
  function persa() {
    dimentica();
    diCarta();
    $('d-telefoni').close();
    $('d-qr').close();
    ctx.cambiato();
    $('avviso').textContent = $('suggerimento').textContent = 'Il collegamento con i telefoni è scaduto: accendili di nuovo.';
    return false;
  }

  // ---------- richieste ----------

  const inAttesa = () => (tel ? righe.filter((r) => r.esito !== 'rifiutata'
    && !p.partecipanti.some((g) => g.id === r.id) && !tel.rifiutati.some((x) => x.id === r.id)) : []);

  async function leggi() {
    if (!tel) return;
    const { codice, segreto } = tel;
    try {
      const r = await chiama('leggi_iscritti', { codice, segreto });
      if (tel?.codice !== codice) return;
      const prima = JSON.stringify(righe);
      righe = r;
      rinomina();
      compre();
      if (JSON.stringify(righe) !== prima) disegna();
    } catch (err) {
      if (err.message === 'partita_non_trovata' && tel?.codice === codice) persa();
    }
  }

  function collega() {
    canale?.chiudi();
    canale = null;
    if (!tel || !window.supabase) return;
    canale = ascolta(tel.codice, { iscritti: leggi }, leggi);
  }

  // Le cartelle comprate con gli euro finti entrano senza conferma, ma solo prima di cominciare.
  // Ogni richiesta si guarda una volta: se arriva tardi non costa niente.
  function compre() {
    let cambiati = false;
    for (const r of righe) {
      const g = p.partecipanti.find((x) => x.id === r.id && x.telefono);
      if (!g || !r.mossa || r.mossa <= (g.mossa || 0)) continue;
      if (p.modo === 'finti' && p.fase === 'preparazione' && !p.estratti.length && r.giro === p.giro) {
        g.cartelle = Math.max(0, Math.min(r.compra, G.puoAvere(p, g.id)));
      }
      g.mossa = r.mossa;
      cambiati = true;
    }
    if (cambiati) { ctx.cambiato(); disegna(); }
  }

  // Un nome nuovo chiesto dal telefono si applica una volta sola.
  function rinomina() {
    let cambiati = false;
    for (const r of righe) {
      const g = p.partecipanti.find((x) => x.id === r.id && x.telefono);
      if (!g || !r.chiesto || r.chiesto === g.chiesto) continue;
      g.nome = nomeLibero(r.chiesto, g);
      g.chiesto = r.chiesto;
      cambiati = true;
    }
    if (cambiati) { ctx.cambiato(); disegna(); }
  }

  function nomeLibero(nome, io) {
    const usato = (n) => p.partecipanti.some((g) => g !== io && g.nome.toLowerCase() === n.toLowerCase());
    let n = nome;
    for (let i = 2; usato(n); i++) n = `${nome.slice(0, 19)} (${i})`;
    return n;
  }
  // Con le cartelle gratis c'è un massimo a testa.
  const quanteChiede = (r) => (p.modo === 'fissi' ? Math.min(r.richieste, p.massimo) : r.richieste);
  // Gli euro finti che riceve chi entra: il budget di partenza, ritoccabile prima di accettare.
  const doti = new Map();
  const dote = (r) => doti.get(r.id) ?? p.budget;
  function cambiaDote(r, d) {
    doti.set(r.id, Math.min(5000, Math.max(0, dote(r) + d)));
    disegna();
  }
  // Chi era di carta (per esempio dopo un collegamento scaduto) riprende il suo conto.
  const stessaPersona = (r) => (p.modo === 'finti' ? p.partecipanti.find((g) => !g.telefono && g.ricevuti !== undefined && g.nome.toLowerCase() === r.nome.toLowerCase()) : null);
  function riprende(r, g) {
    for (const v of Object.values(p.vincite)) v.forEach((id, i) => { if (id === g.id) v[i] = r.id; });
    Object.assign(g, { id: r.id, telefono: true, chiesto: r.chiesto, mossa: 0 });
    ctx.cambiato();
    disegna();
  }
  function accetta(r) {
    const finti = p.modo === 'finti';
    p.partecipanti.push({ id: r.id, nome: nomeLibero(r.nome), cartelle: finti ? 0 : quanteChiede(r), telefono: true, chiesto: r.chiesto });
    if (finti) G.ricarica(p, r.id, dote(r));
    ctx.cambiato();
    disegna();
  }
  function rifiuta(r) {
    tel.rifiutati.push({ id: r.id, nome: r.nome });
    ricorda();
    aggiorna();
    disegna();
  }
  function tolto(g) {
    if (!tel || !g.telefono) return;
    tel.rifiutati.push({ id: g.id, nome: g.nome });
    ricorda();
  }

  // ---------- cambio di cartelle ----------

  // Solo prima del primo numero. La richiesta vive sul server finché non si risponde.
  function cambiCartelle() {
    if (!tel || p.modo === 'finti' || p.fase !== 'preparazione' || p.estratti.length) return [];
    return righe.flatMap((r) => {
      const g = p.partecipanti.find((x) => x.id === r.id && x.telefono);
      if (!g || r.esito !== 'accettata' || !r.chieste) return [];
      // Con le cartelle gratis non si va oltre il massimo, salvo quelle già date.
      const n = p.modo === 'fissi' ? Math.min(r.chieste, Math.max(p.massimo, g.cartelle)) : r.chieste;
      return n === g.cartelle ? [] : [{ r, g, n, chiesta: r.chieste }];
    });
  }
  async function rispondi({ r, g, n, chiesta }, si) {
    const { codice, segreto } = tel;
    r.chieste = null;
    if (si) { g.cartelle = n; ctx.cambiato(); }
    disegna();
    try {
      if (si) await invia(); // prima le cartelle nuove, poi la richiesta si chiude
      await chiama('chiudi_richiesta', { codice, segreto, id: g.id, cartelle: chiesta });
    } catch { /* se resta aperta, ricompare alla prossima lettura */ }
  }

  // ---------- QR ----------

  // Il link che porta dritto nella partita, senza scrivere il codice.
  function indirizzo(ancora) {
    const url = new URL('partecipa.html', location.href);
    url.search = '';
    url.hash = ancora;
    return url;
  }
  function disegnaQr(box, ancora) {
    const url = indirizzo(ancora);
    const q = qrcode(0, 'M');
    q.addData(url.href);
    q.make();
    // Margine di 4 moduli, scuro su bianco.
    box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
    box.dataset.url = url.href;
  }

  async function qrPersonale(g) {
    const nuovo = !g.telefono;
    if (!nuovo && !confirm(`Il telefono usato finora da ${g.nome} verrà scollegato. Continuare?`)) return;
    avviso = '';
    try {
      const r = await chiama('qr_personale', { codice: tel.codice, segreto: tel.segreto, nome: g.nome, id: nuovo ? null : g.id });
      if (nuovo) {
        for (const v of Object.values(p.vincite)) v.forEach((id, i) => { if (id === g.id) v[i] = r.id; });
        g.id = r.id;
        g.telefono = true;
        g.mossa = 0;
      }
      ultimoStato = ''; // anche senza modifiche: il telefono vecchio deve accorgersi subito
      ctx.cambiato();
      disegna();
      $('dq-titolo').textContent = `QR di ${g.nome}`;
      disegnaQr($('dq-qr'), `${tel.codice}.${r.id}.${r.chiave}`);
      $('d-qr').showModal();
    } catch (err) {
      if (err.message === 'partita_non_trovata') return persa();
      avviso = err.message === 'partita_piena' ? 'Ci sono già troppi telefoni in questa partita.' : NON_RISPONDE;
      disegna();
    }
  }

  // ---------- pannello ----------

  const quante = (n) => (n === 1 ? '1 cartella' : `${n} cartelle`);

  function disegnaPulsanti() {
    const n = inAttesa().length, m = cambiCartelle().length;
    const testo = !tel ? 'Fai entrare con il telefono'
      : m ? (n + m === 1 ? '1 richiesta da confermare' : `${n + m} richieste da confermare`)
      : n ? (n === 1 ? '1 persona vuole entrare' : `${n} persone vogliono entrare`) : 'Mostra il QR';
    $('telefoni').textContent = testo;
    $('menu-telefoni').textContent = tel ? testo : 'Telefoni (QR)';
  }

  function disegna() {
    disegnaPulsanti();
    if (!tel || !$('d-telefoni').open) return;
    const iniziata = p.estratti.length > 0;
    const attesa = inAttesa(), cambi = cambiCartelle();
    $('dt-attesa').replaceChildren(...attesa.map((r) => el('li', {},
      el('span', { class: 'chi' }, el('b', {}, r.nome),
        p.modo === 'finti' ? el('small', {}, `riceve ${euro(dote(r))} finti`)
          : el('small', {}, p.modo === 'fissi' ? quante(quanteChiede(r)) : `${quante(r.richieste)}, ${euro(r.richieste * p.prezzo)} da incassare`),
        p.partecipanti.some((g) => g.nome.toLowerCase() === r.nome.toLowerCase())
          ? el('small', {}, `C'è già: entrerà come ${nomeLibero(r.nome)}`) : null),
      p.modo === 'finti' ? el('span', { class: 'passi' },
        el('button', { type: 'button', 'aria-label': `Meno euro finti a ${r.nome}`, onclick: () => cambiaDote(r, -50) }, '−'),
        el('button', { type: 'button', 'aria-label': `Più euro finti a ${r.nome}`, onclick: () => cambiaDote(r, 50) }, '+')) : null,
      !iniziata && stessaPersona(r) ? el('button', { type: 'button', class: 'secondario', onclick: () => riprende(r, stessaPersona(r)) },
        `È la stessa persona: riprende ${euro(G.disponibile(p, stessaPersona(r).id))} finti`) : null,
      el('button', { type: 'button', class: 'secondario', 'aria-label': `No a ${r.nome}`, onclick: () => rifiuta(r) }, 'No'),
      iniziata ? el('small', { class: 'dopo' }, 'Entra nella prossima partita')
        : el('button', { type: 'button', class: 'primario', 'aria-label': `Accetta ${r.nome}`, onclick: () => accetta(r) }, 'Accetta'))),
    ...cambi.map((c) => {
      const soldi = (c.n - c.g.cartelle) * p.prezzo;
      return el('li', {},
        el('span', { class: 'chi' }, el('b', {}, c.g.nome), el('small', {}, `vuole ${quante(c.n)}, ora ne ha ${c.g.cartelle}`),
          p.modo === 'fissi' ? null : el('small', {}, soldi > 0 ? `${euro(soldi)} da incassare` : `${euro(-soldi)} da restituire`)),
        el('button', { type: 'button', class: 'secondario', 'aria-label': `No al cambio di ${c.g.nome}`, onclick: () => rispondi(c, false) }, 'No'),
        el('button', { type: 'button', class: 'primario', 'aria-label': `Conferma le cartelle di ${c.g.nome}`, onclick: () => rispondi(c, true) }, 'Accetta'));
    }));
    $('dt-nessuno').hidden = attesa.length + cambi.length > 0;
    $('dt-titolo-giocano').textContent = `Giocano in ${p.partecipanti.length}`;
    $('dt-giocano').replaceChildren(...p.partecipanti.map((g) => el('li', {},
      el('span', { class: 'chi' }, el('b', {}, g.nome), el('small', {}, `${quante(g.cartelle)} ${g.telefono ? 'sul telefono' : 'di carta'}${p.modo === 'finti' ? `, restano ${euro(G.disponibile(p, g.id))}` : ''}`)),
      g.telefono ? el('button', { type: 'button', class: 'secondario', 'aria-label': `QR personale di ${g.nome}`, onclick: () => qrPersonale(g) }, 'QR personale')
        : iniziata ? null : el('button', { type: 'button', class: 'secondario', 'aria-label': `Passa ${g.nome} al telefono`, onclick: () => qrPersonale(g) }, 'Passa al telefono'))));
    $('dt-avviso').textContent = avviso;
  }

  function apriPannello() {
    $('dt-codice').textContent = tel.codice;
    disegnaQr($('dt-qr'), tel.codice);
    const link = indirizzo(tel.codice).href;
    $('dt-whatsapp').href = `https://wa.me/?text=${encodeURIComponent(`Gioca con noi a tombola! Entra da qui: ${link}`)}`;
    $('dt-copiato').textContent = '';
    avviso = '';
    $('d-telefoni').showModal();
    disegna();
    $('d-telefoni').scrollTop = 0;
    leggi();
  }

  let accendo = false;
  // Primo tocco: crea la partita, la pubblica e mostra il QR.
  async function apri(esito) {
    if (tel) return apriPannello();
    if (accendo) return;
    accendo = true;
    esito.textContent = 'Collego i telefoni…';
    try {
      const r = await chiama('crea_partita');
      tel = { codice: r.codice, segreto: r.segreto, rifiutati: [] };
      ultimoStato = ultimiIscritti = '';
      if (!await invia()) throw new Error('pubblica');
      ricorda();
      collega();
      esito.textContent = '';
      disegnaPulsanti();
      ctx.cambiato();
      apriPannello();
    } catch {
      dimentica();
      disegnaPulsanti();
      esito.textContent = NON_RISPONDE;
    } finally {
      accendo = false;
    }
  }

  async function spegni() {
    if (!confirm('Spegnere i telefoni? Chi gioca dal telefono resta in elenco come cartella di carta.')) return;
    const { codice, segreto } = tel;
    const stato = foto(true);
    dimentica();
    diCarta();
    $('d-telefoni').close();
    ctx.cambiato();
    disegnaPulsanti();
    try { await chiama('pubblica', { codice, segreto, stato, iscritti: [] }); } catch { /* i telefoni restano fermi all'ultima schermata */ }
  }

  $('dt-chiudi').onclick = () => $('d-telefoni').close();
  $('dt-spegni').onclick = spegni;
  $('dt-copia').onclick = async () => {
    const link = indirizzo(tel.codice).href;
    try {
      await navigator.clipboard.writeText(link);
      $('dt-copiato').textContent = 'Link copiato';
    } catch { $('dt-copiato').textContent = link; } // senza permesso: si copia a mano
  };
  $('dq-chiudi').onclick = () => $('d-qr').close();

  const torna = () => {
    if (!tel || document.hidden) return;
    canale?.risveglia();
    leggi();
    if (errori) invia();
  };
  document.addEventListener('visibilitychange', torna);
  addEventListener('online', torna);
  setInterval(() => {
    if (tel && !document.hidden && (p.fase === 'preparazione' || $('d-telefoni').open)) leggi();
  }, 15000);

  collega();
  disegnaPulsanti();
  return {
    get attivi() { return !!tel; },
    aggiorna, apri, tolto, disegna, leggi,
    // Il numero appena uscito e le vincite partono subito, anche durante un'attesa.
    subito() { if (tel && !errori) invia(); },
  };
}
