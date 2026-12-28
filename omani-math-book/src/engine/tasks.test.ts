import { describe, expect, it } from 'vitest';
import { CONTENTS, LESSONS, validate } from './lessons';
import { answerOf, calc, evaluate, fresh, reveal, toNum } from './tasks';
import { solid } from './solids';
import { solve, tasksOf } from './solve';
import { plain, spoken } from './rich';

const N = Object.values(LESSONS).filter((l) => l.id !== '17-1');
describe.each(N.map((l) => [l.id, l] as const))('الدرس %s', (_, l) => {
  const c = CONTENTS.flatMap((x) => x.lessons.map((y) => ({ ...y, strand: x.strand }))).find((x) => x.id === l.id)!;
  it('سليم، وعنوانه ومحوره وصفحته كما في الفهرس', () => { expect(validate(l)).toEqual([]); expect([l.title, l.strand, l.pages[0]]).toEqual([c.title, c.strand, c.page]); });
  it('كل مهمة: الحل الصحيح يُقبل، والحالة الابتدائية لا تُقبل', () => {
    for (const { stage, t } of tasksOf(l)) {
      const at = `${stage}/${t.id}`; if (t.input.type === 'open') continue;
      if (t.input.type === 'place' && t.input.expr !== undefined) { expect(evaluate(t, fresh(t)).ok, at).toBe(false); }
      expect(evaluate(t, solve(t)), at).toMatchObject({ ready: true, ok: true }); expect(evaluate(t, fresh(t)).ok, at).toBe(false);
    }
  });
  it('لا تكشف اللوحة ولا التلميح الإجابة، ولكل سؤال اختبار شرح', () => {
    for (const { stage, t } of tasksOf(l)) {
      const at = `${stage}/${t.id}`; expect(plain(t.prompt), at).not.toMatch(/[{}^]|undefined|NaN/); expect(spoken(t.prompt), at).not.toMatch(/[{}^]/); expect(plain(t.explain ?? ''), at).not.toMatch(/[{}^]|undefined|NaN/); expect(plain(answerOf(t)), at).not.toMatch(/[{}^]|undefined|NaN/);
      if (stage === 'quiz') expect(t.explain, at).toBeTruthy();
      if (t.input.type === 'num') for (const m of JSON.stringify(t.board ?? '').matchAll(/؟(\d)/g)) expect(t.input.fields[+m[1]], at).toBeTruthy();
    }
  });
});
describe('المحرك العام', () => {
  it('حساب التعابير بترتيب العمليات', () => { expect(calc(['(', '4', '+', '2', ')', '×', '(', '3', '−', '1', ')'])).toBe(12); expect(calc(['2', '+', '3', '×', '4'])).toBe(14); expect(calc(['2', '3'])).toBeNull(); expect(calc(['(', '2'])).toBeNull(); });
  it('قراءة الأعداد السالبة والعشرية', () => { expect(['٥−', '−٥', '-5', '٢٫٥', '2,5', '٣/٤', 'أ'].map(toNum)).toEqual([-5, -5, -5, 2.5, 2.5, null, null]); });
  it('علاقة أويلر لكل المجسمات', () => { for (const n of ['cube', 'cuboid', 'tetra', 'octa', 'dodeca', 'icosa', 'prism5', 'prism8', 'pyramid4', 'pyramid8'] as const) { const s = solid(n); expect(s.faces.length + s.verts.length - s.edges.length, n).toBe(2); } });
  it('خانة اللوحة لا تظهر إلا بعد الحل', () => { const t = N[0].stages.flatMap((s) => (s.kind === 'activity' ? s.data.tasks : [])).find((x) => x.input.type === 'num')!; expect(reveal('؟0', t, { right: [], shown: false })).toBe('؟'); expect(reveal('؟0', t, { right: [true], shown: false })).not.toBe('؟'); });
});
it('لا يُقبل المؤشر قبل تحريكه، ولا يبدأ عند الجواب', () => { for (const l of N) for (const { t } of tasksOf(l)) if (t.input.type === 'dial') { expect(evaluate(t, fresh(t)).ready, `${l.id}/${t.id}`).toBe(false); expect(evaluate(t, solve(t)).ok, `${l.id}/${t.id}`).toBe(true); expect(Math.abs(t.input.start - t.input.answer), `${l.id}/${t.id}`).toBeGreaterThan(t.input.tol); } });
