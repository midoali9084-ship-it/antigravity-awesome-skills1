import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { create } from 'zustand';
import type { Item, Quantity, StageOf } from '../engine/types';
import { ar, convert, count, KIND, measure, UNIT } from '../engine/numbers';
import { itemOf, toolOf } from '../engine/lessons';
import { useApp } from '../engine/store';
import { sfx } from '../engine/audio';
import { Plate, PopUp, shake, Spinner, StarBurst, useDrag, useHover } from '../scene/bits';
import { Fitted } from '../scene/Model';
import { Instrument } from '../scene/Instrument';
import { Assistant } from '../scene/Assistant';
import { FLOOR, PaperSet, useCompact, useStageShot } from './set';
import { Btn, Hint, Lens } from './kit';

interface S { measured: Record<string, true>; on: Record<Quantity, string | null>; look: string | null; last: string | null; hint: string | null; busy: string | null; mistakes: number; t0: number }
const fresh = (): S => ({ measured: {}, on: { mass: null, capacity: null }, look: null, last: null, hint: null, busy: null, mistakes: 0, t0: performance.now() });
const useS = create<S>(fresh);
const SPOT: Record<Quantity, [number, number, number]> = { mass: [1.35, 0, -0.75], capacity: [-1.35, 0, -0.75] }, K = 0.95;
const targets: Record<Quantity, THREE.Object3D | null> = { mass: null, capacity: null }, bodies: Record<string, THREE.Object3D | null> = {};

/** يضع المكوّن على الأداة. يعيد false إن كانت الأداة غير مناسبة. */
function measureOn(it: Item, on: Quantity): boolean {
  const app = useApp.getState(), s = useS.getState(); if (s.busy) return false;
  const stage = app.lesson.stages.find((x) => x.id === app.stageId) as StageOf<'lab'>, ok = it.kind === on;
  app.answer({ q: `${stage.id}/${it.id}`, skill: stage.data.skill, label: `بأي أداة نقيس: ${it.name} (${measure(it.value, it.unit)})؟`, given: on === 'mass' ? 'الميزان' : 'المخبار المدرّج', ok });
  if (!ok) { sfx('wrong'); shake(bodies[it.id]); useS.setState({ mistakes: s.mistakes + 1, hint: app.lesson && (it.kind === 'mass' ? 'هذه كتلة، والكتلة نقيسها بالميزان.' : 'هذا سائل، وسعة السوائل نقيسها بالمخبار المدرّج.') }); app.say(it.kind === 'mass' ? 'useScale' : 'useBeaker'); return false; }
  useS.setState({ on: { ...s.on, [on]: it.id }, look: null, last: it.id, hint: null, busy: it.id });
  sfx(on === 'mass' ? 'place' : 'pour');
  setTimeout(() => { sfx('star'); useS.setState((x) => ({ busy: null, measured: { ...x.measured, [it.id]: true } })); }, on === 'mass' ? 900 : 1900);
  return true;
}

export function LabScene(_: { stage: StageOf<'lab'> }) {
  const lesson = useApp((s) => s.lesson), { on, look, measured, last } = useS(), compact = useCompact();
  useEffect(() => { useS.setState(fresh()); }, []);
  useStageShot(look ? { at: [0, 1.45, 1.1], dir: [0, 0.3, 1], w: 1.9, h: 1.7, time: 0.8 } : { at: [0, 0.98, 0.1], dir: [0, 0.6, 1], w: compact ? 5.05 : 5.7, h: 3.5 }, [!!look, compact]);
  const lit = (k: Quantity) => { const id = on[k]; if (!id) return { tool: lesson.tools.find((t) => (t.type === 'scale') === (k === 'mass'))!, frac: 0, liquid: undefined }; const i = itemOf(lesson, id), t = toolOf(lesson, i.tool); return { tool: t, frac: t.reading / t.max, liquid: i.liquid }; };
  return (
    <group position-y={FLOOR}>
      <PaperSet theme="lab" />
      {(['mass', 'capacity'] as const).map((k, i) => <PopUp key={k} delay={0.4 + i * 0.15} position={SPOT[k]}>
        <Target kind={k}><group scale={K}><Instrument {...lit(k)} /></group></Target>
        <Plate text={k === 'mass' ? 'الميزان' : 'المخبار المدرّج'} width={k === 'mass' ? 0.8 : 1.15} height={0.26} position={[k === 'mass' ? 1.0 : -0.98, 0.28, 0.45]} rotation={[-0.3, 0, 0]} border={k === 'mass' ? '#c81f5a' : '#005bac'} />
      </PopUp>)}
      {lesson.items.map((it, i) => <LabItem key={it.id} it={it} home={[(i < 6 ? 2.31 : 1.89) - (i % 6) * 0.84, 0.02, i < 6 ? 0.62 : 1.45]} delay={0.6 + i * 0.05} state={look === it.id ? 'look' : on[it.kind] === it.id ? it.kind : 'home'} done={!!measured[it.id]} />)}
      {last && measured[last] && <StarBurst key={`${last}${Object.keys(measured).length}`} position={[SPOT[itemOf(lesson, last).kind][0], 1.6, -0.6]} count={8} power={0.7} />}
      <PopUp delay={1} position={[0, 0.01, -0.95]}><Assistant position={[0, 0, 0]} scale={0.62} /></PopUp>
    </group>
  );
}
function Target({ kind, children }: { kind: Quantity; children: React.ReactNode }) {
  const hover = useHover(true);
  return <group {...hover.bind} name={`lab_${kind}`} onClick={(e) => { e.stopPropagation(); const { look } = useS.getState(); if (look) measureOn(itemOf(useApp.getState().lesson, look), kind); else { sfx('tap'); useApp.getState().tell(kind === 'mass' ? 'الميزان أداة قياس الكتلة، بوحدة الغرام أو الكيلوغرام.' : 'المخبار المدرّج أداة قياس السعة، بوحدة المليلتر أو اللتر.'); } }}><group ref={(o) => { targets[kind] = o; }} position-y={0.8} />{children}</group>;
}
function LabItem({ it, home, state, delay, done }: { it: Item; home: [number, number, number]; state: 'home' | 'look' | Quantity; delay: number; done: boolean }) {
  const ref = useRef<THREE.Group>(null), tilt = useRef<THREE.Group>(null), first = useRef(true), hover = useHover(state !== 'look'), busy = useS((s) => s.busy);
  const size = 0.66;
  const drag = useDrag(ref, {
    enabled: state !== 'look' && !busy,
    onStart: () => { sfx('pick'); gsap.to(ref.current!.scale, { x: 1.25, y: 1.25, z: 1.25, duration: 0.2 }); },
    onTap: () => { sfx('pop'); useS.setState({ look: it.id, hint: null }); useApp.getState().sayItem(it.id); },
    onDrop: (_, near) => { const d = (['mass', 'capacity'] as const).map((k) => [near(targets[k]), k] as const).sort((a, b) => a[0] - b[0])[0]; gsap.to(ref.current!.scale, { x: 1, y: 1, z: 1, duration: 0.3 }); const limit = Math.min(innerWidth, innerHeight) * 0.2; return d[0] < limit ? measureOn(it, d[1]) : false; },
  });
  useEffect(() => {
    const p = ref.current!; if (first.current && state === 'home') { first.current = false; return; } first.current = false;
    const t = gsap.timeline(), to = (x: number, y: number, z: number, s = 1, dur = 0.6) => { t.to(p.position, { x, y, z, duration: dur, ease: 'power2.inOut' }, 0).to(p.scale, { x: s, y: s, z: s, duration: dur }, 0); };
    if (state === 'home') { to(...home); t.to(tilt.current!.rotation, { z: 0, duration: 0.3 }, 0); }
    if (state === 'look') to(0, 0.72, 1.1, 1.55);
    if (state === 'mass') to(SPOT.mass[0], 1.6 * K + 0.01, SPOT.mass[2], 1.25, 0.7);
    if (state === 'capacity') { to(SPOT.capacity[0] + 0.62, 1.62, SPOT.capacity[2], 1.15, 0.5); t.to(tilt.current!.rotation, { z: 1.25, duration: 0.5, ease: 'power2.inOut' }).to(tilt.current!.rotation, { z: 0, duration: 0.4 }, '+=.8').to(p.position, { x: home[0], y: home[1], z: home[2], duration: 0.6, ease: 'power2.inOut' }).to(p.scale, { x: 1, y: 1, z: 1, duration: 0.4 }, '<'); }
    return () => { t.kill(); };
  }, [state]); // eslint-disable-line
  const body = <Fitted name={it.model} size={size} />;
  return (
    <group ref={ref} position={home} name={`item_${it.id}`} {...hover.bind} {...(state === 'look' ? {} : drag)}>
      <PopUp delay={delay}><group ref={(o) => { bodies[it.id] = o; }}><group ref={tilt}>{state === 'look' ? <Spinner name="look_item" auto={0.5}><mesh visible={false}><sphereGeometry args={[0.45]} /></mesh>{body}</Spinner> : <>{body}<mesh position-y={0.25}><sphereGeometry args={[0.36, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></>}</group></group></PopUp>
      {done && state === 'home' && <Tick />}
    </group>
  );
}
export const Tick = ({ position = [0.26, 0.05, 0.3] as [number, number, number] }) => <group position={position} rotation-x={-0.9}><mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.1, 0.1, 0.03, 24]} /><meshStandardMaterial color="#5f9e1f" /></mesh><mesh position={[-0.028, -0.012, 0.025]} rotation-z={-0.75}><boxGeometry args={[0.025, 0.065, 0.02]} /><meshStandardMaterial color="#fff" /></mesh><mesh position={[0.018, 0.005, 0.025]} rotation-z={0.7}><boxGeometry args={[0.025, 0.12, 0.02]} /><meshStandardMaterial color="#fff" /></mesh></group>;

export function LabPanel({ stage }: { stage: StageOf<'lab'> }) {
  const lesson = useApp((s) => s.lesson), app = useApp.getState(), { measured, look, last, hint, mistakes, t0, busy } = useS();
  const n = useMemo(() => { const c = { mass: 0, capacity: 0 }; for (const id of Object.keys(measured)) c[itemOf(lesson, id).kind]++; return c; }, [measured, lesson]);
  const total = n.mass + n.capacity, all = lesson.items.length, need = stage.data.minEach, ready = n.mass >= need && n.capacity >= need, shown = look ?? last, it = shown ? itemOf(lesson, shown) : null, tool = it && toolOf(lesson, it.tool);
  const finish = () => app.complete({ stars: total === all ? 3 : total >= stage.data.twoStarsAt ? 2 : 1, mistakes, seconds: (performance.now() - t0) / 1000, score: Math.round((100 * total) / all) });
  return (
    <>
      {!it && <p className="lead">اسحب مكوّنًا إلى الأداة المناسبة، أو المسه لتتفحصه عن قرب.</p>}
      {it && tool && <section className="info">
        <h3>{it.name}<Btn kind="soft" id="hear" title={`اسمع نطق ${it.name}`} onClick={() => app.sayItem(it.id)}>اسمع</Btn></h3>
        <dl className="facts"><div><dt>{KIND[it.kind]} في الكتاب</dt><dd>{measure(it.value, it.unit)}</dd></div><div><dt>نوع الوحدة</dt><dd>{UNIT[it.unit].long}، وحدة قياس {KIND[it.kind]}</dd></div></dl>
        {look && <><p className="step">بأي أداة نقيسه؟</p><div className="row"><Btn id="use-scale" onClick={() => measureOn(it, 'mass')}>الميزان</Btn><Btn id="use-beaker" onClick={() => measureOn(it, 'capacity')}>المخبار المدرّج</Btn></div><Btn kind="ghost" id="close-look" onClick={() => useS.setState({ look: null, hint: null })}>أعده إلى مكانه</Btn></>}
        {!look && measured[it.id] && <><Lens tool={tool} liquid={it.liquid} />{tool.unit !== it.unit && <p className="eq">{measure(it.value, it.unit)} = {ar(convert(it.value, it.unit, tool.unit))} {UNIT[tool.unit].short}</p>}</>}
        {busy && <p className="lead">جارٍ القياس…</p>}
      </section>}
      {hint && <Hint>{hint}</Hint>}
      <div className="bars"><Bar label="الكتلة" n={n.mass} of={6} color="#c81f5a" /><Bar label="السعة" n={n.capacity} of={6} color="#005bac" /></div>
      <Btn id="finish" disabled={!ready || !!busy} onClick={finish}>{ready ? (total === all ? 'أنهِ المختبر' : `أنهِ المختبر (قست ${count(total, ['مكوّنًا', 'مكوّنين', 'مكوّنات', 'مكوّنًا'])})`) : `قِس ${ar(need)} كتل و${ar(need)} سعات على الأقل`}</Btn>
    </>
  );
}
const Bar = ({ label, n, of, color }: { label: string; n: number; of: number; color: string }) => <div className="bar"><span>{label}</span><i><b style={{ width: `${(100 * n) / of}%`, background: color }} /></i><span>{ar(n)} من {ar(of)}</span></div>;
