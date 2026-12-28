import { create } from 'zustand';
import type { Board, Color, Field, Pt, Task } from './types';
import { ar, same } from './numbers';
import { arText, plain } from './rich';
import { adjacent, solid } from './solids';

/** حالة المهمة المعروضة. اللوحات واللوحة الجانبية تقرآن منها وتكتبان فيها. */
export interface TState { id: string; vals: string[][]; right: boolean[]; pick: number[]; put: Record<number, number>; shade: Record<string, Color>; brush: Color; pts: Pt[]; dial: number; bars: number[]; vols: number[]; past: number[][]; sel: number | null; solved: boolean; shown: boolean; locked: boolean }
const parts = (f: Field) => (f.kind === 'time' || f.kind === 'frac' ? 2 : f.kind === 'mixed' ? 3 : 1);
export const fresh = (t: Task): TState => {
  const i = t.input;
  return {
    id: t.id, vals: i.type === 'num' ? i.fields.map((f) => Array(parts(f)).fill('')) : [], right: [], pick: [], put: {}, shade: {}, brush: i.type === 'shade' ? (Object.keys(i.counts)[0] as Color) : 'red', pts: [], dial: i.type === 'dial' ? i.start : 0,
    bars: i.type === 'bars' && t.board?.type === 'bars' ? t.board.bars.map(() => (t.board as Extract<Board, { type: 'bars' }>).y.min) : [], vols: t.board?.type === 'pour' ? [...t.board.start] : [], past: [], sel: null, solved: false, shown: false, locked: false,
  };
};
export const useT = create<TState>(() => fresh({ id: '', prompt: '', skill: '', input: { type: 'open' } }));

/** عدد صحيح أو عشري، موجب أو سالب، بأرقام عربية أو لاتينية. */
export function toNum(s: string): number | null {
  const t = s.trim().replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[\s٬\u00a0\u202f\u200e\u200f]/g, '').replace(/[٫،,]/g, '.').replace(/[−–]/g, '-').replace(/^(\d.*)-$/, '-$1');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}
export function fieldOk(f: Field, v: string[]): boolean | null {
  const n = v.map(toNum); if (n.some((x) => x === null)) return null; const [a, b, c] = n as number[];
  switch (f.kind) {
    case 'time': return a === f.answer[0] && b === f.answer[1];
    case 'frac': return b !== 0 && (f.exact ? a === f.answer[0] && b === f.answer[1] : same(a / b, f.answer[0] / f.answer[1]));
    case 'mixed': return c !== 0 && a === f.answer[0] && (f.exact ? b === f.answer[1] && c === f.answer[2] : same(b / c, f.answer[1] / f.answer[2]));
    default: return f.tol ? Math.abs(a - f.answer) <= f.tol + 1e-9 : same(a, f.answer);
  }
}
export const fieldText = (f: Field) => {
  const a = f.answer as number[], s = f.kind === 'time' ? `${a[0]}:${String(a[1]).padStart(2, '0')}` : f.kind === 'frac' ? `{${a[0]}/${a[1]}}` : f.kind === 'mixed' ? `{${a[0]} ${a[1]}/${a[2]}}` : ar(f.answer as number).replace('-', '−');
  return f.suffix ? `${s} ${f.suffix}` : s;
};

/** يحسب ناتج تعبير من البطاقات: أعداد و + − × ÷ وأقواس، بترتيب العمليات. */
export function calc(tokens: string[]): number | null {
  const t = tokens.join(' ').replace(/−/g, '-').match(/\d+\.?\d*|[-+×÷()]/g) ?? []; let i = 0;
  const atom = (): number => { const x = t[i++]; if (x === '(') { const v = sum(); if (t[i++] !== ')') throw 0; return v; } if (x === undefined || !/^\d/.test(x)) throw 0; return Number(x); };
  const mul = (): number => { let v = atom(); while (t[i] === '×' || t[i] === '÷') v = t[i++] === '×' ? v * atom() : v / atom(); return v; };
  const sum = (): number => { let v = mul(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + mul() : v - mul(); return v; };
  try { const v = sum(); return i === t.length ? v : null; } catch { return null; }
}

type SumLine = NonNullable<Extract<Task['input'], { type: 'place' }>['lines']>[number];
export const lineOk = (l: SumLine, v: number[]) => { const n = Number(v.reduce((a, x, k) => a + x * (l.w?.[k] ?? 1), 0).toFixed(6)); return (Array.isArray(l.sum) ? l.sum : [l.sum]).some((s) => same(n, s)); };

const boxed = (sh: Record<string, Color>, c: Color, box: [number, number]) => { const p = Object.keys(sh).filter((k) => sh[k] === c).map((k) => k.split('/').map(Number)), d = [0, 1].map((a) => Math.max(...p.map((q) => q[a])) - Math.min(...p.map((q) => q[a])) + 1).sort((a, b) => a - b), w = [...box].sort((a, b) => a - b); return d[0] <= w[0] && d[1] <= w[1]; };
export interface Verdict { ready: boolean; ok: boolean; given: string; right?: boolean[]; why?: string }
const NAMES: Record<Color, string> = { red: 'أحمر', blue: 'أزرق', green: 'أخضر', yellow: 'أصفر', orange: 'برتقالي', purple: 'بنفسجي', pink: 'وردي', cyan: 'سماوي', brown: 'بني', white: 'أبيض', gray: 'رمادي' };
export const colorName = (c: Color) => NAMES[c];
const samePts = (a: Pt[], b: Pt[]) => a.length === b.length && b.every(([x, y]) => a.some(([p, q]) => p === x && q === y));

export function evaluate(t: Task, s: TState): Verdict {
  const i = t.input;
  switch (i.type) {
    case 'num': { const r = i.fields.map((f, k) => fieldOk(f, s.vals[k] ?? [])); return { ready: r.every((x) => x !== null), ok: r.every(Boolean), right: r.map(Boolean), given: i.fields.map((f, k) => `${f.label ? `${plain(f.label)}: ` : ''}${s.vals[k]?.join(f.kind === 'time' ? ':' : f.kind ? ' على ' : '')} ${f.suffix ?? ''}`.trim()).join('، '), why: 'اكتب عددًا في كل خانة، مثل ٢٫٥' }; }
    case 'pick': { const a = Array.isArray(i.answer) ? i.answer : [i.answer]; return { ready: s.pick.length > 0, ok: s.pick.length === a.length && a.every((x) => s.pick.includes(x)), given: s.pick.map((k) => plain(i.options[k])).join('، '), why: 'اختر إجابة أولاً' }; }
    case 'place': {
      const at = i.slots.map((_, k) => Object.entries(s.put).filter(([, v]) => v === k).map(([c]) => i.cards[+c])), used = Object.keys(s.put).length, given = i.slots.map((x, k) => `${x.text ? `${plain(x.text)}: ` : ''}${at[k].map(plain).join('، ') || '—'}`).join(i.expr !== undefined ? ' ' : '، ');
      if (i.expr !== undefined) { const nums = i.cards.filter((c) => /^\d/.test(c)).length, v = calc(at.flat()); return { ready: at.flat().filter((c) => /^\d/.test(c)).length === nums, ok: v !== null && same(v, i.expr), given: at.flat().join(' '), why: 'استعمل بطاقات الأعداد كلها' }; }
      const full = i.decoys ? i.slots.every((x, k) => x.many || at[k].length) : used === i.cards.length;
      if (i.lines) return { ready: i.slots.every((_, k) => at[k].length === 1), ok: i.lines.every((l) => lineOk(l, l.slots.map((k) => Number(at[k][0] ?? NaN)))) && !i.ban?.slots.some((k) => at[k][0] === i.ban!.card), given: at.flat().map(arText).join('، '), why: 'املأ الخانات كلها' };
      const right = i.slots.map((x, k) => (x.many ? at[k].every((c) => x.accept.includes(c)) && i.cards.filter((c) => x.accept.includes(c)).length === at[k].length : x.accept.includes(at[k][0])));
      const other = i.any?.some((a) => a.every((c, k) => at[k][0] === c));
      return { ready: full, ok: !!other || right.every(Boolean), right: other ? right.map(() => true) : right, given, why: i.decoys ? 'املأ الخانات كلها' : 'ضع البطاقات كلها في أماكنها' };
    }
    case 'shade': { const n = (c: Color) => Object.values(s.shade).filter((x) => x === c).length, want = Object.entries(i.counts) as [Color, number][]; return { ready: Object.keys(s.shade).length > 0, ok: want.every(([c, k]) => n(c) === k && (!i.box || boxed(s.shade, c, i.box))) && Object.keys(s.shade).length === want.reduce((a, [, k]) => a + k, 0), given: want.map(([c]) => `${NAMES[c]} ${ar(n(c))}`).join('، '), why: 'المس الأجزاء لتلوّنها أولاً' }; }
    case 'points': return { ready: s.pts.length > 0, ok: [i.answer, ...(i.any ?? [])].some((a) => samePts(s.pts, a)), given: s.pts.map(([x, y]) => `(${ar(x)}، ${ar(y)})`).join(' '), why: 'المس نقطة على الشبكة أولاً' };
    case 'dial': return { ready: Math.abs(s.dial - i.start) > 1e-9, why: 'حرّك المؤشر الأحمر أولاً', ok: Math.abs(s.dial - i.answer) <= i.tol + 1e-9, given: `${ar(s.dial)} ${i.suffix ?? ''}`.trim() };
    case 'bars': return { ready: s.bars.some((x) => x > 0), ok: i.answer.every((a, k) => Math.abs(s.bars[k] - a) <= (i.tol ?? 0) + 1e-9), given: s.bars.map((x) => ar(x)).join('، '), why: 'اسحب الأعمدة لأعلى أولاً' };
    case 'pour': return { ready: s.past.length > 0, ok: i.free ? [...s.vols].sort().join() === [...i.goal].sort().join() : i.goal.every((g, k) => s.vols[k] === g), given: s.vols.map((x) => ar(x)).join('، '), why: 'ابدأ بالصبّ من وعاء إلى آخر' };
    case 'paint': {
      const b = t.board as Extract<Board, { type: 'solid' }>, x = solid(b.solids[0].shape), n = x.faces.length, c = (k: number) => s.shade[`0/${k}`]; const all = x.faces.every((_, k) => c(k)), clash = x.faces.some((_, p) => x.faces.some((__, q) => q > p && c(p) && c(p) === c(q) && adjacent(x, p, q))), used = new Set(Object.values(s.shade)).size;
      return { ready: all, ok: !clash && used === i.colors, given: `${ar(used)} ألوان${clash ? '، وجهان متجاوران باللون نفسه' : ''}`, why: `لوّن أوجه المجسم كلها (${ar(Object.keys(s.shade).length)} من ${ar(n)})` };
    }
    case 'open': return { ready: true, ok: true, given: 'أنجزها في دفتره' };
  }
}
/** الإجابة الصحيحة نصًا: تظهر بعد الإجابة في الاختبار النهائي فقط. */
export function answerOf(t: Task): string {
  const i = t.input;
  switch (i.type) {
    case 'num': return i.fields.map((f) => `${f.label ? `${f.label}: ` : ''}${fieldText(f)}`).join('، ');
    case 'pick': return (Array.isArray(i.answer) ? i.answer : [i.answer]).map((k) => i.options[k]).join('، ');
    case 'place': return i.lines || i.expr !== undefined ? '' : i.slots.map((x) => `${x.text ? `${x.text} ← ` : ''}${x.many ? x.accept.join(' و') : x.accept[0]}`).join('، ');
    case 'shade': return Object.entries(i.counts).map(([c, n]) => `${NAMES[c as Color]}: ${n}`).join('، ');
    case 'points': return i.answer.map(([x, y]) => `(${x}، ${y})`).join(' ');
    case 'dial': return `${ar(i.answer)} ${i.suffix ?? ''}`.trim();
    case 'bars': return i.answer.join('، ');
    case 'pour': return i.goal.join('، ');
    case 'paint': return `${i.colors} ألوان`;
    case 'open': return '';
  }
}
/** «؟0» داخل نص اللوحة: يبقى مجهولًا حتى يُحل الحقل. */
export const reveal = (text: string, t: Task | null, s: { right: boolean[]; shown: boolean }) => text.replace(/؟(\d)/g, (_, d) => { const f = t?.input.type === 'num' ? t.input.fields[+d] : null; return f && (s.shown || s.right[+d]) ? fieldText(f).replace(` ${f.suffix}`, '') : '؟'; });

export const pourMove = (caps: number[], v: number[], a: number, b: number) => { const k = Math.min(v[a], caps[b] - v[b]), r = [...v]; r[a] -= k; r[b] += k; return r; };
