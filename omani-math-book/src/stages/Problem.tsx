import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { create } from 'zustand';
import type { StageOf } from '../engine/types';
import { ar, measure, same } from '../engine/numbers';
import { useApp } from '../engine/store';
import { sfx } from '../engine/audio';
import { Plate, PopUp, Spinner, StarBurst } from '../scene/bits';
import { useModel } from '../scene/Model';
import { Assistant } from '../scene/Assistant';
import { FLOOR, PaperSet, Pedestal, useCompact, useStageShot } from './set';
import { Btn, Hint, NumberForm, Pips, starsFor } from './kit';

type Phase = 'look' | 'opening' | 'solve' | 'drive';
interface S { phase: Phase; step: number; tries: number; mistakes: number; hint: string | null; t0: number }
const fresh = (): S => ({ phase: 'look', step: 0, tries: 0, mistakes: 0, hint: null, t0: performance.now() });
const useS = create<S>(fresh);
const PLATES: [number, number, number][] = [[1.55, 1.95, -1.15], [0, 2.1, -1.15], [-1.55, 1.95, -1.15]];

function tapCar() {
  if (useS.getState().phase !== 'look') return;
  sfx('door'); useApp.getState().hush(); useS.setState({ phase: 'opening' });
  setTimeout(() => { if (useS.getState().phase === 'opening') useS.setState({ phase: 'solve' }); }, 2300);
}
export function ProblemScene({ stage }: { stage: StageOf<'wordProblem'> }) {
  const d = stage.data, { phase, step } = useS(), compact = useCompact(), o = useModel(d.model), rig = useRef<THREE.Group>(null), road = useRef<THREE.Group>(null);
  const parts = useMemo(() => ({ lid: o.getObjectByName(d.hotspot), port: o.getObjectByName('fuel_port'), wheels: [1, 2, 3, 4].map((i) => o.getObjectByName(`wheel_${i}`)!) }), [o, d.hotspot]);
  useEffect(() => { useS.setState(fresh()); }, []);
  useStageShot(phase === 'drive' ? { at: [0, 1.05, 0], dir: [-0.15, 0.4, 1], w: compact ? 4.6 : 5.8, h: 3.1 } : phase === 'opening' ? { at: [0.3, 0.95, 0.2], dir: [0.35, 0.42, 1], w: 2.6, h: 1.9, time: 1 } : { at: [0, 1.1, 0], dir: [0, 0.42, 1], w: compact ? 4.7 : 5.7, h: 3.1 }, [phase, compact]);
  useEffect(() => { if (phase === 'look' || !parts.lid) return; const t = gsap.to(parts.lid.rotation, { y: phase === 'drive' ? 0 : 1.9, duration: 0.9, ease: 'power2.inOut' }); return () => { t.kill(); }; }, [phase, parts]);
  useEffect(() => {
    if (phase !== 'drive') return; sfx('drive');
    // تدور السيارة إلى وضعها الجانبي ثم تنطلق من اليمين إلى اليسار وتعود
    const sp = rig.current!.getObjectByName('problem_car')!, turn = Math.round(sp.rotation.y / (Math.PI * 2)) * Math.PI * 2;
    const t = gsap.timeline().to(sp.rotation, { y: turn, duration: 0.5 }).to(rig.current!.position, { x: -5.4, duration: 1.7, ease: 'power2.in' }).set(rig.current!.position, { x: 5.2 }).to(rig.current!.position, { x: 0, duration: 1.7, ease: 'power3.out' }).add(() => sfx('star'));
    return () => { t.kill(); rig.current?.position.setX(0); };
  }, [phase]);
  const px = useRef(0);
  useFrame(() => { const x = rig.current!.position.x, dx = x - px.current; px.current = x; if (Math.abs(dx) < 2) parts.wheels.forEach((w) => { w.rotation.z += dx / 0.3; }); });
  return (
    <group position-y={FLOOR}>
      <PaperSet theme="road" />
      <PopUp delay={0.4}><group ref={road}><mesh position={[0, 0.025, 0.35]} receiveShadow><boxGeometry args={[6, 0.03, 1.7]} /><meshStandardMaterial color="#5f6570" roughness={0.95} /></mesh>{[-2.4, -1.2, 0, 1.2, 2.4].map((x) => <mesh key={x} position={[x, 0.045, 0.95]}><boxGeometry args={[0.55, 0.01, 0.07]} /><meshStandardMaterial color="#fff" /></mesh>)}</group></PopUp>
      <PopUp delay={0.5} position={[0, 0.04, 0.25]}><group visible={phase !== 'drive'}><Pedestal r={1.35} h={0.07} color="#fff3d2" /></group></PopUp>
      <group ref={rig} position={[0, phase === 'drive' ? 0.04 : 0.11, 0.25]}><PopUp delay={0.6}><Spinner name="problem_car" onTap={tapCar} start={-0.25}><primitive object={o} scale={[-0.95, 0.95, 0.95]} />{phase === 'opening' && <Drops port={parts.port} />}</Spinner></PopUp></group>
      <PopUp delay={0.9} position={[2.15, 0.62, -0.95]} rotation={[0, -0.22, 0]}><Plate text={`${d.facts[0].label.includes('بداية') ? 'بداية الرحلة' : d.facts[0].label}\n${measure(d.facts[0].value, d.facts[0].unit)}`} width={1.35} height={0.62} /><Post /></PopUp>
      <PopUp delay={1.05} position={[-2.15, 0.62, -0.95]} rotation={[0, 0.22, 0]}><Plate text={`نهاية الرحلة\n${measure(d.facts[1].value, d.facts[1].unit)}`} width={1.35} height={0.62} border="#c81f5a" fg="#8f1240" /><Post /></PopUp>
      {phase !== 'look' && phase !== 'opening' && <PopUp position={[0, 1.42, -1.2]}><Plate text={`${measure(d.facts[2].value, d.facts[2].unit)} ≈ لتر واحد`} width={1.6} height={0.36} border="#f2a52c" fg="#7a4a00" bg="#fff6dd" /></PopUp>}
      {d.steps.slice(0, step).map((s, i) => <PopUp key={s.id} position={PLATES[i]}><Plate text={`${ar(s.answer)} ${s.suffix}`} width={1.35} height={0.42} bg="#8dc63f" fg="#fff" border="#5f9e1f" /></PopUp>)}
      {phase === 'drive' && <><StarBurst position={[0, 0.4, 0.4]} count={22} /><StarBurst position={[1.8, 0.4, 0]} /><StarBurst position={[-1.8, 0.4, 0]} /></>}
      <PopUp delay={1.1} position={[compact ? -1.75 : -2.35, 0.01, 1.25]}><Assistant position={[0, 0, 0]} scale={0.6} face={0.4} /></PopUp>
    </group>
  );
}
const Post = () => <mesh position={[0, -0.46, -0.03]} castShadow><boxGeometry args={[0.07, 0.36, 0.04]} /><meshStandardMaterial color="#a9774a" /></mesh>;

/** قطرات بنزين تخرج من فتحة الخزان بحركة قوسية. */
function Drops({ port }: { port?: THREE.Object3D }) {
  const g = useRef<THREE.Group>(null), t = useRef(0), from = useRef<THREE.Vector3 | null>(null), beat = useRef(0);
  useFrame((_, dt) => {
    t.current += dt; if (!from.current && port) { from.current = g.current!.worldToLocal(port.getWorldPosition(new THREE.Vector3())); } const f = from.current; if (!f) return;
    g.current!.children.forEach((c, i) => { const k = t.current - 0.75 - i * 0.13; c.visible = k > 0 && k < 0.85; if (!c.visible) return; c.position.set(f.x + Math.sin(i * 2.4) * 0.12 * k, Math.max(0.03, f.y + 0.9 * k - 2.2 * k * k), f.z + 0.75 * k); c.scale.set(1, 1.25, 1); if (i > beat.current - 1 && i % 2 === 0) { beat.current = i + 1; sfx('drip'); } });
  });
  return <group ref={g}>{Array.from({ length: 11 }, (_, i) => <mesh key={i} visible={false} castShadow><sphereGeometry args={[0.055 + (i % 3) * 0.012, 16, 12]} /><meshStandardMaterial color="#f2a52c" roughness={0.15} emissive="#b36a00" emissiveIntensity={0.35} /></mesh>)}</group>;
}

export function ProblemPanel({ stage }: { stage: StageOf<'wordProblem'> }) {
  const d = stage.data, { phase, step, tries, hint, mistakes, t0 } = useS(), app = useApp.getState(), s = d.steps[step];
  if (phase === 'look' || phase === 'opening') return <><p className="lead">{d.tapPrompt}</p><Btn id="open-fuel" disabled={phase === 'opening'} onClick={tapCar}>افتح غطاء الوقود</Btn></>;
  const help = () => { const i = Math.min(tries, s.hints.length - 1); useS.setState({ hint: s.hints[i], tries: tries + 1, mistakes: mistakes + 0.5 }); app.tell(s.hints[i]); };
  const check = (n: number, raw: string) => {
    const ok = same(n, s.answer); app.answer({ q: `${stage.id}/${s.id}`, skill: d.skill, label: s.prompt, given: `${raw} ${s.suffix}`, ok });
    if (!ok) { const h = s.traps?.find((t) => same(t.value, n))?.hint ?? s.hints[Math.min(tries, s.hints.length - 1)]; sfx('wrong'); useS.setState({ hint: h, tries: tries + 1, mistakes: mistakes + 1 }); app.tell(h); return; }
    sfx('ok'); const last = step === d.steps.length - 1; useS.setState({ step: step + 1, tries: 0, hint: null, phase: last ? 'drive' : 'solve' });
    if (!last) return app.say(`praise${(step % 3) + 1}`);
    app.tell(d.success); const run = app.run;
    setTimeout(() => { const now = useApp.getState(); if (now.run === run && now.stageId === stage.id) now.complete({ stars: starsFor(mistakes, 1, 4), mistakes: Math.round(mistakes), seconds: (performance.now() - t0) / 1000, score: Math.max(40, Math.round(100 - mistakes * 10)) }); }, 5200);
  };
  return (
    <>
      <dl className="facts">{d.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{measure(f.value, f.unit)}</dd></div>)}</dl>
      <p className="question">{d.question}</p><Pips n={d.steps.length} at={step} done={(i) => (i < step ? true : undefined)} />
      <ol className="steps">{d.steps.slice(0, step).map((x) => <li key={x.id}>{x.prompt} <b>{ar(x.answer)} {x.suffix}</b></li>)}</ol>
      {s ? <><p className="step">{s.prompt}</p><NumberForm suffix={s.suffix} onSubmit={check} resetKey={s.id} />{hint && <Hint>{hint}</Hint>}<Btn kind="ghost" id="hint" onClick={help}>أحتاج إلى تلميح</Btn></> : <p className="win">{d.success}</p>}
    </>
  );
}
