// Piccoli aiuti per la pagina, usati dal cartellone e dai telefoni.
export const $ = (id) => document.getElementById(id);
export const euro = (c) => (c / 100).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u00a0€';
// Quello che si vince: soldi, oggetti o entrambi ("1,00 € e Panettone").
export const vincita = (centesimi, oggetti = []) => {
  const cose = [...(centesimi || !oggetti.length ? [euro(centesimi)] : []), ...oggetti];
  return cose.length < 2 ? cose.join('') : `${cose.slice(0, -1).join(', ')} e ${cose.at(-1)}`;
};
export const elenco = (nomi) => (nomi.length < 2 ? nomi.join('') : `${nomi.slice(0, -1).join(', ')} e ${nomi.at(-1)}`);

// Costruisce elementi senza innerHTML: i nomi scritti dalle persone restano testo.
export function el(tag, attr = {}, ...figli) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...figli.filter((x) => x != null));
  return e;
}
