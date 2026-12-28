import { startTask, useA } from '../stages/Activity';
import { useT } from '../engine/tasks';
import { solve } from '../engine/solve';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AdaptiveDpr, useProgress as useLoading } from '@react-three/drei';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { Suspense, useEffect, useState } from 'react';
import * as THREE from 'three';
import { useApp } from '../engine/store';
import { stageOf } from '../engine/lessons';
import { StageScene } from '../stages';
import { Assistant } from './Assistant';
import { Book } from './Book';
import { CameraRig, useShot } from './CameraRig';
import { Classroom } from './Classroom';
import { PopUp } from './bits';
import { loadFonts } from './draw';
import { renderThumbs } from './thumbs';

const testing = new URLSearchParams(location.search).has('test');
export default function World() {
  const quality = useApp((s) => s.quality), [assets, setAssets] = useState(false), [fail, setFail] = useState(false);
  useEffect(() => { Promise.all([loadFonts(), renderThumbs()]).then(() => setAssets(true), () => setFail(true)); }, []);
  return (
    <>
      <Canvas onPointerDown={() => useApp.setState({ bubble: null })} shadows="percentage" dpr={testing ? 0.5 : quality === 'high' ? [1, 2] : [1, 1.5]} camera={{ fov: 32, near: 0.1, far: 90, position: [6, 5, 17] }} gl={{ antialias: quality === 'low' && !testing, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.95 }} style={{ touchAction: 'none' }}>
        {assets && <Suspense fallback={null}><Classroom /><Book /><Active /><Ready /></Suspense>}
        <CameraRig /><Zoom /><AdaptiveDpr /><Probe />
        {quality === 'high' && assets && <EffectComposer multisampling={4}><Bloom intensity={0.3} luminanceThreshold={1.4} mipmapBlur radius={0.6} /><Vignette offset={0.28} darkness={0.42} /><ToneMapping mode={ToneMappingMode.ACES_FILMIC} /></EffectComposer>}
      </Canvas>
      <Loader fail={fail} />
    </>
  );
}
function Active() {
  const { lesson, stageId, run, spread, student } = useApp(), portrait = useThree((s) => s.size.width < s.size.height);
  if (stageId) return <StageScene key={`${stageId}${run}`} stage={stageOf(lesson, stageId)} />;
  if (spread === 0) return <PopUp key="desk" delay={0.3} position={portrait ? [0.55, 0, 0.3] : [1.9, 0, 0.35]}><Assistant position={[0, 0, 0]} scale={portrait ? 0.62 : 0.85} face={student ? -0.35 : -0.1} /></PopUp>;
  return null;
}
const loaded = { on: false, subs: new Set<() => void>() };
function Ready() { useEffect(() => { loaded.on = true; loaded.subs.forEach((f) => f()); }, []); return null; }
function Loader({ fail }: { fail: boolean }) {
  const p = useLoading((s) => s.progress), [on, set] = useState(loaded.on);
  useEffect(() => { const f = () => set(true); loaded.subs.add(f); return () => { loaded.subs.delete(f); }; }, []);
  if (fail) return <div className="loader"><p>تعذّر تحميل النماذج. تحقق من الاتصال ثم أعد فتح الصفحة.</p></div>;
  return <div className={`loader ${on ? 'done' : ''}`} aria-hidden={on}><h1>رحلتي في عالم الرياضيات</h1><i><b style={{ width: `${Math.max(6, p)}%` }} /></i><p>نجهّز الفصل والكتاب…</p></div>;
}

/** تكبير بالعجلة أو بإصبعين داخل المراحل. */
function Zoom() {
  const el = useThree((s) => s.gl.domElement);
  useEffect(() => {
    const set = (k: number) => useShot.setState((s) => ({ zoom: THREE.MathUtils.clamp(s.zoom * k, 1, 2.4) })), t = new Map<number, [number, number]>(); let d0 = 0;
    const wheel = (e: WheelEvent) => { e.preventDefault(); set(Math.exp(-e.deltaY * 0.0012)); };
    const dist = () => { const [a, b] = [...t.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    const down = (e: PointerEvent) => { if (e.pointerType === 'touch') { t.set(e.pointerId, [e.clientX, e.clientY]); if (t.size === 2) d0 = dist(); } }, move = (e: PointerEvent) => { if (!t.has(e.pointerId)) return; t.set(e.pointerId, [e.clientX, e.clientY]); if (t.size === 2) { const d = dist(); set(d / d0); d0 = d; } }, up = (e: PointerEvent) => { t.delete(e.pointerId); };
    el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => { el.removeEventListener('wheel', wheel); el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  }, [el]);
  return null;
}

/** للاختبارات فقط (‎?test‎): موضع أي عنصر مسمّى على الشاشة، كي تُجرى اختبارات بنقر وسحب حقيقيين. */

function Probe() {
  const { scene, camera, size, gl } = useThree(), frames = useState({ n: 0 })[0];
  useFrame(() => { frames.n++; });
  useEffect(() => {
    if (!testing) return;
    (window as unknown as Record<string, unknown>).__book = {
      store: useApp, act: useA, task: useT, startTask, solve, frames, info: () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles }),
      yaw: (n: string) => scene.getObjectByName(n)?.rotation.y, zoom: () => useShot.getState().zoom,
      size: (n: string) => (scene.getObjectByName(n) as THREE.Mesh & { geometry: THREE.PlaneGeometry })?.geometry.parameters,
      on(name: string, x: number, y: number) { const o = scene.getObjectByName(name)!; o.updateWorldMatrix(true, false); const p = new THREE.Vector3(x, y, 0).applyMatrix4(o.matrixWorld).project(camera); return { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height }; },
      at(name: string, u?: number, v?: number) {
        const o = scene.getObjectByName(name); if (!o) return null; o.updateWorldMatrix(true, true); let p: THREE.Vector3;
        const g = (o as THREE.Mesh).geometry;
        if (u !== undefined && v !== undefined && g?.attributes.uv) { // نقطة على صفحة مطبوعة
          const uv = g.attributes.uv, pos = g.attributes.position; let best = 9; p = new THREE.Vector3(); const top = new THREE.Vector3(), bot = new THREE.Vector3();
          for (let i = 0; i + 1 < uv.count; i += 2) { const d = Math.abs(uv.getX(i) - u); if (d < best) { best = d; top.fromBufferAttribute(pos, i); bot.fromBufferAttribute(pos, i + 1); } } p.lerpVectors(top, bot, v).applyMatrix4(o.matrixWorld);
        } else { const b = new THREE.Box3(); o.traverseVisible((m) => { if (m instanceof THREE.Mesh) b.expandByObject(m); }); p = b.getCenter(new THREE.Vector3()); }
        p.project(camera); return { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height };
      },
    };
  }, [scene, camera, size, gl, frames]);
  return null;
}
