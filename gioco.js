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

export function nuovaPartita() {
  return {
    versione: 1,
    fase: 'preparazione', // preparazione | gioco | fine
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
export const montepremi = (p) => cartelle(p) * p.prezzo;

// Tagli di arrotondamento, in centesimi: decine di centesimi, mai centesimi singoli.
export const MONETA = 10;
export const TAGLI = [100, 50, 20, MONETA];

// Ogni premio è arrotondato al taglio scelto e la tombola prende la differenza, così
// la somma è sempre il montepremi. Se il taglio è troppo grosso e la tombola
// finirebbe sotto un altro premio, si passa al taglio più piccolo.
export function premiBase(p) {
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
    const verso = ['tombola', 'tombolino'].find((x) => attivo(p, x) && !prima.includes(x));
    let parte = Math.floor(importi[id] / n / MONETA) * MONETA;
    // Meno di 10 centesimi a testa: lo completa la tombola, se non perde più di metà.
    if (!parte && importi[id] && verso && MONETA * n - importi[id] <= importi[verso] / 2) parte = MONETA;
    if (n > 1 && verso && parte) {
      importi[verso] += importi[id] - parte * n;
      importi[id] = parte * n;
      parti[id] = Array(n).fill(parte);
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
      const r = tot.get(id) || { id, totale: 0, premi: [] };
      r.totale += parti[x.id][i];
      r.premi.push(x.nome);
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
