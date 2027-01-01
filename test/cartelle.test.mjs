import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../gioco.js';
import { nuovaSerie, distribuisci, momento, vincitori } from '../gioco.js';

test('500 serie valide', () => {
  for (let i = 0; i < 500; i++) {
    const s = nuovaSerie();
    assert.equal(new Set(s.flat(2).filter(Boolean)).size, 90);
    for (const c of s) {
      for (const r of c) assert.equal(r.filter(Boolean).length, 5);
      for (let k = 0; k < 9; k++) {
        const v = c.map((r) => r[k]).filter(Boolean);
        assert.ok(v.length >= 1 && v.length <= 3);
        assert.deepEqual(v, [...v].sort((a, b) => a - b));
        assert.ok(v.every((n) => Math.min(8, Math.floor(n / 10)) === k));
      }
    }
  }
});

test('distribuzione: numero giusto, niente doppioni fino a 6 cartelle', () => {
  const p = G.nuovaPartita();
  p.partecipanti = [1, 4, 3, 6, 2, 8].map((n, i) => ({ id: `t${i}`, nome: 'x', cartelle: n, telefono: true }));
  p.partecipanti.push({ id: 'carta', nome: 'y', cartelle: 5 });
  distribuisci(p);
  for (const g of p.partecipanti.slice(0, 6)) {
    assert.equal(g.carte.length, g.cartelle);
    if (g.cartelle <= 6) assert.equal(new Set(g.carte.flat(2).filter(Boolean)).size, g.cartelle * 15);
  }
  assert.equal(p.partecipanti[6].carte, undefined);
  assert.equal(new Set(p.partecipanti.flatMap((g) => g.carte || []).map(String)).size, 24);
});

const A = [[1, 10, 20, 30, 40, 0, 0, 0, 0], [0, 11, 0, 31, 0, 50, 60, 70, 0], [2, 0, 21, 0, 41, 0, 61, 0, 80]];
const B = [[1, 10, 0, 32, 0, 51, 62, 0, 0], [0, 12, 22, 0, 42, 0, 63, 71, 0], [3, 0, 23, 33, 43, 0, 0, 0, 81]];
test('pari merito, ordine di arrivo e assegnazione in ritardo', () => {
  const g = [{ id: 'a', carte: [A] }, { id: 'b', carte: [B] }], p = { estratti: [1, 90, 10], vincite: {} };
  assert.deepEqual(vincitori(p, 'ambo', g), { momento: 3, id: ['a', 'b'] });
  p.estratti = [12, 22, 1, 10]; // b al secondo numero, a al quarto: vince solo b
  assert.deepEqual(vincitori(p, 'ambo', g), { momento: 2, id: ['b'] });
  assert.deepEqual(vincitori(p, 'terno', g).id, []);
});

test('tombolino: seconda tombola, anche della stessa persona', () => {
  const nA = A.flat().filter(Boolean), nB = B.flat().filter(Boolean);
  const p = { estratti: [...new Set([...nA, ...nB])], vincite: { tombola: ['a'] } };
  assert.equal(momento(A, p.estratti, 'tombola'), 15);
  assert.deepEqual(vincitori(p, 'tombolino', [{ id: 'a', carte: [A] }, { id: 'b', carte: [B] }]).id, ['b']);
  assert.deepEqual(vincitori(p, 'tombolino', [{ id: 'a', carte: [A, B] }]).id, ['a']);
  p.vincite.tombola = ['persona con cartella di carta'];
  assert.deepEqual(vincitori(p, 'tombolino', [{ id: 'a', carte: [A] }]).id, ['a']);
});

test('500 partite intere: i premi arrivano in ordine e il cartellone torna con cartelloneHa', () => {
  for (let i = 0; i < 500; i++) {
    const p = G.nuovaPartita();
    p.cartelloneGioca = true;
    p.partecipanti = Array.from({ length: 8 }, (_, k) => ({ id: `t${k}`, nome: 'x', cartelle: 1 + k % 4, telefono: true }));
    distribuisci(p);
    let n = 0;
    while (G.premioInGioco(p) && G.estrai(p)) {
      for (let x; (x = G.premioInGioco(p));) {
        const v = vincitori(p, x.id, G.giocatori(p));
        const solo = vincitori(p, x.id, [{ id: G.CARTELLONE }]);
        assert.equal(solo.id.length > 0, G.cartelloneHa(p, x.id));
        if (!v.id.length) break;
        assert.equal(v.momento, p.estratti.length);
        p.vincite[x.id] = v.id; n++;
      }
    }
    assert.equal(n, 6);
  }
});
