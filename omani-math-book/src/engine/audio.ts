/** الصوت: مؤثرات مولّدة بالكود (بلا ملفات) + نطق عربي مسجّل، مع بديل من المتصفح عند غياب التسجيل. */
import { voiceKey } from './rich';

let ctx: AudioContext | null = null, master: GainNode | null = null, muted = false;
const ac = () => {
  if (!ctx) { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination); }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
};
export const setMuted = (m: boolean) => { muted = m; if (m) stopVoice(); };

function tone(f: number, at: number, len: number, { type = 'sine' as OscillatorType, to = f, gain = 0.5 } = {}) {
  const c = ac(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(master!); o.start(t); o.stop(t + len + 0.05);
}
function noise(at: number, len: number, from: number, to: number, gain = 0.4, q = 0.8) {
  const c = ac(), b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0), t = c.currentTime + at;
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + len * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(master!); s.start(t);
}
const SFX = {
  tap: () => tone(620, 0, 0.09, { type: 'triangle', to: 880, gain: 0.3 }),
  page: () => { noise(0, 0.5, 900, 3200, 0.35); noise(0.42, 0.12, 500, 200, 0.3); },
  pop: () => { tone(240, 0, 0.22, { type: 'triangle', to: 720 }); noise(0, 0.25, 600, 2400, 0.15); },
  pick: () => tone(420, 0, 0.1, { type: 'triangle', to: 620, gain: 0.35 }),
  place: () => { tone(200, 0, 0.14, { to: 110, gain: 0.7 }); noise(0, 0.08, 800, 300, 0.25); },
  ok: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.32, { type: 'triangle', gain: 0.4 })),
  wrong: () => { tone(300, 0, 0.18, { type: 'triangle', to: 240, gain: 0.35 }); tone(240, 0.16, 0.26, { type: 'triangle', to: 190, gain: 0.35 }); },
  star: () => [1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.06, 0.5, { gain: 0.25 })),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.45, { type: 'triangle', gain: 0.4 })),
  drip: () => tone(900, 0, 0.12, { to: 1500, gain: 0.3 }),
  pour: () => { noise(0, 1.3, 500, 1500, 0.3, 2); for (let i = 0; i < 9; i++) tone(400 + i * 60, i * 0.13, 0.1, { to: 560 + i * 70, gain: 0.08 }); },
  gears: () => { for (let i = 0; i < 14; i++) noise(i * 0.12, 0.06, 1400, 700, 0.25, 4); tone(90, 0, 1.7, { type: 'sawtooth', to: 130, gain: 0.08 }); },
  drive: () => { tone(70, 0, 2.4, { type: 'sawtooth', to: 190, gain: 0.16 }); noise(0, 2.4, 200, 600, 0.12); },
  door: () => noise(0, 0.8, 200, 700, 0.35, 3),
};
export type Sfx = keyof typeof SFX;
export const sfx = (k: Sfx) => { if (!muted) try { SFX[k](); } catch { /* المتصفح يمنع الصوت قبل أول لمسة */ } };

let voice: HTMLAudioElement | null = null;
export function stopVoice() { turn++; voice?.pause(); voice = null; const c = clip; clip = null; try { c?.stop(); } catch { /* انتهى */ } globalThis.speechSynthesis?.cancel(); talking(false); }
const listeners = new Set<(on: boolean) => void>();
export const onTalk = (f: (on: boolean) => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const talking = (on: boolean) => listeners.forEach((f) => f(on));

/** حزمة صوت الدرس: ملف واحد فيه كل المقاطع، وفهرس {بصمة النص: [البداية، المدة]}. تُحمّل عند أول طلب، ويبقى آخر درس فقط في الذاكرة. */
type Pack = { cues: Record<string, [number, number]>; audio: AudioBuffer };
let pack: { id: string; load: Promise<Pack | null> } | null = null, clip: AudioBufferSourceNode | null = null, turn = 0;
export function loadPack(id: string) {
  if (pack?.id !== id) { const at = `${import.meta.env.BASE_URL}voice/${id}`; pack = { id, load: Promise.all([fetch(`${at}.json`), fetch(`${at}.mp3`)]).then(async ([c, m]) => (c.ok && m.ok ? { cues: (await c.json()) as Pack['cues'], audio: await ac().decodeAudioData(await m.arrayBuffer()) } : null)).catch(() => null) }; const mine = pack; void mine.load.then((p) => { if (!p && pack === mine) pack = null; }); }
  return pack!.load;
}

/** ينطق مقطعًا من حزمة الدرس، أو ملف voice/<path>.mp3، وإن تعذّر تحميله استعمل صوت الجهاز العربي إن توفر. */
export function speak(path: string | null, text: string, lesson: string | null = null) {
  stopVoice(); if (muted) return; const mine = turn;
  const tts = () => {
    const s = globalThis.speechSynthesis, v = s?.getVoices().find((x) => x.lang.startsWith('ar'));
    if (!v) return;
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 0.92; u.onstart = () => talking(true); u.onend = () => talking(false); s.speak(u);
  };
  const file = () => {
    if (!path) return tts();
    const a = new Audio(`${import.meta.env.BASE_URL}voice/${path}.mp3`); voice = a;
    a.onplaying = () => { if (voice === a) talking(true); };
    a.onended = () => { if (voice === a) talking(false); };
    a.onerror = () => { if (voice === a) tts(); };
    a.play().catch(() => { /* قبل أول لمسة: يبقى النص ظاهرًا */ });
  };
  if (!lesson || path?.startsWith('core/')) return file();
  void loadPack(lesson).then((p) => {
    if (mine !== turn || muted) return; if (!p) return tts(); const cue = p.cues[voiceKey(text)]; if (!cue) return; // التلميحات غير المسجّلة تبقى مكتوبة، فلا يختلط صوتان
    const c = ac(), n = c.createBufferSource(); n.buffer = p.audio; n.connect(c.destination); n.onended = () => { if (clip === n) { clip = null; talking(false); } }; clip = n; n.start(0, cue[0], cue[1]); talking(true);
  });
}
