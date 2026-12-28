import { useGLTF } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';
import { LESSONS } from '../engine/lessons';

export const url = (n: string) => `${import.meta.env.BASE_URL}models/${n}.glb`;
export const CORE_MODELS = ['classroom', 'assistant', 'scale', 'beaker', 'gate', 'machine', 'star', 'car'];
export const lessonModels = () => [...new Set(Object.values(LESSONS).flatMap((l) => l.items.map((i) => i.model)))];
export const ALL_MODELS = [...CORE_MODELS, ...lessonModels()];
ALL_MODELS.forEach((n) => useGLTF.preload(url(n), false, false));

const noShadow = /glass|water|ticks|liquid/i;
/** نسخة مستقلة من نموذج GLB، مع ظلال صحيحة. mats: أسماء خامات تُنسخ لتُلوَّن دون التأثير على غيرها. */
export function useModel(name: string, mats: string[] = []) {
  const { scene } = useGLTF(url(name), false, false);
  const key = mats.join();
  return useMemo(() => {
    const o = scene.clone(true), cloned = new Map<string, THREE.Material>();
    o.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (key.split(',').includes(mat.name)) { if (!cloned.has(mat.name)) cloned.set(mat.name, mat.clone()); m.material = cloned.get(mat.name)!; }
      m.castShadow = !mat.transparent && !noShadow.test(mat.name); m.receiveShadow = !mat.transparent;
    });
    return Object.assign(o, { mat: (n: string) => cloned.get(n) as THREE.MeshStandardMaterial | undefined });
  }, [scene, key]);
}
type Props = Omit<ThreeElements['primitive'], 'object'> & { name: string };
export function Model({ name, ...p }: Props) { const o = useModel(name); return <primitive object={o} {...p} name={name} />; }

/** ارتفاع النموذج ونصف عرضه، لتوحيد الأحجام على المنصات. */
const sizes = new Map<string, THREE.Vector3>();
export function useSize(name: string) {
  const { scene } = useGLTF(url(name), false, false);
  return useMemo(() => { let s = sizes.get(name); if (!s) { s = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()); sizes.set(name, s); } return s; }, [scene, name]);
}
/** نموذج مضبوط ليتسع في مربع ضلعه size، وقاعدته عند الصفر. */
export function Fitted({ name, size, ...p }: Omit<Props, 'scale'> & { size: number }) {
  const s = useSize(name), k = size / Math.max(s.x, s.y, s.z * 0.8);
  return <group {...(p as object)} scale={k}><Model name={name} /></group>;
}
