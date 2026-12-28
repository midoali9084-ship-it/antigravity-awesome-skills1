import { Environment, Lightformer } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useApp } from '../engine/store';
import { UI, code } from './draw';
import { toTexture, useCanvasTexture } from './bits';
import { canvas } from './draw';
import { useModel } from './Model';

function woodTexture() {
  const [c, g] = canvas(1024, 1024); g.fillStyle = '#b47b48'; g.fillRect(0, 0, 1024, 1024);
  for (let p = 0; p < 5; p++) {
    const y0 = p * 205, h = 205; g.fillStyle = `hsl(${27 + (p % 3) * 2} 45% ${46 + ((p * 7) % 5)}%)`; g.fillRect(0, y0, 1024, h);
    for (let i = 0; i < 46; i++) { const y = y0 + Math.random() * h; g.strokeStyle = `rgba(${i % 3 ? '74,42,18' : '255,222,170'},${0.05 + Math.random() * 0.11})`; g.lineWidth = 0.6 + Math.random() * 2.6; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin((x / 1024) * Math.PI * 2 + i) * 5); g.stroke(); }
    g.fillStyle = 'rgba(50,25,8,.55)'; g.fillRect(0, y0, 1024, 2.5);
  }
  const t = toTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function Classroom() {
  const o = useModel('classroom', ['wood', 'board']), lesson = useApp((s) => s.lesson), stage = useApp((s) => s.stageId), quality = useApp((s) => s.quality);
  const wood = useMemo(woodTexture, []);
  const board = useCanvasTexture(1536, 768, lesson.id, (g) => {
    g.fillStyle = '#23574a'; g.fillRect(0, 0, 1536, 768); g.globalAlpha = 0.08; for (let i = 0; i < 40; i++) { g.fillStyle = '#fff'; g.fillRect(Math.random() * 1536, Math.random() * 768, 200 + Math.random() * 300, 6 + Math.random() * 22); } g.globalAlpha = 0.93;
    g.fillStyle = '#fdfbe8'; g.textAlign = 'center'; g.font = `800 104px ${UI}`; g.fillText('رحلتي في عالم الرياضيات', 768, 220);
    g.fillStyle = '#ffd45c'; g.font = `700 74px ${UI}`; g.fillText(`${code(lesson.code)}  ${lesson.title}`, 768, 400, 1380);
    g.strokeStyle = '#fdfbe8'; g.lineWidth = 6; g.beginPath(); g.moveTo(300, 480); g.lineTo(1236, 480); g.stroke(); g.fillStyle = '#bfe6f5'; g.font = `700 62px ${UI}`; g.fillText(lesson.concepts.length > 1 ? lesson.concepts.slice(0, 3).map((c) => c.term).join('    •    ') : `محور ${lesson.strand}`, 768, 610, 1300);
  }, true);
  useEffect(() => {
    const w = o.mat('wood')!, b = o.mat('board'); w.map = wood; w.color.set('#fff'); w.roughness = 0.62; wood.repeat.set(1.5, 1); w.needsUpdate = true;
    if (b) { b.map = board; b.color.set('#fff'); b.roughness = 0.95; b.needsUpdate = true; }
    const f = o.getObjectByName('board_face') as THREE.Mesh; if (f && f.material !== b) (f as THREE.Mesh).material = new THREE.MeshStandardMaterial({ map: board, roughness: 0.95 });
  }, [o, wood, board]);
  const sun = useRef<THREE.DirectionalLight>(null), glow = useRef<THREE.PointLight>(null);
  useFrame((_, dt) => { if (sun.current) sun.current.intensity = THREE.MathUtils.damp(sun.current.intensity, stage ? 1.9 : 2.3, 2, dt); if (glow.current) glow.current.intensity = THREE.MathUtils.damp(glow.current.intensity, stage ? 14 : 3, 2, dt); });
  return (
    <>
      <color attach="background" args={['#e7d6bb']} /><fog attach="fog" args={['#ead9be', 26, 60]} />
      <directionalLight ref={sun} position={[-8, 11, 7]} color="#ffe3b8" intensity={2.3} castShadow shadow-mapSize={quality === 'high' ? [2048, 2048] : [1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={5} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={8} shadow-camera-bottom={-7} shadow-camera-near={2} shadow-camera-far={32} />
      <pointLight ref={glow} position={[2.5, 4.2, 4]} color="#fff1dc" intensity={3} distance={14} decay={1.6} />
      <Environment resolution={128} frames={1} environmentIntensity={0.5}>
        <color attach="background" args={['#8f8577']} />
        <Lightformer form="rect" intensity={5} color="#fff0d8" position={[-8, 5, 3]} scale={[7, 7, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#dcecff" position={[6, 6, 5]} scale={[6, 4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.4} color="#ffffff" position={[0, 9, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
      </Environment>
      <primitive object={o} />
      <mesh position={[0, 5, -14]} receiveShadow><planeGeometry args={[42, 24]} /><meshStandardMaterial color="#f0dfc2" roughness={1} /></mesh>
      <mesh position={[-13.2, 5, 0]} rotation-y={Math.PI / 2} receiveShadow><planeGeometry args={[34, 24]} /><meshStandardMaterial color="#ead5b3" roughness={1} /></mesh>
      <mesh position={[15, 5, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[34, 24]} /><meshStandardMaterial color="#ead5b3" roughness={1} /></mesh>
      <mesh position={[0, -6.3, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[42, 34]} /><meshStandardMaterial color="#c9ab85" roughness={0.9} /></mesh>
    </>
  );
}
