import { describe, expect, it } from 'vitest';
import { LESSONS, validate } from './lessons';
import { ar, convert, count, parse } from './numbers';
import { addAnswer, finishStage, isOpen, mastery, missed, newStudent } from './progress';
import type { StageOf } from './types';

const L = LESSONS['17-1'];
describe('ملف الدرس ١٧-١', () => {
  it('سليم ومترابط، وقيمة كل مكوّن تساوي قراءة أداته', () => { for (const l of Object.values(LESSONS)) expect(validate(l)).toEqual([]); });
  it('كل أداة لمكوّن واحد فقط', () => expect(new Set(L.items.map((i) => i.tool)).size).toBe(12));
  it('المطابقة تغطي المكوّنات الاثني عشر', () => expect((L.stages.find((s) => s.id === 'match') as StageOf<'match'>).data.rounds.flat().sort()).toEqual(L.items.map((i) => i.id).sort()));
  it('حل مسألة السيارة محسوب من معطيات الكتاب', () => {
    const d = (L.stages.find((s) => s.id === 'car') as StageOf<'wordProblem'>).data, [a, b, c] = d.facts.map((f) => f.value);
    const kg = Number((a - b).toFixed(1)), g = convert(kg, 'kg', 'g');
    expect(d.steps.map((s) => s.answer)).toEqual([kg, g, g / c]);
  });
  it('المدقق يكشف الأخطاء', () => { const bad = structuredClone(L); bad.items[0].value = 1.4; bad.items[1].tool = 'x'; expect(validate(bad)).toHaveLength(2); });
});
describe('الأعداد', () => {
  it('تنسيق وقراءة', () => { expect(ar(1214.7)).toBe('١٢١٤٫٧'); for (const s of ['١٣٫٣', '13.3', '13,3', ' ١٣٫٣ ']) expect(parse(s)).toBe(13.3); expect(parse('١٣ ٣٠٠')).toBe(13300); for (const s of ['', 'أ', '1.2.3', '-']) expect(parse(s)).toBeNull(); });
  it('التحويل', () => { expect(convert(1.3, 'kg', 'g')).toBe(1300); expect(convert(25, 'ml', 'l')).toBe(0.025); expect(() => convert(1, 'kg', 'l')).toThrow(); });
  it('التمييز', () => expect([1, 2, 5, 12].map((n) => count(n, ['سؤال', 'سؤالان', 'أسئلة', 'سؤالاً']))).toEqual(['سؤال', 'سؤالان', '٥ أسئلة', '١٢ سؤالاً']));
});
describe('التقدم والمكافآت', () => {
  const r = (stars: number, score = 0) => ({ stars, score, mistakes: 1, seconds: 10 });
  it('المراحل تُفتح بالتتابع', () => { let s = newStudent('a', 'أ', '١'); expect(isOpen(L, undefined, 'intro')).toBe(true); expect(isOpen(L, undefined, 'car')).toBe(false); s = finishStage(s, L, 'intro', r(3)).student; expect(isOpen(L, s.lessons[L.id], 'car')).toBe(true); });
  it('الإعادة تمنح فرق النجوم فقط، ولا تنقص أفضل نتيجة', () => { let x = finishStage(newStudent('a', 'أ', '١'), L, 'car', r(1)); expect(x.reward.xp).toBe(20); x = finishStage(x.student, L, 'car', r(3)); expect(x.reward.xp).toBe(40); x = finishStage(x.student, L, 'car', r(1)); expect(x.reward.xp).toBe(0); expect(x.student.lessons[L.id].stages.car).toMatchObject({ stars: 3, attempts: 3, mistakes: 3 }); });
  it('الشارات مرة واحدة', () => { const a = finishStage(newStudent('a', 'أ', '١'), L, 'quiz', r(3, 95)); expect(a.reward.badges).toEqual(['master']); expect(finishStage(a.student, L, 'quiz', r(3, 95)).reward.badges).toEqual([]); });
  it('نقاط الإجابة من أول محاولة فقط، والأخطاء تظهر للمعلم', () => { const a = { q: 'q1', stage: 'quiz', skill: 'units', label: 'س', given: 'خ', ok: false }; let x = addAnswer(newStudent('a', 'أ', '١'), L.id, a); x = addAnswer(x.student, L.id, { ...a, ok: true }); expect(x.xp).toBe(0); expect(missed(x.student.lessons[L.id])[0]).toMatchObject({ wrong: 1, fixed: true, last: 'خ' }); });
  it('الإتقان ١٠٠٪ عند الكمال', () => { let s = newStudent('a', 'أ', '١'); for (const st of L.stages) s = finishStage(s, L, st.id, r(3, 100)).student; expect(mastery(L, s.lessons[L.id])).toBe(100); });
});
