// Voce registrata (audio/*.mp3) ed effetti. Per usare un'altra voce basta
// sostituire i file: 1.mp3 ... 90.mp3, ambo.mp3, terno.mp3, ecc.

let ctx = null;
const cache = new Map();
let inCorso = null;

// Va chiamata da un tocco: iPhone e iPad sbloccano l'audio solo così.
export function sblocca() {
  try {
    if (!ctx) {
      // Su iOS fa sentire la voce anche con il tasto silenzioso inserito.
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx.state !== 'running') ctx.resume();
  } catch { /* niente audio: il gioco va avanti */ }
}

function carica(nome) {
  if (!cache.has(nome)) {
    const p = fetch(`audio/${nome}.mp3`)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((si, no) => ctx.decodeAudioData(b, si, no)));
    p.catch(() => cache.delete(nome));
    cache.set(nome, p);
  }
  return cache.get(nome);
}

export async function precarica() {
  if (!ctx) return;
  for (let n = 0; n <= 90; n += 6) {
    await Promise.allSettled(Array.from({ length: 6 }, (_, i) => (n + i <= 90 ? carica(String(n + i)) : null)));
  }
}

export const zitto = () => { try { inCorso?.stop(); } catch { /* già finito */ } inCorso = null; };

function suona(buf) {
  return new Promise((fine) => {
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.connect(ctx.destination);
    s.onended = fine;
    inCorso = s;
    s.start();
    setTimeout(fine, buf.duration * 1000 + 400); // se l'audio viene sospeso non si resta bloccati
  });
}

let turno = 0;
export async function parla(...nomi) {
  if (!ctx) return;
  const mio = ++turno;
  zitto();
  for (const n of nomi) {
    try {
      const b = await Promise.race([carica(String(n)), new Promise((_, no) => setTimeout(no, 2500))]);
      if (mio !== turno) return;
      await suona(b);
      if (mio !== turno) return;
    } catch {
      if (mio === turno) sintesi(String(n));
      return;
    }
  }
}

// Riserva: se un file non si carica, legge la voce del dispositivo.
function sintesi(testo) {
  try {
    const u = new SpeechSynthesisUtterance(testo);
    u.lang = 'it-IT';
    speechSynthesis.speak(u);
  } catch { /* nessuna voce disponibile */ }
}

function nota(f, quando, durata, tipo = 'triangle', vol = 0.16) {
  if (!ctx) return;
  const t = ctx.currentTime + quando, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo;
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + durata);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + durata + 0.05);
}
export const effetti = {
  rullo() { for (let i = 0; i < 9; i++) nota(170 + (i % 3) * 35, i * 0.075, 0.07, 'square', 0.035); },
  campanella() { nota(1568, 0, 0.7, 'sine', 0.14); nota(2093, 0.06, 0.6, 'sine', 0.07); },
  casella() { nota(660, 0, 0.12, 'triangle', 0.12); },
  fanfara() { [[523, 0], [659, 0.13], [784, 0.26], [1047, 0.42]].forEach(([f, t]) => { nota(f, t, 0.5); nota(f / 2, t, 0.5, 'sawtooth', 0.04); }); },
};
