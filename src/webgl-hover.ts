/* =====================================================================
   WebGL image hover (OGL)
   ---------------------------------------------------------------------
   One small <canvas> follows the cursor over the project list. It is moved
   with transform only (compositor-friendly). Inside, a fragment shader
   draws the project cover and bends / RGB-splits it based on how fast the
   cursor is moving — so the image "lags and stretches" like it has mass.

   Why OGL? ~10x smaller than three.js, and for one textured quad we don't
   need a scene graph — just Renderer + Program + Mesh.

   Only started when: WebGL works, the device has a real hover pointer,
   and the user has NOT asked for reduced motion (checked by the caller).
   ===================================================================== */
import { Renderer, Program, Mesh, Triangle, Texture } from 'ogl';
import { gsap } from 'gsap';

const vertex = /* glsl */ `
  attribute vec2 uv;
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0); // full-canvas triangle, no camera needed
  }
`;

const fragment = /* glsl */ `
  precision highp float;
  uniform sampler2D tMap;   // cover of the row under the cursor
  uniform sampler2D tPrev;  // cover of the previous row (wiped away by uProgress)
  uniform vec2  uVel;       // cursor velocity, roughly -1..1 per axis
  uniform float uAlpha;     // fade in/out
  uniform float uTime;
  uniform float uProgress;  // 0 → 1: wipe from tPrev to tMap when the row changes
  uniform float uScale;     // < 1 → image drawn smaller; tweened back to 1 = a "pop" on enter
  varying vec2 vUv;

  // RGB split along the velocity direction (chromatic aberration).
  vec3 split(sampler2D t, vec2 uv, vec2 shift) {
    return vec3(texture2D(t, uv + shift).r, texture2D(t, uv).g, texture2D(t, uv - shift).b);
  }

  void main() {
    // 1) Inset the image so distortion has room to spill without hard clipping.
    //    Dividing by uScale zooms it: 0.9 → smaller, springing back to 1.
    vec2 uv = (vUv - 0.5) * 1.18 / uScale + 0.5;

    // 2) Bend: push pixels along the velocity, more in the middle than at the edges
    //    (sin(uv*PI) is 0 at edges, 1 at centre) → a soft "drag" curve.
    float bend = sin(uv.y * 3.14159) * sin(uv.x * 3.14159);
    uv -= uVel * bend * 0.16;

    // 3) Small living ripple so a still image isn't dead.
    uv.y += sin(uv.x * 10.0 + uTime) * 0.004 * length(uVel) * 4.0;

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;

    // 4) Row change: a soft diagonal wipe (bottom-left → top-right) from the old cover
    //    to the new one. d is each pixel's place along that diagonal (0..1); the edge
    //    sweeps past every pixel as uProgress goes 0 → 1.
    vec2 shift = uVel * 0.028;
    float d = uv.x * 0.6 + uv.y * 0.4;
    float m = smoothstep(d - 0.18, d, uProgress * 1.18);
    vec3 col = mix(split(tPrev, uv, shift), split(tMap, uv, shift), m);

    gl_FragColor = vec4(col, uAlpha);
  }
`;

/* --- Project covers ------------------------------------------------------
   No screenshots yet, so each cover is drawn on a 2D canvas in the site's
   art direction. To use a real image later: replace drawCover() output with
   an HTMLImageElement and assign it to texture.image the same way.        */
const COVERS = [
  { word: 'OOP', tags: ['JAVA', 'UML', 'PATTERNS'] },
  { word: 'SE', tags: ['REACT', 'TS', 'VITEST'] },
  { word: 'I18N', tags: ['KK', 'RU', 'EN'] },
];

function drawCover(i: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 800; c.height = 560;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#131315'; ctx.fillRect(0, 0, c.width, c.height);
  // grid
  ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;
  for (let x = 0; x <= c.width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, c.height); ctx.stroke(); }
  for (let y = 0; y <= c.height; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(c.width, y); ctx.stroke(); }
  // big word
  ctx.fillStyle = '#c6ff3a';
  ctx.font = '700 260px Oswald, Impact, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(COVERS[i].word, 40, 400);
  // tags + index
  ctx.fillStyle = '#f2f1ec';
  ctx.font = '500 30px Inter, sans-serif';
  ctx.fillText(COVERS[i].tags.join('  /  '), 46, 490);
  ctx.fillText(`0${i + 1}`, 700, 70);
  return c;
}

export async function initWebGLHover(list: HTMLElement): Promise<void> {
  // Bail out quietly on devices without hover or without WebGL.
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const W = 360, H = 252; // CSS px size of the floating canvas
  let renderer: Renderer;
  try {
    renderer = new Renderer({ width: W, height: H, dpr: Math.min(devicePixelRatio, 2), alpha: true, premultipliedAlpha: false });
  } catch { return; } // no WebGL → the list still works as plain links

  const gl = renderer.gl;
  const canvas = gl.canvas as HTMLCanvasElement;
  canvas.className = 'hover-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  gl.clearColor(0, 0, 0, 0);

  await document.fonts.ready; // make sure Oswald is loaded before drawing covers
  const textures = COVERS.map((_, i) => {
    const t = new Texture(gl, { generateMipmaps: false });
    t.image = drawCover(i);
    return t;
  });

  const program = new Program(gl, {
    vertex, fragment, transparent: true,
    uniforms: {
      tMap: { value: textures[0] }, tPrev: { value: textures[0] },
      uVel: { value: [0, 0] }, uAlpha: { value: 0 }, uTime: { value: 0 },
      uProgress: { value: 1 }, uScale: { value: 1 },
    },
  });
  const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });

  // --- Cursor following with easing ("lerp") --------------------------
  const target = { x: innerWidth / 2, y: innerHeight / 2 };
  const pos = { ...target };
  const vel = { x: 0, y: 0 };
  let running = false;

  const onMove = (e: PointerEvent) => { target.x = e.clientX; target.y = e.clientY; };
  list.addEventListener('pointermove', onMove);

  function tick(time: number) {
    // Move 15% of the remaining distance each frame → smooth trailing motion.
    const dx = target.x - pos.x, dy = target.y - pos.y;
    pos.x += dx * 0.15; pos.y += dy * 0.15;
    // Velocity = how far behind we are; ease it too so the shader doesn't jitter.
    vel.x += (gsap.utils.clamp(-1, 1, dx / 120) - vel.x) * 0.2;
    vel.y += (gsap.utils.clamp(-1, 1, -dy / 120) - vel.y) * 0.2; // flip Y: GL uv is bottom-up

    canvas.style.transform = `translate3d(${pos.x - W / 2}px, ${pos.y - H / 2}px, 0)`;
    program.uniforms.uVel.value = [vel.x, vel.y];
    program.uniforms.uTime.value = time / 1000;
    renderer.render({ scene: mesh });

    // Stop the loop once fully hidden → zero GPU cost when not hovering.
    if (running || program.uniforms.uAlpha.value > 0.001) requestAnimationFrame(tick);
    else { looping = false; canvas.style.visibility = 'hidden'; }
  }

  let looping = false; // is a rAF loop alive? (separate from "hovering", so we never start two)
  function start() {
    running = true;
    canvas.style.visibility = 'visible';
    if (!looping) { looping = true; requestAnimationFrame(tick); }
  }

  list.querySelectorAll<HTMLElement>('[data-cover]').forEach((row) => {
    row.addEventListener('pointerenter', (e) => {
      const u = program.uniforms;
      const next = textures[Number(row.dataset.cover)];
      const visible = looping && u.uAlpha.value > 0.05;
      if (visible && next !== u.tMap.value) {
        // Moving to another row while the image is on screen: wipe old → new.
        u.tPrev.value = u.tMap.value;
        u.tMap.value = next;
        gsap.fromTo(u.uProgress, { value: 0 }, { value: 1, duration: 0.75, ease: 'expo.out', overwrite: true });
      } else {
        // First appearance: no wipe, just show this cover.
        u.tPrev.value = u.tMap.value = next;
        u.uProgress.value = 1;
      }
      // Every row entry gives the image a small "pop" (drawn at 88%, springing to 100%).
      gsap.fromTo(u.uScale, { value: 0.88 }, { value: 1, duration: 0.9, ease: 'elastic.out(1, 0.6)', overwrite: true });
      if (!looping) { pos.x = target.x = e.clientX; pos.y = target.y = e.clientY; } // appear under cursor, no fly-in
      start();
      gsap.to(u.uAlpha, { value: 1, duration: 0.35, ease: 'power2.out', overwrite: true });
    });
  });
  list.addEventListener('pointerleave', () => {
    running = false; // loop keeps going until alpha reaches 0, then stops itself
    gsap.to(program.uniforms.uAlpha, { value: 0, duration: 0.3, ease: 'power2.in', overwrite: true });
  });
}
