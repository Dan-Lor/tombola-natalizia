// Regole della tombola: nessun accesso alla pagina, così la Fase 2 può riusarle.
// Gli importi sono sempre in centesimi interi.

export const PREMI = [
  { id: 'ambo', nome: 'Ambo', nota: '2 numeri su una riga' },
  { id: 'terno', nome: 'Terno', nota: '3 numeri su una riga' },
  { id: 'quaterna', nome: 'Quaterna', nota: '4 numeri su una riga' },
  { id: 'quintina', nome: 'Quintina', nota: 'Una riga completa' },
  { id: 'tombola', nome: 'Tombola', nota: 'Cartella completa, prende il resto' },
  { id: 'tombolino', nome: 'Tombolino', nota: 'Consolazione: seconda tombola' },
];

export const CARTELLONE = 'cartellone';
const MINIMO_TOMBOLA = 5;

export const premiFissiIniziali = () => ({
  ambo: { importo: 50 }, terno: { importo: 100 }, quaterna: { importo: 150 },
  quintina: { importo: 200 }, tombola: { importo: 500 }, tombolino: { importo: 100 },
});

export function nuovaPartita() {
  return {
    versione: 1,
    giro: 1,
    fase: 'preparazione', // preparazione | gioco | fine
    modo: 'quote', // quote = montepremi, fissi = premi decisi da chi conduce, finti = euro finti
    prezzo: 20,
    passo: MONETA,
    partecipanti: [], // { id, nome, cartelle }
    cartelloneGioca: false,
    premi: {
      ambo: { attivo: true, quota: 5 },
      terno: { attivo: true, quota: 10 },
      quaterna: { attivo: true, quota: 15 },
      quintina: { attivo: true, quota: 20 },
      tombolino: { attivo: true, quota: 10 },
    },
    fissi: premiFissiIniziali(), // premio -> { importo } oppure { oggetto }
    massimo: 3, // cartelle a testa con i premi fissi, che sono gratis
    budget: 500, // euro finti iniziali a testa, in centesimi
    banco: { saldo: 0, ricevuti: 0 }, // conto in euro finti del cartellone, se gioca
    riporto: 0, // premi in euro finti non assegnati nel giro prima
    serata: 0, // partite in euro finti già chiuse
    estratti: [], // in ordine di uscita
    vincite: {}, // premio -> [id dei partecipanti]
  };
}

// ---------- premi ----------

export const attivo = (p, id) => id === 'tombola' || p.premi[id].attivo;
export const premiAttivi = (p) => PREMI.filter((x) => attivo(p, x.id));

export function quota(p, id) {
  if (id !== 'tombola') return p.premi[id].attivo ? p.premi[id].quota : 0;
  return 100 - PREMI.reduce((s, x) => (x.id === 'tombola' ? s : s + quota(p, x.id)), 0);
}

// Alla tombola resta sempre almeno il 5%.
export function cambiaQuota(p, id, passo) {
  const q = p.premi[id].quota + passo;
  if (q < 1 || quota(p, 'tombola') - passo < MINIMO_TOMBOLA) return false;
  p.premi[id].quota = q;
  return true;
}

export function attivaPremio(p, id, si) {
  p.premi[id].attivo = si;
  const manca = MINIMO_TOMBOLA - quota(p, 'tombola');
  if (si && manca > 0) p.premi[id].quota = Math.max(1, p.premi[id].quota - manca);
  if (quota(p, 'tombola') < MINIMO_TOMBOLA) {
    p.premi[id].attivo = false;
    return false;
  }
  return true;
}

export function giocatori(p) {
  const g = p.partecipanti.slice();
  if (p.cartelloneGioca) g.push({ id: CARTELLONE, nome: 'Cartellone', cartelle: 6 });
  return g;
}
export const cartelle = (p) => giocatori(p).reduce((s, g) => s + g.cartelle, 0);
export function montepremi(p) {
  if (p.modo === 'fissi') return premiAttivi(p).reduce((s, x) => s + (p.fissi[x.id].importo || 0), 0);
  return cartelle(p) * p.prezzo + (p.modo === 'finti' ? p.riporto : 0);
}
export const oggetto = (p, id) => (p.modo === 'fissi' && p.fissi[id].oggetto) || '';
// Importo di un premio fisso: a passi di 10 centesimi fino a 1 €, poi di 50.
export function cambiaImporto(p, id, verso) {
  const v = p.fissi[id].importo;
  const passo = (verso > 0 ? v >= 100 : v > 100) ? 50 : MONETA;
  p.fissi[id] = { importo: Math.min(10000, Math.max(MONETA, v + verso * passo)) };
}

// Tagli di arrotondamento, in centesimi: decine di centesimi, mai centesimi singoli.
export const MONETA = 10;
export const TAGLI = [100, 50, 20, MONETA];

// Ogni premio è arrotondato al taglio scelto e la tombola prende la differenza, così
// la somma è sempre il montepremi. Se il taglio è troppo grosso e la tombola
// finirebbe sotto un altro premio, si passa al taglio più piccolo.
export function premiBase(p) {
  if (p.modo === 'fissi') {
    return { importi: Object.fromEntries(premiAttivi(p).map((x) => [x.id, p.fissi[x.id].importo || 0])), taglio: MONETA };
  }
  const tot = montepremi(p);
  const altri = premiAttivi(p).filter((x) => x.id !== 'tombola');
  const maggiore = altri.every((x) => quota(p, x.id) <= quota(p, 'tombola'));
  const prova = (taglio, arrotonda) => {
    const importi = {};
    for (const x of altri) importi[x.id] = arrotonda((tot * quota(p, x.id)) / 100 / taglio) * taglio;
    importi.tombola = tot - altri.reduce((s, x) => s + importi[x.id], 0);
    return importi;
  };
  for (const taglio of TAGLI.filter((t) => t <= p.passo)) {
    // Un premio che varrebbe meno di mezzo taglio verrebbe gonfiato: serve un taglio più fine.
    if (taglio > MONETA && altri.some((x) => (tot * quota(p, x.id)) / 100 < taglio / 2)) continue;
    const importi = prova(taglio, (v) => Math.max(1, Math.round(v)));
    const minimo = maggiore ? Math.max(0, ...altri.map((x) => importi[x.id])) : taglio;
    if (importi.tombola >= minimo) return { importi, taglio };
  }
  // Non bastano 10 centesimi per premio: i premi più piccoli possono restare a zero.
  return { importi: prova(MONETA, Math.floor), taglio: MONETA };
}

// Parti il più possibile uguali, in monete da 10 centesimi. Solo se non ce n'è
// almeno una a testa si va al centesimo. Gli spiccioli del montepremi vanno al primo.
export function dividi(importo, quanti) {
  const moneta = [MONETA, 1].find((m) => importo >= m * quanti) || 1;
  const monete = Math.floor(importo / moneta);
  const base = Math.floor(monete / quanti);
  const inPiu = monete - base * quanti;
  return Array.from({ length: quanti }, (_, i) => (base + (i < inPiu ? 1 : 0)) * moneta + (i ? 0 : importo % moneta));
}

// Importi definitivi e parte di ogni vincitore. Se un premio non si divide in parti
// uguali da 10 centesimi, la differenza va al premio ancora da assegnare: la tombola
// oppure, se è già uscita, il tombolino. Le vincite si leggono in ordine di assegnazione.
export function conti(p) {
  const { importi, taglio } = premiBase(p);
  const parti = {};
  const fatti = Object.keys(p.vincite).filter((id) => p.vincite[id]?.length && attivo(p, id));
  fatti.forEach((id, i) => {
    const n = p.vincite[id].length;
    const prima = fatti.slice(0, i + 1);
    // Un premio in oggetti non può ricevere né dare spiccioli.
    const verso = ['tombola', 'tombolino'].find((x) => attivo(p, x) && !prima.includes(x) && !oggetto(p, x));
    let parte = Math.floor(importi[id] / n / MONETA) * MONETA;
    // Meno di 10 centesimi a testa: lo completa la tombola, se non perde più di metà.
    if (!parte && importi[id] && verso && MONETA * n - importi[id] <= importi[verso] / 2) parte = MONETA;
    if (n > 1 && verso && parte) {
      importi[verso] += importi[id] - parte * n;
      importi[id] = parte * n;
      parti[id] = Array(n).fill(parte);
    } else if (p.modo === 'finti' && importi[id] && importi[id] < MONETA * n) {
      // Mai sotto i 10 centesimi finti a testa: li completa il banco.
      importi[id] = MONETA * n;
      parti[id] = Array(n).fill(MONETA);
    } else parti[id] = dividi(importi[id], n);
  });
  return { importi, parti, taglio };
}
export const importi = (p) => conti(p).importi;

export const assegnato = (p, id) => !!p.vincite[id]?.length;
export const premioInGioco = (p) => premiAttivi(p).find((x) => !assegnato(p, x.id)) || null;

export function riepilogo(p) {
  const { parti } = conti(p);
  const tot = new Map();
  for (const x of premiAttivi(p)) {
    const v = p.vincite[x.id] || [];
    if (!v.length) continue;
    v.forEach((id, i) => {
      const r = tot.get(id) || { id, totale: 0, premi: [], oggetti: [] };
      r.totale += parti[x.id][i];
      r.premi.push(x.nome);
      if (oggetto(p, x.id)) r.oggetti.push(oggetto(p, x.id));
      tot.set(id, r);
    });
  }
  return [...tot.values()].sort((a, b) => b.totale - a.totale);
}

// ---------- estrazione ----------

// Intero casuale in [0, n) senza sbilanciamenti, dal generatore crittografico.
export function casuale(n) {
  const limite = Math.floor(2 ** 32 / n) * n;
  const b = new Uint32Array(1);
  do crypto.getRandomValues(b);
  while (b[0] >= limite);
  return b[0] % n;
}

export function rimasti(p) {
  const usciti = new Set(p.estratti);
  return Array.from({ length: 90 }, (_, i) => i + 1).filter((n) => !usciti.has(n));
}

export function estrai(p) {
  const r = rimasti(p);
  if (!r.length) return null;
  const n = r[casuale(r.length)];
  p.estratti.push(n);
  return n;
}

// ---------- cartellone ----------

// Sei griglie da 3 righe x 5 colonne: 1-5/11-15/21-25, 6-10/16-20/26-30, ...
export const GRIGLIE = Array.from({ length: 6 }, (_, g) =>
  Array.from({ length: 3 }, (_, r) =>
    Array.from({ length: 5 }, (_, c) => Math.floor(g / 2) * 30 + r * 10 + (g % 2) * 5 + c + 1)));

// Vero se una delle sei cartelle del cartellone ha raggiunto il premio.
export function cartelloneHa(p, premio) {
  const usciti = new Set(p.estratti);
  const righe = GRIGLIE.map((g) => g.map((r) => r.filter((n) => usciti.has(n)).length));
  const piene = righe.filter((g) => g.every((k) => k === 5)).length;
  if (premio === 'tombola') return piene >= 1;
  if (premio === 'tombolino') return piene >= ((p.vincite.tombola || []).includes(CARTELLONE) ? 2 : 1);
  const serve = { ambo: 2, terno: 3, quaterna: 4, quintina: 5 }[premio];
  return righe.some((g) => g.some((k) => k >= serve));
}

// ---------- cartelle dei telefoni ----------

// Una cartella è [riga, riga, riga]; una riga ha 9 caselle, 0 = vuota.
// Colonne: 1-9, 10-19, ..., 70-79, 80-90.
const mescola = (a) => {
  for (let i = a.length - 1; i > 0; i--) { const j = casuale(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const colonna = (n) => Math.min(8, Math.floor(n / 10));

// Una serie = 6 cartelle che usano insieme tutti i numeri da 1 a 90, una volta ciascuno.
export function nuovaSerie() {
  for (;;) { const s = provaSerie(); if (s) return s; }
}
function provaSerie() {
  // 1. Quanti numeri di ogni colonna in ogni cartella: almeno 1, al massimo 3, 15 in tutto.
  const quanti = Array.from({ length: 6 }, () => Array(9).fill(1));
  const resto = [3, 4, 4, 4, 4, 4, 4, 4, 5]; // 9, 10 x 7 e 11 numeri, meno 6 già messi
  const liberi = Array(6).fill(6);
  for (const c of mescola([0, 1, 2, 3, 4, 5, 6, 7, 8])) {
    for (let k = 0; k < resto[c]; k++) {
      const ok = [0, 1, 2, 3, 4, 5].filter((t) => liberi[t] && quanti[t][c] < 3);
      if (!ok.length) return null;
      const max = Math.max(...ok.map((t) => liberi[t])); // chi è più indietro ha la precedenza
      const scelta = ok.filter((t) => liberi[t] >= max - 1);
      const t = scelta[casuale(scelta.length)];
      quanti[t][c]++; liberi[t]--;
    }
  }
  // 2. I numeri di ogni colonna, mescolati e divisi tra le cartelle.
  const sacchi = Array.from({ length: 9 }, () => []);
  for (let n = 1; n <= 90; n++) sacchi[colonna(n)].push(n);
  sacchi.forEach(mescola);
  // 3. In ogni cartella 5 numeri per riga, crescenti dall'alto in basso in ogni colonna.
  return quanti.map((q) => {
    const carta = [0, 1, 2].map(() => Array(9).fill(0));
    const posti = [5, 5, 5];
    // Prima le colonne più piene; la riga con più posti liberi ha la precedenza.
    for (const c of mescola([0, 1, 2, 3, 4, 5, 6, 7, 8]).sort((a, b) => q[b] - q[a])) {
      const righe = mescola([0, 1, 2]).sort((a, b) => posti[b] - posti[a]).slice(0, q[c]).sort();
      const numeri = sacchi[c].splice(0, q[c]).sort((a, b) => a - b);
      righe.forEach((r, i) => { carta[r][c] = numeri[i]; posti[r]--; });
    }
    return carta;
  });
}

// Assegna le cartelle a chi gioca dal telefono. Ognuno prende cartelle di una stessa serie
// finché bastano, così nelle sue cartelle i numeri non si ripetono.
export function distribuisci(p) {
  let mazzo = [];
  for (const g of p.partecipanti.filter((x) => x.telefono)) {
    g.carte = [];
    while (g.carte.length < g.cartelle) {
      const servono = Math.min(6, g.cartelle - g.carte.length);
      if (mazzo.length < servono) mazzo = mescola(nuovaSerie());
      g.carte.push(...mazzo.splice(0, servono));
    }
  }
}

// ---------- vincite ----------

const SERVE = { ambo: 2, terno: 3, quaterna: 4, quintina: 5 };
const carteDi = (p, g) => (g.id === CARTELLONE ? GRIGLIE : g.carte || []);

// Momento (1 = primo numero estratto) in cui la cartella raggiunge il premio, o Infinity.
export function momento(carta, estratti, premio) {
  const uscita = new Map(estratti.map((n, i) => [n, i + 1]));
  const righe = carta.map((r) => r.filter(Boolean).map((n) => uscita.get(n) ?? Infinity).sort((a, b) => a - b));
  if (premio in SERVE) return Math.min(...righe.map((r) => r[SERVE[premio] - 1]));
  return Math.max(...righe.map((r) => r[4]));
}

// Chi ha raggiunto per primo il premio: più id se è successo con lo stesso numero.
// Conta il momento dell'estrazione, non quello in cui chi conduce assegna il premio.
export function vincitori(p, premio, giocatori) {
  const arrivi = giocatori.flatMap((g) => carteDi(p, g).map((c) => ({ id: g.id, t: momento(c, p.estratti, premio) })))
    .filter((a) => a.t < Infinity);
  let dopo = 0;
  if (premio === 'tombolino') {
    // Le cartelle che hanno vinto la tombola non contano; la seconda cartella della stessa persona sì.
    const vinte = new Set(p.vincite.tombola || []);
    dopo = Math.min(Infinity, ...arrivi.filter((a) => vinte.has(a.id)).map((a) => a.t));
    if (dopo === Infinity) dopo = 0; // tombola vinta con una cartella di carta
  }
  const buoni = arrivi.filter((a) => a.t > dopo);
  const primo = Math.min(...buoni.map((a) => a.t));
  return { momento: primo, id: [...new Set(buoni.filter((a) => a.t === primo).map((a) => a.id))] };
}

// ---------- budget in euro finti ----------

// Il saldo scritto è quello di fine giro. Quello del giro in corso si ricalcola sempre
// da cartelle e vincite: correggere un premio o una cartella non può contare due volte.
const contoDi = (p, id) => (id === CARTELLONE ? p.banco : p.partecipanti.find((g) => g.id === id));

// Chi entra riceve il budget confermato da chi conduce.
export function ricarica(p, id, quanti) {
  const c = contoDi(p, id);
  c.saldo = (c.saldo || 0) + quanti;
  c.ricevuti = (c.ricevuti || 0) + quanti;
}

const vintoDa = (p, id) => riepilogo(p).find((r) => r.id === id)?.totale || 0;
const cartelleDi = (p, id) => giocatori(p).find((g) => g.id === id)?.cartelle || 0;

export const disponibile = (p, id) => (contoDi(p, id).saldo || 0) - cartelleDi(p, id) * p.prezzo + vintoDa(p, id);

// Cartelle che può avere in tutto in questo giro, contando quelle già prese.
export const puoAvere = (p, id) => Math.max(0, Math.min(12, Math.floor((contoDi(p, id).saldo || 0) / p.prezzo)));

// "Nuova partita": chiude i conti del giro. Le cartelle tornano a zero, si ricomprano.
export function chiudiGiro(p) {
  if (p.modo === 'finti') {
    const { importi: imp } = conti(p);
    const resto = premiAttivi(p).filter((x) => !assegnato(p, x.id)).reduce((s, x) => s + imp[x.id], 0);
    const saldi = giocatori(p).map((g) => [contoDi(p, g.id), disponibile(p, g.id)]);
    for (const [c, v] of saldi) c.saldo = v;
    for (const g of p.partecipanti) g.cartelle = 0;
    p.riporto = resto;
    if (p.cartelloneGioca && puoAvere(p, CARTELLONE) < 6) p.cartelloneGioca = false; // senza budget salta il giro
    p.serata++;
  }
  p.estratti = [];
  p.vincite = {};
  p.giro++;
  for (const g of p.partecipanti) delete g.carte;
}

// Classifica della serata: conta quanto si è guadagnato rispetto al budget ricevuto,
// così chi ha avuto una ricarica non passa davanti.
export function classifica(p) {
  const tutti = p.partecipanti.map((g) => ({ id: g.id, nome: g.nome, ricevuti: g.ricevuti || 0 }));
  if (p.banco.ricevuti) tutti.push({ id: CARTELLONE, nome: 'Cartellone', ricevuti: p.banco.ricevuti });
  return tutti.map((g) => ({ ...g, saldo: disponibile(p, g.id), guadagno: disponibile(p, g.id) - g.ricevuti }))
    .sort((a, b) => b.guadagno - a.guadagno || b.saldo - a.saldo);
}

// "Azzera e ricomincia": tutti tornano al budget di partenza.
export function azzera(p) {
  for (const c of p.partecipanti) if (c.ricevuti !== undefined) c.saldo = c.ricevuti = p.budget;
  p.banco = { saldo: 0, ricevuti: 0 }; // se gioca ancora, riceve di nuovo il budget
  for (const g of p.partecipanti) { g.cartelle = 0; delete g.carte; }
  Object.assign(p, { estratti: [], vincite: {}, riporto: 0, serata: 0, giro: p.giro + 1 });
}
