import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../gioco.js';

const somma = (a) => a.reduce((x, y) => x + y, 0);
const nuova = (n) => {
  const p = G.nuovaPartita();
  p.modo = 'fissi';
  p.partecipanti = Array.from({ length: n }, (_, i) => ({ id: 'g' + i, nome: 'N' + i, cartelle: 1 }));
  return p;
};

test('premi fissi: le cartelle non cambiano i premi', () => {
  const p = nuova(2);
  const prima = G.importi(p);
  p.partecipanti[0].cartelle = 9;
  assert.deepEqual(G.importi(p), prima);
  assert.equal(G.montepremi(p), 1100);
  G.attivaPremio(p, 'ambo', false);
  assert.equal(G.montepremi(p), 1050);
});

test('premi fissi: pari merito in parti uguali e totale invariato', () => {
  const p = nuova(3);
  p.vincite = { terno: ['g0', 'g1', 'g2'] };
  const c = G.conti(p);
  assert.deepEqual(c.parti.terno, [30, 30, 30]);
  assert.equal(c.importi.tombola, 510);
  assert.equal(somma(Object.values(c.importi)), 1100);
  p.fissi.tombola = { oggetto: 'Panettone' };
  const d = G.conti(p);
  assert.equal(d.importi.tombola, 0);
  assert.equal(somma(Object.values(d.importi)), 600);
});

test('premi fissi: un oggetto compare nel riepilogo', () => {
  const p = nuova(2);
  p.fissi.tombola = { oggetto: 'Panettone' };
  p.vincite = { tombola: ['g0'] };
  assert.deepEqual(G.riepilogo(p), [{ id: 'g0', totale: 0, premi: ['Tombola'], oggetti: ['Panettone'] }]);
});

test('premi fissi: passi da 10 centesimi fino a 1 €, poi da 50', () => {
  const p = nuova(1);
  p.fissi.ambo = { importo: 90 };
  for (const atteso of [100, 150, 200]) { G.cambiaImporto(p, 'ambo', 1); assert.equal(p.fissi.ambo.importo, atteso); }
  for (const atteso of [150, 100, 90]) { G.cambiaImporto(p, 'ambo', -1); assert.equal(p.fissi.ambo.importo, atteso); }
  p.fissi.ambo = { importo: 10 };
  G.cambiaImporto(p, 'ambo', -1);
  assert.equal(p.fissi.ambo.importo, 10);
});
