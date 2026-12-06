/* =====================================================================
   Custom cursor + magnetic targets
   ---------------------------------------------------------------------
   Mouse-only extra, loaded by main.ts like webgl-hover.ts: only with .motion
   (no reduced motion) and a real hover pointer. Touch / no mouse / reduced
   motion never download this file, so they keep the native cursor and
   nothing moves.

   CURSOR = two fixed, aria-hidden, pointer-events: none elements:
   - .cursor-dot  : small accent dot, follows almost exactly (the precise point)
   - .cursor-ring : thin ring that trails behind (the "weight")
   Each is positioned by GSAP quickTo on x/y (transform only); its inner <span>
   is what CSS scales for the states, so the two transforms never fight.
   States (data-state, styled in style.css):
   - hover : over a link/button → ring grows and turns accent, dot hides
   - media : over the Work list, where webgl-hover.ts already flies the project
             image after the cursor. The image IS the cursor there, so the ring
             steps aside (fades out) and only the dot stays, on top, in
             mix-blend-mode: difference so it reads on any cover colour.

   MAGNETS: nav links, KK/RU/EN, GitHub pill, the e-mail and "back to top"
   lean toward the cursor once it comes within RANGE px of their edge, and
   spring back when it leaves. Mouse only: keyboard focus never moves them,
   and the focus outlines stay exactly as styled.

   PERFORMANCE: one pointermove listener stores the mouse; one function on
   GSAP's ticker (the frame clock Lenis and ScrollTrigger already use) does the
   magnet maths, and only on frames where the mouse moved or the page scrolled.
   All listeners hang off one AbortController; if the mouse goes away (tablet
   detached from its keyboard) everything is torn down and the native cursor
   is back.
   ===================================================================== */
import { gsap } from 'gsap';

const FINE_POINTER = '(hover: hover) and (pointer: fine)';
const INTERACTIVE = 'a, button, [role="button"], label, summary, select';
const MEDIA = '.projects'; // where the WebGL hover image lives
const MAGNETS = '.nav-links a, .lang-btn, .pill, .contact-big a, .site-footer a[href="#top"]';

const RANGE = 48;     // px from the element's edge where the pull starts
const STRENGTH = 0.3; // share of the cursor's offset from the centre the element follows…
const MAX = 12;       // …capped, so the huge e-mail link moves as little as a small button

type State = '' | 'hover' | 'media';

export function initCursor(): void {
  if (!matchMedia(FINE_POINTER).matches) return;

  const root = document.documentElement;
  const ac = new AbortController();
  const { signal } = ac;

  /* ---------- Elements ---------- */
  const make = (cls: string) => {
    const el = document.createElement('div');
    el.className = cls;
    el.setAttribute('aria-hidden', 'true');
    el.append(document.createElement('span'));
    return el;
  };
  const dot = make('cursor-dot');
  const ring = make('cursor-ring');
  document.body.append(ring, dot);
  root.classList.add('has-cursor'); // CSS hides the native cursor from here on

  /* ---------- Following (quickTo = one reusable tween per axis) ---------- */
  gsap.set([dot, ring], { xPercent: -50, yPercent: -50 }); // centre on the pointer
  const dotX = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power3.out' });
  const dotY = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power3.out' });
  const ringX = gsap.quickTo(ring, 'x', { duration: 0.5, ease: 'power3.out' });
  const ringY = gsap.quickTo(ring, 'y', { duration: 0.5, ease: 'power3.out' });

  const mouse = { x: 0, y: 0 };
  let inside = false; // is the mouse in the window?
  let dirty = false;  // did something change since the last magnet check?

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return; // a touch on a hybrid laptop doesn't drive it
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (!inside) {
      // (Re)entering the window: appear right under the pointer, no fly-in from the edge.
      inside = true;
      gsap.set([dot, ring], { x: mouse.x, y: mouse.y });
      root.classList.add('cursor-in');
    }
    dotX(mouse.x); dotY(mouse.y);
    ringX(mouse.x); ringY(mouse.y);
    dirty = true;
  }, { passive: true, signal });

  root.addEventListener('pointerleave', () => {
    inside = false;
    root.classList.remove('cursor-in');
    magnets.forEach(release);
  }, { signal });

  /* ---------- States: one delegated listener for the whole page ---------- */
  let state: State = '';
  addEventListener('pointerover', (e) => {
    const t = e.target as Element;
    const next: State = t.closest(MEDIA) ? 'media' : t.closest(INTERACTIVE) ? 'hover' : '';
    if (next === state) return;
    state = next;
    dot.dataset.state = ring.dataset.state = next;
  }, { passive: true, signal });
  addEventListener('pointerdown', () => ring.classList.add('is-press'), { signal });
  addEventListener('pointerup', () => ring.classList.remove('is-press'), { signal });

  /* ---------- Magnets ---------- */
  const magnets = [...document.querySelectorAll<HTMLElement>(MAGNETS)].map((el) => ({ el, on: false }));
  magnets.forEach((m) => m.el.classList.add('magnetic'));
  // Lenis scrolls the real document, so this fires for smooth scroll too:
  // the page moved under a still mouse, so distances must be checked again.
  addEventListener('scroll', () => { dirty = true; }, { passive: true, signal });

  function release(m: { el: HTMLElement; on: boolean }) {
    if (!m.on) return;
    m.on = false;
    // Springy return: overshoots a touch, then settles.
    gsap.to(m.el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)', overwrite: true });
  }

  function update() {
    if (!dirty || !inside) return;
    dirty = false;
    // Read every box first, then write: no read/write ping-pong (layout thrashing).
    const boxes = magnets.map((m) => ({
      r: m.el.getBoundingClientRect(),
      // the box includes our own pull, so take it out to get the resting position
      x: gsap.getProperty(m.el, 'x') as number,
      y: gsap.getProperty(m.el, 'y') as number,
    }));
    magnets.forEach((m, i) => {
      const { r, x, y } = boxes[i];
      if (!r.width) { release(m); return; } // hidden (nav links on small screens)
      const dx = mouse.x - (r.left - x + r.width / 2);
      const dy = mouse.y - (r.top - y + r.height / 2);
      // Distance to the box EDGE (0 when over it), so big and small targets feel alike.
      const edge = Math.hypot(Math.max(0, Math.abs(dx) - r.width / 2), Math.max(0, Math.abs(dy) - r.height / 2));
      if (edge >= RANGE) { release(m); return; }
      m.on = true;
      const falloff = 1 - edge / RANGE; // full pull over the element, fading to 0 at RANGE
      const clamp = gsap.utils.clamp(-MAX, MAX);
      gsap.to(m.el, {
        x: clamp(dx * STRENGTH) * falloff,
        y: clamp(dy * STRENGTH) * falloff,
        duration: 0.5, ease: 'power3.out', overwrite: true,
      });
    });
  }
  gsap.ticker.add(update);

  /* ---------- Teardown: the mouse went away ---------- */
  const mq = matchMedia(FINE_POINTER);
  mq.addEventListener('change', () => {
    if (mq.matches) return;
    ac.abort();                  // every listener above, including this one
    gsap.ticker.remove(update);
    magnets.forEach((m) => {
      gsap.killTweensOf(m.el);
      gsap.set(m.el, { clearProps: 'transform' });
      m.el.classList.remove('magnetic');
    });
    gsap.killTweensOf([dot, ring]);
    dot.remove(); ring.remove();
    root.classList.remove('has-cursor', 'cursor-in'); // native cursor back
  }, { signal });
}
