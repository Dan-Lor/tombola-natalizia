import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../gioco.js';

const partita = (n, prezzo = 100) => {
  const p = G.nuovaPartita();
  p.prezzo = prezzo;
  p.partecipanti = [{ id: 'a', nome: 'A', cartelle: n }];
  return p;
};
const somma = (o) => Object.values(o).reduce((a, b) => a + b, 0);

test('la somma dei premi è sempre il montepremi', () => {
  const ids = ['ambo', 'terno', 'quaterna', 'quintina', 'tombolino'];
  for (let mask = 0; mask < 32; mask++)
    for (const prezzo of [1, 10, 50, 100, 250])
      for (const n of [1, 2, 3, 7, 19, 60]) {
        const p = partita(n, prezzo);
        ids.forEach((id, i) => (p.premi[id].attivo = !!(mask & (1 << i))));
        const imp = G.importi(p);
        assert.equal(somma(imp), n * prezzo);
        assert.ok(Object.values(imp).every((v) => v >= 0));
        assert.equal(Object.keys(imp).length, G.premiAttivi(p).length);
      }
});

test('un premio disattivato cede la quota alla tombola', () => {
  const p = partita(20);
  assert.equal(G.quota(p, 'tombola'), 40);
  G.attivaPremio(p, 'ambo', false);
  G.attivaPremio(p, 'tombolino', false);
  assert.equal(G.quota(p, 'tombola'), 55);
  assert.deepEqual(G.importi(p), { terno: 200, quaterna: 300, quintina: 400, tombola: 1100 });
});

test('alla tombola resta sempre almeno il 5%', () => {
  const p = partita(20);
  while (G.cambiaQuota(p, 'quintina', 1));
  assert.equal(G.quota(p, 'tombola'), 5);
  G.attivaPremio(p, 'ambo', false);
  while (G.cambiaQuota(p, 'quintina', 1));
  G.attivaPremio(p, 'ambo', true);
  assert.ok(G.quota(p, 'tombola') >= 5);
});

test('vincita divisa senza perdere centesimi', () => {
  assert.deepEqual(G.dividi(1000, 3), [400, 300, 300]);
  assert.deepEqual(G.dividi(100, 3), [40, 30, 30]);
  assert.deepEqual(G.dividi(550, 2), [350, 200]);
});

test('90 numeri diversi, poi basta', () => {
  const p = partita(1);
  for (let i = 0; i < 90; i++) G.estrai(p);
  assert.deepEqual([...p.estratti].sort((a, b) => a - b), Array.from({ length: 90 }, (_, i) => i + 1));
  assert.equal(G.estrai(p), null);
});

test('estrazione uniforme', () => {
  const c = Array(90).fill(0);
  const N = 90000;
  for (let i = 0; i < N; i++) c[G.casuale(90)]++;
  const chi = c.reduce((s, x) => s + (x - N / 90) ** 2 / (N / 90), 0);
  assert.ok(chi < 160, `chi quadro ${chi}`); // 89 gradi di libertà, p < 0,00001
});

test('griglie del cartellone', () => {
  assert.deepEqual(G.GRIGLIE[0], [[1, 2, 3, 4, 5], [11, 12, 13, 14, 15], [21, 22, 23, 24, 25]]);
  assert.deepEqual(G.GRIGLIE[5][2], [86, 87, 88, 89, 90]);
  assert.equal(new Set(G.GRIGLIE.flat(2)).size, 90);
});

test('il cartellone riconosce i propri premi', () => {
  const p = partita(1);
  p.estratti = [5, 6];
  assert.equal(G.cartelloneHa(p, 'ambo'), false); // stessa decina, griglie diverse
  p.estratti = [4, 5];
  assert.equal(G.cartelloneHa(p, 'ambo'), true);
  p.estratti = G.GRIGLIE[2].flat();
  assert.equal(G.cartelloneHa(p, 'tombola'), true);
  p.vincite.tombola = [G.CARTELLONE];
  assert.equal(G.cartelloneHa(p, 'tombolino'), false);
});

test('riepilogo per persona', () => {
  const p = partita(20);
  p.partecipanti.push({ id: 'b', nome: 'B', cartelle: 0 });
  p.vincite = { ambo: ['a', 'b'], tombola: ['a'] };
  assert.deepEqual(G.riepilogo(p).map((r) => [r.id, r.totale]), [['a', 800], ['b', 100]]);
});

test('premi arrotondati al taglio scelto', () => {
  const p = partita(16); // 16 €
  assert.deepEqual(G.importi(p), { ambo: 100, terno: 200, quaterna: 200, quintina: 300, tombolino: 200, tombola: 600 });
  p.partecipanti[0].cartelle = 99;
  p.prezzo = 200;
  p.arrotonda = 1000;
  assert.deepEqual(G.importi(p), { ambo: 1000, terno: 2000, quaterna: 3000, quintina: 4000, tombolino: 2000, tombola: 7800 });
});

test('più vincitori: parti uguali in euro interi, differenza alla tombola', () => {
  const p = partita(50); // ambo 3 (arrotondato da 2,50), terno 5
  p.vincite = { terno: ['a', 'b', 'c'] };
  let c = G.conti(p);
  assert.deepEqual(c.parti.terno, [100, 100, 100]);
  assert.equal(c.importi.tombola, G.premiBase(p).importi.tombola + 200);
  assert.equal(somma(c.importi), 5000);
  p.vincite = { tombola: ['a', 'b', 'c'] }; // dopo la tombola la differenza va al tombolino
  c = G.conti(p);
  assert.equal(new Set(c.parti.tombola).size, 1);
  assert.equal(somma(c.importi), 5000);
});

test('con qualsiasi vincita i conti tornano', () => {
  for (let giro = 0; giro < 4000; giro++) {
    const p = partita(1 + G.casuale(99), [1, 30, 50, 100, 150, 200, 500][G.casuale(7)]);
    p.arrotonda = G.TAGLI[G.casuale(4)];
    for (const id of Object.keys(p.premi)) p.premi[id].attivo = G.casuale(4) > 0;
    for (const x of G.premiAttivi(p)) if (G.casuale(5)) p.vincite[x.id] = Array.from({ length: 1 + G.casuale(5) }, (_, i) => `g${i}`);
    const c = G.conti(p);
    assert.equal(somma(c.importi), G.montepremi(p));
    for (const [id, v] of Object.entries(G.premiBase(p).importi)) if (id !== 'tombola') assert.equal(v % 100, 0);
    if (G.montepremi(p) % 100 === 0) assert.ok(Object.values(c.importi).every((v) => v % 100 === 0));
    assert.ok(Object.values(c.importi).every((v) => v >= 0), JSON.stringify([p, c]));
    for (const id of Object.keys(p.vincite)) assert.equal(somma(c.parti[id]), c.importi[id]);
  }
});
