import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import type { StageOf } from '../engine/types';
import { useApp } from '../engine/store';
import { sfx } from '../engine/audio';
import { setStageShot, useShot } from '../scene/CameraRig';
import { Plate, PopUp, Spinner, StarBurst, useCanvasTexture } from '../scene/bits';
import { Model } from '../scene/Model';
import { Assistant } from '../scene/Assistant';
import { BoardView } from '../boards';
import { Rich } from './Rich';
import { PaperSet, FLOOR } from './set';
import { Btn } from './kit';

/** افتتاح الدروس العامة: رسم صفحة الاستكشاف ينهض من الكتاب لوحةً مجسّمة، والكاميرا تدور حوله. */
function BoardIntro({ stage }: { stage: StageOf<'intro'> }) {
  const g = useRef<THREE.Group>(null), light = useRef<THREE.PointLight>(null), portrait = useThree((s) => s.size.width < s.size.height), W = portrait ? 4 : 4.7;
  useEffect(() => {
    setStageShot({ at: [0.4, 0.4, -0.4], dir: [0.25, 0.9, 1], w: 3.2, h: 2.2, time: 1 }); const c = g.current!, o = { a: 0 }; c.scale.setScalar(0.3); c.rotation.x = -Math.PI / 2 + 0.03; c.position.set(0.6, FLOOR + 0.03, -0.3);
    const t = gsap.timeline({ delay: 0.8 }).to(light.current!, { intensity: 24, duration: 0.5 }).add(() => { sfx('pop'); setStageShot({ at: [0, 1.25, 0], dir: [0.12, 0.34, 1], w: portrait ? 4.6 : 5.6, h: 3, time: 1.8 }); }).to(c.rotation, { x: 0, duration: 1.4, ease: 'back.out(1.5)' }).to(c.position, { x: 0, y: FLOOR + 1.4, z: -0.3, duration: 1.4, ease: 'power2.inOut' }, '<').to(c.scale, { x: 1, y: 1, z: 1, duration: 1.4, ease: 'back.out(1.4)' }, '<').to(light.current!, { intensity: 4, duration: 1 }, '<').to(o, { a: 0.32, duration: 1.6, ease: 'sine.inOut', onUpdate: () => useShot.setState({ orbit: o.a }) }).to(o, { a: -0.3, duration: 2.4, ease: 'sine.inOut', onUpdate: () => useShot.setState({ orbit: o.a }) }).to(o, { a: 0, duration: 1.4, ease: 'sine.inOut', onUpdate: () => useShot.setState({ orbit: o.a }) });
    return () => { t.kill(); useShot.setState({ orbit: 0 }); setStageShot(null); };
  }, []); // eslint-disable-line
  return (
    <group>
      <pointLight ref={light} position={[0.3, 2.2, 1.6]} color="#ffd98a" intensity={0} distance={7} />
      <group ref={g}><BoardView board={stage.data.board!} w={W} h={2.1} /></group>
      <group position-y={FLOOR}><Late at={2600}><PaperSet theme={stage.data.theme ?? 'road'} plain /></Late></group>
      <Late at={2600}><StarBurst position={[0, 0.5, 0.4]} /><PopUp position={[portrait ? -1.9 : -2.5, FLOOR, 1.3]}><Assistant position={[0, 0, 0]} scale={0.55} face={0.35} /></PopUp>
        <PopUp delay={0.3} position={[portrait ? 0.7 : 1.7, FLOOR + 0.27, 1.4]} rotation={[-0.35, 0, 0]}><Plate name="start_sign" text={stage.data.button} width={1.5} height={0.42} bg="#c81f5a" fg="#fff" border="#ffd45c" onClick={() => useApp.getState().advance(stage.data.next)} glow={0.25} /></PopUp></Late>
    </group>
  );
}
export function IntroScene({ stage }: { stage: StageOf<'intro'> }) { return stage.data.board ? <BoardIntro stage={stage} /> : <ModelIntro stage={stage} />; }

/** المشهد ١: السيارة المرسومة على الصفحة تنهض وتصير مجسّمًا، والكاميرا تدور حولها. */
function ModelIntro({ stage }: { stage: StageOf<'intro'> }) {
  const car = useRef<THREE.Group>(null), light = useRef<THREE.PointLight>(null), ring = useRef<THREE.Mesh>(null), portrait = useThree((s) => s.size.width < s.size.height);
  const beam = useCanvasTexture(256, 256, 'beam', (g) => { const l = g.createRadialGradient(128, 128, 10, 128, 128, 128); l.addColorStop(0, 'rgba(255,236,170,.95)'); l.addColorStop(0.5, 'rgba(255,200,90,.4)'); l.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); });
  useEffect(() => {
    // أولًا نقترب من السيارة المطبوعة، ثم تنبثق، ثم ندور حولها
    setStageShot({ at: [0.6, 0.4, -0.85], dir: [0.25, 0.9, 1], w: 2.6, h: 1.8, time: 1.1 });
    const c = car.current!, o = { a: 0 }, wide = () => setStageShot({ at: [0.1, 1.05, 0], dir: [0.2, 0.42, 1], w: portrait ? 4 : 5.2, h: 3, time: 2 });
    c.position.set(0.6, FLOOR + 0.01, -0.85); c.scale.set(0.27, 0.002, 0.27);
    const t = gsap.timeline({ delay: 1.05 })
      .to(light.current!, { intensity: 30, duration: 0.6 }).to(ring.current!.scale, { x: 1, y: 1, z: 1, duration: 0.8, ease: 'power2.out' }, '<')
      .add(() => sfx('pop')).to(c.scale, { y: 0.27, duration: 0.8, ease: 'back.out(2.2)' })
      .add(() => { wide(); }).to(c.position, { x: 0, y: FLOOR + 0.13, z: 0.25, duration: 1.6, ease: 'power2.inOut' }).to(c.scale, { x: 0.95, y: 0.95, z: 0.95, duration: 1.6, ease: 'back.out(1.5)' }, '<').to(light.current!, { intensity: 5, duration: 1.2 }, '<')
      .to(o, { a: Math.PI * 2, duration: 6, ease: 'sine.inOut', onUpdate: () => useShot.setState({ orbit: o.a }) }, '-=.3').set({}, { onComplete: () => useShot.setState({ orbit: 0 }) });
    return () => { t.kill(); setStageShot(null); };
  }, []); // eslint-disable-line
  useFrame(({ clock }) => { ring.current!.rotation.z = clock.elapsedTime * 0.3; });
  return (
    <group>
      <pointLight ref={light} position={[0.3, 1.9, 0.6]} color="#ffd98a" intensity={0} distance={7} />
      <mesh ref={ring} position={[0, FLOOR + 0.03, 0.2]} rotation-x={-Math.PI / 2} scale={0.01}><planeGeometry args={[4.4, 4.4]} /><meshBasicMaterial map={beam} opacity={0.6} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <group ref={car}><Spinner name="intro_car"><Model name={stage.data.model!} rotation-y={-0.5} /></Spinner></group>
      <group position-y={FLOOR}><Late at={8800}><PaperSet theme="road" /></Late></group>
      <Late at={3600}>
        <StarBurst position={[0, 0.5, 0.2]} />
        <PopUp position={[-1.75, FLOOR, 0.95]}><Assistant position={[0, 0, 0]} scale={0.72} face={0.35} /></PopUp>
        <PopUp delay={0.3} position={[1.75, FLOOR + 0.42, 1.05]} rotation={[-0.2, -0.3, 0]}><Plate name="start_sign" text={stage.data.button} width={1.5} height={0.5} bg="#c81f5a" fg="#fff" border="#ffd45c" onClick={() => useApp.getState().advance(stage.data.next)} glow={0.25} /></PopUp>
      </Late>
    </group>
  );
}
function Late({ at, children }: { at: number; children: ReactNode }) { const [on, set] = useState(false); useEffect(() => { const t = setTimeout(() => set(true), at); return () => clearTimeout(t); }, [at]); return on ? <>{children}</> : null; }

export function IntroPanel({ stage }: { stage: StageOf<'intro'> }) {
  const objectives = useApp((s) => s.lesson.objectives);
  return <>{stage.data.text && <p className="question"><Rich text={stage.data.text} /></p>}<p className="lead">في هذه المغامرة:</p><ul className="goals">{objectives.map((o) => <li key={o}>{o}</li>)}</ul><Btn id="start" onClick={() => useApp.getState().advance(stage.data.next)}>{stage.data.button}</Btn></>;
}
