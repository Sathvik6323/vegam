const MUTE_KEY = 'vyuha:muted';

export function isMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

export function setMuted(v: boolean): void {
  try { localStorage.setItem(MUTE_KEY, v ? '1' : '0'); } catch {}
}

function ctx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return null;
    // reuse a single context
    if (!(window as any).__vyuhaAudioCtx) (window as any).__vyuhaAudioCtx = new Ctor();
    return (window as any).__vyuhaAudioCtx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.08) {
  const c = ctx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g).connect(c.destination);
    osc.start();
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.stop(c.currentTime + dur);
  } catch {}
}

export function playTap() { if (isMuted()) return; try { tone(660, 0.06, 'square', 0.05); } catch {} }
export function playCorrect() { if (isMuted()) return; try { tone(880, 0.12, 'sine', 0.09); setTimeout(() => tone(1320, 0.18, 'sine', 0.09), 90); } catch {} }
export function playWrong() { if (isMuted()) return; try { tone(220, 0.18, 'sawtooth', 0.09); } catch {} }
export function playSubmit() { if (isMuted()) return; try { tone(520, 0.08, 'triangle', 0.06); } catch {} }
