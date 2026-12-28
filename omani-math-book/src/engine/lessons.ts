import type { Lesson, Item, Tool, Stage, Task } from './types';
import { CITIES } from './cities';
import { convert, same, UNIT } from './numbers';
import contents from '../lessons/contents.json';

// كل ملف <id>.lesson.json أو <id>.lesson.ts في مجلد الدروس يُضاف وحده، بلا تعديل هنا.
const files = import.meta.glob(['../lessons/*.lesson.json', '../lessons/*.lesson.ts'], { eager: true, import: 'default' }) as Record<string, Lesson>;
const byId = Object.fromEntries(Object.values(files).map((l) => [l.id, l]));
export const LESSONS: Record<string, Lesson> = Object.fromEntries([...contents.flatMap((c) => c.lessons.map((l) => l.id)), ...Object.keys(byId)].filter((id) => byId[id]).map((id) => [id, byId[id]]));
export const CONTENTS = contents.map((c) => ({ ...c, lessons: c.lessons.map((l) => ({ ...l, ready: l.id in LESSONS })) }));
export const sectionOf = (id: string) => Math.max(0, CONTENTS.findIndex((c) => c.lessons.some((l) => l.id === id)));
export const nextLesson = (id: string) => { const a = Object.keys(LESSONS); return LESSONS[a[a.indexOf(id) + 1]] as Lesson | undefined; };

export const itemOf = (l: Lesson, id: string): Item => must(l.items.find((i) => i.id === id), `مكوّن ${id}`);
export const toolOf = (l: Lesson, id: string): Tool => must(l.tools.find((t) => t.id === id), `أداة ${id}`);
export const stageOf = (l: Lesson, id: string): Stage => must(l.stages.find((s) => s.id === id), `مرحلة ${id}`);
function must<T>(v: T | undefined, what: string): T { if (!v) throw new Error(`${what} غير موجود في ملف الدرس`); return v; }

/** يفحص مهمة عامة: الإجابة ممكنة، وقابلة للإدخال على اللوحة المرسومة. */
function checkTask(l: Lesson, t: Task): string[] {
  const e: string[] = [], need = (ok: unknown, m: string) => { if (!ok) e.push(`${t.id}: ${m}`); }, i = t.input, b = t.board; need(l.skills[t.skill], 'مهارة غير معرّفة'); need(t.prompt, 'بلا نص');
  if (i.type === 'num') { need(i.fields.length, 'بلا حقول'); i.fields.forEach((f) => (f.answer instanceof Array ? f.answer : [f.answer]).forEach((x) => need(Number.isFinite(x), 'جواب غير عددي'))); }
  if (i.type === 'pick') { need(i.options.length > 1 && new Set(i.options).size === i.options.length, 'خيارات مكررة'); (Array.isArray(i.answer) ? i.answer : [i.answer]).forEach((a) => need(i.options[a], 'رقم إجابة خارج الخيارات')); }
  if (i.type === 'place' && !i.lines && i.expr === undefined) i.slots.forEach((s, k) => need(s.accept.length && s.accept.every((a) => i.cards.includes(a)), `خانة ${k}: بطاقة غير موجودة`));
  if (i.type === 'dial') { const r = b?.type === 'lines' ? b.rows[0] : b?.type === 'protractor' ? { min: 0, max: 180 } : null; need(r && i.answer >= r.min && i.answer <= r.max, 'الجواب خارج التدريج'); need(Math.abs(Math.round((i.answer - i.start) / i.step) * i.step + i.start - i.answer) <= i.tol + 1e-9, 'لا يمكن بلوغ الجواب بهذه الخطوة'); }
  if (i.type === 'bars') need(b?.type === 'bars' && b.bars.length === i.answer.length && i.answer.every((a) => a <= b.y.max && Math.abs(a / i.step - Math.round(a / i.step)) < 1e-6), 'أعمدة لا تطابق اللوحة');
  if (i.type === 'points') need(b?.type === 'grid' && i.answer.every(([x, y]) => x + (b.axes?.[0] ?? 0) >= 0 && x + (b.axes?.[0] ?? 0) <= b.cols && y + (b.axes?.[1] ?? 0) >= 0 && y + (b.axes?.[1] ?? 0) <= b.rows), 'نقطة خارج الشبكة');
  if (b?.type === 'map') b.cities.forEach((c) => need(CITIES[c], `مدينة ${c}`));
  if (b?.type === 'grid' && b.cells) need(b.cells.length === b.rows && b.cells.every((r) => r.length === b.cols), 'أبعاد الشبكة لا تطابق خلاياها');
  return e;
}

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
    if (s.kind === 'activity') { need(s.data.tasks.length, `${s.id}: بلا مهام`); need(s.data.hints.length, `${s.id}: بلا تلميحات`); s.data.tasks.forEach((t) => e.push(...checkTask(l, t).map((m) => `${s.id}/${m}`))); }
    if (s.kind === 'match') s.data.rounds.flat().forEach((i) => need(items.has(i), `${s.id}: ${i} غير موجود`));
    if (s.kind === 'convert') { s.data.challenges.forEach((c) => need(UNIT[c.from].kind === UNIT[c.to].kind && UNIT[c.from].kind === c.gate, `${s.id}: تحويل غير متوافق`)); s.data.gates.forEach((g) => need(l.lines[g.line], `${s.id}: سطر ${g.line}`)); }
    if (s.kind === 'quiz') for (const q of s.data.questions) {
      need(l.skills[q.skill], `${q.id}: مهارة غير معرّفة`);
      if (q.type === 'task') e.push(...checkTask(l, q.task).map((m) => `${s.id}/${m}`));
      if (q.type === 'mcq') need(q.options[q.answer], `${q.id}: رقم الإجابة خارج الخيارات`);
      if (q.type === 'classify' || q.type === 'imageMatch') q.items.forEach((i) => need(items.has(i), `${q.id}: ${i}`));
      if (q.type === 'reading') need(tools.has(q.tool), `${q.id}: أداة`);
      if (q.type === 'tool') need(q.tools.includes(l.items.find((i) => i.id === q.item)?.tool ?? ''), `${q.id}: الأداة الصحيحة ليست ضمن الخيارات`);
    }
  });
  for (const b of l.badges) if (b.when.stage) need(stages.has(b.when.stage), `شارة ${b.id}: مرحلة غير موجودة`);
  return e;
}
