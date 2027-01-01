import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../gioco.js';

const somma = (a) => a.reduce((x, y) => x + y, 0);
const nuova = (n) => {
  const p = G.nuovaPartita();
  p.modo = 'finti';
  p.partecipanti = Array.from({ length: n }, (_, i) => ({ id: 'g' + i, nome: 'N' + i, cartelle: 0, telefono: true }));
  return p;
};

test('euro finti: azzerare riporta tutti al budget', () => {
  const p = nuova(2);
  for (const g of p.partecipanti) G.ricarica(p, g.id, 700);
  p.partecipanti[0].cartelle = 3;
  p.vincite.ambo = ['g0'];
  G.chiudiGiro(p);
  G.azzera(p);
  assert.deepEqual(G.classifica(p).map((g) => [g.saldo, g.guadagno]), [[500, 0], [500, 0]]);
  assert.equal(p.riporto, 0);
  assert.equal(p.serata, 0);
});

test('euro finti: correggere un premio non conta due volte', () => {
  const p = nuova(2);
  for (const g of p.partecipanti) { G.ricarica(p, g.id, 500); g.cartelle = 10; }
  assert.equal(G.disponibile(p, 'g0'), 300);
  p.vincite.ambo = ['g0'];
  const conAmbo = G.disponibile(p, 'g0');
  assert.ok(conAmbo > 300);
  p.vincite.ambo = ['g1'];
  assert.equal(G.disponibile(p, 'g0'), 300);
  assert.equal(G.disponibile(p, 'g1'), conAmbo);
});

test('euro finti: in 300 serate niente si perde, niente centesimi singoli, mai sotto zero', () => {
  for (let s = 0; s < 300; s++) {
    const p = nuova(2 + G.casuale(9));
    p.cartelloneGioca = !!G.casuale(2);
    p.prezzo = 10 * (1 + G.casuale(5));
    p.passo = G.TAGLI[G.casuale(4)];
    p.premi.tombolino.attivo = !!G.casuale(2);
    for (const g of p.partecipanti) G.ricarica(p, g.id, 500);
    if (p.cartelloneGioca) G.ricarica(p, G.CARTELLONE, 500);
    let attesi = 500 * G.classifica(p).length;
    for (let giro = 0; giro < 6; giro++) {
      if (p.banco.ricevuti && !p.cartelloneGioca) { G.ricarica(p, G.CARTELLONE, 300); attesi += 300; p.cartelloneGioca = true; }
      for (const g of p.partecipanti) g.cartelle = G.casuale(G.puoAvere(p, g.id) + 1);
      if (!G.cartelle(p)) continue;
      G.distribuisci(p);
      const fino = 30 + G.casuale(61); // a volte si smette prima
      while (p.estratti.length < fino && G.premioInGioco(p)) {
        G.estrai(p);
        for (let x; (x = G.premioInGioco(p));) {
          const v = G.vincitori(p, x.id, G.giocatori(p));
          if (!v.id.length) break;
          p.vincite[x.id] = v.id;
        }
      }
      const c = G.conti(p);
      attesi += somma(Object.values(c.importi)) - G.montepremi(p); // aggiunti dal banco
      G.chiudiGiro(p);
      const saldi = G.classifica(p).map((g) => g.saldo);
      // Il cartellone ha già ripreso le sue sei cartelle: stanno nel montepremi con il riporto.
      assert.equal(somma(saldi) + G.montepremi(p), attesi);
      assert.ok(saldi.every((v) => v >= 0 && v % 10 === 0), JSON.stringify(saldi));
    }
  }
});
