import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { onTalk } from '../engine/audio';
import { useApp } from '../engine/store';
import { useModel } from './Model';

/** موضع رأس سالم على الشاشة، تقرؤه فقاعة الكلام في الواجهة. */
export const headAt = { x: 0, y: 0, on: false };

export function Assistant({ position, scale = 0.8, face = 0 }: { position: [number, number, number]; scale?: number; face?: number }) {
  const o = useModel('assistant'), g = useRef<THREE.Group>(null), { camera, size } = useThree(), talk = useRef(false), t0 = useRef(0), v = useMemo(() => new THREE.Vector3(), []);
  const n = useMemo(() => Object.fromEntries(['root', 'body', 'head', 'arm_L', 'arm_R', 'eye_L', 'eye_R', 'mouth'].map((k) => [k, o.getObjectByName(k)!])), [o]);
  const bubble = useApp((s) => s.bubble), say = () => { const { bubble: b, tell, say: s, lesson } = useApp.getState(); if (b?.path) s(b.path.split('/')[1] in lesson.lines ? b.path.split('/')[1] : b.path.split('/').pop()!); else if (b) tell(b.text); };
  useEffect(() => onTalk((on) => { talk.current = on; }), []);
  useEffect(() => { t0.current = -1; }, [bubble]);
  useEffect(() => () => { headAt.on = false; }, []);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, d = Math.min(dt, 0.05); if (t0.current < 0) t0.current = t;
    const w = t - t0.current, waving = w < 1.8 && !!bubble, k = (o2: THREE.Object3D, a: 'x' | 'y' | 'z', to: number, s = 9) => { o2.rotation[a] = THREE.MathUtils.damp(o2.rotation[a], to, s, d); };
    n.root.position.y = Math.abs(Math.sin(t * 1.7)) * 0.02; k(n.root, 'z', Math.sin(t * 0.9) * 0.02);
    k(n.head, 'z', Math.sin(t * 0.8) * 0.05 + (talk.current ? Math.sin(t * 5) * 0.03 : 0)); k(n.head, 'y', Math.sin(t * 0.5) * 0.14);
    k(n.arm_R, 'z', waving ? 2.5 + Math.sin(t * 13) * 0.32 : talk.current ? 0.35 + Math.sin(t * 3) * 0.2 : 0.06); k(n.arm_L, 'z', talk.current ? -0.3 - Math.sin(t * 2.3) * 0.18 : -0.06);
    const blink = (t % 3.7) < 0.13 ? 0.1 : 1; n.eye_L.scale.y = n.eye_R.scale.y = blink;
    n.mouth.scale.y = THREE.MathUtils.damp(n.mouth.scale.y, talk.current ? 0.55 + Math.abs(Math.sin(t * 11) * Math.sin(t * 7.3)) * 1.1 : 0.55, 18, d);
    v.set(0, 2.15, 0).applyMatrix4(g.current!.matrixWorld).project(camera); headAt.x = ((v.x + 1) / 2) * size.width; headAt.y = ((1 - v.y) / 2) * size.height; headAt.on = true;
  });
  return <group ref={g} position={position} scale={scale} rotation-y={face} name="assistant" onClick={(e) => { e.stopPropagation(); say(); }}><primitive object={o} /></group>;
}
