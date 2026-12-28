import type { Color, Task } from './types';
import { calc, fieldOk, fresh, lineOk, type TState } from './tasks';
import { adjacent, solid } from './solids';

/** حالة الإجابة الصحيحة لمهمة: للاختبارات الآلية (?test) فقط. */
export function solve(t: Task): TState {
  const s = fresh(t), i = t.input;
  switch (i.type) {
    case 'num': s.vals = i.fields.map((f) => (Array.isArray(f.answer) ? f.answer : [f.answer]).map(String)); if (!i.fields.every((f, k) => fieldOk(f, s.vals[k]))) throw new Error(t.id); break;
    case 'pick': s.pick = Array.isArray(i.answer) ? [...i.answer] : [i.answer]; break;
    case 'place': s.put = i.expr !== undefined ? express(i) : i.lines ? lines(i) : slots(i); break;
    case 'shade': { if (i.sample) { s.shade = { ...i.sample }; break; } const b = t.board!; const ids = b.type === 'frac' ? b.items.flatMap((q, a) => Array.from({ length: q.d }, (_, k) => `${a}/${k}`)) : b.type === 'grid' ? Array.from({ length: b.rows * b.cols }, (_, k) => `${Math.floor(k / b.cols)}/${k % b.cols}`).filter((id) => { const [r, c] = id.split('/').map(Number); return b.cells?.[r]?.[c] !== '#'; }) : []; for (const [c, n] of Object.entries(i.counts)) for (let k = 0; k < n!; k++) { const id = ids.shift(); if (!id) throw new Error(`${t.id}: الأجزاء لا تكفي`); s.shade[id] = c as Color; } break; }
    case 'points': s.pts = [...i.answer]; break;
    case 'dial': s.dial = i.answer; break;
    case 'bars': s.bars = [...i.answer]; break;
    case 'pour': s.past = [[]]; s.vols = [...i.goal]; break;
    case 'paint': { const x = solid((t.board as { solids: { shape: 'cube' }[] }).solids[0].shape), C: Color[] = ['red', 'blue', 'yellow', 'green', 'orange', 'purple'], out: number[] = []; const go = (k: number): boolean => k === x.faces.length || Array.from({ length: i.colors }, (_, c) => c).some((c) => { if (out.some((o, q) => o === c && q < k && adjacent(x, q, k))) return false; out[k] = c; out.length = k + 1; const ok = go(k + 1); if (!ok) out.length = k; return ok; }); go(0); out.forEach((c, k) => { s.shade[`0/${k}`] = C[c]; }); break; }
  }
  return s;
}
type P = Extract<Task['input'], { type: 'place' }>;
function slots(i: P) { const put: Record<number, number> = {}, used = new Set<number>(); i.slots.forEach((x, k) => { const want = x.many ? i.cards.map((c, q) => [c, q] as const).filter(([c, q]) => x.accept.includes(c) && !used.has(q)) : i.cards.map((c, q) => [c, q] as const).filter(([c, q]) => x.accept.includes(c) && !used.has(q)).slice(0, 1); want.forEach(([, q]) => { put[q] = k; used.add(q); }); }); return put; }
/** حل ألغاز المجاميع بالتجربة والرجوع. */
function lines(i: P) { const at: number[] = [], used = new Set<number>(), ok = () => i.lines!.every((l) => { const v = l.slots.map((k) => (at[k] === undefined ? null : Number(i.cards[at[k]]))); return v.includes(null) || lineOk(l, v as number[]); }) && !i.ban?.slots.some((k) => at[k] !== undefined && i.cards[at[k]] === i.ban!.card); const go = (k: number): boolean => k === i.slots.length || i.cards.some((_, c) => { if (used.has(c)) return false; at[k] = c; used.add(c); if (ok() && go(k + 1)) return true; at.length = k; used.delete(c); return false; }); go(0); return Object.fromEntries(at.map((c, k) => [c, k])); }
/** يجد ترتيبًا للبطاقات يعطي العدد المطلوب ويستعمل كل الأعداد. */
function express(i: P): Record<number, number> {
  const nums = i.cards.filter((c) => /\d/.test(c)).length, seq: number[] = []; let left = 400000;
  const go = (open: number, operand: boolean, n: number): boolean => {
    if (!left--) return false; if (operand === false && n === nums && !open && Math.abs((calc(seq.map((k) => i.cards[k])) ?? NaN) - i.expr!) < 1e-9) return true; if (seq.length >= i.slots.length) return false; const seen = new Set<string>();
    return i.cards.some((c, k) => { if (seq.includes(k) || seen.has(c)) return false; seen.add(c); const d = /\d/.test(c); if (operand ? !(d || c === '(') : d || c === '(' || (c === ')' ? !open : n === nums)) return false; seq.push(k); if (go(open + (c === '(' ? 1 : c === ')' ? -1 : 0), operand ? !d : c !== ')', n + (d ? 1 : 0))) return true; seq.pop(); return false; });
  };
  go(0, true, 0); return Object.fromEntries(seq.map((k, s) => [k, s]));
}
/** كل مهام الدرس: مراحل النشاط ثم أسئلة الاختبار. */
export const tasksOf = (l: import('./types').Lesson) => l.stages.flatMap((st) => (st.kind === 'activity' ? st.data.tasks : st.kind === 'quiz' ? st.data.questions.flatMap((q) => (q.type === 'task' ? [q.task] : [])) : []).map((t) => ({ stage: st.id, t })));
