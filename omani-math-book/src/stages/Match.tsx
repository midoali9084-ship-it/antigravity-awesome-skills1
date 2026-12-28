import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { create } from 'zustand';
import type { Item, StageOf, Tool } from '../engine/types';
import { ar, measure, shuffle, UNIT } from '../engine/numbers';
import { itemOf, toolOf } from '../engine/lessons';
import { useApp } from '../engine/store';
import { sfx } from '../engine/audio';
import { Plate, PopUp, shake, StarBurst, useDrag, useHover } from '../scene/bits';
import { Fitted } from '../scene/Model';
import { Instrument } from '../scene/Instrument';
import { Assistant } from '../scene/Assistant';
import { FLOOR, PaperSet, useCompact, useStageShot } from './set';
import { Btn, Hint, Lens, Pips, starsFor } from './kit';

interface S { round: number; tools: string[]; placed: Record<string, true>; tries: Record<string, number>; sel: string | null; points: number; mistakes: number; hint: string | null; timer: number | null; t0: number }
const useS = create<S>(() => ({ round: 0, tools: [], placed: {}, tries: {}, sel: null, points: 0, mistakes: 0, hint: null, timer: null, t0: 0 }));
type Data = StageOf<'match'>;
const data = () => { const { lesson, stageId } = useApp.getState(); return lesson.stages.find((s) => s.id === stageId) as Data; };
const deal = (round: number) => { const { lesson } = useApp.getState(), items = data().data.rounds[round]; let t = shuffle(items.map((i) => itemOf(lesson, i).tool)); if (t.every((x, i) => x === itemOf(lesson, items[i]).tool)) t = [...t.slice(1), t[0]]; return t; };
const start = () => useS.setState({ round: 0, tools: deal(0), placed: {}, tries: {}, sel: null, points: 0, mistakes: 0, hint: null, timer: null, t0: performance.now() });
const spots: Record<string, THREE.Object3D | null> = {}, bodies: Record<string, THREE.Object3D | null> = {};
const X = [2.13, 0.71, -0.71, -2.13];

/** محاولة مطابقة: الأداة tool مع المكوّن it. */
function attempt(tool: Tool, it: Item): boolean {
  const app = useApp.getState(), st = data(), s = useS.getState(); if (s.placed[it.id]) return false;
  const ok = it.tool === tool.id;
  app.answer({ q: `${st.id}/${it.id}`, skill: st.data.skill, label: `الأداة التي تُظهر مقدار ${it.name} (${measure(it.value, it.unit)})`, given: `الأداة ${tool.letter}`, ok });
  if (!ok) {
    sfx('wrong'); shake(bodies[tool.id]); shake(bodies[it.id]);
    const wrongKind = UNIT[tool.unit].kind !== it.kind;
    const hint = wrongKind ? (it.kind === 'mass' ? 'هذه كتلة، والكتلة نقيسها بالميزان.' : 'هذا سائل، وسعة السوائل نقيسها بالمخبار المدرّج.') : tool.unit !== it.unit ? `المكوّن مكتوب بوحدة ${UNIT[it.unit].long}، والأداة مدرّجة بوحدة ${UNIT[tool.unit].long}. حوّل إلى الوحدة نفسها ثم قارن.` : 'اقرأ التدريج مرة أخرى: كم تساوي المسافة بين كل شرطتين؟';
    useS.setState({ mistakes: s.mistakes + 1, tries: { ...s.tries, [it.id]: (s.tries[it.id] ?? 0) + 1 }, hint, sel: tool.id });
    if (wrongKind) app.say(it.kind === 'mass' ? 'useScale' : 'useBeaker'); else app.tell(hint);
    return false;
  }
  sfx('ok'); const placed = { ...s.placed, [it.id]: true as const }, points = s.points + (s.tries[it.id] ? st.data.pointsRetry : st.data.pointsFirst);
  useS.setState({ placed, points, sel: null, hint: null });
  if (s.tools.every((t) => app.lesson.items.some((i) => i.tool === t && placed[i.id]))) {
    const next = s.round + 1, run = app.run; sfx('star');
    setTimeout(() => {
      const a = useApp.getState(); if (a.run !== run || a.stageId !== st.id) return;
      if (next < st.data.rounds.length) { sfx('page'); useS.setState({ round: next, tools: deal(next), sel: null }); a.say(`praise${next}`); return; }
      const z = useS.getState(); useS.setState({ timer: null }); a.complete({ stars: starsFor(z.mistakes, 1, 4), mistakes: z.mistakes, seconds: (performance.now() - z.t0) / 1000, score: Math.round((100 * z.points) / (st.data.rounds.flat().length * st.data.pointsFirst)) });
    }, 2100);
  }
  return true;
}

export function MatchScene({ stage }: { stage: Data }) {
  const lesson = useApp((s) => s.lesson), { round, tools, placed, sel } = useS(), compact = useCompact();
  useEffect(start, []);
  useStageShot({ at: [0, 1.08, 0.1], dir: [0, 0.4, 1], w: compact ? 5.5 : 5.9, h: 3.25 }, [compact]);
  const items = stage.data.rounds[round].map((i) => itemOf(lesson, i));
  return (
    <group position-y={FLOOR}>
      <PaperSet theme="souq" />
      <PopUp delay={0.35} position={[0, 0.01, -1.1]}><mesh position-y={0.4} castShadow receiveShadow><boxGeometry args={[5.8, 0.8, 0.95]} /><meshStandardMaterial color="#c08850" roughness={0.8} /></mesh><mesh position-y={0.82} castShadow receiveShadow><boxGeometry args={[5.95, 0.05, 1.08]} /><meshStandardMaterial color="#e2b67c" roughness={0.75} /></mesh></PopUp>
      <group key={round}>
        {items.map((it, i) => <PopUp key={it.id} delay={0.6 + i * 0.1} position={[X[i], 0.86, -1.1]}><Goal it={it} done={!!placed[it.id]} /></PopUp>)}
        {tools.map((id, i) => <MatchTool key={id} tool={toolOf(lesson, id)} home={[X[i], 0.02, 1.02]} goal={items.findIndex((x) => x.tool === id && placed[x.id])} sel={sel === id} delay={0.9 + i * 0.1} liquid={lesson.items.find((x) => x.tool === id)?.liquid} />)}
        {items.map((it, i) => placed[it.id] && <StarBurst key={it.id} position={[X[i], 1.2, -0.6]} count={8} power={0.65} />)}
      </group>
      {!compact && <PopUp delay={1.2} position={[-2.75, 0.01, 0.1]}><Assistant position={[0, 0, 0]} scale={0.55} face={0.5} /></PopUp>}
    </group>
  );
}
function Goal({ it, done }: { it: Item; done: boolean }) {
  const hover = useHover(!done);
  return (
    <group name={`goal_${it.id}`} {...hover.bind} onClick={(e) => { e.stopPropagation(); const { sel } = useS.getState(); if (sel && !done) attempt(toolOf(useApp.getState().lesson, sel), it); else { sfx('pop'); useApp.getState().sayItem(it.id); } }}>
      <group ref={(o) => { bodies[it.id] = o; }}><group ref={(o) => { spots[it.id] = o; }} position-y={0.25} /><Fitted name={it.model} size={0.72} /></group>
      <Plate text={measure(it.value, it.unit)} width={1.02} height={0.3} size={0.66} position={[0, 1.0, -0.2]} rotation={[-0.15, 0, 0]} bg={done ? '#8dc63f' : '#fff'} fg={done ? '#fff' : '#0a3f73'} border={done ? '#5f9e1f' : '#ffd45c'} />
      <mesh position={[0, 0.58, -0.1]}><boxGeometry args={[1.04, 1.16, 0.5]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
  );
}
function MatchTool({ tool, home, goal, sel, delay, liquid }: { tool: Tool; home: [number, number, number]; goal: number; sel: boolean; delay: number; liquid?: string }) {
  const ref = useRef<THREE.Group>(null), hover = useHover(goal < 0), first = useRef(true);
  const drag = useDrag(ref, {
    enabled: goal < 0,
    onStart: () => { sfx('pick'); useS.setState({ sel: tool.id, hint: null }); },
    onTap: () => { sfx('tap'); useS.setState({ sel: sel ? null : tool.id, hint: null }); },
    onDrop: (_, near) => { const { lesson } = useApp.getState(), { round, placed } = useS.getState(); const best = data().data.rounds[round].filter((i) => !placed[i]).map((i) => [near(spots[i]), i] as const).sort((a, b) => a[0] - b[0])[0]; return best && best[0] < Math.min(innerWidth, innerHeight) * 0.17 ? attempt(tool, itemOf(lesson, best[1])) : false; },
  });
  useEffect(() => {
    if (first.current) { first.current = false; return; } const o = ref.current!;
    const t = gsap.timeline();
    if (goal >= 0) t.to(o.position, { x: X[goal], y: 0.02, z: -0.12, duration: 0.7, ease: 'back.out(1.2)' }).to(o.scale, { x: 0.72, y: 0.72, z: 0.72, duration: 0.7 }, 0);
    else t.to(o.scale, { x: sel ? 1.12 : 1, y: sel ? 1.12 : 1, z: sel ? 1.12 : 1, duration: 0.25 });
    return () => { t.kill(); };
  }, [goal, sel]);
  return (
    <group ref={ref} position={home} name={`tool_${tool.id}`} {...hover.bind} {...drag}>
      <PopUp delay={delay}><group ref={(o) => { bodies[tool.id] = o; }}><group scale={0.74}><Instrument tool={tool} frac={tool.reading / tool.max} liquid={liquid} /></group>
        {goal < 0 && <Plate text={tool.letter} width={0.3} height={0.3} size={0.7} position={[0.5, 0.14, 0.52]} rotation={[-0.35, 0, 0]} bg={sel ? '#c81f5a' : '#ffd45c'} fg={sel ? '#fff' : '#4a3300'} border="#fff" />}</group></PopUp>
    </group>
  );
}

export function MatchPanel({ stage }: { stage: Data }) {
  const lesson = useApp((s) => s.lesson), reward = useApp((s) => !!s.reward), { round, points, sel, hint, timer, placed, tools } = useS(), t = sel ? toolOf(lesson, sel) : null;
  useEffect(() => { if (timer === null || timer <= 0 || reward) return; const x = setTimeout(() => { useS.setState((s) => ({ timer: s.timer === null ? null : s.timer - 1 })); if (timer === 1) { sfx('wrong'); useApp.getState().tell('انتهى الوقت! يمكنك المتابعة بلا مؤقت أو إعادة المحاولة.'); } }, 1000); return () => clearTimeout(x); }, [timer, reward]);
  const left = tools.filter((id) => !lesson.items.some((i) => i.tool === id && placed[i.id])).length;
  return (
    <>
      <div className="score"><span>النقاط <b data-id="points">{ar(points)}</b></span><span>الجولة <b>{ar(round + 1)}</b> من {ar(stage.data.rounds.length)}</span>{timer !== null && <span className={timer < 20 ? 'late' : ''}>الوقت <b>{ar(Math.floor(timer / 60))}:{ar(String(timer % 60).padStart(2, '0'))}</b></span>}</div>
      <Pips n={stage.data.rounds.length} at={round} done={(i) => (i < round ? true : undefined)} />
      {t ? <><p className="step">الأداة <b className="letter">{t.letter}</b> مدرّجة بوحدة {UNIT[t.unit].long}. كم تقرأ؟</p><Lens tool={t} liquid={lesson.items.find((x) => x.tool === t.id)?.liquid} /><p className="lead">اسحب الأداة إلى المكوّن، أو المس المكوّن.</p></> : <p className="lead">{left ? 'المس أداة لتكبّر تدريجها، ثم اسحبها إلى المكوّن الذي تُظهر مقداره.' : 'اكتملت الجولة!'}</p>}
      {hint && <Hint>{hint}</Hint>}
      <div className="row"><Btn kind="soft" id="timer" onClick={() => useS.setState({ timer: timer === null ? stage.data.timerSec : null })}>{timer === null ? 'شغّل المؤقت' : 'أوقف المؤقت'}</Btn><Btn kind="soft" id="retry" onClick={() => useApp.getState().restart()}>أعد المحاولة</Btn></div>
    </>
  );
}
