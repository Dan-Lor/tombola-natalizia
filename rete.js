// L'unico file che parla con Supabase, per il cartellone e per i telefoni.
// librerie/supabase.js va caricato prima: crea window.supabase.
import { URL_SUPABASE, CHIAVE_PUBBLICA } from './rete-config.js';

let cliente = null;
function supabase() {
  cliente ||= window.supabase.createClient(URL_SUPABASE, CHIAVE_PUBBLICA,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  return cliente;
}

// Chiama una funzione del database. In caso di errore, err.message è il codice
// (partita_non_trovata, nome_non_valido, ...) oppure il guasto di rete.
export async function chiama(funzione, parametri = {}) {
  const limite = new AbortController();
  const t = setTimeout(() => limite.abort(), 8000);
  try {
    const { data, error } = await supabase().rpc(funzione, parametri).abortSignal(limite.signal);
    if (error) throw new Error(error.message);
    return data;
  } finally {
    clearTimeout(t);
  }
}

// Ascolta i segnali di una partita. Sono vuoti: dicono solo "rileggi".
// eventi: { stato: () => ..., iscritti: () => ... }. "collegato" parte a ogni (ri)collegamento.
export function ascolta(codice, eventi, collegato) {
  let canale = null, attivo = false, chiuso = false, inCorso = false;
  function apri() {
    let c = supabase().channel(`tombola:${codice}`);
    for (const [evento, fai] of Object.entries(eventi)) c = c.on('broadcast', { event: evento }, () => fai());
    canale = c;
    c.subscribe((stato) => {
      if (c !== canale) return;
      attivo = stato === 'SUBSCRIBED';
      if (attivo) collegato?.();
    });
  }
  async function togli() {
    const c = canale;
    canale = null;
    attivo = false;
    if (c) await supabase().removeChannel(c).catch(() => {});
  }
  apri();
  return {
    get attivo() { return attivo; },
    // iOS chiude i collegamenti delle pagine in sottofondo: al ritorno si rifà il canale.
    async risveglia() {
      if (chiuso || inCorso || canale?.state === 'joined' || canale?.state === 'joining') return;
      inCorso = true;
      await togli();
      inCorso = false;
      if (!chiuso) apri();
    },
    chiudi() { chiuso = true; togli(); },
  };
}
