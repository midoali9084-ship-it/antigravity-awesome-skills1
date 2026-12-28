import { spoken } from '../engine/rich';
import type { Board, Color, Field, Lesson, PlanShape, Pt, Skill, Slot, Stage, Task, TaskInput, Theme } from '../engine/types';

/**
 * أدوات كتابة ملفات الدروس: تختصر التكرار فقط، والناتج كائن Lesson عادي يفحصه المدقق.
 * كل دالة مهمة تأخذ النص ثم اللوحة ثم الإجابة. t.hints تلميحات خاصة، وإلا استُعملت تلميحات المرحلة.
 */
type Draft = Omit<Task, 'id' | 'skill'> & { skill?: Skill };
export interface More { hints?: string[]; explain?: string; board?: Board }
const task = (prompt: string, input: TaskInput, m: More): Draft => ({ prompt, input, board: m.board, hints: m.hints, explain: m.explain });

export const f = (answer: number, suffix?: string, label?: string, tol?: number): Field => ({ answer, suffix, label, tol });
export const time = (h: number, m: number, label?: string, suffix?: string): Field => ({ kind: 'time', answer: [h, m], label, suffix });
export const frac = (n: number, d: number, label?: string, exact?: boolean): Field => ({ kind: 'frac', answer: [n, d], label, exact });
export const mixed = (w: number, n: number, d: number, label?: string, exact?: boolean): Field => ({ kind: 'mixed', answer: [w, n, d], label, exact });

export const num = (prompt: string, fields: Field | Field[], m: More = {}) => task(prompt, { type: 'num', fields: Array.isArray(fields) ? fields : [fields] }, m);
/** answer نص الخيار الصحيح (أو قائمة نصوص لاختيار أكثر من إجابة). */
export const pick = (prompt: string, options: string[], answer: string | string[], m: More = {}) => { const at = (a: string) => { const k = options.indexOf(a); if (k < 0) throw new Error(`الخيار «${a}» غير موجود: ${prompt}`); return k; }; return task(prompt, { type: 'pick', options, answer: Array.isArray(answer) ? answer.map(at) : at(answer) }, m); };
export const yes = (prompt: string, ok: boolean, m: More = {}) => pick(prompt, ['صحيح', 'غير صحيح'], ok ? 'صحيح' : 'غير صحيح', m);
/** مقارنة: القيمتان تُحسبان من الأعداد، والنص يظهر على كفتي الميزان. a هو الأيمن (الأول في القراءة). */
export const compare = (prompt: string, a: [string, number], b: [string, number], m: More = {}) => { const s = Math.abs(a[1] - b[1]) < 1e-9 ? '=' : a[1] > b[1] ? '>' : '<'; return pick(prompt, ['<', '=', '>'], s, { board: { type: 'balance', right: a[0], left: b[0], heavy: s === '=' ? 'none' : s === '>' ? 'right' : 'left' }, ...m }); };
/** ترتيب: البطاقات تُعطى مع قيمها فيُحسب الترتيب الصحيح. */
export const order = (prompt: string, cards: [string, number][], m: More & { desc?: boolean; ends?: [string, string] } = {}) => { const s = [...cards].sort((a, b) => (m.desc ? b[1] - a[1] : a[1] - b[1])), eq = (v: number) => cards.filter((c) => Math.abs(c[1] - v) < 1e-9).map((c) => c[0]); return task(prompt, { type: 'place', cards: cards.map((c) => c[0]), slots: s.map(([, v], i) => ({ accept: eq(v), text: i === 0 ? m.ends?.[0] ?? (m.desc ? 'الأكبر' : 'الأصغر') : i === s.length - 1 ? m.ends?.[1] ?? (m.desc ? 'الأصغر' : 'الأكبر') : `${i + 1}` })) }, m); };
/** مطابقة: [نص الخانة، البطاقة]. */
export const match = (prompt: string, pairs: [string, string][], m: More & { extra?: string[] } = {}) => task(prompt, { type: 'place', cards: [...pairs.map((p) => p[1]), ...(m.extra ?? [])], slots: pairs.map(([text, c]) => ({ text, accept: [c] })), decoys: !!m.extra?.length }, m);
/** تصنيف في صناديق: {عنوان الصندوق: بطاقاته}. */
export const sort = (prompt: string, bins: Record<string, string[]>, m: More & { extra?: string[] } = {}) => task(prompt, { type: 'place', cards: [...Object.values(bins).flat(), ...(m.extra ?? [])], slots: Object.entries(bins).map(([text, accept]) => ({ text, accept, many: true })), decoys: !!m.extra?.length }, m);
export const place = (prompt: string, cards: string[], slots: Slot[], m: More & Partial<Extract<TaskInput, { type: 'place' }>> = {}) => task(prompt, { type: 'place', cards, slots, decoys: m.decoys, lines: m.lines, fixed: m.fixed, expr: m.expr, tiny: m.tiny, any: m.any, ban: m.ban }, m);
/** تكوين عدد من بطاقات أرقام. الخانات مرتبة من أكبر منزلة (يسارًا) إلى أصغرها. */
export const digits = (prompt: string, cards: string[], answer: string, m: More = {}) => { const a = [...answer.replace('.', '٫')]; return place(prompt, cards, a.map((c, k) => ({ accept: [c], at: [(k - (a.length - 1) / 2) * 0.68, 0] as Pt })), m); };
/** تكوين تعبير عددي من بطاقات الأعداد والعمليات، ويُقبل أي حل صحيح. */
export const expr = (prompt: string, nums: number[], target: number, m: More & { ops?: string[] } = {}) => { const ops = m.ops ?? ['+', '−', '×', '÷', '(', ')']; return place(prompt, [...nums.map(String), ...ops], Array.from({ length: nums.length * 2 + 1 }, () => ({ accept: [] })), { ...m, expr: target, decoys: true, tiny: true }); };
export const shade = (prompt: string, board: Board, counts: Partial<Record<Color, number>>, m: More = {}) => task(prompt, { type: 'shade', counts }, { ...m, board });
/** رسم مستطيل بتلوين مربعاته: w × h مربعًا بأي اتجاه وفي أي مكان من الشبكة. */
export const drawRect = (prompt: string, cols: number, rows: number, w: number, h: number, color: Color, m: More = {}) => task(prompt, { type: 'shade', counts: { [color]: w * h }, box: [w, h], sample: Object.fromEntries(Array.from({ length: w * h }, (_, k) => [`${Math.floor(k / w)}/${k % w}`, color])) }, { ...m, board: { type: 'grid', cols, rows } });
export const points = (prompt: string, board: Board, answer: Pt[], m: More & { any?: Pt[][] } = {}) => task(prompt, { type: 'points', answer, any: m.any }, { ...m, board });
export const dial = (prompt: string, board: Board, answer: number, step: number, m: More & { tol?: number; start?: number; suffix?: string } = {}) => task(prompt, { type: 'dial', answer, step, tol: m.tol ?? 0, start: m.start ?? 0, suffix: m.suffix }, { ...m, board });
export const build = (prompt: string, board: Board, answer: number[], step: number, m: More = {}) => task(prompt, { type: 'bars', answer, step }, { ...m, board });
export const pour = (prompt: string, caps: number[], start: number[], goal: number[], unit: string, m: More & { free?: boolean } = {}) => task(prompt, { type: 'pour', goal, free: m.free }, { ...m, board: { type: 'pour', caps, start, unit } });
export const paint = (prompt: string, board: Board, colors: number, m: More = {}) => task(prompt, { type: 'paint', colors }, { ...m, board });
export const open = (prompt: string, m: More & { button?: string } = {}) => task(prompt, { type: 'open', button: m.button }, m);

// ---------- لوحات ----------
export const cards = (...c: string[]): Board => ({ type: 'cards', cards: c });
export const table = (head: string[] | undefined, rows: string[][], title?: string): Board => ({ type: 'table', head, rows, title });
export const rect = (x: number, y: number, w: number, h: number, color: Color, label?: string, dims?: [string, string]): PlanShape => ({ pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], color, label, dims: dims && [{ i: 0, text: dims[0] }, { i: 1, text: dims[1] }] });
export const plan = (...shapes: PlanShape[]): Board => ({ type: 'plan', shapes });
/** مثلث من زاويتي قاعدته بالدرجات (اليسرى ثم اليمنى)، مع نصوص الزوايا: يسار، يمين، أعلى. */
export const tri = (a: number, b: number, corners: (string | null)[], color: Color = 'yellow', x = 0, y = 0, base = 4, label?: string): PlanShape => { const r = Math.PI / 180, A = Math.tan(a * r), B = Math.tan(b * r), px = (base * B) / (A + B); return { pts: [[x, y], [x + base, y], [x + px, y + px * A]], color, corners, label }; };
/** مضلع منتظم. */
export const ngon = (n: number, cx = 0, cy = 0, r = 1, rot = 90): Pt[] => Array.from({ length: n }, (_, i) => { const a = ((rot + (i * 360) / n) * Math.PI) / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
export const circle = (cx: number, cy: number, r: number) => ngon(48, cx, cy, r);

export interface StageSpec { title: string; short: string; theme: Theme; say: string; skill: string; hints: string[]; tasks: Draft[]; timer?: number; minutes?: number; difficulty?: 1 | 2 | 3; icon?: string }
export interface Spec {
  id: string; title: string; strand: string; unit: string; pages: [number, number | null]; objectives: string[]; vocab?: [string, string, string?][];
  explore: { title?: string; text: string; board: Board; say: string; theme?: Theme }; stages: StageSpec[]; /** أسئلة الاختبار مجموعة لكل مرحلة (لتُحسب مهارتها في تقرير المعلم). */ quiz: Draft[][]; quizTheme?: Theme;
}
const arD = (s: string) => s.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
export function lesson(s: Spec): Lesson {
  const ids = s.stages.map((_, i) => `s${i + 1}`), prev = (i: number) => (i ? ids[i - 1] : 'intro');
  const fix = (d: Draft, id: string, skill: string): Task => ({ ...d, id, skill: d.skill ?? skill });
  const stages: Stage[] = [
    { id: 'intro', kind: 'intro', title: 'بداية المغامرة', short: 'البداية', xp: 10, difficulty: 1, minutes: 1, unlock: {}, data: { line: 'intro', board: s.explore.board, text: s.explore.text, theme: s.explore.theme ?? s.stages[0].theme, button: 'ابدأ المغامرة', next: ids[0] } },
    ...s.stages.map((x, i): Stage => ({ id: ids[i], kind: 'activity', title: x.title, short: x.short, xp: 40 + i * 10, difficulty: x.difficulty ?? (Math.min(3, i + 1) as 1 | 2 | 3), minutes: x.minutes ?? Math.max(3, x.tasks.length), unlock: { after: prev(i), minStars: 1 }, data: { line: ids[i], theme: x.theme, hints: x.hints, timerSec: x.timer, tasks: x.tasks.map((t, k) => fix(t, `t${k + 1}`, ids[i])) } })),
    { id: 'quiz', kind: 'quiz', title: 'الاختبار النهائي', short: 'الاختبار', xp: 90, difficulty: 3, minutes: Math.max(5, s.quiz.flat().length), unlock: { after: ids[ids.length - 1], minStars: 1 }, data: { line: 'quiz', theme: s.quizTheme, passPercent: 60, certificatePercent: 60, questions: s.quiz.flatMap((g, i) => g.map((d) => ({ d, i }))).map(({ d, i }, k) => { const t = fix(d, `q${k + 1}`, ids[i]); return { type: 'task' as const, id: t.id, skill: t.skill, prompt: t.prompt, explain: t.explain ?? '', task: t }; }) } },
  ];
  return {
    id: s.id, code: arD(s.id), title: s.title, strand: s.strand, footer: `الوحدة ${s.unit}: النشاط الأساسيّ ${arD(s.id)} ${s.title}`, pages: s.pages, objectives: s.objectives, items: [], tools: [],
    concepts: (s.vocab ?? []).map(([term, text, note], i) => ({ id: `c${i + 1}`, term, text, note, say: spoken(`${term}: ${text} ${note ?? ''}`) })),
    bookPages: {
      right: [{ type: 'strand' }, { type: 'story', title: s.explore.title ?? 'لنستكشف', stage: ids[0], board: s.explore.board, text: s.explore.text }, ...(s.vocab?.length ? [{ type: 'vocab' as const, title: 'المفردات' }] : []), { type: 'stage', stage: ids[0] }],
      left: [...ids.slice(1), 'quiz'].map((x) => ({ type: 'stage' as const, stage: x })),
    },
    lines: { intro: { text: arD(s.explore.say), say: s.explore.say }, ...Object.fromEntries(s.stages.map((x, i) => [ids[i], { text: arD(x.say), say: x.say }])), quiz: { text: 'وصلت إلى الاختبار النهائي. اقرأ كل سؤال بهدوء، فلكل سؤال إجابة واحدة.', say: 'وصلت إلى الاختبار النهائي. اقرأ كل سؤال بهدوء، فلكل سؤال إجابة واحدة.' } },
    stages, skills: Object.fromEntries(s.stages.map((x, i) => [ids[i], x.skill])),
    badges: [...s.stages.map((x, i) => ({ id: ids[i], title: `نجم ${x.short}`, text: `ثلاث نجوم في «${x.title}»`, icon: x.icon ?? ['gauge', 'spark', 'swap', 'flask'][i % 4], when: { stage: ids[i], stars: 3 } })), { id: 'master', title: 'بطل الدرس', text: '٩٠٪ أو أكثر في الاختبار النهائي', icon: 'crown', when: { quiz: 90 } }],
  };
}
