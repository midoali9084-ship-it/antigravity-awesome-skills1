import type { Lesson, Item, Tool, Stage } from './types';
import { convert, same, UNIT } from './numbers';
import contents from '../lessons/contents.json';

const files = import.meta.glob('../lessons/*.lesson.json', { eager: true, import: 'default' }) as Record<string, Lesson>;
export const LESSONS: Record<string, Lesson> = Object.fromEntries(Object.values(files).map((l) => [l.id, l]));
export const CONTENTS = contents.lessons.map((l) => ({ ...l, ready: l.id in LESSONS }));

export const itemOf = (l: Lesson, id: string): Item => must(l.items.find((i) => i.id === id), `مكوّن ${id}`);
export const toolOf = (l: Lesson, id: string): Tool => must(l.tools.find((t) => t.id === id), `أداة ${id}`);
export const stageOf = (l: Lesson, id: string): Stage => must(l.stages.find((s) => s.id === id), `مرحلة ${id}`);
function must<T>(v: T | undefined, what: string): T { if (!v) throw new Error(`${what} غير موجود في ملف الدرس`); return v; }

/** يفحص ملف الدرس ويعيد قائمة الأخطاء. يعمل في الاختبارات وعند التشغيل في وضع التطوير. */
export function validate(l: Lesson): string[] {
  const e: string[] = []; const items = new Set(l.items.map((i) => i.id)), tools = new Set(l.tools.map((t) => t.id)), stages = new Set(l.stages.map((s) => s.id));
  const need = (ok: unknown, m: string) => { if (!ok) e.push(m); };
  for (const [n, a] of [['items', l.items], ['tools', l.tools], ['stages', l.stages], ['concepts', l.concepts]] as const) need(new Set(a.map((x) => x.id)).size === a.length, `معرّف مكرر في ${n}`);
  for (const i of l.items) {
    const t = l.tools.find((x) => x.id === i.tool);
    need(UNIT[i.unit]?.kind === i.kind, `${i.id}: الوحدة لا تناسب النوع`);
    if (!t) { e.push(`${i.id}: الأداة ${i.tool} غير موجودة`); continue; }
    need(UNIT[t.unit].kind === i.kind, `${i.id}: نوع الأداة ${t.id} لا يناسبه`);
    if (UNIT[t.unit].kind === i.kind) need(same(convert(i.value, i.unit, t.unit), t.reading), `${i.id}: القيمة لا تساوي قراءة الأداة ${t.id}`);
  }
  for (const t of l.tools) { need(t.reading <= t.max, `${t.id}: القراءة أكبر من التدريج`); need((t.type === 'scale') === (UNIT[t.unit].kind === 'mass'), `${t.id}: الوحدة لا تناسب الأداة`); }
  l.stages.forEach((s, k) => {
    if (s.unlock.after) need(l.stages.findIndex((x) => x.id === s.unlock.after) < k && stages.has(s.unlock.after), `${s.id}: شرط الفتح غير صحيح`);
    need(l.lines[s.data.line], `${s.id}: السطر الصوتي ${s.data.line} غير موجود`);
    if (s.kind === 'intro') need(stages.has(s.data.next), `${s.id}: المرحلة التالية غير موجودة`);
    if (s.kind === 'match') s.data.rounds.flat().forEach((i) => need(items.has(i), `${s.id}: ${i} غير موجود`));
    if (s.kind === 'convert') { s.data.challenges.forEach((c) => need(UNIT[c.from].kind === UNIT[c.to].kind && UNIT[c.from].kind === c.gate, `${s.id}: تحويل غير متوافق`)); s.data.gates.forEach((g) => need(l.lines[g.line], `${s.id}: سطر ${g.line}`)); }
    if (s.kind === 'quiz') for (const q of s.data.questions) {
      need(l.skills[q.skill], `${q.id}: مهارة غير معرّفة`);
      if (q.type === 'mcq') need(q.options[q.answer], `${q.id}: رقم الإجابة خارج الخيارات`);
      if (q.type === 'classify' || q.type === 'imageMatch') q.items.forEach((i) => need(items.has(i), `${q.id}: ${i}`));
      if (q.type === 'reading') need(tools.has(q.tool), `${q.id}: أداة`);
      if (q.type === 'tool') need(q.tools.includes(l.items.find((i) => i.id === q.item)?.tool ?? ''), `${q.id}: الأداة الصحيحة ليست ضمن الخيارات`);
    }
  });
  for (const b of l.badges) if (b.when.stage) need(stages.has(b.when.stage), `شارة ${b.id}: مرحلة غير موجودة`);
  return e;
}
