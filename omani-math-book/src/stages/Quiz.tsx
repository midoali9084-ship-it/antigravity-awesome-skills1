import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { create } from 'zustand';
import type { Item, Lesson, Question, StageOf } from '../engine/types';
import { ar, KIND, measure, same, shuffle, UNIT } from '../engine/numbers';
import { itemOf, toolOf } from '../engine/lessons';
import { useApp, useProgress } from '../engine/store';
import { sfx } from '../engine/audio';
import { Plate, PopUp, Spinner, StarBurst, useDrag, useHover } from '../scene/bits';
import { Fitted } from '../scene/Model';
import { Instrument } from '../scene/Instrument';
import { Assistant } from '../scene/Assistant';
import { FLOOR, PaperSet, Pedestal, useCompact, useStageShot } from './set';
import { answerOf, evaluate, useT } from '../engine/tasks';
import { startTask, TaskInputs, TaskScene } from './Activity';
import { Rich } from './Rich';
import { plain } from '../engine/rich';
import { Btn, Hint, Lens, NumberForm, Pips } from './kit';

interface Done { ok: boolean; given: string }
interface S { i: number; log: Done[]; order: number[]; chips: string[]; put: Record<string, string>; sel: string | null; t0: number }
const useS = create<S>(() => ({ i: 0, log: [], order: [], chips: [], put: {}, sel: null, t0: 0 }));
type Data = StageOf<'quiz'>;
type Sort = Extract<Question, { type: 'classify' | 'imageMatch' }>;
const setup = (q: Question): Partial<S> => ({ order: q.type === 'mcq' ? shuffle(q.options.map((_, i) => i)) : q.type === 'tool' ? shuffle(q.tools.map((_, i) => i)) : [], chips: q.type === 'classify' || q.type === 'imageMatch' ? shuffle(q.items) : [], put: {}, sel: null });
const begin = (q: Question) => { if (q.type === 'task') startTask(q.task); };
const cur = () => { const { lesson, stageId } = useApp.getState(), st = lesson.stages.find((s) => s.id === stageId) as Data; return { lesson, st, q: st.data.questions[useS.getState().i] }; };

/** تُقبل إجابة واحدة لكل سؤال، ثم يظهر التصحيح والشرح فورًا. */
function submit(ok: boolean, given: string) {
  const { st, q } = cur(), s = useS.getState(), app = useApp.getState(); if (s.log[s.i]) return;
  app.answer({ q: `${st.id}/${q.id}`, skill: q.skill, label: plain(q.prompt), given, ok }); sfx(ok ? 'ok' : 'wrong');
  useS.setState({ log: [...s.log, { ok, given }], sel: null }); if (ok) app.say(`praise${(s.i % 3) + 1}`); else app.tell(`ليست الإجابة الصحيحة. ${plain(q.explain)}`);
}
const choose = (q: Question, k: number) => { if (q.type === 'mcq') submit(k === q.answer, q.options[k]); if (q.type === 'tool') { const { lesson } = cur(); submit(itemOf(lesson, q.item).tool === q.tools[k], `الأداة ${toolOf(lesson, q.tools[k]).letter}`); } };
/** الهدف الصحيح لكل بطاقة في أسئلة السحب. */
const goalOf = (q: Sort, it: Item) => (q.type === 'classify' ? it.kind : it.id);
const goalsOf = (q: Sort) => (q.type === 'classify' ? ['mass', 'capacity'] : q.items);
const put = (chip: string, goal: string) => { const { q } = cur(), s = useS.getState(); if (s.log[s.i]) return false; const p = { ...s.put }; if (q.type === 'imageMatch') for (const k of Object.keys(p)) if (p[k] === goal) delete p[k]; p[chip] = goal; sfx('place'); useS.setState({ put: p, sel: null }); return true; };
const goalName = (l: Lesson, q: Sort, g: string) => (q.type === 'classify' ? (g === 'mass' ? 'الميزان' : 'المخبار المدرّج') : itemOf(l, g).name);
const checkSort = (q: Sort) => { const { lesson } = cur(), p = useS.getState().put; submit(q.items.every((i) => p[i] === goalOf(q, itemOf(lesson, i))), q.items.map((i) => `${q.type === 'classify' ? itemOf(lesson, i).name : measure(itemOf(lesson, i).value, itemOf(lesson, i).unit)} ← ${goalName(lesson, q, p[i])}`).join('، ')); };

export function QuizScene({ stage }: { stage: Data }) {
  const { i, log } = useS(), compact = useCompact(), q = stage.data.questions[i];
  useEffect(() => { useS.setState({ i: 0, log: [], t0: performance.now(), ...setup(stage.data.questions[0]) }); begin(stage.data.questions[0]); }, []); // eslint-disable-line
  const task = q?.type === 'task', near = q?.type === 'reading' || q?.type === 'problem';
  useStageShot(task ? { at: [0, compact ? 1.7 : 1.28, 0.1], dir: [0, 0.3, 1], w: compact ? 4.7 : 5.7, h: 2.95 } : near ? { at: [0, 1.15, 0], dir: [0, 0.3, 1], w: compact ? 3 : 3.6, h: 2.5 } : { at: [0, 1.1, 0.1], dir: [0, 0.42, 1], w: compact ? 4.8 : 5.7, h: 3.15 }, [near, task, compact]);
  if (!q) return null; const d = log[i];
  return (
    <group position-y={FLOOR}>
      <PaperSet theme={stage.data.theme ?? 'podium'} plain={task} />
      <group key={q.id}>
        {q.type === 'task' && <TaskScene task={q.task} />}
        {q.type === 'mcq' && <Choices q={q} done={!!d} />}
        {q.type === 'reading' && <Reading id={q.tool} />}
        {q.type === 'tool' && <Tools q={q} done={!!d} />}
        {q.type === 'problem' && <PopUp delay={0.3} position={[0, 0.02, 0]}><Pedestal r={0.95} h={0.16} /><group position-y={0.16}><Spinner name="quiz_model" auto={0.35}><Fitted name={q.model} size={1.55} /></Spinner></group></PopUp>}
        {(q.type === 'classify' || q.type === 'imageMatch') && <SortBoard q={q} done={!!d} />}
        {d?.ok && !task && <StarBurst position={[0, 0.8, 0.4]} count={16} />}
      </group>
      <PopUp delay={0.9} position={[near ? -1.35 : task ? (compact ? -2.1 : -2.72) : -2.4, 0.01, near ? 0.45 : task && compact ? 1.75 : 1.3]}><Assistant position={[0, 0, 0]} scale={near || task ? (compact && task ? 0.42 : 0.5) : 0.58} face={0.4} /></PopUp>
    </group>
  );
}
function Reading({ id }: { id: string }) { const t = toolOf(useApp((s) => s.lesson), id), liquid = useApp((s) => s.lesson.items.find((x) => x.tool === id)?.liquid); return <PopUp delay={0.3} position={[0, 0.02, -0.1]}><Pedestal r={1.05} h={0.14} /><group position-y={0.14} scale={1.25} name="reading_tool" onClick={(e) => { e.stopPropagation(); sfx('tap'); useApp.getState().tell('ابدأ بمعرفة قيمة المسافة بين كل شرطتين، ثم عُدّ الشرطات.'); }}><Instrument tool={t} frac={t.reading / t.max} liquid={liquid} /></group></PopUp>; }
function Choices({ q, done }: { q: Extract<Question, { type: 'mcq' }>; done: boolean }) {
  const { order, log, i } = useS();
  return <>{order.map((k, n) => { const right = done && k === q.answer, bad = done && !right && log[i]?.given === q.options[k]; return <PopUp key={k} delay={0.3 + n * 0.12} position={[0, 2.12 - n * 0.68, -0.75 + n * 0.45]}><Plate name={`choice_${n}`} text={q.options[k]} width={3.5} height={0.56} rotation={[-0.12, 0, 0]} bg={right ? '#8dc63f' : bad ? '#f6c9d3' : '#fff'} fg={right ? '#fff' : '#0a3f73'} border={right ? '#5f9e1f' : bad ? '#c81f5a' : '#ffd45c'} size={0.42} onClick={done ? undefined : () => choose(q, k)} /></PopUp>; })}</>;
}
function Tools({ q, done }: { q: Extract<Question, { type: 'tool' }>; done: boolean }) {
  const lesson = useApp((s) => s.lesson), { order, log, i, sel } = useS(), it = itemOf(lesson, q.item);
  return (
    <><PopUp delay={0.25} position={[0, 0.02, -0.95]}><Pedestal r={0.5} h={0.95} /><group position-y={0.95}><Spinner auto={0.4}><Fitted name={it.model} size={0.95} /></Spinner></group></PopUp>
      {order.map((k, n) => { const t = toolOf(lesson, q.tools[k]), right = done && it.tool === t.id, bad = done && !right && log[i]?.given === `الأداة ${t.letter}`; return <PopUp key={t.id} delay={0.4 + n * 0.12} position={[1.75 - n * 1.75, 0.02, 0.6]}><Pick name={`pick_${t.id}`} on={!done} go={() => { sfx('tap'); useS.setState({ sel: t.id }); }}><group scale={sel === t.id ? 0.92 : 0.84}><Instrument tool={t} frac={t.reading / t.max} liquid={it.liquid} /></group></Pick><Plate text={t.letter} width={0.36} height={0.36} size={0.7} position={[0.62, 0.17, 0.55]} bg={right ? '#8dc63f' : bad || sel === t.id ? '#c81f5a' : '#ffd45c'} fg={right || bad || sel === t.id ? '#fff' : '#4a3300'} border="#fff" /></PopUp>; })}</>
  );
}
function Pick({ name, on, go, children }: { name: string; on: boolean; go(): void; children: React.ReactNode }) { const h = useHover(on); return <group name={name} {...h.bind} onClick={(e) => { e.stopPropagation(); if (on) go(); }}>{children}</group>; }

const spots: Record<string, THREE.Object3D | null> = {};
function SortBoard({ q, done }: { q: Sort; done: boolean }) {
  const lesson = useApp((s) => s.lesson), { chips, put: p } = useS(), goals = goalsOf(q), gx = (n: number) => (goals.length === 2 ? [1.25, -1.25][n] : [1.75, 0, -1.75][n]);
  const place = (c: string): [number, number, number] | null => { const g = p[c]; if (!g) return null; const n = goals.indexOf(g); if (q.type === 'imageMatch') return [gx(n), 0.3, 0.22]; const row = chips.filter((x) => p[x] === g).indexOf(c); return [gx(n) + 0.36 - row * 0.62 + (chips.filter((x) => p[x] === g).length > 2 ? 0.25 : 0), 0.02, 0.28]; };
  return (
    <>{goals.map((g, n) => <PopUp key={g} delay={0.3 + n * 0.12} position={[gx(n), 0.02, -0.7]}><Pick name={`sort_${g}`} on={!done} go={() => { const { sel } = useS.getState(); if (sel) put(sel, g); else if (q.type === 'imageMatch') useApp.getState().sayItem(g); }}><group ref={(o) => { spots[g] = o; }} position-y={0.55} />{q.type === 'classify' ? <Instrument tool={lesson.tools.find((t) => (t.type === 'scale') === (g === 'mass'))!} frac={0} /> : <><Pedestal r={0.66} h={0.2} /><group position-y={0.2}><Fitted name={itemOf(lesson, g).model} size={1.15} /></group></>}</Pick></PopUp>)}
      {chips.map((c, n) => <Chip key={c} id={c} q={q} home={[(n - (chips.length - 1) / 2) * -1.2, 0.02, 1.3]} at={place(c)} delay={0.6 + n * 0.1} done={done} />)}</>
  );
}
function Chip({ id, q, home, at, delay, done }: { id: string; q: Sort; home: [number, number, number]; at: [number, number, number] | null; delay: number; done: boolean }) {
  const ref = useRef<THREE.Group>(null), it = itemOf(useApp((s) => s.lesson), id), sel = useS((s) => s.sel === id), hover = useHover(!done), right = useS((s) => s.put[id]) === goalOf(q, it);
  const drag = useDrag(ref, {
    enabled: !done, onStart: () => sfx('pick'), onTap: () => { sfx('tap'); useS.setState({ sel: sel ? null : id }); if (q.type === 'classify') useApp.getState().sayItem(id); },
    onDrop: (_, near) => { const b = goalsOf(q).map((g) => [near(spots[g]), g] as const).sort((x, y) => x[0] - y[0])[0]; if (b[0] < Math.min(innerWidth, innerHeight) * 0.24) return put(id, b[1]); if (at) { const p = { ...useS.getState().put }; delete p[id]; useS.setState({ put: p }); return true; } return false; },
  });
  const to = at ?? home, key = to.join();
  useEffect(() => { const t = gsap.to(ref.current!.position, { x: to[0], y: to[1], z: to[2], duration: 0.5, ease: 'back.out(1.3)' }); return () => { t.kill(); }; }, [key]); // eslint-disable-line
  useEffect(() => { const s = sel ? 1.2 : 1; gsap.to(ref.current!.scale, { x: s, y: s, z: s, duration: 0.2 }); }, [sel]);
  return <group ref={ref} position={home} name={`chip_${id}`} {...hover.bind} {...drag}><PopUp delay={delay}>{q.type === 'classify' ? <><Fitted name={it.model} size={0.62} /><mesh position-y={0.25}><sphereGeometry args={[0.33, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></> : <Plate position={[0, 0.2, 0]} rotation={[-0.35, 0, 0]} text={measure(it.value, it.unit)} width={1.05} height={0.38} size={0.66} bg={done ? (right ? '#8dc63f' : '#f6c9d3') : sel ? '#ffd45c' : '#fff'} fg={done && right ? '#fff' : '#0a3f73'} border={done ? (right ? '#5f9e1f' : '#c81f5a') : '#005bac'} />}</PopUp></group>;
}

const TYPE: Record<Question['type'], string> = { mcq: 'اختيار من متعدد', classify: 'سحب وإفلات', imageMatch: 'مطابقة الصور', reading: 'قراءة التدريج', tool: 'اختيار الأداة', problem: 'مسألة حسابية', task: '' };
const KIND_OF: Record<string, string> = { num: 'مسألة حسابية', pick: 'اختيار', place: 'سحب وإفلات', shade: 'تلوين', paint: 'تلوين مجسّم', points: 'تحديد نقاط', dial: 'تحديد على التدريج', bars: 'بناء رسم بياني', pour: 'لغز الصبّ', open: 'نشاط مفتوح' };
export function QuizPanel({ stage }: { stage: Data }) {
  const { i, log, order, put: p, sel, chips, t0 } = useS(), lesson = useApp((s) => s.lesson), tries = useProgress()?.quizTries ?? 0, q = stage.data.questions[i], d = log[i], total = stage.data.questions.length, right = log.filter((x) => x.ok).length;
  const right_ = useMemo(() => (q ? answerText(lesson, q) : ''), [lesson, q]);
  const [need, setNeed] = useState(''), checkTask = () => { if (q?.type !== 'task') return; const s = useT.getState(), v = evaluate(q.task, s); if (!v.ready) { sfx('wrong'); return setNeed(v.why ?? ''); } setNeed(''); useT.setState({ solved: v.ok, shown: !v.ok, right: v.right ?? [] }); submit(v.ok, v.given); }; if (!q) return null;
  const next = () => {
    if (i + 1 < total) { useS.setState({ i: i + 1, ...setup(stage.data.questions[i + 1]) }); begin(stage.data.questions[i + 1]); useApp.getState().hush(); return; }
    const score = Math.round((100 * right) / total); useApp.getState().complete({ score, stars: score >= 90 ? 3 : score >= 75 ? 2 : score >= stage.data.passPercent ? 1 : 0, mistakes: total - right, seconds: (performance.now() - t0) / 1000 });
  };
  return (
    <>
      <div className="score"><span>السؤال <b>{ar(i + 1)}</b> من {ar(total)}</span><span>الصحيح <b data-id="right">{ar(right)}</b></span><span>المحاولة <b>{ar(tries + 1)}</b></span></div>
      <Pips n={total} at={i} done={(k) => log[k]?.ok} /><p className="tag">{q.type === 'task' ? KIND_OF[q.task.input.type] : TYPE[q.type]}</p><p className="question"><Rich text={q.prompt} /></p>
      {q.type === 'task' && !d && <><TaskInputs task={q.task} onEnter={checkTask} /><Btn id="check" onClick={checkTask}>تحقّق</Btn>{need && <Hint>{need}</Hint>}</>}
      {!d && q.type === 'mcq' && <div className="opts">{order.map((k) => <Btn key={k} kind="soft" id={`opt-${k}`} onClick={() => choose(q, k)}>{q.options[k]}</Btn>)}</div>}
      {!d && q.type === 'reading' && <><Lens tool={toolOf(lesson, q.tool)} liquid={lesson.items.find((x) => x.tool === q.tool)?.liquid} /><NumberForm suffix={UNIT[toolOf(lesson, q.tool).unit].short} resetKey={q.id} onSubmit={(n, raw) => submit(same(n, toolOf(lesson, q.tool).reading), `${raw} ${UNIT[toolOf(lesson, q.tool).unit].short}`)} /></>}
      {!d && q.type === 'problem' && <NumberForm suffix={q.suffix} resetKey={q.id} onSubmit={(n, raw) => submit(same(n, q.answer), `${raw} ${q.suffix}`)} />}
      {!d && q.type === 'tool' && <>{sel ? <Lens tool={toolOf(lesson, sel)} liquid={itemOf(lesson, q.item).liquid} /> : <p className="lead">المس أداة لتكبّر تدريجها.</p>}<div className="row">{order.map((k) => <Btn key={k} kind={sel === q.tools[k] ? 'main' : 'soft'} id={`tool-${q.tools[k]}`} onClick={() => useS.setState({ sel: q.tools[k] })}>{toolOf(lesson, q.tools[k]).letter}</Btn>)}</div><Btn id="submit-tool" disabled={!sel} onClick={() => choose(q, q.tools.indexOf(sel!))}>أختار هذه الأداة</Btn></>}
      {!d && (q.type === 'classify' || q.type === 'imageMatch') && <><p className="lead">{sel ? 'المس المكان المناسب في المشهد.' : 'اسحب، أو المس البطاقة ثم المس مكانها.'}</p><Btn id="submit-sort" disabled={chips.some((c) => !p[c])} onClick={() => checkSort(q)}>تحقّق</Btn></>}
      {d && <div className={`verdict ${d.ok ? 'ok' : 'no'}`} role="status"><b>{d.ok ? 'إجابة صحيحة' : 'إجابة غير صحيحة'}</b>{!d.ok && <p>إجابتك: {d.given}</p>}{!d.ok && right_ && <p>الصحيح: <Rich text={right_} /></p>}<Hint><Rich text={q.explain} /></Hint><Btn id="next" onClick={next}>{i + 1 < total ? 'السؤال التالي' : 'اعرض نتيجتي'}</Btn></div>}
    </>
  );
}
function answerText(l: Lesson, q: Question): string {
  switch (q.type) {
    case 'task': return answerOf(q.task);
    case 'mcq': return q.options[q.answer];
    case 'reading': { const t = toolOf(l, q.tool); return measure(t.reading, t.unit); }
    case 'tool': return `الأداة ${toolOf(l, itemOf(l, q.item).tool).letter}`;
    case 'problem': return `${ar(q.answer)} ${q.suffix}`;
    case 'classify': return q.items.map((i) => `${itemOf(l, i).name}: ${itemOf(l, i).kind === 'mass' ? 'الميزان' : 'المخبار المدرّج'} (${KIND[itemOf(l, i).kind]})`).join('، ');
    case 'imageMatch': return q.items.map((i) => `${itemOf(l, i).name}: ${measure(itemOf(l, i).value, itemOf(l, i).unit)}`).join('، ');
  }
}
