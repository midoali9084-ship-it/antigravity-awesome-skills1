import type { Tool } from '../engine/types';
import { ar, UNIT } from '../engine/numbers';
import { segments, type Seg } from '../engine/rich';

export const UI = "Almarai, 'Noto Naskh Arabic', sans-serif";
export const BOOK = "'Noto Naskh Arabic', Almarai, serif";
export type Ctx = CanvasRenderingContext2D;

export async function loadFonts() {
  const s = 'أبجد ١٢٣';
  await Promise.all([`400 40px Almarai`, `700 40px Almarai`, `800 40px Almarai`, `400 40px 'Noto Naskh Arabic'`, `700 40px 'Noto Naskh Arabic'`].map((f) => document.fonts.load(f, s)));
}
export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
  return [c, g];
}
/** رموز الدروس مثل ١٧-١ تُعزل من اليسار لليمين حتى لا تنعكس. */
export const code = (s: string) => `\u2066${s}\u2069`;

export function wrap(g: Ctx, text: string, width: number): string[] {
  const out: string[] = []; let line = '';
  for (const w of text.split(' ')) { const t = line ? `${line} ${w}` : w; if (line && g.measureText(t).width > width) { out.push(line); line = w; } else line = t; }
  return line ? [...out, line] : out;
}
/** يكتب فقرة ويعيد موضع السطر التالي. */
export function para(g: Ctx, text: string, x: number, y: number, width: number, lh: number, align: 'right' | 'center' = 'right') {
  g.textAlign = align;
  for (const l of wrap(g, text, width)) { g.fillText(l, x, y); y += lh; }
  return y;
}
export function box(g: Ctx, x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string, lw = 3) {
  g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}

const steps = (t: Tool) => Math.round(t.max / t.minor);
const every = (t: Tool) => Math.round(t.label / t.minor);

/** وجه الميزان: الصفر أعلى الدائرة، والتدريج مع عقارب الساعة كما في الكتاب. نصف القطر يملأ المربع. */
export function drawDial(g: Ctx, t: Tool, size: number) {
  const c = size / 2, R = c * 0.97, n = steps(t), e = every(t);
  g.save(); g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
  g.strokeStyle = '#22303c'; g.lineWidth = size * 0.012; g.beginPath(); g.arc(c, c, R, 0, 7); g.stroke();
  const small = n / e > 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2, big = i % e === 0, half = e % 2 === 0 && i % (e / 2) === 0, len = big ? 0.15 : half ? 0.115 : 0.08;
    g.lineWidth = size * (big ? 0.012 : 0.006); g.beginPath(); g.moveTo(c + Math.cos(a) * R, c + Math.sin(a) * R); g.lineTo(c + Math.cos(a) * R * (1 - len), c + Math.sin(a) * R * (1 - len)); g.stroke();
    if (big) { g.fillStyle = '#16212b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${size * (small ? 0.068 : 0.085)}px ${UI}`; const k = small ? 0.71 : 0.68; g.fillText(ar(i * t.minor), c + Math.cos(a) * R * k, c + Math.sin(a) * R * k); }
  }
  g.fillStyle = '#c81f5a'; g.font = `800 ${size * 0.095}px ${UI}`; g.textAlign = 'center'; g.fillText(UNIT[t.unit].short, c, c + R * 0.3);
  g.restore();
}
export function drawNeedle(g: Ctx, size: number, frac: number) {
  const c = size / 2; g.save(); g.translate(c, c); g.rotate(frac * Math.PI * 2);
  g.fillStyle = '#d3202f'; g.beginPath(); g.moveTo(0, -c * 0.86); g.lineTo(c * 0.035, c * 0.12); g.lineTo(-c * 0.035, c * 0.12); g.fill();
  g.fillStyle = '#22303c'; g.beginPath(); g.arc(0, 0, c * 0.075, 0, 7); g.fill(); g.restore();
}
/** تدريج المخبار على خلفية شفافة. top = موضع أعلى قراءة من أعلى اللوحة (نسبة). */
export function drawTicks(g: Ctx, t: Tool, w: number, h: number, top: number) {
  const n = steps(t), e = every(t), y0 = h, y1 = h * top, small = n / e > 5;
  g.save(); g.strokeStyle = '#17222c'; g.fillStyle = '#17222c'; g.textBaseline = 'middle';
  for (let i = 1; i <= n; i++) {
    const y = y0 + (y1 - y0) * (i / n), big = i % e === 0;
    g.lineWidth = h * (big ? 0.008 : 0.004); g.beginPath(); g.moveTo(w * 0.06, y); g.lineTo(w * (big ? 0.42 : e % 2 === 0 && i % (e / 2) === 0 ? 0.32 : 0.24), y); g.stroke();
    if (big) { g.font = `700 ${h * (small ? 0.062 : 0.078)}px ${UI}`; g.textAlign = 'left'; g.direction = 'ltr'; g.fillText(ar(i * t.minor), w * 0.48, Math.max(y, h * 0.04)); }
  }
  box(g, w * 0.76, h * 0.9, w * 0.22, h * 0.09, h * 0.025, 'rgba(255,255,255,.92)'); g.fillStyle = '#c81f5a'; g.font = `800 ${h * 0.07}px ${UI}`; g.textAlign = 'center'; g.fillText(UNIT[t.unit].short, w * 0.87, h * 0.948);
  g.restore();
}
/** الأداة كاملة برسم ثنائي الأبعاد: للصفحة المطبوعة والعدسة المكبّرة. */
export function drawTool(g: Ctx, t: Tool, x: number, y: number, w: number, h: number, liquid: string | null = '#7cc6e0', reading: number | null = t.reading) {
  g.save(); g.translate(x, y);
  if (t.type === 'scale') {
    const s = Math.min(w, h * 0.86), cx = w / 2, top = h - s;
    g.fillStyle = '#9aa7b2'; box(g, cx - s * 0.42, top - s * 0.1, s * 0.84, s * 0.07, s * 0.03, '#b9c4cd', '#5b6873', s * 0.01); g.fillRect(cx - s * 0.05, top - s * 0.04, s * 0.1, s * 0.08);
    box(g, cx - s / 2, top, s, s, s * 0.14, '#2f86c9', '#1c5c92', s * 0.012);
    g.translate(cx - s * 0.45, top + s * 0.05); drawDial(g, t, s * 0.9); if (reading !== null) drawNeedle(g, s * 0.9, reading / t.max);
  } else {
    const bw = Math.min(w * 0.94, h * 0.8), bx = (w - bw) / 2, top = 0.08, y1 = h * 0.95;
    if (liquid && reading !== null) { const ly = y1 + (y1 * top - y1) * (reading / t.max); box(g, bx + 2, ly, bw - 4, y1 - ly, [0, 0, bw * 0.08, bw * 0.08] as unknown as number, liquid); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(bx + 2, ly, bw - 4, h * 0.012); }
    g.save(); g.translate(bx, 0); drawTicks(g, t, bw, y1, top); g.restore();
    g.strokeStyle = '#4b6473'; g.lineWidth = h * 0.018; g.lineJoin = 'round'; g.beginPath(); g.moveTo(bx - w * 0.02, h * 0.01); g.lineTo(bx, h * 0.05); g.lineTo(bx, y1 - bw * 0.06); g.quadraticCurveTo(bx, y1, bx + bw * 0.06, y1); g.lineTo(bx + bw * 0.94, y1); g.quadraticCurveTo(bx + bw, y1, bx + bw, y1 - bw * 0.06); g.lineTo(bx + bw, h * 0.01); g.stroke();
  }
  g.restore();
}

// ---------- نص رياضي: كسور عمودية وأسس داخل سطر عربي ----------
interface Rich { size: number; font?: string; weight?: number; color?: string; align?: 'right' | 'center' }
type Tok = { seg: Seg; w: number; glue: boolean };
const face = (o: Rich, k = 1) => `${o.weight ?? 700} ${o.size * k}px ${o.font ?? UI}`;
const FR = 0.74;
function toks(g: Ctx, src: string, o: Rich): Tok[] {
  const out: Tok[] = []; let glue = false;
  const width = (s: Seg) => { if (s.t === 'frac') { g.font = face(o, FR); const f = Math.max(g.measureText(s.n).width, g.measureText(s.d).width) + o.size * 0.18; g.font = face(o); return f + (s.w ? g.measureText(s.w).width + o.size * 0.1 : 0); } g.font = face(o, s.t === 'sup' ? 0.6 : 1); return g.measureText(s.s).width; };
  for (const seg of segments(src)) {
    if (seg.t !== 'text') { out.push({ seg, w: width(seg), glue }); glue = true; continue; }
    for (const p of seg.s.split(/([ ]+)/)) { if (!p) continue; if (/^ +$/.test(p)) { glue = false; continue; } const x: Seg = { t: 'text', s: p }; out.push({ seg: x, w: width(x), glue }); glue = true; }
  }
  return out;
}
function rows(g: Ctx, src: string, o: Rich, max: number) {
  const sp = o.size * 0.27, res: { t: Tok[]; w: number; tall: boolean }[] = [];
  for (const line of src.split('\n')) {
    let cur: Tok[] = [], w = 0; const t = toks(g, line, o), push = () => { res.push({ t: cur, w, tall: cur.some((x) => x.seg.t === 'frac') }); cur = []; w = 0; };
    for (let i = 0; i < t.length;) { let j = i + 1, gw = t[i].w; while (j < t.length && t[j].glue) gw += t[j++].w; if (cur.length && w + sp + gw > max) push(); w += (cur.length ? sp : 0) + gw; cur.push(...t.slice(i, j)); i = j; }
    push();
  }
  return res;
}
const LH = (r: { tall: boolean }, size: number) => size * (r.tall ? 1.95 : 1.42);
export function richHeight(g: Ctx, src: string, max: number, o: Rich) { return rows(g, src, o, max).reduce((n, r) => n + LH(r, o.size), 0); }
/** يكتب نصًا رياضيًا من أعلى y، ويعيد أسفل الكتلة. x حافة اليمين أو المركز. */
export function rich(g: Ctx, src: string, x: number, y: number, max: number, o: Rich) {
  g.save(); g.direction = 'rtl'; g.textBaseline = 'middle'; g.fillStyle = g.strokeStyle = o.color ?? '#22303c'; const sp = o.size * 0.27;
  for (const r of rows(g, src, o, max)) {
    const h = LH(r, o.size), cy = y + h / 2; let px = o.align === 'center' ? x + r.w / 2 : x;
    r.t.forEach((t, i) => {
      if (i && !t.glue) px -= sp;
      const s = t.seg; g.textAlign = 'right';
      if (s.t === 'text') { g.font = face(o); g.fillText(s.s, px, cy); }
      else if (s.t === 'sup') { g.font = face(o, 0.6); g.fillText(s.s, px, cy - o.size * 0.36); }
      else {
        g.font = face(o); const ww = s.w ? g.measureText(s.w).width + o.size * 0.1 : 0, fw = t.w - ww, c = px - fw / 2; g.textAlign = 'center'; g.font = face(o, FR);
        g.fillText(s.n, c, cy - o.size * 0.45); g.fillText(s.d, c, cy + o.size * 0.5); g.lineWidth = Math.max(1.5, o.size * 0.065); g.beginPath(); g.moveTo(c - fw / 2 + o.size * 0.03, cy); g.lineTo(c + fw / 2 - o.size * 0.03, cy); g.stroke();
        if (s.w) { g.textAlign = 'left'; g.font = face(o); g.fillText(s.w, px - t.w, cy); }
      }
      px -= t.w;
    });
    y += h;
  }
  g.restore(); return y;
}
/** أكبر حجم خط يتسع في الصندوق، ثم يكتب في وسطه. */
export function richFit(g: Ctx, src: string, cx: number, cy: number, w: number, h: number, size: number, o: Omit<Rich, 'size' | 'align'> = {}) {
  let s = size; const ok = () => { const r = rows(g, src, { ...o, size: s }, w); return r.every((x) => x.w <= w + 1) && r.reduce((n, x) => n + LH(x, s), 0) <= h * 1.04; };
  while (s > 9 && !ok()) s *= 0.93;
  rich(g, src, cx, cy - richHeight(g, src, w, { ...o, size: s }) / 2, w, { ...o, size: s, align: 'center' });
}
