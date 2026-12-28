import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { create } from 'zustand';
import { useApp } from '../engine/store';

/** لقطة: صندوق عرضه w وارتفاعه h حول النقطة at يجب أن يظهر كاملًا، من الاتجاه dir. */
export interface Shot { at: [number, number, number]; dir: [number, number, number]; w: number; h: number; time?: number }
/** المرحلة تطلب لقطتها هنا، وإلا استُعملت لقطة موضع الكتاب. */
export const useShot = create<{ stage: Shot | null; zoom: number; orbit: number }>(() => ({ stage: null, zoom: 1, orbit: 0 }));
export const setStageShot = (stage: Shot | null) => useShot.setState({ stage, zoom: 1, orbit: 0 });

function bookShot(portrait: boolean): Shot {
  const { spread, page, student } = useApp.getState();
  if (!student) return portrait ? { at: [-0.5, 0.75, 0], dir: [0.2, 0.62, 1], w: 5, h: 3.4, time: 0.1 } : { at: [-0.4, 1, -1], dir: [0.35, 0.34, 1], w: 11, h: 6, time: 0.1 };
  if (spread === 0) return portrait ? { at: [-1.4, 0.55, 0], dir: [0.12, 1.05, 1], w: 4.4, h: 4.6, time: 1.8 } : { at: [-0.9, 0.75, 0], dir: [0.22, 0.8, 1], w: 8, h: 4.6, time: 1.8 };
  if (portrait && spread !== 3) return { at: [(page ?? (spread === 1 ? 'left' : 'right')) === 'right' ? 1.5 : -1.5, 0.3, 0], dir: [0, 1, 0.14], w: 3.12, h: 4.15, time: 1 };
  if (page) return { at: [page === 'right' ? 1.5 : -1.5, 0.3, 0], dir: [0, 1, 0.2], w: 3.2, h: 4.2, time: 0.9 };
  return { at: [0, 0.3, 0], dir: spread === 3 ? [0, 1, 0.55] : [0, 1, 0.3], w: 6.3, h: 4.25, time: 1.4 };
}

export function CameraRig() {
  const { camera, size } = useThree(), cam = camera as THREE.PerspectiveCamera;
  const s = useRef({ x: -0.4, y: 2, z: -1, dx: 0.6, dy: 0.5, dz: 1, dist: 17, ox: 0, oy: 0 }), first = useRef(true);
  const stage = useShot((k) => k.stage), { spread, page, insets, student } = useApp();
  const portrait = size.width < size.height;
  useEffect(() => {
    const shot = stage ?? bookShot(portrait), d = new THREE.Vector3(...shot.dir).normalize();
    const L = insets.left, R = insets.right, T = insets.top, B = insets.bottom, w = Math.max(80, size.width - L - R), h = Math.max(80, size.height - T - B);
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), k = stage ? 1.17 : 1.05; // المسافة التي يتسع عندها الصندوق في المساحة الخالية من اللوحات
    const dist = Math.max((shot.h * k * size.height) / h / (2 * t), (shot.w * k * size.height) / w / (2 * t));
    const to = { x: shot.at[0], y: shot.at[1], z: shot.at[2], dx: d.x, dy: d.y, dz: d.z, dist, ox: (R - L) / 2, oy: (B - T) / 2 };
    if (first.current) { first.current = false; Object.assign(s.current, { ...to, dist: dist * 1.25 }); }
    const tw = gsap.to(s.current, { ...to, duration: shot.time ?? 1.3, ease: 'power3.inOut', overwrite: true });
    return () => { tw.kill(); };
  }, [stage, spread, page, insets, portrait, size.width, size.height, !!student]); // eslint-disable-line
  useFrame(({ clock }) => {
    const k = s.current, { zoom, orbit } = useShot.getState(), breathe = Math.sin(clock.elapsedTime * 0.4) * 0.012;
    const d = new THREE.Vector3(k.dx + breathe * Math.hypot(k.dx, k.dz), k.dy, k.dz).normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, orbit);
    cam.position.set(k.x, k.y, k.z).addScaledVector(d, k.dist / zoom); cam.lookAt(k.x, k.y, k.z);
    cam.setViewOffset(size.width, size.height, k.ox, k.oy, size.width, size.height);
  });
  return null;
}
