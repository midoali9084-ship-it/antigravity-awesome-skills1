import * as THREE from 'three';
import { createElement } from 'react';
import { createRoot } from '@react-three/fiber';
import type { Color, Prop } from '../engine/types';
import { LESSONS } from '../engine/lessons';
import { PropMesh } from '../boards/objects';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { lessonModels, url } from './Model';

/** صور مصغّرة تُرسم مرة واحدة من النماذج نفسها، فتطابق الصورة في الصفحة ما يخرج منها. */
const done = new Map<string, HTMLCanvasElement>();
export const thumb = (n: string) => done.get(n);
const urls = new Map<string, string>();
export const thumbUrl = (n: string) => { if (!urls.has(n) && done.has(n)) urls.set(n, done.get(n)!.toDataURL()); return urls.get(n) ?? ''; };

export const propKey = (p: Prop, c?: Color) => `${p}/${c ?? ''}`;
/** كل المجسمات المبنية بالكود التي تظهر على لوحات الدروس. */
function lessonProps() { const m = new Map<string, [Prop, Color | undefined]>(), walk = (x: unknown) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { const o = x as { prop?: Prop; color?: Color }; if (o.prop) m.set(propKey(o.prop, o.color), [o.prop, o.color]); Object.values(x).forEach(walk); } }; walk(Object.values(LESSONS).map((l) => l.stages)); return [...m]; }

export async function renderThumbs(size = 288) {
  const models = [...lessonModels(), 'car'].filter((n) => !done.has(n)); if (!models.length) return;
  const loader = new GLTFLoader(), all = await Promise.all(models.map((n) => loader.loadAsync(url(n))));
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(size, size); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
  const pm = new THREE.PMREMGenerator(r), env = pm.fromScene(new RoomEnvironment(), 0.04).texture, cam = new THREE.PerspectiveCamera(24, 1, 0.01, 100);
  const props = lessonProps().filter(([k]) => !done.has(k)), kids: Record<string, THREE.Group> = {}, root = createRoot(document.createElement('canvas'));
  await root.configure({ frameloop: 'never', gl: r, size: { width: size, height: size, top: 0, left: 0 } });
  if (props.length) await new Promise<void>((ok) => root.render(createElement('group', { ref: (g: THREE.Group | null) => { if (!g) return; g.children.forEach((c, i) => { kids[props[i][0]] = c as THREE.Group; }); setTimeout(ok); } }, props.map(([k, [prop, color]]) => createElement('group', { key: k }, createElement(PropMesh, { prop, color }))))));
  const names = [...models, ...Object.keys(kids)], objects = [...all.map((g) => g.scene), ...Object.values(kids).map((k) => k.clone())]; r.setPixelRatio(1); r.setSize(size, size); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; r.shadowMap.enabled = false;
  objects.forEach((o, i) => {
    const s = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff4e0', 2.4), car = names[i] === 'car';
    s.environment = env; s.environmentIntensity = 0.7; s.add(o, sun); o.rotation.y = car ? -2.5 : 0.35; o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), R = b.getSize(new THREE.Vector3()).length() / 2;
    sun.position.set(c.x - R, c.y + 2 * R, c.z + 2 * R); sun.target.position.copy(c); s.add(sun.target);
    cam.position.copy(c).add(new THREE.Vector3(0, 0.38, 1).normalize().multiplyScalar(R / Math.sin(THREE.MathUtils.degToRad(12)) * 0.7)); cam.lookAt(c);
    r.render(s, cam);
    const k = document.createElement('canvas'); k.width = k.height = size; k.getContext('2d')!.drawImage(r.domElement, 0, 0); done.set(names[i], k);
    s.traverse((m) => { if (m instanceof THREE.Mesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  });
  env.dispose(); pm.dispose(); r.dispose(); root.unmount(); // يحرّر سياق WebGL أيضًا
}
