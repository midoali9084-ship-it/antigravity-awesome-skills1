import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Tool } from '../engine/types';
import { drawDial, drawTicks } from './draw';
import { useCanvasTexture } from './bits';
import { useModel } from './Model';

/** ميزان أو مخبار ثلاثي الأبعاد يعرض أي تدريج من ملف الدرس، ومؤشره أو سائله يتحرك إلى frac (٠–١). */
export function Instrument({ tool, frac, liquid = '#5bb8d8', speed = 3.5 }: { tool: Tool; frac: number; liquid?: string; speed?: number }) {
  return tool.type === 'scale' ? <Scale tool={tool} frac={frac} speed={speed} /> : <Beaker tool={tool} frac={frac} liquid={liquid} speed={speed} />;
}
function Scale({ tool, frac, speed }: { tool: Tool; frac: number; speed: number }) {
  const o = useModel('scale'), at = useRef(frac);
  const tex = useCanvasTexture(640, 640, tool.id, (g) => drawDial(g, tool, 640), true);
  const [pointer, plate, y0] = useMemo(() => {
    const p = o.getObjectByName('pointer')!, pl = o.getObjectByName('plate')!, d = o.getObjectByName('dial') as THREE.Mesh;
    d.material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0.22 }); d.castShadow = false;
    return [p, pl, pl.position.y];
  }, [o, tex]);
  useFrame((_, dt) => { at.current = THREE.MathUtils.damp(at.current, frac, speed, Math.min(dt, 0.05)); pointer.rotation.z = -at.current * Math.PI * 2; plate.position.y = y0 - Math.min(at.current * 0.05, 0.05); });
  return <primitive object={o} />;
}
function Beaker({ tool, frac, liquid, speed }: { tool: Tool; frac: number; liquid: string; speed: number }) {
  const o = useModel('beaker', ['beaker_water']), at = useRef(frac);
  const tex = useCanvasTexture(560, 700, tool.id, (g) => drawTicks(g, tool, 560, 700, 1 - 1.3 / 1.4), true);
  const water = useMemo(() => {
    const t = o.getObjectByName('ticks') as THREE.Mesh, w = o.getObjectByName('water') as THREE.Mesh;
    t.material = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }); t.renderOrder = 3; t.castShadow = false;
    w.castShadow = true; return w;
  }, [o, tex]);
  const mat = o.mat('beaker_water'), color = useMemo(() => new THREE.Color(liquid), [liquid]);
  useFrame((_, dt) => { const d = Math.min(dt, 0.05); at.current = THREE.MathUtils.damp(at.current, frac, speed, d); water.visible = at.current > 0.004; water.scale.y = 1.3 * Math.max(at.current, 0.001); mat?.color.lerp(color, 1 - Math.exp(-6 * d)); });
  return <primitive object={o} />;
}
