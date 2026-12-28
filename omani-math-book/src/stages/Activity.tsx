import { useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import type { Color, Field, StageOf, Task } from '../engine/types';
import { ar, shuffle } from '../engine/numbers';
import { plain, spoken } from '../engine/rich';
import { colorName, evaluate, fresh, useT, type Verdict } from '../engine/tasks';
import { useApp } from '../engine/store';
import { sfx } from '../engine/audio';
import { Plate, PopUp, StarBurst } from '../scene/bits';
import { Assistant } from '../scene/Assistant';
import { BoardView } from '../boards';
import { HEX } from '../boards/base';
import { stepRef } from '../boards/charts';
import { curTask } from '../boards/flat';
import { setView, tapVessel, useView } from '../boards/objects';
import { FLOOR, PaperSet, useCompact, useStageShot } from './set';
import { Btn, Hint, Pips } from './kit';
import { Rich } from './Rich';
import { Icon } from '../ui/icons';
import { PlaceScene } from './Place';

/** يجهّز حالة مهمة جديدة. */
export function startTask(t: Task) { curTask.t = t; stepRef.v = t.input.type === 'bars' ? t.input.step : 1; setView('faces'); useT.setState(fresh(t), true); }
const long = (o: string[]) => o.some((x) => plain(x).length > 24);

/** مشهد مهمة واحدة: اللوحة + خيارات أو بطاقات مجسّمة. يُستعمل في مراحل النشاط والاختبار. */
export function TaskScene({ task }: { task: Task }) {
  const compact = useCompact(), W = compact ? 4.5 : 5.2, i = task.input, b = task.board, solved = useT((s) => s.solved && s.id === task.id), live = useT((s) => s.id === task.id);
  const place = i.type === 'place', bins = place && i.slots.some((x) => x.many), plates = i.type === 'pick' && !(b && long(i.options));
  if (!live) return null;
  return (
    <group key={task.id}>
      {b && <PopUp delay={0.25} position={[0, place ? (bins ? 1.93 : 1.9) : plates ? 1.55 : 1.42, place ? -1.0 : -0.62]}><BoardView board={b} task={task} w={place ? W * 0.92 : W} h={place ? (bins ? 1.15 : 1.55) : plates ? 1.95 : 2.2} /></PopUp>}
      {i.type === 'num' && !b && <Slates fields={i.fields} W={W} />}
      {i.type === 'open' && !b && <PopUp delay={0.3} position={[0, 1.45, -0.6]}><Plate text="نشاط في دفترك" width={W * 0.7} height={0.8} size={0.5} bg="#fff6dd" border="#e09a1a" fg="#4a3300" /></PopUp>}
      {plates && <Options task={task} W={W} board={!!b} />}
      {place && <PlaceScene task={task} input={i} W={W + 0.2} board={!!b} />}
      {solved && <StarBurst position={[0, 0.9, 0.5]} count={16} />}
    </group>
  );
}
/** مهمة كتابة بلا لوحة: بطاقة مجسّمة لكل خانة، يظهر عليها ما يكتبه الطالب، ولمسها ينقله إلى خانتها. */
function Slates({ fields, W }: { fields: Field[]; W: number }) {
  const { vals, right, solved, shown } = useT(), n = fields.length, per = n > 3 ? 2 : 1, rows = Math.ceil(n / per), h = Math.min(0.72, 2.2 / rows), w = per === 2 ? W / 2 : Math.min(W, 4.2);
  return <>{fields.map((f, k) => {
    const v = (vals[k] ?? []).map((x) => x || '؟'), text = f.kind === 'time' ? `${v[0]}:${v[1]}` : f.kind === 'frac' ? `{${v[0]}/${v[1]}}` : f.kind === 'mixed' ? `{${v[0]} ${v[1]}/${v[2]}}` : v[0] ?? '؟', r = Math.floor(k / per), good = solved || right[k], x = per === 1 || (n % 2 && k === n - 1) ? 0 : (0.5 - (k % 2)) * w, lw = f.label ? w * 0.56 : 0, vw = w - lw - 0.16, y = 1.42 + ((rows - 1) / 2 - r) * (h + 0.06), go = () => document.querySelector<HTMLInputElement>(`[data-id="f${k}-0"]`)?.focus();
    return <PopUp key={k} delay={0.25 + k * 0.07} position={[x, y, -0.65 + r * 0.06]}>
      {f.label && <Plate text={f.label.replace(/\s*=\s*؟?$/, '')} width={lw} height={h - 0.04} size={0.4} position={[(vw + 0.08) / 2, 0, 0]} />}
      <Plate name={`slate_${k}`} text={f.suffix ? `${text} ${f.suffix}` : text} width={f.label ? vw : Math.min(w, 2.6)} height={h - 0.04} size={0.5} position={[f.label ? -(lw + 0.08) / 2 : 0, 0, 0.03]} bg={good ? '#8dc63f' : shown ? '#f6c9d3' : '#ffd45c'} fg={good ? '#fff' : '#4a3300'} border={good ? '#5f9e1f' : shown ? '#c81f5a' : '#e09a1a'} onClick={go} />
    </PopUp>; })}</>;
}
const orders = new Map<string, number[]>();
const orderOf = (t: Task, run: number) => { const k = `${t.id}/${run}`; if (!orders.has(k) && t.input.type === 'pick') { const o = t.input.options, nums = o.every((x) => /^[<>=]$/.test(x)); orders.set(k, nums ? o.map((_, n) => n) : shuffle(o.map((_, n) => n))); } return orders.get(k) ?? []; };
export function togglePick(t: Task, k: number) { const s = useT.getState(); if (s.solved || s.shown || s.locked || t.input.type !== 'pick') return; sfx('tap'); const multi = Array.isArray(t.input.answer); useT.setState({ pick: multi ? (s.pick.includes(k) ? s.pick.filter((x) => x !== k) : [...s.pick, k]) : [k] }); }
function Options({ task, W, board }: { task: Task; W: number; board: boolean }) {
  const { pick, solved, shown } = useT(), run = useApp((s) => s.run), i = task.input as Extract<Task['input'], { type: 'pick' }>, n = i.options.length, list = !board && long(i.options), per = list ? 1 : board ? Math.min(n, n > 5 ? Math.ceil(n / 2) : n) : n > 9 ? 4 : n > 4 ? 3 : n > 2 ? 2 : n, rows = Math.ceil(n / per), cw = Math.min(list ? 9 : 2, W / per), rh = board ? 0.42 : Math.min(0.72, 2.3 / rows), ans = Array.isArray(i.answer) ? i.answer : [i.answer];
  return <>{orderOf(task, run).map((k, p) => { const r = Math.floor(p / per), inRow = Math.min(per, n - r * per), x = ((inRow - 1) / 2 - (p % per)) * cw, on = pick.includes(k), good = shown && ans.includes(k) || solved && on, bad = shown && on && !good; return <PopUp key={k} delay={0.35 + p * 0.05} position={board ? [x, 0.2 + (rows - 1 - r) * 0.26, 0.75 + r * 0.46] : [x, 1.25 + ((rows - 1) / 2 - r) * rh, -0.75 + r * 0.12]}><Plate name={`opt_${k}`} text={i.options[k]} width={cw - 0.1} height={rh - 0.06} rotation={[board ? -0.6 : -0.08, 0, 0]} bg={good ? '#8dc63f' : bad ? '#f6c9d3' : on ? '#ffd45c' : '#fff'} fg={good ? '#fff' : '#0a3f73'} border={good ? '#5f9e1f' : bad ? '#c81f5a' : on ? '#e09a1a' : '#005bac'} size={i.options.every((x) => x.length < 3) ? 0.85 : 0.46} onClick={() => togglePick(task, k)} /></PopUp>; })}</>;
}

// ---------- لوحة الإجابة ----------
const fixDigits = (v: string) => v.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]).replace(/[.,،]/g, '٫').replace(/-/g, '−');
function FieldBox({ f, k }: { f: Field; k: number }) {
  const v = useT((s) => s.vals[k]) ?? [], ok = useT((s) => s.right[k]), shown = useT((s) => s.shown || s.solved || s.locked);
  const cell = (j: number, label: string, cls = '') => <input className={cls} data-id={`f${k}-${j}`} inputMode="decimal" autoComplete="off" value={v[j] ?? ''} disabled={shown || ok} aria-label={`${f.label ? plain(f.label) : 'إجابتك'} ${label}`} onChange={(e) => { const s = useT.getState(), a = s.vals.map((x) => [...x]); a[k][j] = fixDigits(e.target.value).slice(0, 14); useT.setState({ vals: a }); }} />;
  return (
    <div className={`fld ${ok ? 'ok' : ''}`}>{f.label && <span><Rich text={f.label} /></span>}
      <div className="cells">{f.kind === 'time' ? <span className="time" dir="ltr">{cell(0, 'الساعة', 's')}<b>:</b>{cell(1, 'الدقيقة', 's')}</span> : f.kind === 'frac' || f.kind === 'mixed' ? <span className="mixbox" dir="ltr">{f.kind === 'mixed' && cell(0, 'العدد الصحيح', 's')}<span className="frbox">{cell(f.kind === 'mixed' ? 1 : 0, 'البسط', 's')}<i />{cell(f.kind === 'mixed' ? 2 : 1, 'المقام', 's')}</span></span> : cell(0, '')}{f.suffix && <b><Rich text={f.suffix} /></b>}{ok && <em aria-label="صحيح">✓</em>}</div></div>
  );
}
export function TaskInputs({ task, onEnter }: { task: Task; onEnter(): void }) {
  const s = useT(), run = useApp((x) => x.run), i = task.input, off = s.solved || s.shown || s.locked, mode = useView(); if (s.id !== task.id) return null;
  const tools = task.board?.type === 'solid' && <div className="units" role="group" aria-label="طريقة العرض"><span>أبرز</span>{([['faces', 'الأوجه'], ['edges', 'الأحرف'], ['verts', 'الرؤوس'], ['open', 'فكّك']] as const).map(([m, t]) => <button type="button" key={m} data-id={`view-${m}`} aria-pressed={mode === m} onClick={() => { sfx('tap'); setView(m); }}>{t}</button>)}</div>;
  const brush = (cs: Color[]) => <div className="units" role="group" aria-label="اللون"><span>اللون</span>{cs.map((c) => <button type="button" key={c} className="sw" data-id={`brush-${c}`} aria-pressed={s.brush === c} onClick={() => { sfx('tap'); useT.setState({ brush: c }); }}><i style={{ background: HEX[c] }} />{colorName(c)}</button>)}</div>;
  const wipe = (p: Partial<ReturnType<typeof useT.getState>>, id = 'wipe') => <Btn kind="ghost" id={id} disabled={off} onClick={() => useT.setState(p)}>ابدأ من جديد</Btn>;
  return <>{tools}{(() => {
    switch (i.type) {
      case 'num': return <form className={`flds ${i.fields.length > 2 ? 'many' : ''}`} onSubmit={(e) => { e.preventDefault(); onEnter(); }}>{i.fields.map((f, k) => <FieldBox key={k} f={f} k={k} />)}<button type="submit" hidden /></form>;
      case 'pick': return <div className={`opts ${long(i.options) ? '' : 'grid'}`}>{orderOf(task, run).map((k) => <button type="button" key={k} className={`btn soft ${s.pick.includes(k) ? 'on' : ''}`} data-id={`opt-${k}`} aria-pressed={s.pick.includes(k)} disabled={off} onClick={() => togglePick(task, k)}><Rich text={i.options[k]} /></button>)}</div>;
      case 'place': return <><p className="lead">{s.sel !== null ? 'المس الخانة المناسبة في المشهد.' : 'اسحب البطاقة إلى خانتها، أو المسها ثم المس الخانة.'}</p>{wipe({ put: {}, sel: null })}</>;
      case 'shade': return <>{brush(Object.keys(i.counts) as Color[])}<p className="lead">المس الأجزاء في المشهد لتلوّنها.</p>{wipe({ shade: {} })}</>;
      case 'paint': return <>{brush(['red', 'blue', 'yellow', 'green', 'orange', 'purple'])}<p className="lead">أدر المجسم والمس كل وجه لتلوّنه.</p>{wipe({ shade: {} })}</>;
      case 'points': return <><p className="lead">المس نقاط الشبكة في المشهد. {s.pts.length > 0 && <>اخترت: <b className="pts">{s.pts.map(([x, y]) => `(${ar(x).replace('-', '−')}، ${ar(y).replace('-', '−')})`).join('  ')}</b></>}</p>{wipe({ pts: [] })}</>;
      case 'dial': { const r = task.board?.type === 'lines' ? task.board.rows[0] : { min: 0, max: 180 }, go = (d: number) => useT.setState({ dial: Number(Math.min(r.max, Math.max(r.min, s.dial + d)).toFixed(4)) }); return <><p className="lead">اسحب المؤشر الأحمر، أو استعمل الزرين.</p><div className="stepper"><Btn kind="soft" id="dial-dec" disabled={off} onClick={() => go(-i.step)}>−</Btn><b data-id="dial">{ar(s.dial).replace('-', '−')} {i.suffix}</b><Btn kind="soft" id="dial-inc" disabled={off} onClick={() => go(i.step)}>+</Btn></div></>; }
      case 'bars': return <><p className="lead">اسحب رأس كل عمود، أو استعمل الزرين.</p>{task.board?.type === 'bars' && task.board.bars.map((b, k) => { const y = (task.board as Extract<Task['board'], { type: 'bars' }>).y, go = (d: number) => { const a = [...s.bars]; a[k] = Number(Math.min(y.max, Math.max(y.min, a[k] + d)).toFixed(4)); useT.setState({ bars: a }); }; return <div className="stepper" key={k}><span>{b.label}</span><Btn kind="soft" id={`bar-${k}-dec`} disabled={off} onClick={() => go(-i.step)}>−</Btn><b>{ar(s.bars[k] ?? 0)}</b><Btn kind="soft" id={`bar-${k}-inc`} disabled={off} onClick={() => go(i.step)}>+</Btn></div>; })}</>;
      case 'pour': { const caps = task.board?.type === 'pour' ? task.board.caps : []; return <><p className="lead">{s.sel !== null ? `سنصبّ من وعاء ${ar(caps[s.sel])}. اختر الوعاء الذي نصبّ فيه.` : 'المس الوعاء الذي تصبّ منه، ثم الذي تصبّ فيه.'}</p><div className="row">{caps.map((c, k) => <Btn key={k} id={`pour-${k}`} kind={s.sel === k ? 'main' : 'soft'} disabled={off} onClick={() => tapVessel(caps, k)}>{`وعاء ${ar(c)}: فيه ${ar(s.vols[k] ?? 0)}`}</Btn>)}</div><p className="lead">عدد مرات الصبّ: {ar(s.past.length)}</p><div className="row"><Btn kind="ghost" id="undo" disabled={off || !s.past.length} onClick={() => useT.setState({ vols: s.past[s.past.length - 1], past: s.past.slice(0, -1), sel: null })}>تراجع</Btn>{task.board?.type === 'pour' && wipe({ vols: [...task.board.start], past: [], sel: null })}</div></>; }
      case 'open': return <p className="lead">هذا نشاط مفتوح من الكتاب، تختلف إجابته من طالب إلى آخر. أنجزه في دفترك ثم ناقشه مع معلمك.</p>;
    }
  })()}</>;
}

interface A { i: number; tries: number; mistakes: number; hint: string | null; done: (boolean | undefined)[]; t0: number; left: number | null }
export const useA = create<A>(() => ({ i: 0, tries: 0, mistakes: 0, hint: null, done: [], t0: 0, left: null }));
type St = StageOf<'activity'>;

export function ActivityScene({ stage }: { stage: St }) {
  const i = useA((s) => s.i), compact = useCompact(), t = stage.data.tasks[i];
  useStageShot({ at: [0, compact ? 1.7 : 1.28, 0.1], dir: [0, 0.3, 1], w: compact ? 4.7 : 5.7, h: 2.95 }, [compact]);
  return <group position-y={FLOOR}><PaperSet theme={stage.data.theme} plain />{t && <TaskScene key={t.id} task={t} />}<PopUp delay={0.8} position={[compact ? -2.1 : -2.72, 0.01, compact ? 1.75 : 1.35]}><Assistant position={[0, 0, 0]} scale={compact ? 0.42 : 0.5} face={0.4} /></PopUp></group>;
}
export function ActivityPanel({ stage }: { stage: St }) {
  const d = stage.data, a = useA(), app = useApp.getState(), t = d.tasks[a.i], solved = useT((s) => s.solved), skipped = a.done[a.i] === false, wait = useRef(false);
  const total = d.tasks.length, auto = useMemo(() => d.tasks.filter((x) => x.input.type !== 'open').length, [d]);
  useEffect(() => { useA.setState({ i: 0, tries: 0, mistakes: 0, hint: null, done: [], t0: performance.now(), left: null }); startTask(d.tasks[0]); }, []); // eslint-disable-line
  if (!t) return null;
  const say = () => app.tell(plain(t.prompt), spoken(t.prompt));
  const next = () => {
    if (a.i + 1 < total) { app.hush(); useA.setState({ i: a.i + 1, tries: 0, hint: null }); startTask(d.tasks[a.i + 1]); return; }
    const m = a.mistakes, skip = a.done.filter((x) => x === false).length, stars = m <= Math.max(1, auto * 0.25) && !skip ? 3 : m <= auto * 0.9 && skip <= auto / 3 ? 2 : 1;
    app.complete({ stars, mistakes: Math.round(m), seconds: (performance.now() - a.t0) / 1000, score: Math.max(30, Math.round((100 * (auto - skip)) / auto - (m * 40) / auto)) });
  };
  const mark = (v: boolean) => { const done = [...a.done]; done[a.i] = v; return done; };
  const tip = () => { const h = t.hints?.length ? t.hints : d.hints; return h[Math.min(a.tries, h.length - 1)]; };
  const check = () => {
    const s = useT.getState(); if (s.solved || s.shown || wait.current) return; const v: Verdict = evaluate(t, s);
    if (!v.ready) { sfx('wrong'); useA.setState({ hint: v.why ?? 'أكمل إجابتك أولاً' }); return; }
    if (t.input.type === 'open') { useT.setState({ solved: true }); sfx('ok'); useA.setState({ done: mark(true), hint: null }); return; }
    app.answer({ q: `${stage.id}/${t.id}`, skill: t.skill, label: plain(t.prompt), given: v.given, ok: v.ok });
    if (v.ok) { sfx('ok'); useT.setState({ solved: true, right: v.right ?? [] }); useA.setState({ done: mark(true), hint: null }); app.say(`praise${(a.i % 3) + 1}`); return; }
    sfx('wrong'); const h = tip(); useA.setState({ mistakes: a.mistakes + 1, tries: a.tries + 1, hint: h }); app.tell(plain(h), spoken(h));
    // تبقى الإجابات الصحيحة في أماكنها، ويعود الخطأ إلى الرف ليُجرَّب من جديد
    if (t.input.type === 'num') useT.setState({ right: v.right ?? [] });
    if (t.input.type === 'place' && v.right) { const i = t.input, put = Object.fromEntries(Object.entries(s.put).filter(([c, k]) => (i.slots[k].many ? i.slots[k].accept.includes(i.cards[+c]) : v.right![k]))); wait.current = true; setTimeout(() => { wait.current = false; if (useT.getState().id === t.id) useT.setState({ put, sel: null }); }, 450); }
  };
  const help = () => { const h = tip(); useA.setState({ hint: h, tries: a.tries + 1, mistakes: a.mistakes + 0.5 }); app.tell(plain(h), spoken(h)); };
  const skip = () => { useA.setState({ done: mark(false), hint: null }); useT.setState({ locked: true }); app.hush(); };
  return (
    <>
      <Pips n={total} at={a.i} done={(k) => a.done[k]} />
      {d.timerSec && <Timer sec={d.timerSec} />}
      <div className="ask"><p className="question"><Rich text={t.prompt} /></p><button type="button" className="say" data-id="say" aria-label="اسمع السؤال" onClick={say}><Icon n="sound" /></button></div>
      <TaskInputs task={t} onEnter={check} />
      {solved ? <>{t.input.type !== 'open' && <p className="win"><Rich text={t.explain ? `إجابة صحيحة. ${t.explain}` : 'إجابة صحيحة!'} /></p>}<Btn id="next" onClick={next}>{a.i + 1 < total ? 'المهمة التالية' : 'أنهِ المرحلة'}</Btn></>
        : skipped ? <><p className="lead">تجاوزت هذه المهمة. يمكنك العودة إليها بإعادة المرحلة.</p><Btn id="next" onClick={next}>{a.i + 1 < total ? 'المهمة التالية' : 'أنهِ المرحلة'}</Btn></>
        : <><Btn id="check" onClick={check}>{t.input.type === 'open' ? t.input.button ?? 'أنجزتها في دفتري' : 'تحقّق'}</Btn>{a.hint && <Hint><Rich text={a.hint} /></Hint>}{t.input.type !== 'open' && <div className="row"><Btn kind="ghost" id="hint" onClick={help}>أحتاج إلى تلميح</Btn>{a.tries >= 3 && <Btn kind="ghost" id="skip" onClick={skip}>تجاوز المهمة</Btn>}</div>}</>}
    </>
  );
}
/** مؤقت اختياري للتحدي؛ انتهاؤه لا يوقف اللعب. */
function Timer({ sec }: { sec: number }) {
  const [left, set] = useState<number | null>(null);
  useEffect(() => { if (left === null || left <= 0) return; const t = setTimeout(() => { if (left === 1) sfx('wrong'); set(left - 1); }, 1000); return () => clearTimeout(t); }, [left]);
  return <div className="score"><button type="button" className="btn ghost" data-id="timer" aria-pressed={left !== null} onClick={() => { sfx('tap'); set(left === null ? sec : null); }}>{left === null ? 'العب مع مؤقت' : 'أوقف المؤقت'}</button>{left !== null && <span className={left ? '' : 'late'}>{left ? <>الوقت <b>{ar(left)}</b> ث</> : 'انتهى الوقت، أكمل بلا مؤقت'}</span>}</div>;
}
