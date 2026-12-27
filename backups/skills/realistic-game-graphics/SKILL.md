---
name: realistic-game-graphics
description: Turn a flat, plain 3D game into a realistic looking one by adding twelve named effects instead of "make it realistic". Covers procedural noise, normal mapping, roughness maps, ambient occlusion, soft directional shadows, subsurface scattering, planar reflection, water caustics, Fresnel rim light, volumetric fog, emissive bloom and ACES filmic tone mapping. Has one ready three.js file for all twelve, plus the exact built-in settings in Godot 4, Unity 6 and Unreal Engine 5. Use whenever someone says a 3D game or scene looks flat, plain, cheap, like plastic or like a prototype, asks for better graphics, lighting, shadows, water, fog, glow or materials, or says "make it look real" or "make it prettier", even if they name no effect.
license: MIT
---

# Realistic Game Graphics

"Make it realistic" says nothing about what to change, so you get the same flat scene with brighter colours. Name the effects
instead. These are the twelve that matter most, in order, with code that works.

**You need** a 3D game or scene that runs. The ready code is for **three.js** (r182 or newer with `WebGLRenderer`, tested
on r186). For **Godot 4, Unity 6 and Unreal Engine 5** there is a table with the built-in setting for each effect.

## The twelve

| | Effect | Say this | You need it when | Usual mistake |
|---|---|---|---|---|
| 1 | Procedural noise | "Break up every flat colour with procedural noise." | Each object is one flat colour | Pattern too small, so it sparkles |
| 2 | Normal mapping | "Add normal mapping so light catches every bump." | Rock and ground look like smooth plastic | Too strong: rock turns into crumpled foil |
| 3 | Roughness map | "Vary the roughness: polished edges, dull cracks." | Everything shines the same | All shiny. Most things sit between 0.6 and 0.95 |
| 4 | Ambient occlusion | "Add ambient occlusion in corners and where things touch." | Objects look pasted on the floor | A dark halo around everything |
| 5 | Soft directional shadows | "Add soft directional shadows from a low sun at the side." | Things seem to float | One shadow map over the whole world, so edges turn blocky |
| 6 | Subsurface scattering | "Let light glow through leaves, cloth and skin." | Leaves and flags look like painted card | Using it on solid things |
| 7 | Planar reflection | "Make the water a planar reflection." | Water is a blue sheet | A perfect mirror. Looking down you see the bottom |
| 8 | Water caustics | "Add moving caustics on the bottom." | The bottom looks dead | Showing them in the shade or above the water |
| 9 | Fresnel rim light | "Give the hero a Fresnel rim light from the sun." | The hero melts into the background | An outline all round, wherever the sun is |
| 10 | Volumetric fog | "Add thin volumetric fog with sun shafts." | Far things look as crisp as near ones | Too thick. The farthest shape must stay readable |
| 11 | Emissive bloom | "Make lamps, fire and eyes emissive, with bloom." | Lights look like stickers | The whole picture glows, not just the lights |
| 12 | ACES filmic tone mapping | "Finish with ACES filmic tone mapping." | Bright areas burn to flat white | Doing it twice, or before the bloom |

## How to work

1. **Look first.** Run the game, choose one view with ground, the hero, something far away and any water, and take a picture. Keep that
   exact camera for every later picture. Note the engine and version, how tall the hero is in scene units, and the lights and materials.
2. **Respect the style.** "Make it realistic" is a yes to everything here. Without it, a game that is flat on purpose (cel shaded, clean
   low poly, pixel art) keeps its shapes and surfaces: 4, 5, 10, 11 and 12 suit almost any style. Keep the game's own colours either way.
3. **Light first:** 5 and 12. No material looks right in flat light. Remove the plain ambient light. Put the sun to one side.
   A little behind the camera it lights faces and house fronts. A little beyond the hero it gives glowing edges and long shadows. Right behind the
   camera everything is flat again.
4. **Shapes and surfaces:** the list below, then 1, 2, 3. Ground first because it fills the screen, then the big things, then the hero.
5. **Special materials:** 6 and 9. **Water:** 7 and 8. **Air and lens:** 4, 10, 11.
6. **Judge every step with the same picture.** Cannot see an effect? Raise it. Is it the first thing you notice? Lower it.
7. **Finish** with the before and after pictures and the frame time. Say which effects you left out and why: no water,
   no 7 and 8.

## Shapes

Effects on cones, sticks and sharp boxes still look like a prototype. Spend as much time here as on the effects:

- **Grass:** tens of thousands of blades drawn as instances, not hundreds. Narrow at the top, bent, dark at the root, in tufts, moving in the wind.
- **Trees:** branches with small cards of needles or leaves instead of cones. Bark, and a trunk that widens at the ground.
- **Buildings:** separate tiles, planks, beams and stones, each a little lighter or darker and slightly crooked. Frames around doors and windows.
- **Edges:** round every box, nothing real is that sharp.
- **Rocks and ground:** smooth, then uneven, with small stones and tufts where big things touch the ground.
- **Hero:** fur (make the skin under it smaller first and keep it off the eyes), folds, seams, eyes that shine. Same outline and colours.

## three.js: add it

Copy the code out of this file with a command, do not retype it. Run this in the folder of the game's main script. Fix the path if
the skill is elsewhere:

```bash
awk '/^```js looks.js/{p=1;next} /^```/{p=0} p' ~/.claude/skills/realistic-game-graphics/SKILL.md > looks.js
```

Then connect it. You can stop and look after any step:

```js
import * as THREE from 'three';
import * as L from './looks.js';

L.world.unit.value = 1; // hero height in scene units / 1.8. All sizes below are in metres and follow this
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

// Light (5). First remove the old AmbientLight, HemisphereLight, scene.fog, scene.background and scene.environment.
const sun = new THREE.DirectionalLight(); // or the one the game already has
scene.add(sun);
const side = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 2); // from the left, a little behind you. 1.2: a little ahead. Minus: from the right
const sky = L.sunAndSky(renderer, scene, sun, { direction: [side.x, 0.65, side.z] }); // 0.65: how high the sun is

// Surfaces (1, 2, 3, 6, 9). Always assign the result back. 'world' for things that never move, 'object' for things that do.
ground.material = L.surface(ground.material, { space: 'world', tile: 3.4, second: 0xc9743c, contrast: 0.35, bump: 0.35, gloss: 0.2 });
hero.traverse((o) => { if (o.isMesh) o.material = L.surface(o.material, { space: 'object', tile: 1, contrast: 0.2, bump: 0.06, gloss: 0.5, rim: 1 }); });

// Water (7, 8): any flat geometry, and the height of the surface. Remove the old water mesh.
const lake = L.water(new THREE.PlaneGeometry(12, 9), -0.2);
lake.position.x = 3; lake.position.z = 2;
scene.add(lake);

// Shadows. Then set castShadow = false again on blades of grass, fur and things that glow. They still receive.
scene.traverse((o) => { if (o.isMesh && o !== sky.dome && o !== lake) o.castShadow = o.receiveShadow = true; });

// Occlusion, fog, bloom, tone mapping (4, 10, 11, 12)
const looks = L.createLooks(renderer, scene, camera, sun);
Object.assign(window, { L, looks }); // for the browser console. Remove it at the end

// In the game loop, instead of renderer.render(scene, camera):
sky.follow(hero.position);
looks.render(dt); // dt = seconds since the last frame

// When the window changes size, after renderer.setSize and camera.updateProjectionMatrix:
looks.setSize(innerWidth, innerHeight);
```

**React Three Fiber:** take `gl`, `scene` and `camera` from `useThree()`, set up once in `useEffect`, and draw with
`useFrame((_, dt) => looks.render(dt), 1)`. The 1 switches its own drawing off.

**Water.** `water()` lays the geometry flat itself. The ground must dip below the surface, about a metre for a pond, or there is no bottom to see.
Only materials from `surface()` get caustics, depth colour, a wet edge and foam. Options and defaults: `deep` colour of deep water (`0x1d3a3c`),
`murk: 0.15` from 0 clear to 1 muddy, `ripple: 0.35`, `foam: 0`, `quality: 0.5` of the mirror. For a sea: `deep: 0x0f4c5e, ripple: 1, foam: 1`, a
plane twice as wide as the camera's `far`, and ground that drops deep below the water before it ends.

**Air and lens.** Options of `createLooks`: `exposure: 1.15`; `bloom: 0.3`, `bloomRadius: 0.6`, `bloomFrom: 1.5` how bright a thing must be to
glow; `aoStrength: 1.6` (0.7 with dense grass or fur), `aoRadius: 0.7`; fog `density: 0.0025`, `base: 0` height of the ground in scene units,
`falloff: 0.1` how fast it thins out above that, `shafts: 1` how much the sun shows in it, `far: 120`.

**Lamps, fire, eyes, screens (11):** `material.emissive.set(0xffa53a); material.emissiveIntensity = 6;` An intensity of 1 never glows.
`MeshBasicMaterial` has no `emissive`: swap it for a `MeshStandardMaterial`. A lamp that should light things needs a `PointLight` next to it.

**Shapes in three.js:** `InstancedMesh` with `setColorAt` for grass, tiles and stones, `RoundedBoxGeometry` from
`three/addons/geometries/RoundedBoxGeometry.js` for boxes. To smooth faceted rocks, delete the `normal` and `uv` attributes, then `mergeVertices`
(`three/addons/utils/BufferGeometryUtils.js`), `computeVertexNormals()` and `material.flatShading = false`, all before `surface()`.
Normals of blades and leaf cards point up. Wind: a material's own `onBeforeCompile`, set before `surface()`, that moves `transformed.xz` after
`#include <begin_vertex>`, with `L.world.time` as the clock.

### Indoors, caves, dungeons

Dim moonlight from above, lamps, and a room that lights itself. Use this in place of the light and air above:

```js
const sky = L.sunAndSky(renderer, scene, sun, { direction: [-0.9, 2, -0.3], color: 0x9cc8ff, intensity: 2.5, softness: 8,
  zenith: 0x0a1c30, horizon: 0x34506a, ground: 0x4a3a30, skyLight: 0.3, area: 30 });
sky.dome.visible = false; scene.background = new THREE.Color(0x030305);
const middle = new THREE.Vector3(0, 1.3, 0); // of the room
flames.forEach((flame, i) => { // the glowing meshes. They cast no shadow themselves
  const lamp = new THREE.PointLight(0xffa05a, 10 * L.world.unit.value ** 1.5, 0, 1.5);
  flame.getWorldPosition(lamp.position).lerp(middle, 0.12); scene.add(lamp); // off the wall, or every bump looks huge
  lamp.castShadow = i < 2; lamp.shadow.radius = 3; lamp.shadow.bias = -0.002; lamp.shadow.normalBias = 0.03;
});
const looks = L.createLooks(renderer, scene, camera, sun, { indoors: true, density: 0.03, falloff: 0.6, shafts: 12 });
L.roomLight(renderer, scene, middle); // last. Now metal mirrors the room
```

For one beam through a hole in the roof, lay boxes over the room with `new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })`
and `castShadow = true`. You look through them, the moon does not. Leave a gap of 2 to 5 m, and use `intensity: 5` and `shafts: 25`.

### Recipes for `surface()`

Starting points, each one checked in a render. `tile` is the size of the pattern in metres. `second` is a colour that appears in patches:
keep it close to the base colour, and leave it out where a mesh has a texture or several colours. `thin` lets light through, tinted
`thinColor`. `grain` stretches the pattern along the axis with the small number.
`level: 1.4` paints everything below that height in `second`, with a ragged edge: sand under a meadow, rock under snow. Add `patches: 0`.

| Surface | Base colour | Options |
|---|---|---|
| Sand | `0xe0a060` | `tile: 3.4, second: 0xc9743c, contrast: 0.35, bump: 0.35, gloss: 0.2` |
| Rock | `0x8a8178` | `tile: 4.2, second: 0x5b5148, patches: 0.7, contrast: 0.75, bump: 0.95, gloss: 0.3, rim: 0.15` |
| Stone wall or floor | `0x8d8779` | `tile: 2.1, second: 0x5b5148, contrast: 0.7, bump: 0.5, gloss: 0.4` |
| Grass ground. Soil: colour `0x6b4a30`, `second: 0x3e2a1a` | `0x5f8a34` | `tile: 2.2, second: 0x8a8f3a, contrast: 0.8, bump: 0.7, gloss: 0.15` |
| Roof tiles, brick | `0xb4482f` | `space: 'object', tile: 0.8, second: 0x8a3a26, patches: 0.35, contrast: 0.45, bump: 0.2, gloss: 0.3` |
| Snow | `0xf0f4fa` | `tile: 3, second: 0xcfdcf0, contrast: 0.08, bump: 0.25, gloss: 0.4, thin: 0.25, thinColor: 0x9fc4ff` |
| Concrete, plaster | `0x9a9a96` | `tile: 2.4, second: 0x6f6d68, contrast: 0.35, bump: 0.2, gloss: 0.25` |
| Wood. Bark: `tile: 0.9, contrast: 0.9, bump: 0.9` | `0x9a6a3a` | `space: 'object', tile: 1.1, second: 0x6d4826, patches: 0.5, contrast: 0.8, bump: 0.4, gloss: 0.3, grain: [1, 0.15, 1]` |
| Leaves, needles, grass | `0x5d8f3a` | `space: 'object', tile: 0.5, contrast: 0.3, bump: 0.1, gloss: 0.1, thin: 0.45, thinColor: 0x9fcf3a` |
| Cloth, flags | `0xd8262c` | `space: 'object', tile: 1.6, contrast: 0.12, bump: 0.08, gloss: 0.1, thin: 0.35, thinColor: 0xff2412` |
| Fur, hairs as blades | `0xe8792e` | `space: 'object', tile: 0.5, contrast: 0.1, bump: 0, gloss: 0.2, thin: 0.25, thinColor: 0xff9a4a, rim: 1` |
| Skin | `0xd9a07c`, roughness 0.55 | `space: 'object', tile: 0.6, second: 0xc77f63, patches: 0.35, contrast: 0.12, bump: 0.06, gloss: 0.25, thin: 0.15, thinColor: 0xff5a30, rim: 0.5` |
| Painted metal, plastic | `0x2f7fd0`, roughness 0.5 | `space: 'object', tile: 1, contrast: 0.2, bump: 0.06, gloss: 0.5, rim: 1` |
| Iron, armour. Rust: `second: 0x7a3d1c, patches: 0.9` | `0x9aa0a8`, metalness 0.8, roughness 0.4 | `space: 'object', tile: 1.3, second: 0x4c3626, patches: 0.5, contrast: 0.3, bump: 0.1, gloss: 0.3, rim: 0.7` |

Models with textures: `contrast: 0.15, bump: 0.1`.

### Times of day

The defaults are a clear afternoon. Height is the middle number of `direction`.

| | `sunAndSky` | `createLooks` |
|---|---|---|
| Golden hour, height 0.55, `side` turned by 0.6 instead of 2 | `color: 0xffd2a0, intensity: 5, zenith: 0x3a6fb4, horizon: 0xf6d8b4, skyLight: 0.45` | `density: 0.006, shafts: 1.5, exposure: 1` |
| Overcast, height 2 | `color: 0xe8eef5, intensity: 1.1, softness: 12, zenith: 0x9aa7b5, horizon: 0xb4bcc4, skyLight: 0.8, clouds: 1` | `density: 0.006, shafts: 0` |
| Night, height 0.75 | `color: 0x9db8ff, intensity: 1.3, softness: 5, zenith: 0x0a1636, horizon: 0x2b426e, ground: 0x1a1c26, skyLight: 0.5` | `density: 0.01, exposure: 1.4` |

`clouds` goes from 0 to 1 (0.65). `ground` is the colour the floor bounces up (`0x8a7a68`): set it to the colour of your own ground.

### Check each effect

- `L.on.ao.value = 0` turns one effect off, `1` on, `0.7` makes it weaker. Names: `noise normal rough ao shadow sss mirror caustics rim fog bloom aces`.
  Same picture with one switch off: if nothing changes, that effect is too weak or not connected. Only `rough` hardly shows on
  matte things in daylight. Leave it: more gloss looks wet.
- `looks.air.show.value = 1` shows only the occlusion (flat ground light grey, corners dark), `2` only the fog, `0` is normal.
- Live values: `L.knobs(mesh.material).lkBump.value`, `looks.air.density.value`, `looks.bloom.value`.

### When something looks wrong

| You see | Do this |
|---|---|
| Washed out, grey | Lower `density`, then `skyLight` |
| Too dark | Raise `exposure` to 1.4. Does `direction` point up from the scene towards the sun? |
| Dark fronts, glaring ground or water | The sun is too far ahead. Turn `side` by 2 |
| Colours darker than before | Shade and ACES do that. Lighten the base colours by a fifth |
| Everything glows | Raise `bloomFrom` to 2, or lower the sun `intensity` |
| Dirty, dark grass or fur | `aoStrength: 0.7`, and no shadows from the blades |
| Blocky shadow edges | Make `area` smaller (metres around the hero with shadows, default 40) and call `sky.follow` every frame |
| Stripes on sunny surfaces | Double `sun.shadow.normalBias` |
| Pattern slides over a moving thing | Use `space: 'object'` |
| One object did not change | It has its own `ShaderMaterial` (left alone on purpose), or the result was not assigned back |
| Black screen, shader error | three is older than r182, or the game uses `WebGPURenderer`. This file works with neither |
| Fog or occlusion in the wrong place | Turn off `logarithmicDepthBuffer` and `reversedDepthBuffer` in the renderer |

**Limits:** one sun with shadows, one water height. For `WebGPURenderer` use three's own nodes: `triplanarTexture`, `bumpMap`,
`ao`, `reflector`, `godrays`, `bloom`, `acesFilmicToneMapping`.

### If it runs slowly

Measure first: time 30 calls of `looks.render(0.016)` followed by one `gl.readPixels` of a single pixel, which makes the clock wait for the
graphics chip. 16 ms a frame is 60 frames a second. An Apple M5 Pro took about 4 ms for a desert with a pond at 1920x1080: mirror 0.9, occlusion with fog 0.9,
bloom 0.6. The `L.on` switches save no time. Cut in this order:

1. `renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))`, then 1. Call `looks.setSize` after it.
2. Water `quality: 0.25`. No grass in the mirror: `grass.layers.set(1); camera.layers.enable(1)`. 62,000 blades took 3 ms, mirrored 5.
3. `shadowSize: 1024` in `sunAndSky`, and shadows from fewer lamps.
4. `looks.composer.passes[1].enabled = false` removes occlusion and fog. Put back plain `scene.fog`.

### The code

```js looks.js
// looks.js: twelve graphics upgrades for three.js r182 or newer with WebGLRenderer.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

// One switch per look, 0 to 1.
export const on = {};
for (const k of ['noise', 'normal', 'rough', 'ao', 'shadow', 'sss', 'mirror', 'caustics', 'rim', 'fog', 'bloom', 'aces']) on[k] = { value: 1 };

// Shared: change a value once and all materials follow.
export const world = {
	unit: { value: 1 }, // scene units per metre: hero height / 1.8. Set it first
	time: { value: 0 },
	waterY: { value: -1e6 },
	pool: { value: new THREE.Vector4() }, // where the water is: middle x, z and half its size
	deep: { value: new THREE.Color() }, // the colour of deep water in the present light
	foam: { value: 0 },
	murk: { value: 0 },
	sunDir: { value: new THREE.Vector3(0.4, 0.5, -0.7).normalize() },
	sunColor: { value: new THREE.Color(1, 0.8, 0.6) },
	haze: { value: new THREE.Color(0.28, 0.22, 0.15) },
	detail: { value: bakeDetail() },
};

// One tiling picture for looks 1, 2, 3 and 8. Red, green: slope. Blue: height. Alpha: a net of light.
function bakeDetail(n = 512) {
	let seed = 11;
	const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
	const wrap = (a, m) => ((a % m) + m) % m, ease = (t) => t*t*(3 - 2*t);
	const layer = (m) => { // smooth noise that repeats after m cells
		const v = Float32Array.from({ length: m*m }, rnd), at = (a, b) => v[wrap(a, m) + wrap(b, m)*m];
		return (x, y) => {
			x *= m; y *= m;
			const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), w = ease(y - j);
			return (at(i, j)*(1 - u) + at(i + 1, j)*u)*(1 - w) + (at(i, j + 1)*(1 - u) + at(i + 1, j + 1)*u)*w;
		};
	};
	const soft = [3, 6, 12, 24, 48, 96, 192].map(layer), hard = [5, 10, 21, 43, 85].map(layer);
	const bend = [4, 4, 9, 9].map(layer), dots = Array.from({ length: 64 }, () => [rnd(), rnd()]);
	const height = new Float32Array(n*n), net = new Float32Array(n*n);
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
		const u = x/n, v = y/n, a = bend[0](u, v) - 0.5, b = bend[1](u, v) - 0.5;
		const p = u + a*0.06 + (bend[2](u, v) - 0.5)*0.05, q = v + b*0.06 + (bend[3](u, v) - 0.5)*0.05;
		let h = 0;
		soft.forEach((f, k) => { h += f(p, q)*0.6 ** k; }); // soft hills
		hard.forEach((f, k) => { h += Math.min(0.22, Math.abs(f(p, q) - 0.5))*1.7*0.62 ** k; }); // sharp creases
		height[x + y*n] = h;
		let near = 9, next = 9; // bright where two dots are equally far away: a net
		const cx = (u + a*0.2)*8, cy = (v + b*0.2)*8;
		for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
			const gx = Math.floor(cx) + i, gy = Math.floor(cy) + j, dot = dots[wrap(gx, 8) + wrap(gy, 8)*8];
			const d = Math.hypot(gx + dot[0] - cx, gy + dot[1] - cy);
			if (d < near) { next = near; near = d; } else if (d < next) next = d;
		}
		net[x + y*n] = Math.exp((near - next)*5);
	}
	let mean = 0, dev = 0;
	for (const v of height) mean += v/height.length;
	for (const v of height) dev += (v - mean) ** 2/height.length;
	dev = Math.sqrt(dev);
	const px = new Uint8Array(n*n*4), byte = (v) => Math.max(0, Math.min(255, Math.round(v*255))), at = (x, y) => height[wrap(x, n) + wrap(y, n)*n];
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
		const dx = at(x + 1, y) - at(x - 1, y), dy = at(x, y + 1) - at(x, y - 1);
		px.set([byte(0.5 + dx/dev*0.9), byte(0.5 + dy/dev*0.9), byte(0.5 + (at(x, y) - mean)/dev*0.17), byte(net[x + y*n])], (x + y*n)*4);
	}
	return Object.assign(new THREE.DataTexture(px, n, n), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
}

// == Looks 1, 2, 3, 6, 8, 9: patch a material. Always assign the result.
const done = new WeakMap(), values = new WeakMap(), asked = new WeakMap();
export const knobs = (mat) => values.get(mat);

export function surface(mat, options = {}) {
	if (Array.isArray(mat)) return mat.map((m) => surface(m, options));
	if (done.has(mat)) { // shared: patched once
		const first = done.get(mat);
		if (JSON.stringify(options) !== asked.get(first)) console.warn('looks: this material already has a surface. Clone it before you give it other options.', first.name);
		return first;
	}
	if (mat.isShaderMaterial) return mat; // someone's own shader: leave it alone
	const old = mat;
	if (!mat.isMeshStandardMaterial) {
		mat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
		THREE.Material.prototype.copy.call(mat, old);
		for (const k of ['color', 'emissive', 'normalScale']) if (old[k]) mat[k].copy(old[k]);
		for (const k of ['map', 'alphaMap', 'normalMap', 'bumpMap', 'bumpScale', 'aoMap', 'lightMap', 'emissiveMap', 'emissiveIntensity', 'flatShading', 'wireframe', 'fog']) if (old[k] != null) mat[k] = old[k];
		mat.onBeforeCompile = old.onBeforeCompile;
	}
	const { space = 'world', tile = 3, second = null, patches = 0.6, level = -1e6, contrast = 0.5, bump = 0.6, gloss = 0.35, grain = [1, 1, 1], thin = 0, thinColor = null, rim = 0 } = options;
	const v = (value) => ({ value });
	const u = {
		lkTile: v(tile), lkSecond: v(new THREE.Color(second ?? mat.color)), lkPatches: v(second === null ? 0 : patches), lkLevel: v(level), lkContrast: v(contrast), lkBump: v(bump), lkGloss: v(gloss),
		lkGrain: v(new THREE.Vector3(...grain)), lkThin: v(thin), lkThinColor: v(new THREE.Color(thinColor ?? mat.color)), lkRim: v(rim),
		lkTex: world.detail, lkUnit: world.unit, lkTime: world.time, lkSun: world.sunDir, lkWaterY: world.waterY, lkPool: world.pool, lkDeep: world.deep, lkFoam: world.foam, lkMurk: world.murk,
		onNoise: on.noise, onNormal: on.normal, onRough: on.rough, onSss: on.sss, onCaustics: on.caustics, onRim: on.rim,
	};
	const before = mat.onBeforeCompile;
	mat.onBeforeCompile = (sh, renderer) => {
		before.call(mat, sh, renderer);
		Object.assign(sh.uniforms, u);
		sh.vertexShader = sh.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec3 vLkP, vLkN, vLkW; uniform float lkUnit, lkThin; uniform vec3 lkGrain, lkSun;')
			.replace('#include <project_vertex>', `#include <project_vertex>
			mat4 lkM = modelMatrix;
			#ifdef USE_BATCHING
				lkM = lkM*batchingMatrix;
			#endif
			#ifdef USE_INSTANCING
				lkM = lkM*instanceMatrix;
			#endif
			vLkW = (lkM*vec4(transformed,1.)).xyz;
			${space === 'world'
				? 'vLkP = vLkW/lkUnit; vLkN = mat3(lkM)*objectNormal;'
				: 'vLkP = position*vec3(length(lkM[0].xyz), length(lkM[1].xyz), length(lkM[2].xyz))/lkUnit; vLkN = normal;'}
			vLkP *= lkGrain;`)
			.replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace('vec4 shadowWorldPosition;', // a leaf or a flag must not shade itself, or no light comes through
				'vec4 shadowWorldPosition; if (lkThin > 0. && dot(shadowWorldNormal, lkSun) < 0.) shadowWorldNormal = -shadowWorldNormal;'));
		sh.fragmentShader = sh.fragmentShader
			.replace('#include <common>', `#include <common>
			varying vec3 vLkP, vLkN, vLkW;
			uniform sampler2D lkTex;
			uniform vec3 lkSecond, lkThinColor, lkSun, lkDeep;
			uniform vec4 lkPool;
			uniform float lkUnit, lkTile, lkPatches, lkContrast, lkBump, lkGloss, lkThin, lkRim, lkTime, lkWaterY, lkFoam, lkMurk, lkLevel, onNoise, onNormal, onRough, onSss, onCaustics, onRim;
			float lkMask, lkRound, lkDown, lkWet;
			vec4 lkBig, lkMid, lkFine;
			vec3 lkS0, lkS1, lkS2, lkS3;
			vec4 lkRead(vec3 p, vec3 w, out vec3 slope) { // read the pattern from three sides: no UVs needed
				vec4 a = texture2D(lkTex, p.zy), b = texture2D(lkTex, p.xz), c = texture2D(lkTex, p.xy);
				vec2 x = a.rg*2. - 1., y = b.rg*2. - 1., z = c.rg*2. - 1.;
				slope = vec3(0.,x.y,x.x)*w.x + vec3(y.x,0.,y.y)*w.y + vec3(z.x,z.y,0.)*w.z;
				return a*w.x + b*w.y + c*w.z;
			}
			float lkNet(vec2 p) {
				return min(texture2D(lkTex, p + lkTime*vec2(.021,.013)).a, texture2D(lkTex, p*1.27 + .37 - lkTime*vec2(.017,.023)).a);
			}`)
			.replace('#include <color_fragment>', `#include <color_fragment>
			vec3 lkW = pow(abs(normalize(dot(vLkN, vLkN) < 1e-6 ? cross(dFdx(vLkP), dFdy(vLkP)) : vLkN)), vec3(4.));
			lkW /= lkW.x + lkW.y + lkW.z;
			lkBig = lkRead(vLkP/(lkTile*6.3) + .17, lkW, lkS0);
			vec4 lkAlt = lkRead(vLkP/(lkTile*-1.7) + .41, lkW, lkS3); // two sizes in patches, so no repeat shows
			float lkSwap = smoothstep(.42, .58, lkBig.b);
			lkMid = mix(lkRead(vLkP/lkTile, lkW, lkS1), lkAlt, lkSwap);
			lkS1 = mix(lkS1, -lkS3, lkSwap);
			float lkNear = 1. - smoothstep(.01, .05, length(fwidth(vLkP))/(lkTile*.21)); // fine detail fades out before it turns into dots
			lkFine = mix(vec4(.5), lkRead(vLkP/(lkTile*.21) + .53, lkW, lkS2), lkNear);
			lkS2 *= lkNear;
			// 1. procedural noise: patches of a second colour, dark cracks, light ridges
			float lkEven = lkBig.b*.62 + lkMid.b*.38;
			lkMask = max(onNoise*lkPatches*smoothstep(.36, .64, lkEven), smoothstep(-.1, .1, (lkLevel - vLkW.y)/lkUnit + (lkEven + lkFine.b*.3 - .65)*1.6)); // all of it below the level
			diffuseColor.rgb = mix(diffuseColor.rgb, lkSecond, lkMask);
			diffuseColor.rgb *= max(.15, 1. + onNoise*lkContrast*((lkMid.b - .5)*1.7 + (lkFine.b - .5)*1.1 + (lkBig.b - .5)*.7));
			// metres under water, a dark wet band above it, foam
			lkDown = (lkWaterY - vLkW.y)/lkUnit - 1e3*max(0., length(max(abs(vLkW.xz - lkPool.xy) - lkPool.zw, 0.))/lkUnit - .1);
			lkWet = smoothstep(-.09, 0., lkDown + (lkBig.b - .5)*.08);
			diffuseColor.rgb *= 1. - .35*lkWet;
			if (lkFoam > 0.) {
				float at = lkDown - .06*sin(lkTime*.8 + lkBig.b*14.), line = smoothstep(.07, .02, abs(at))*smoothstep(.4, .55, lkFine.b);
				float lace = smoothstep(-.02, .05, at)*smoothstep(.6, .1, at)*smoothstep(.3, .8, lkNet(vLkW.xz/lkUnit*.3))*.8;
				diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95), lkFoam*max(line, lace));
			}`)
			.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
			// 3. roughness map: ridges polished, cracks dull
			roughnessFactor = clamp(roughnessFactor + onRough*lkGloss*((.5 - lkMid.b)*2.2 + (.5 - lkFine.b)*1.2), .05, 1.);
			roughnessFactor = mix(roughnessFactor, min(roughnessFactor, .6), lkWet);`)
			.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
			roughnessFactor = mix(roughnessFactor, .9, lkMask*metalnessFactor); // rust and dirt are not metal
			metalnessFactor *= 1. - lkMask;`)
			.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
			lkRound = smoothstep(.5, 3., length(fwidth(normal))/max(length(fwidth(vViewPosition)), 1e-6)*length(vViewPosition)); // how curved the shape looks from here: 0 = flat
			{ // 2. normal mapping: tilt the surface by the slope of the pattern
				vec3 g = (lkS1 + lkS2*.55)*lkBump*lkUnit*onNormal;
				vec3 X = dFdx(-vViewPosition), Y = dFdy(-vViewPosition), r1 = cross(Y, normal), r2 = cross(normal, X);
				float det = dot(X, r1);
				normal = normalize(abs(det)*normal - sign(det)*(dot(g, dFdx(vLkP))*r1 + dot(g, dFdy(vLkP))*r2));
			}`)
			.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
			void lkDirect(const in IncidentLight light, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cN, const in PhysicalMaterial m, inout ReflectedLight r) {
				IncidentLight l = light; // l.color already includes this light's shadow
				if (lkDown > 0. && dot(l.direction, (viewMatrix*vec4(lkSun,0.)).xyz) > .999) { // 8. caustics: follow the bent ray to the surface, read the net there
					vec3 up = -refract(-lkSun, vec3(0.,1.,0.), .75);
					float net = lkNet((vLkW.xz/lkUnit + up.xz*lkDown/up.y)*.16);
					l.color *= mix(1., .35 + 5.*net*net, onCaustics*smoothstep(0., .18, lkDown)*exp(-lkDown*.35));
				}
				RE_Direct_Physical(l, P, N, V, cN, m, r);
				float nl = dot(N, l.direction);
				// 6. subsurface scattering: light from behind comes through
				float through = saturate(-nl)*.45 + pow(saturate(dot(V, -normalize(l.direction + N*.35))), 3.)*.55;
				r.directDiffuse += l.color*lkThinColor*onSss*lkThin*through*(.6 + .8*lkFine.b);
				// 9. Fresnel rim light: round edges catch light from behind, flat tops do not
				float behind = .5 - .5*dot(V, l.direction);
				r.directSpecular += l.color*onRim*lkRim*lkRound*behind*behind*behind*pow(1. - saturate(dot(N, V)), 4.)*smoothstep(-.35, .45, nl);
			}
			#undef RE_Direct
			#define RE_Direct lkDirect`)
			.replace('#include <opaque_fragment>', `
			if (lkDown > 0.) { // water swallows light, red first
				float y = dot(geometryViewDir, viewMatrix[1].xyz); // how steeply we look down
				outgoingLight = mix(lkDeep, outgoingLight, exp(-lkDown*(1. + 1./sqrt(.44 + .56*y*y))*(vec3(.5,.17,.14) + 6.*lkMurk*lkMurk)));
			}
			#include <opaque_fragment>`);
	};
	mat.customProgramCacheKey = () => 'looks-' + space + before.toString();
	if (!thin) mat.shadowSide = THREE.DoubleSide; // or a bright line shows where a rock meets the ground
	mat.needsUpdate = true;
	done.set(old, mat); done.set(mat, mat); values.set(mat, u); asked.set(mat, JSON.stringify(options));
	return mat;
}

// Three takes 5 samples of a shadow edge: grainy. Take 16.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\([\s\S]*?\) \* 0\.2;/,
	'shadow = 0.; for (int i = 0; i < 16; i++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 16, phi)*radius, shadowCoord.z))/16.;');

// Colours that follow the light.
const lakes = [], bounce = new THREE.Color(), below = { value: new THREE.Color() };
function relight() {
	const c = world.sunColor.value, h = world.haze.value;
	if (lakes.length) world.deep.value.set(lakes.at(-1).userData.deep).multiplyScalar((c.r*0.21 + c.g*0.72 + c.b*0.07)*world.sunDir.value.y*0.5 + h.g*0.7);
	below.value.copy(lakes.length ? world.deep.value : bounce);
}

// == Look 5: a low sun with soft shadows, and a sky.
export function sunAndSky(renderer, scene, sun, options = {}) {
	const { direction = [-0.95, 0.65, -0.35], color = 0xffd4a0, intensity = 5.4, softness = 4, zenith = 0x1f5cb4, horizon = 0xc9dff0, ground = 0x8a7a68, skyLight = 0.8, clouds = 0.65, shadowSize = 2048 } = options;
	const area = (options.area ?? 40)*world.unit.value, half = area/2, sh = sun.shadow;
	const dir = world.sunDir.value.set(...direction).normalize(), col = new THREE.Color(color);
	sun.color.copy(col); sun.intensity = intensity;
	world.sunColor.value.copy(col).multiplyScalar(intensity);
	world.haze.value.set(horizon).multiplyScalar(skyLight*0.75);

	renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
	sun.castShadow = true; sh.mapSize.set(shadowSize, shadowSize);
	Object.assign(sh.camera, { left: -half, right: half, top: half, bottom: -half, near: world.unit.value, far: area*4 });
	sh.camera.updateProjectionMatrix();
	sh.radius = softness; sh.normalBias = area/shadowSize*Math.max(2, softness); sh.bias = -0.0001;
	scene.add(sun.target);

	bounce.set(ground); relight();
	const sky = (disc) => new THREE.ShaderMaterial({
		side: THREE.BackSide, depthWrite: false,
		uniforms: { t: world.time, tex: world.detail, clouds: { value: clouds }, s: world.sunDir, c: { value: col }, z: { value: new THREE.Color(zenith) }, h: { value: new THREE.Color(horizon) }, g: disc ? below : { value: new THREE.Color(ground) } },
		vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*(isOrthographic ? 1e5 : 1.), 1.)).xyww; }',
		fragmentShader: `varying vec3 d; uniform vec3 s, c, z, h, g; uniform float t, clouds; uniform sampler2D tex;
			float puff(vec2 p) { return texture2D(tex, p, 1.).b*.55 + texture2D(tex, p*2.9 + .3, 1.).b*.3 + texture2D(tex, p*8.3 - t*.002, 1.).b*.15; }
			void main() {
				vec3 v = normalize(d); float a = max(dot(v, s), 0.);
				vec3 k = mix(sqrt(h), sqrt(z), pow(smoothstep(0., .5, v.y), .6)); k = k*k + c*(pow(a, 6.)*.16 + pow(a, 60.)*.45 ${disc ? '+ smoothstep(.9994, .9997, a)*30.' : ''});
				${disc ? `vec2 p = v.xz/(max(v.y, 0.) + .12)*.055 + t*.0008; float n = puff(p), lit = smoothstep(-.06, .1, n - puff(p + s.xz*.02)); // clouds: bright on the side of the sun
				k = mix(k, h*mix(vec3(.6), .7 + c, lit), smoothstep(.74 - clouds*.4, .88 - clouds*.3, n)*smoothstep(.0, .16, v.y)*.92);` : ''}
				gl_FragColor = vec4(mix(k, g, smoothstep(0., -.12, v.y)), 1.);
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
			}`,
	});
	const last = scene.getObjectByName('looks-sky'); // called again: swap the old sky
	if (last) { last.removeFromParent(); last.geometry.dispose(); last.material.dispose(); scene.environment?.dispose(); }
	const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), sky(true));
	dome.name = 'looks-sky'; dome.frustumCulled = false; dome.renderOrder = -1;
	scene.background = null; scene.add(dome);
	const small = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
	small.add(new THREE.Mesh(dome.geometry, sky(false)));
	scene.environment = pm.fromScene(small, 0.02).texture; scene.environmentIntensity = skyLight; pm.dispose();

	// Call every frame with the player's position. Whole texels, so shadow edges do not crawl.
	const m = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), inv = m.clone().invert(), p = new THREE.Vector3(), step = area/shadowSize;
	const follow = (at) => {
		p.copy(at).applyMatrix4(inv);
		p.x = Math.round(p.x/step)*step; p.y = Math.round(p.y/step)*step;
		p.applyMatrix4(m); sun.target.position.copy(p); sun.position.copy(p).addScaledVector(dir, area*2);
	};
	follow(new THREE.Vector3());
	return { dome, follow };
}

// == Look 7: water that mirrors the scene.
export function water(geometry, y, { deep = 0x1d3a3c, murk = 0.15, ripple = 0.35, foam = 0, quality = 0.5 } = {}) {
	world.waterY.value = y; world.foam.value = foam; world.murk.value = murk;
	const shader = {
		name: 'LooksWater', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
		vertexShader: `uniform mat4 textureMatrix; varying vec4 q; varying vec3 w;
			void main() { q = textureMatrix*vec4(position,1.); vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }`,
		fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 color, sun, sunColor; uniform float t, ripple, unit, onMirror; varying vec4 q; varying vec3 w;
			void main() {
				vec3 V = isOrthographic ? vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z) : normalize(cameraPosition - w);
				float far = length(cameraPosition - w)/unit, r = max(ripple, .1), amp = .16, f = .45/r, turn = .4;
				vec2 at = w.xz/unit, dx = dFdx(at), dy = dFdy(at), s = vec2(0.);
				for (int i = 0; i < 9; i++) { // nine waves. Too small to see: left out, or they flicker
					vec2 dir = vec2(cos(turn), sin(turn));
					s += dir*amp*cos(dot(dir, at)*f + t*sqrt(f)*1.7 + turn)*smoothstep(2., .7, f*(abs(dot(dir, dx)) + abs(dot(dir, dy))));
					amp *= .86; f *= 1.55; turn += 2.4;
				}
				s *= ripple;
				vec3 N = normalize(vec3(-s.x,1.,-s.y));
				float F = .02 + .98*pow(1. - max(dot(normalize(vec3(-s.x*.4,1.,-s.y*.4)), V), .045 + .1*r), 5.); // looking down: the bottom. Looking across: a mirror
				vec4 k = q; k.xy += vec2(N.x, -abs(N.z))*.175/(1. + far*.021/r)*k.w;
				vec3 mirror = texture2DProj(tDiffuse, k).rgb;
				float glint = pow(max(dot(N, normalize(V + sun)), 0.), 900.)*(1.5 + .22/F);
				gl_FragColor = mix(vec4(color*3.,.8), vec4(mirror + sunColor*glint,F), onMirror);
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
			}`,
	};
	const size = (px) => Math.round(px*quality*devicePixelRatio);
	const o = new Reflector(geometry, { color: deep, clipBias: 0.003, textureWidth: size(innerWidth), textureHeight: size(innerHeight), shader });
	Object.assign(o.material.uniforms, { color: world.deep, t: world.time, unit: world.unit, sun: world.sunDir, sunColor: world.sunColor, onMirror: on.mirror, ripple: { value: ripple } });
	o.material.transparent = true; o.rotation.x = -Math.PI/2; o.position.y = y;
	o.userData.deep = deep; lakes.push(o); relight();
	const draw = o.onBeforeRender, box = new THREE.Box3();
	o.onBeforeRender = (...a) => { // where the water is
		box.makeEmpty(); for (const l of lakes) box.expandByObject(l);
		world.pool.value.set(box.min.x + box.max.x, box.min.z + box.max.z, box.max.x - box.min.x, box.max.z - box.min.z).multiplyScalar(0.5);
		o.getReflectionCamera?.(a[2]).layers.disable(1); // layer 1 is not mirrored
		draw.apply(o, a);
	};
	return o;
}

// == Looks 4 and 10: ambient occlusion, and fog with sun shafts.
export class AirPass extends Pass {
	constructor(camera, sun, { aoRadius = 0.7, aoStrength = 1.6, density = 0.0025, base = 0, falloff = 0.1, far = 120, shafts = 1, indoors = false } = {}) {
		super();
		this.camera = camera; this.sun = sun;
		this.half = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
		this.soft = this.half.clone();
		const v = (value) => ({ value }), m = () => v(new THREE.Matrix4()), unit = world.unit.value;
		this.u = {
			tColor: v(null), tDepth: v(null), tAir: v(null), tShadow: v(null), P: m(), Pi: m(), C: m(), S: m(), px: v(new THREE.Vector2()),
			aoRadius: v(aoRadius*unit), aoStrength: v(aoStrength), density: v(density/unit), base: v(base), falloff: v(falloff/unit), far: v(far*unit), shafts: v(shafts), outside: v(indoors ? 0 : 1), // air outside the shadow map: sunny outdoors, dark indoors
			fogColor: world.haze, sun: world.sunDir, sunColor: world.sunColor, onAo: on.ao, onFog: on.fog, show: v(0),
		};
		const head = `varying vec2 vUv; uniform sampler2D tColor, tDepth, tAir; uniform sampler2DShadow tShadow; uniform mat4 P, Pi, C, S; uniform vec2 px;
			uniform vec3 fogColor, sun, sunColor; uniform float aoRadius, aoStrength, density, base, falloff, far, shafts, outside, onAo, onFog; uniform int show;
			vec3 at(vec2 uv) { // where this pixel is, seen from the camera
				uv = (floor(clamp(uv, vec2(0.), 1. - px)/px) + .5)*px; vec4 p = Pi*vec4(vec3(uv, texture2D(tDepth, uv).r)*2. - 1., 1.); return p.xyz/p.w; }
			float grain() { // 16 values in every 4x4 block, which the blur cancels
				ivec2 c = ivec2(gl_FragCoord.xy) & 3; return float((c.x*4 + c.y)*7 % 16)/16.; }
			`;
		const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }';
		const quad = (body) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.u, vertexShader, fragmentShader: head + body, depthTest: false, depthWrite: false }));
		this.march = quad(`
			vec3 pick(vec3 a, vec3 b) { float x = dot(a, a), y = dot(b, b); return y == 0. || (x > 0. && x < y) ? a : b; } // the neighbour on the same surface
			float lit(vec3 w) { // is this point of the air in the sun?
				vec3 c = (S*vec4(w,1.)).xyz; return any(lessThan(c, vec3(0.))) || any(greaterThan(c, vec3(1.))) ? outside : texture(tShadow, vec3(c.xy,c.z - .0015)); }
			void main() {
				vec2 uv = (floor(gl_FragCoord.xy)*2. + .5)*px; // half size: use every second pixel exactly, or stripes appear
				vec3 p = at(uv); float g = grain(), ao = 1.; bool ortho = P[3][3] > .5;
				if (texture2D(tDepth, uv).r < .99999) { // 4. ambient occlusion: how much of the space around is blocked
					vec2 X = vec2(px.x,0.), Y = vec2(0.,px.y);
					vec3 a = at(uv + X) - p, b = p - at(uv - X), c = at(uv + Y) - p, d = p - at(uv - Y);
					vec3 N = normalize(cross(pick(a, b), pick(c, d)));
					vec2 r = aoRadius*.5*vec2(P[0][0],P[1][1])/(ortho ? 1. : max(-p.z, aoRadius*2.)); float sum = 0.;
					for (int i = 0; i < 16; i++) {
						float k = (float(i) + fract(g*5.))/16., t = float(i)*2.39996 + g*6.2832;
						vec3 v = (at(uv + vec2(cos(t), sin(t))*k*r) - p)/aoRadius;
						float vv = dot(v, v), f = max(1. - vv, 0.); sum += f*f*f*max((dot(v, N) - .04)/(.03 + vv), 0.);
					}
					ao = exp(-sum*aoStrength*.5);
				}
				// 10. volumetric fog: walk along the view ray, add fog, check if the sun reaches it
				vec3 o = ortho ? (C*vec4(p.xy,0.,1.)).xyz : C[3].xyz, d = (C*vec4(p,1.)).xyz - o;
				float L = length(d), all = 0., sunny = 0., clear = 1.; d /= L; L = min(L, far);
				for (int i = 0; i < 24; i++) {
					float t0 = L*pow(float(i)/24., 1.5), t1 = L*pow(float(i + 1)/24., 1.5); vec3 w = o + d*mix(t0, t1, g);
					float a = 1. - exp(-density*(w.y < base ? outside : exp(-(w.y - base)*falloff))*(t1 - t0));
					all += clear*a; sunny += clear*a*lit(w); clear *= 1. - a;
				}
				gl_FragColor = vec4(all,sunny,ao,-p.z);
			}`);
		const near = 'exp(-abs(k.a - z)/(abs(z)*.02)) + 1e-4', tap = 'ivec2 n = textureSize(tAir, 0) - 1; vec4 k = texelFetch(tAir, n - abs(n - abs(i + ivec2(x,y))), 0);'; // mirrored at the border of the screen
		this.blur = quad(`
			void main() { // 5x5, half weight at the rim. Stops at edges
				ivec2 i = ivec2(gl_FragCoord.xy); float z = texelFetch(tAir, i, 0).a, ws = 0.; vec3 m = vec3(0.);
				for (int y = -2; y < 3; y++) for (int x = -2; x < 3; x++) { ${tap} float w = (abs(x) == 2 ? .5 : 1.)*(abs(y) == 2 ? .5 : 1.)*(${near}); m += k.rgb*w; ws += w; }
				gl_FragColor = vec4(m/ws,z);
			}`);
		this.mix = quad(`
			void main() {
				vec3 p = at(vUv), m = vec3(0.); float z = -p.z, ws = 0.; vec2 q = (gl_FragCoord.xy - .5)*.5, f = fract(q); ivec2 i = ivec2(q);
				for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { ${tap} float w = (x == 0 ? 1. - f.x : f.x)*(y == 0 ? 1. - f.y : f.y)*(${near}); m += k.rgb*w; ws += w; }
				m /= ws;
				if (texture2D(tDepth, vUv).r > .99999) m.xy *= vec2(.3,.5); // the sky has its haze already
				vec3 c = texture2D(tColor, vUv).rgb, d = normalize((C*vec4(P[3][3] > .5 ? vec3(0.,0.,-1.) : p, 0.)).xyz);
				float ao = mix(m.z, 1., .5*smoothstep(.5, 2., dot(c, vec3(.3,.6,.1)))); // sunlit pixels keep half their light
				float g = .6, phase = (1. - g*g)/pow(1. + g*g - 2.*g*dot(d, sun), 1.5); // haze is brightest towards the sun
				c *= mix(1., ao, onAo);
				c = mix(c, c*(1. - m.x) + fogColor*m.x + sunColor*shafts*phase*m.y*.022, onFog);
				if (show == 1) c = vec3(m.z); if (show == 2) c = vec3(m.x,m.y,m.y); // one alone
				gl_FragColor = vec4(c + (grain() - .5)*.008*sqrt(max(c, 0.)), 1.); // grain hides banding
			}`);
	}
	setSize(w, h) { for (const t of [this.half, this.soft]) t.setSize(Math.ceil(w/2), Math.ceil(h/2)); this.u.px.value.set(1/w, 1/h); }
	render(renderer, write, read) {
		const u = this.u, c = this.camera, sh = this.sun.shadow;
		u.tColor.value = read.texture; u.tDepth.value = read.depthTexture; u.tAir.value = null; u.tShadow.value = sh.map?.depthTexture ?? null;
		u.P.value.copy(c.projectionMatrix); u.Pi.value.copy(c.projectionMatrixInverse); u.C.value.copy(c.matrixWorld); u.S.value.copy(sh.matrix);
		renderer.setRenderTarget(this.half); this.march.render(renderer);
		u.tAir.value = this.half.texture; renderer.setRenderTarget(this.soft); this.blur.render(renderer);
		u.tAir.value = this.soft.texture;
		renderer.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(renderer);
	}
}

// Indoors: a picture of the lit room becomes the bounced light.
export function roomLight(renderer, scene, at, strength = 1) {
	const pm = new THREE.PMREMGenerator(renderer), unit = world.unit.value, old = scene.environment;
	scene.environment = pm.fromScene(scene, 0.03, 0.05*unit, 200*unit, { position: at }).texture;
	scene.environmentIntensity = strength; old?.dispose(); pm.dispose();
}

// == Looks 11 and 12, and the whole chain.
export function createLooks(renderer, scene, camera, sun, { exposure = 1.15, bloom = 0.3, bloomRadius = 0.6, bloomFrom = 1.5, ...air } = {}) {
	const size = renderer.getSize(new THREE.Vector2());
	const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(size.x, size.y) });
	const composer = new EffectComposer(renderer, target), airPass = new AirPass(camera, sun, air), glow = new UnrealBloomPass(size.clone(), bloom, bloomRadius, bloomFrom);
	for (const p of [new RenderPass(scene, camera), airPass, glow, new OutputPass()]) composer.addPass(p);
	const setSize = (w, h) => { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); };
	setSize(size.x, size.y);
	renderer.toneMappingExposure = exposure;
	const strength = { value: bloom };
	const render = (dt = 0) => {
		world.time.value += dt;
		sun.shadow.intensity = on.shadow.value;
		glow.strength = strength.value*on.bloom.value;
		renderer.toneMapping = on.aces.value ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
		composer.render(dt);
	};
	return { composer, air: airPass.u, bloom: strength, glow, setSize, render };
}
```

## Other engines

All built in. Names are from the official docs of Godot 4.5, Unity 6 and Unreal Engine 5.

| | Godot 4 | Unity 6 | Unreal Engine 5 |
|---|---|---|---|
| 1 Noise | `NoiseTexture2D` with `FastNoiseLite` and `seamless` on. Material: `uv1_triplanar` | Shader Graph: Gradient Noise, Triplanar | Material: Noise, WorldAlignedTexture |
| 2 Normals | `normal_enabled`, `normal_texture` (a `NoiseTexture2D` with `as_normal_map` on), `normal_scale` | Lit material: Normal Map. Shader Graph: Normal From Height | Normal input, NormalFromHeightmap |
| 3 Roughness | `roughness_texture`, `roughness_texture_channel` | Smoothness, which is the opposite: 1 is a mirror | Roughness input |
| 4 Occlusion | Environment: `ssao_enabled`, `ssao_radius`, `ssao_intensity` | URP: renderer feature Screen Space Ambient Occlusion. HDRP: override Ambient Occlusion | Post Process Volume: Ambient Occlusion Intensity, Radius |
| 5 Shadows | `DirectionalLight3D`: `shadow_enabled`, `light_angular_distance` 0.5 to 2, small `directional_shadow_max_distance` | Light: Shadow Type, Soft Shadows. URP Asset: Soft Shadows quality High, Cascade Count, small Max Distance. HDRP: Angular Diameter | Directional Light: Source Angle (default 0.5357, higher is softer) with Virtual Shadow Maps |
| 6 Subsurface | Leaves, cloth: `backlight_enabled`, `backlight`. Skin, wax: `subsurf_scatter_enabled`, `subsurf_scatter_strength` | HDRP: Material Type Translucent or Subsurface Scattering, with a Diffusion Profile. URP Lit has none: add light from behind in Shader Graph | Shading Model: Two Sided Foliage for leaves, Subsurface for wax, Subsurface Profile for skin |
| 7 Reflection | No planar one. Use `ssr_enabled` with a `ReflectionProbe`, or a mirrored camera in a `SubViewport` | HDRP: Planar Reflection Probe. URP: render a mirrored camera to a texture | Planar Reflection actor, project setting "Support global clip plane for Planar Reflections". Needs Lumen off. With Lumen on, use its reflections |
| 8 Caustics | `Decal` on the bottom, moving net picture in `texture_emission` | HDRP Water Surface: Caustics. URP: animated Cookie on a light, or a Decal Projector | Directional Light: Light Function Material with a moving net |
| 9 Rim | `rim_enabled`, `rim`, `rim_tint` | Shader Graph: Fresnel Effect, Power 3 to 5, into Emission | Fresnel, Exponent 3 to 5, into Emissive Color |
| 10 Fog | `volumetric_fog_enabled`, `volumetric_fog_density` 0.01 (default 0.05 is thick), `volumetric_fog_anisotropy` 0.6. Sun: `light_volumetric_fog_energy` | HDRP: Fog override with Volumetric Fog on, also in the HDRP Asset. URP: only plain Fog | Exponential Height Fog: tick Volumetric Fog. Light: Volumetric Scattering Intensity |
| 11 Bloom | `glow_enabled`, `glow_hdr_threshold` 1. Material: `emission_enabled`, `emission_energy_multiplier` 4 or more | Volume override Bloom: Threshold, Intensity, Scatter. HDR on in the URP Asset. Material: Emission with a bright HDR colour | Post Process Volume: Bloom Intensity. Emissive Color above 1 |
| 12 ACES | `tonemap_mode` ACES, `tonemap_exposure`, `tonemap_white` about 6 | Volume override Tonemapping, Mode ACES | Built in, its filmic tone mapper matches ACES. Do not add a second one |

In Godot, 4, 7, 10 and soft shadows need the Forward+ renderer. In Unity, find out first whether the project uses URP or HDRP. In Unreal,
Lumen already gives you bounced light, so start with the sun angle, fog and materials.

On any other engine, port the matching part of the code above. Each effect in it is marked with its number.
