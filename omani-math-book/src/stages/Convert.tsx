import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { create } from 'zustand';
import type { Gate, Quantity, StageOf, Unit } from '../engine/types';
import { ar, convert, measure, parse, same, UNIT } from '../engine/numbers';
import { useApp } from '../engine/store';
import { sfx } from '../engine/audio';
import { Plate, PopUp, StarBurst, useCanvasTexture, useHover } from '../scene/bits';
import { useModel } from '../scene/Model';
import { UI } from '../scene/draw';
import { Assistant } from '../scene/Assistant';
import { FLOOR, PaperSet, useCompact, useStageShot } from './set';
import { Btn, Hint, NumberForm, Pips, starsFor, UnitPick } from './kit';

interface Run { id: number; value: number; from: Unit; to: Unit; ok: boolean; done: boolean }
interface S { open: Partial<Record<Quantity, true>>; run: Run | null; idx: number | null; ran: number; solved: number; tries: number; mistakes: number; hint: string | null; t0: number }
const fresh = (): S => ({ open: {}, run: null, idx: null, ran: 0, solved: 0, tries: 0, mistakes: 0, hint: null, t0: performance.now() });
const useS = create<S>(fresh);
const TIME = 3100;
const openGate = (g: Gate) => { if (useS.getState().open[g.id]) { useApp.getState().say(g.line); return; } sfx('door'); useS.setState((s) => ({ open: { ...s.open, [g.id]: true } })); useApp.getState().say(g.line); };
function fire(value: number, from: Unit, to: Unit, ok: boolean, then: () => void) {
  const id = Date.now(), run = useApp.getState().run; sfx('gears'); useS.setState((s) => ({ run: { id, value, from, to, ok, done: false }, ran: s.ran + 1, hint: null }));
  setTimeout(() => { if (useS.getState().run?.id !== id || useApp.getState().run !== run) return; useS.setState((s) => ({ run: { ...s.run!, done: true } })); sfx(ok ? 'star' : 'wrong'); then(); }, TIME);
}

export function ConvertScene({ stage }: { stage: StageOf<'convert'> }) {
  const compact = useCompact(), { run, open } = useS(), focus = !!run && !run.done;
  useEffect(() => { useS.setState(fresh()); }, []);
  useStageShot(focus ? { at: [0, 1.15, 0.6], dir: [0, 0.28, 1], w: 4, h: 2.5, time: 0.7 } : { at: [0, 1.2, 0], dir: [0, 0.38, 1], w: compact ? 5.4 : 5.8, h: 3.2, time: 0.9 }, [focus, compact]);
  return (
    <group position-y={FLOOR}>
      <PaperSet theme="gates" plain />
      {stage.data.gates.map((g, i) => <PopUp key={g.id} delay={0.4 + i * 0.15} position={[i ? -1.72 : 1.72, 0.01, -1.1]}><GateModel g={g} open={!!open[g.id]} /></PopUp>)}
      <PopUp delay={0.8} position={[0, 0.02, 0.85]}><Machine run={run} /></PopUp>
      {run?.done && run.ok && <StarBurst key={run.id} position={[-1.3, 0.6, 1]} count={10} power={0.75} />}
      <PopUp delay={1.1} position={[compact ? 2.15 : 2.45, 0.01, 1.05]}><Assistant position={[0, 0, 0]} scale={0.6} face={-0.35} /></PopUp>
    </group>
  );
}
function GateModel({ g, open }: { g: Gate; open: boolean }) {
  const o = useModel('gate'), hover = useHover(true), eq = `${measure(1, g.big)} = ${measure(g.factor, g.small)}`;
  const sign = useCanvasTexture(768, 160, g.title + g.color, (c) => { c.fillStyle = g.color; c.fillRect(0, 0, 768, 160); c.fillStyle = '#fff'; c.font = `800 92px ${UI}`; c.textAlign = 'center'; c.fillText(g.title, 384, 112); }, true);
  const d = useMemo(() => { (o.getObjectByName('sign_face') as THREE.Mesh).material = new THREE.MeshStandardMaterial({ map: sign, roughness: 0.7, emissive: '#fff', emissiveMap: sign, emissiveIntensity: 0.2 }); return [o.getObjectByName('door_L')!, o.getObjectByName('door_R')!]; }, [o, sign]);
  useEffect(() => { const t = gsap.timeline().to(d[0].rotation, { y: open ? -1.75 : 0, duration: 1.1, ease: 'power2.inOut' }, 0).to(d[1].rotation, { y: open ? 1.75 : 0, duration: 1.1, ease: 'power2.inOut' }, 0); return () => { t.kill(); }; }, [open, d]);
  return (
    <group scale={0.92} name={`gate_${g.id}`} {...hover.bind} onClick={(e) => { e.stopPropagation(); openGate(g); }}>
      <primitive object={o} />{open && <><pointLight position={[0, 0.8, 0.1]} color="#ffdf9a" intensity={4} distance={2.4} /><PopUp delay={0.7} position={[0, 2.62, 0.2]}><Plate text={eq} width={2.3} height={0.42} size={0.66} bg="#fffbe9" border={g.color} fg={g.color} glow={0.2} /></PopUp><PopUp delay={0.5} position={[0, 0.62, -0.1]}><Plate text={`× ${ar(g.factor)}\n÷ ${ar(g.factor)}`} width={0.95} height={0.95} bg="#fff4cf" border="#ffd45c" glow={0.35} /></PopUp></>}
    </group>
  );
}
function Machine({ run }: { run: Run | null }) {
  const o = useModel('machine', ['lamp']), token = useRef<THREE.Group>(null), out = useRef<THREE.Group>(null), speed = useRef(0), busy = !!run && !run.done;
  const n = useMemo(() => ({ gears: [1, 2, 3].map((i) => o.getObjectByName(`gear_${i}`)!), lever: o.getObjectByName('lever')!, screen: o.getObjectByName('screen') as THREE.Mesh }), [o]);
  const label = run ? `${UNIT[run.from].short} ← ${UNIT[run.to].short}` : 'آلة التحويل', big = run ? (UNIT[run.from].base === UNIT[run.to].base ? '=' : run.done || run.ok ? (UNIT[run.from].base > UNIT[run.to].base ? '× ١٠٠٠' : '÷ ١٠٠٠') : '؟') : '١٠٠٠';
  const tex = useCanvasTexture(640, 360, `${label}${big}${run?.done && !run.ok}`, (c) => { c.fillStyle = run?.done && !run.ok ? '#5a1420' : '#0d3b2e'; c.fillRect(0, 0, 640, 360); c.fillStyle = '#9dffc9'; c.textAlign = 'center'; c.font = `800 118px ${UI}`; c.fillText(run?.done && !run.ok ? 'راجع' : big, 320, 190); c.font = `700 60px ${UI}`; c.fillText(label, 320, 300); }, true);
  useEffect(() => { n.screen.material = new THREE.MeshStandardMaterial({ map: tex, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.4 }); }, [n, tex]);
  useEffect(() => {
    if (!run || run.done) return; const a = token.current!, t = gsap.timeline();
    a.visible = true; a.position.set(0.68, 2.75, 0.05); a.scale.setScalar(1); a.rotation.set(0, 0, 0);
    t.to(n.lever.rotation, { z: -0.7, duration: 0.25 }).to(n.lever.rotation, { z: 0, duration: 0.5, ease: 'back.out(2)' }).to(a.position, { y: 1.95, duration: 0.7, ease: 'bounce.out' }, 0.25).to(a.position, { y: 1.45, duration: 0.45, ease: 'power2.in' }, 1.05).to(a.scale, { x: 0.3, y: 0.3, z: 0.3, duration: 0.45 }, 1.05).set(a, { visible: false }).to(o.scale, { x: 1.02, y: 0.985, duration: 0.07, yoyo: true, repeat: 19 }, 1.45);
    return () => { t.kill(); o.scale.set(1, 1, 1); a.visible = false; };
  }, [run?.id]); // eslint-disable-line
  useEffect(() => { if (!run?.done || !run.ok) return; const b = out.current!; const t = gsap.timeline().fromTo(b.position, { x: -1.35, y: 0.5 }, { x: -1.72, y: 0.32, duration: 0.5, ease: 'power1.in' }).to(b.position, { y: 0.62, z: 0.75, x: -1.3, duration: 0.5, ease: 'power2.out' }).fromTo(b.scale, { x: 0.35, y: 0.35, z: 0.35 }, { x: 1.15, y: 1.15, z: 1.15, duration: 0.9, ease: 'back.out(1.6)' }, 0); return () => { t.kill(); }; }, [run?.done, run?.id]); // eslint-disable-line
  useFrame(({ clock }, dt) => {
    speed.current = THREE.MathUtils.damp(speed.current, busy ? 7 : 0.25, 3, dt); n.gears.forEach((g, i) => { g.rotation.z += dt * speed.current * (i % 2 ? -1.2 : 1); });
    const l = o.mat('lamp'); if (l) { l.emissive.set(run?.done ? (run.ok ? '#3fdc5a' : '#ff2a2a') : '#ffb02e'); l.emissiveIntensity = busy ? 1.6 + Math.sin(clock.elapsedTime * 16) * 1.4 : run?.done ? 2 : 0.4; }
  });
  return (
    <group name="machine" scale={0.8} onClick={(e) => { e.stopPropagation(); if (!busy) { sfx('tap'); useApp.getState().tell('أدخل قيمة واختر الوحدتين، ثم اضغط «شغّل الآلة».'); } }}>
      <primitive object={o} />
      <group ref={token} visible={false}>{run && <Plate text={measure(run.value, run.from)} width={0.9} height={0.36} size={0.7} thick={0.14} bg="#ffd45c" fg="#4a3300" border="#e09a1a" />}</group>
      <group ref={out} name="machine_out">{run?.done && run.ok && <Plate text={measure(convert(run.value, run.from, run.to), run.to)} width={1.15} height={0.42} size={0.7} thick={0.14} bg="#8dc63f" fg="#fff" border="#5f9e1f" glow={0.15} />}</group>
    </group>
  );
}

export function ConvertPanel({ stage }: { stage: StageOf<'convert'> }) {
  const d = stage.data, { open, idx, run, ran, solved, tries, hint, mistakes, t0 } = useS(), app = useApp.getState(), busy = !!run && !run.done;
  const [v, setV] = useState('١'), [from, setFrom] = useState<Unit>('kg'), [to, setTo] = useState<Unit>('g'), [err, setErr] = useState('');
  if (!d.gates.every((g) => open[g.id])) return <><p className="lead">افتح البوابتين لتكتشف العلاقة بين الوحدات.</p><div className="row">{d.gates.map((g) => <Btn key={g.id} id={`gate-${g.id}`} kind={open[g.id] ? 'soft' : 'main'} onClick={() => openGate(g)}>{g.title}{open[g.id] ? ' ✓' : ''}</Btn>)}</div></>;
  const rules = <div className="rules">{d.gates.map((g) => <p key={g.id} style={{ borderColor: g.color }}>{measure(1, g.big)} = {measure(g.factor, g.small)}</p>)}</div>;
  if (idx === null || idx >= d.challenges.length) {
    const n = parse(v), over = n !== null && n > 1e6, go = () => { if (n === null) return setErr('اكتب عددًا، مثل ٢٫٥'); if (over) return setErr('الآلة تعمل حتى ١٠٠٠٠٠٠. جرّب عددًا أصغر.'); if (UNIT[from].kind !== UNIT[to].kind) return setErr('لا نحوّل بين الكتلة والسعة: اختر وحدتين من البوابة نفسها.'); if (from === to) return setErr('اختر وحدتين مختلفتين.'); setErr(''); fire(n, from, to, true, () => {}); };
    const units: Unit[] = ['kg', 'g', 'l', 'ml'];
    return (
      <>{rules}<p className="step">جرّب آلة التحويل:</p>
        <div className="numform"><label><input data-id="machine-value" inputMode="decimal" autoComplete="off" value={v} aria-label="القيمة" onChange={(e) => setV(ar(e.target.value.replace(',', '.')))} /><b>{UNIT[from].short}</b></label></div>
        <UnitPick name="من" units={units} value={from} onPick={(u) => { setFrom(u); if (UNIT[u].kind !== UNIT[to].kind || u === to) setTo(units.find((x) => UNIT[x].kind === UNIT[u].kind && x !== u)!); }} /><UnitPick name="إلى" units={units} value={to} onPick={setTo} />
        <Btn id="run" disabled={busy} onClick={go}>{busy ? 'الآلة تعمل…' : 'شغّل الآلة'}</Btn>{err && <Hint>{err}</Hint>}
        {run?.done && <p className="eq" data-id="result">{measure(run.value, run.from)} = {measure(convert(run.value, run.from, run.to), run.to)}</p>}
        {idx === null ? <Btn kind="soft" id="challenges" disabled={!ran || busy} onClick={() => useS.setState({ idx: 0, run: null, tries: 0, hint: null })}>{ran ? 'ابدأ التحديات' : 'شغّل الآلة مرة لتفتح التحديات'}</Btn>
          : <Btn id="finish" disabled={busy} onClick={() => app.complete({ stars: starsFor(mistakes, 1, 3), mistakes, seconds: (performance.now() - t0) / 1000, score: Math.max(40, 100 - mistakes * 10) })}>أنهِ غرفة التحويل</Btn>}
      </>
    );
  }
  const c = d.challenges[idx], right = convert(c.value, c.from, c.to), cleared = solved > idx, down = UNIT[c.from].base > UNIT[c.to].base;
  const hints = [`أيهما أكبر: ${UNIT[c.from].long} أم ${UNIT[c.to].long}؟ انظر إلى البوابة.`, down ? 'ننتقل من وحدة كبيرة إلى وحدة أصغر، فنحتاج عددًا أكبر منها. هل نضرب أم نقسم؟' : 'ننتقل من وحدة صغيرة إلى وحدة أكبر، فنحتاج عددًا أقل منها. هل نضرب أم نقسم؟', down ? 'اضرب في ١٠٠٠: تتحرك الأرقام ثلاث منازل.' : 'اقسم على ١٠٠٠: تتحرك الأرقام ثلاث منازل.'];
  const check = (x: number, raw: string) => {
    const ok = same(x, right); app.answer({ q: `${stage.id}/${idx}`, skill: d.skill, label: c.text, given: `${raw} ${UNIT[c.to].short}`, ok });
    if (!ok) useS.setState({ mistakes: mistakes + 1, tries: tries + 1 });
    fire(c.value, c.from, c.to, ok, () => { if (ok) { useS.setState({ solved: idx + 1, tries: 0 }); app.say(`praise${(idx % 3) + 1}`); } else { const h = hints[Math.min(tries, 2)]; useS.setState({ hint: h }); app.tell(h); } });
  };
  return (
    <>{rules}<Pips n={d.challenges.length} at={idx} done={(i) => (i < solved ? true : undefined)} /><p className="question">{c.text}</p>
      {cleared ? <><p className="eq" data-id="result">{measure(c.value, c.from)} = {measure(right, c.to)}</p><Btn id="next" onClick={() => useS.setState({ idx: idx + 1, run: null, hint: null })}>{idx + 1 < d.challenges.length ? 'التحدي التالي' : 'إلى النهاية'}</Btn></>
        : busy ? <p className="lead">الآلة تفحص إجابتك…</p> : <><p className="lead">توقّع الناتج، ثم شغّل الآلة لتتأكد.</p><NumberForm suffix={UNIT[c.to].short} button="شغّل الآلة" onSubmit={check} resetKey={idx} /></>}
      {hint && !busy && !cleared && <Hint>{hint}</Hint>}
    </>
  );
}
