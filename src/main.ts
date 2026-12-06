/* Self-hosted fonts (@fontsource): bundled with the site, so no extra connection to
   Google and no render-blocking third-party CSS. Each file declares unicode-range
   per subset (latin, cyrillic, cyrillic-ext…), so a visitor only downloads the
   subsets the current language actually uses. Only the weights in use are imported. */
import '@fontsource/oswald/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import './style.css';
import 'lenis/dist/lenis.css';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { applyLang, initialLang, MARQUEE, type Lang } from './i18n';

gsap.registerPlugin(ScrollTrigger);

/* The inline script in <head> added .motion unless the user prefers reduced motion.
   Everything below that animates is behind this one flag. */
const MOTION = document.documentElement.classList.contains('motion');
/* A real mouse (not touch). Gates the cursor-driven extras: spotlight + WebGL hover. */
const FINE_POINTER = '(hover: hover) and (pointer: fine)';

/* Shared between the intro and smooth scroll, which are set up in different tasks:
   Lenis may be created before or after the intro finishes, so both sides check. */
let smooth: Lenis | null = null;
let introDone = false;

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const $$ = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];

/* ------------------------------------------------------------------ */
/* Content that depends on language                                    */
/* ------------------------------------------------------------------ */
let lang: Lang = initialLang();

/** Marquee = two identical groups side by side. Moving the track by -50%
    lands group 2 exactly where group 1 started → a seamless loop. */
function buildMarquee(l: Lang) {
  const track = $('.marquee-track');
  const words = [...MARQUEE[l], ...MARQUEE[l]]; // doubled so one group is wider than any screen
  const group = () => {
    const g = document.createElement('div');
    g.className = 'marquee-group';
    words.forEach((w) => {
      const s = document.createElement('span');
      s.className = 'marquee-item';
      s.textContent = w;
      g.appendChild(s);
    });
    return g;
  };
  track.replaceChildren(group(), group());
}

/** Split a paragraph into word spans for the scroll "read-along" effect.
    Screen readers get one clean sentence from .sr-only; the spans are aria-hidden
    so they aren't announced word-by-word. */
function splitWords(el: HTMLElement): HTMLElement[] {
  const text = el.textContent ?? '';
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = text;
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');
  const words = text.split(/\s+/).filter(Boolean).map((w, i) => {
    const s = document.createElement('span');
    s.className = 'word';
    s.textContent = w;
    if (i) visual.append(' ');
    visual.append(s);
    return s;
  });
  el.replaceChildren(sr, visual);
  return words;
}

applyLang(lang);
buildMarquee(lang);
$('#year').textContent = String(new Date().getFullYear());

/* Instructor access (footer button → sign-in dialog). The module is fetched on the
   first click only; the button stays hidden without JS (see index.html). */
const instrBtn = $<HTMLButtonElement>('.instr-open');
instrBtn.hidden = false;
instrBtn.addEventListener('click', () => {
  import('./instructor').then((m) => m.openInstructorDialog());
});

/* ------------------------------------------------------------------ */
/* Hero avatars (one outfit per language)                              */
/* ------------------------------------------------------------------ */
/* Which avatar is visible is pure CSS, keyed on <html lang> that applyLang() sets
   (style.css → "Language avatars"), so there is no extra language state here.
   All three <img> are loading="eager", so they are already downloaded. The hidden two
   have never been painted, though, so their first switch would also have to DECODE the
   image, which can flash an empty frame. decode() does that work up front, after the
   page has loaded so it doesn't compete with the first paint. */
addEventListener('load', () => {
  $$<HTMLImageElement>('.portrait-img').forEach((img) => img.decode().catch(() => { /* broken image: nothing to warm up */ }));
}, { once: true });

/* ------------------------------------------------------------------ */
/* About: words fade from dim → full while you scroll (scrub)          */
/* ------------------------------------------------------------------ */
let aboutTween: gsap.core.Tween | null = null;
function buildAboutReveal() {
  if (!MOTION) return;
  aboutTween?.scrollTrigger?.kill();
  aboutTween?.kill();
  const el = $('[data-split]');
  const words = splitWords(el);
  aboutTween = gsap.fromTo(words,
    // Start at 0.5, not lower: #f2f1ec at 50% over #0a0a0b ≈ 4.9:1 contrast, which still
    // passes WCAG AA (4.5:1), so words not reached yet are dim but still readable.
    { opacity: 0.5 },
    {
      opacity: 1,
      ease: 'none',
      stagger: 0.1,            // each word starts a bit after the previous → a "reading" wave
      scrollTrigger: {
        trigger: el,
        start: 'top 80%',      // when the paragraph's top hits 80% down the viewport…
        end: 'bottom 45%',     // …until its bottom reaches 45%
        scrub: 0.6,            // tie progress to scroll, with 0.6s of smoothing
      },
    });
}

/* ------------------------------------------------------------------ */
/* Language switch                                                     */
/* ------------------------------------------------------------------ */
$$<HTMLButtonElement>('.lang-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = btn.dataset.lang as Lang;
    if (next === lang) return;
    lang = next;
    // Hero/statement lines keep their GSAP transforms: we only swap the text inside the span.
    applyLang(lang);
    buildMarquee(lang);
    buildAboutReveal();          // text changed → re-split words and rebuild that trigger
    if (MOTION) ScrollTrigger.refresh(); // heights changed → recalc all start/end positions
  });
});

/* ------------------------------------------------------------------ */
/* Everything below is motion-only. Reduced motion stops here, with    */
/* all content already visible and the full-colour photo shown.        */
/* ------------------------------------------------------------------ */
if (MOTION) initMotion();

/* If the user flips "reduce motion" in their OS while the page is open,
   reload so the page rebuilds in the right mode (with or without animations).
   Cheaper and safer than trying to tear down every tween, trigger and WebGL context. */
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());

/* Give the browser a chance to paint / handle input between chunks of setup work.
   Each chunk then runs as its own short task instead of one long blocking one. */
const yieldToMain = () => new Promise<void>((r) => setTimeout(r, 0));

/* Startup is split into small tasks (this is what keeps Total Blocking Time low):
   task 1: the intro, the only thing visible at first, set up immediately
   task 2: smooth scroll (Lenis measures the page → layout work)
   task 3: scroll animations (each ScrollTrigger measures its element → layout work)
   Tasks 2–3 run while the loader still covers the screen, so nobody sees the difference. */
async function initMotion() {
  playIntro();
  await new Promise(requestAnimationFrame); // let the first frame (the loader) paint
  await yieldToMain();
  setupSmoothScroll();
  await yieldToMain();
  setupScrollAnimations();
  // Mouse-only extras. Phones/tablets (no hover) never run the cursor tracking and never
  // download OGL + the shader code; they keep the static spotlight from CSS.
  if (matchMedia(FINE_POINTER).matches) {
    await yieldToMain();
    setupWork();
    await yieldToMain();
    setupSpotlight();
    await yieldToMain();
    // Custom cursor + magnetic links (own chunk, same gate as the WebGL hover).
    import('./cursor').then((m) => m.initCursor());
    await yieldToMain();
    import('./webgl-hover').then((m) => m.initWebGLHover($('.projects')));
  }
}

/* Media query for the pinned horizontal Work section: a mouse (same gate as the WebGL
   hover) AND enough room for full-height panels. Below that, Work stays a vertical list. */
const WORK_H = `${FINE_POINTER} and (min-width: 860px) and (min-height: 560px)`;
/* The pin's ScrollTrigger while horizontal mode is on, so in-page links can land on its
   start (the pin adds scroll distance, so the section's own top is not where it starts). */
let workPin: ScrollTrigger | null = null;

type Reveal = (row: HTMLElement, delay?: number) => unknown;

function setupWork() {
  /* ---------- Selected work: the exhibit ----------
     Mouse devices only (the caller checks FINE_POINTER). On touch the rows are simply
     there, with no reveal and no hover effects (see style.css).

     gsap.matchMedia picks one of two layouts and owns everything it creates: when the
     window crosses the breakpoint, all tweens, ScrollTriggers and inline styles of the
     old layout are reverted (and the cleanup functions run) before the new one is built.
     - wide window   → HORIZONTAL: pinned section, panels slide sideways (setupWorkHorizontal)
     - narrower      → VERTICAL: the list with scroll reveal + kinetic skew (as before)

     REVEAL (both layouts). Each row/panel opens from the bottom through clip-path (a mask,
     not a fade), the title rises and un-skews, then number, tags and arrow follow. Only
     clip-path / opacity and transforms of elements WITHOUT a CSS transform transition are
     tweened (.p-inner, .p-main and .p-arrow have hover transitions on transform; animating
     those from GSAP would make the two fight). Everything is cleared at the end, so
     hover/focus styles are back in full control. */
  const rows = $$('.project');
  const part = (row: HTMLElement, s: string) => row.querySelector(s);
  const hide = () => {
    gsap.set(rows, { clipPath: 'inset(100% 0% 0% 0%)', '--draw': 0 });
    rows.forEach((row) => {
      gsap.set(part(row, '.p-title'), { yPercent: 70, skewY: 5, transformOrigin: '0% 100%' });
      gsap.set([part(row, '.p-num'), part(row, '.p-tags'), part(row, '.p-arrow')], { opacity: 0 });
      gsap.set(part(row, '.p-num'), { xPercent: -60 });
      gsap.set(part(row, '.p-tags'), { y: 14 });
    });
  };
  const reveal: Reveal = (row, delay = 0) => gsap.timeline({
    delay, defaults: { ease: 'expo.out' },
    onComplete: () => {
      gsap.set(row, { clearProps: 'clipPath,--draw' });
      gsap.set(row.querySelectorAll('.p-title, .p-num, .p-tags, .p-arrow'), { clearProps: 'transform,transformOrigin,opacity' });
    },
  })
    .to(row, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'expo.inOut' })
    .to(row, { '--draw': 1, duration: 1.2, ease: 'power3.inOut' }, 0)
    .to(part(row, '.p-title'), { yPercent: 0, skewY: 0, duration: 1.2 }, 0.25)
    .to(part(row, '.p-num'), { xPercent: 0, opacity: 1, duration: 0.9 }, 0.45)
    .to(part(row, '.p-tags'), { y: 0, opacity: 1, duration: 0.9 }, 0.55)
    .to(part(row, '.p-arrow'), { opacity: 1, duration: 0.6, ease: 'power2.out' }, 0.7);

  gsap.matchMedia().add({ horizontal: WORK_H, mouse: FINE_POINTER }, (ctx) => {
    if (!ctx.conditions!.mouse) return; // the mouse went away: plain list, nothing hidden
    hide();
    return ctx.conditions!.horizontal ? setupWorkHorizontal(rows, reveal) : setupWorkVertical(rows, reveal);
  });
}

/* VERTICAL list (window too small for panels). Same behaviour as before. */
function setupWorkVertical(rows: HTMLElement[], reveal: Reveal) {
  // ScrollTrigger.batch groups the rows that enter together, so they cascade.
  ScrollTrigger.batch(rows, {
    start: 'top 88%', once: true,
    onEnter: (batch) => batch.forEach((row, i) => reveal(row as HTMLElement, i * 0.14)),
  });

  /* KINETIC SKEW. While the list is on screen, scroll speed leans the titles a little
     (down = forward, up = back) and they straighten when scrolling stops. Velocity
     comes from the same Lenis -> ScrollTrigger.update pipeline as everything else.
     It skews the whole <ol> (one composited layer) rather than each title, which the
     reveal above is tweening. quickTo reuses one tween instead of creating new ones. */
  const list = $('.projects');
  const skewTo = gsap.quickTo(list, 'skewY', { duration: 0.6, ease: 'power3.out' });
  ScrollTrigger.create({
    trigger: list, start: 'top bottom', end: 'bottom top',
    onUpdate: (self) => skewTo(gsap.utils.clamp(-3, 3, self.getVelocity() / -400)),
    onToggle: (self) => { if (!self.isActive) skewTo(0); },
  });
  const straighten = () => skewTo(0);
  ScrollTrigger.addEventListener('scrollEnd', straighten);
  return () => ScrollTrigger.removeEventListener('scrollEnd', straighten);
}

/* HORIZONTAL: pin the section, slide the track of panels with the scroll.
   ONE ScrollTrigger drives it: the track's x (scrub), the "01 / 03" indicator, the
   panel reveals and the kinetic lean all come from its onUpdate. Lenis needs nothing
   new: it already feeds ScrollTrigger.update (setupSmoothScroll), and the pin simply
   adds scroll distance to the page.
   Pin distance = how far the track has to travel (its width minus the viewport), so it
   grows with the number of projects: 1 px of scroll = 1 px of sideways travel. For 3
   panels at ~60vw that is about one screen of extra scrolling: noticeable, not tiring.
   (The WebGL hover needs no change: it listens to pointer events on .projects and
   positions its canvas in viewport coordinates, so it works on the moving track.) */
function setupWorkHorizontal(rows: HTMLElement[], reveal: Reveal) {
  const section = $('#work');
  const track = $('.projects');
  const panels = [...track.children] as HTMLElement[];
  const current = $('.wp-current');
  const bar = $('.wp-bar span');
  const pad = (n: number) => String(n).padStart(2, '0');
  $('.wp-total').textContent = pad(panels.length);
  section.classList.add('work--h');

  const distance = () => Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
  const lean = gsap.quickTo(track, 'skewX', { duration: 0.5, ease: 'power3.out' });
  const revealed = new Set<number>();
  // Reveal every panel whose left edge has come 85% of the way into the screen.
  // Several at once (first view) cascade with a small stagger.
  const revealUpTo = (x: number) => {
    let n = 0;
    panels.forEach((li, i) => {
      if (revealed.has(i) || li.offsetLeft - x > innerWidth * 0.85) return;
      revealed.add(i);
      reveal(rows[i], 0.14 * n++);
    });
  };

  const tween = gsap.to(track, {
    x: () => -distance(),
    ease: 'none', // position follows the scrollbar exactly
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: () => `+=${distance()}`,
      pin: true,
      scrub: true,               // Lenis already smooths the scroll; no second smoothing
      invalidateOnRefresh: true, // re-measure on resize / language switch (titles change)
      refreshPriority: 1,        // measure this pin BEFORE the triggers below it (Statement,
                                 // Contact), so their start/end include the pin's extra height
      onUpdate: (self) => {
        revealUpTo(self.progress * distance());
        current.textContent = pad(Math.round(self.progress * (panels.length - 1)) + 1);
        bar.style.transform = `scaleX(${self.progress})`;
        lean(gsap.utils.clamp(-4, 4, self.getVelocity() / -350)); // lean with scroll speed
      },
      onToggle: (self) => { if (!self.isActive) lean(0); },
    },
  });
  workPin = tween.scrollTrigger!;
  const straighten = () => lean(0);
  ScrollTrigger.addEventListener('scrollEnd', straighten);

  // Panels already on screen when the section scrolls into view (the pin's onUpdate
  // only runs once it is pinned). once: true → it removes itself after firing.
  ScrollTrigger.create({ trigger: section, start: 'top 75%', once: true, onEnter: () => revealUpTo(0) });

  /* KEYBOARD. Tab order and screen-reader order are the DOM order, unchanged. When a
     project gets focus, scroll the page to the point where its panel is centred, so the
     focused panel (with its visible focus style) is always on screen. */
  const onFocus = (e: FocusEvent) => {
    const li = (e.target as Element).closest<HTMLElement>('.projects > li');
    if (!li || !workPin) return;
    const x = gsap.utils.clamp(0, distance(), li.offsetLeft - (innerWidth - li.offsetWidth) / 2);
    const y = workPin.start + x; // 1 px of scroll = 1 px of travel
    if (smooth) smooth.scrollTo(y, { duration: 0.7 });
    else scrollTo(0, y);
  };
  section.addEventListener('focusin', onFocus);

  // New pin spacing → every trigger created before this one must re-measure.
  ScrollTrigger.refresh();

  return () => { // window got smaller / mouse went away: back to the vertical list
    ScrollTrigger.removeEventListener('scrollEnd', straighten);
    section.removeEventListener('focusin', onFocus);
    section.classList.remove('work--h');
    bar.style.removeProperty('transform');
    workPin = null;
  };
}

function setupSpotlight() {
  /* ---------- Cursor spotlight ----------
     The glow (.spotlight, style.css) rests at top-centre. Here it follows the mouse
     with a little inertia: each frame it covers 8% of the remaining distance (lerp).
     Moved with transform only → compositor work, no repaint.
     Its own rAF loop runs only while the glow is still catching up and stops once it
     has arrived, so a still mouse costs nothing (same idea as webgl-hover.ts). */
  const spot = $('.spotlight');
  const rest = () => ({ x: innerWidth / 2, y: innerHeight * 0.12 }); // = the CSS resting place
  const pos = rest();
  const target = { ...pos };
  let looping = false;
  let active = true; // false once the mouse is gone (see the media query below)

  function tick() {
    if (!active) { looping = false; return; }
    const dx = target.x - pos.x, dy = target.y - pos.y;
    pos.x += dx * 0.08; pos.y += dy * 0.08;
    spot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`;
    if (Math.abs(dx) + Math.abs(dy) > 0.5) requestAnimationFrame(tick);
    else looping = false;
  }
  function follow(x: number, y: number) {
    if (!active) return;
    target.x = x; target.y = y;
    if (!looping) { looping = true; requestAnimationFrame(tick); }
  }

  // One AbortController removes every listener at once (see the media query below).
  const ac = new AbortController();
  const { signal } = ac;
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') follow(e.clientX, e.clientY); // a touch on a hybrid laptop doesn't drag it
  }, { passive: true, signal });
  // Mouse left the window → drift back to the resting place instead of freezing at the edge.
  document.documentElement.addEventListener('pointerleave', () => { const r = rest(); follow(r.x, r.y); }, { signal });

  // The mouse can go away while the page is open (tablet detached from its keyboard):
  // stop tracking and hand the position back to CSS (the static glow).
  const mq = matchMedia(FINE_POINTER);
  mq.addEventListener('change', () => {
    if (mq.matches) return;
    active = false;               // a tick already queued exits without writing
    ac.abort();
    spot.style.removeProperty('transform');
  }, { signal });
}

function setupSmoothScroll() {
  /* ---------- Smooth scroll (Lenis) driven by GSAP's ticker ----------
     One clock for everything: Lenis updates on GSAP's frame, and tells
     ScrollTrigger whenever the (smoothed) scroll position changes.   */
  const lenis = new Lenis({ lerp: 0.1 });
  smooth = lenis;
  // Created while the intro panel is still up (see initMotion): keep it paused until
  // the intro hands the page over (playIntro → done), so wheel/touch/keys can't scroll
  // the page under the panel. html.intro-lock blocks native scrolling at the same time.
  if (!introDone) lenis.stop();
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  // In-page links: smooth-scroll, then move keyboard focus to the target (a11y).
  $$<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href')!;
      const target = id === '#' ? null : document.querySelector<HTMLElement>(id);
      if (!target) return;
      e.preventDefault();
      // Pinned horizontal Work: the pin wraps the section in a spacer and moves it while
      // pinned, so its box isn't where the section "starts". Go to the pin's start
      // instead (section top at the top of the screen, first panel in view).
      if (workPin && target.id === 'work') lenis.scrollTo(workPin.start);
      else lenis.scrollTo(target, { offset: id === '#top' ? 0 : -80 });
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
  });
}

function playIntro() {
  /* ---------- 1) Intro: draw the NM monogram, lift the panel, reveal hero ----------
     The SVG paths use pathLength="1", so dasharray = 1 and dashoffset 1 → 0
     draws the whole stroke regardless of the path's real length.        */
  const root = document.documentElement;
  root.classList.add('intro-lock'); // no scrolling during the intro (CSS: overflow: clip)
  const loader = $('.loader');

  /* Hero entrance pieces. All hidden up-front: the loader covers the screen, so no flash.
     - name: split into letters; each letter waits below its line mask (.line clips),
       tilted a little from its bottom-left corner, so the word "unfolds" upwards
     - copy: eyebrow, tagline, role, caption → a small slide + fade, one after another
     - portrait: the frame is wiped open from the bottom (clip-path), the photo settles
       from 1.06× to 1× inside it, and the language halo fades in (--halo, style.css).
       Only the frame/img transform and clip are touched, never opacity/visibility of the
       <img>s, so the per-language avatar crossfade (pure CSS) keeps working. */
  const nameLines = $$('.hero-title .line > span');
  const chars = nameLines.flatMap(splitChars);
  const copy = ['.eyebrow', '.hero-tagline', '.hero-role', '.portrait-cap'];
  gsap.set(chars, { yPercent: 130, rotate: 8, transformOrigin: '0% 100%' });
  gsap.set(copy, { y: 26, opacity: 0 });
  gsap.set('.portrait-frame', { clipPath: 'inset(100% 0% 0% 0%)' });
  gsap.set('.portrait-inner img', { scale: 1.06 });
  gsap.set('.portrait', { '--halo': 0 });

  /* ONE timeline for preloader + intro, in two parts:
     0 → LOAD  "loading": NM draws, counter 00→100, progress line fills. This part is NOT
               played by time: the ticker below scrubs it to the real loading progress.
     LOAD → end  played normally once loading hits 100: counter + monogram leave, the
               panel slides up, the hero enters (letters, portrait wipe, copy).
     So the preloader hands over straight into the existing entrance: one intro, not two. */
  const LOAD = 1.35; // length of the scrubbed part, in timeline seconds (= N + M draw)
  const num = $('.loader-num');
  const count = { v: 0 };
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.inOut' } })
    .to('.loader path', { strokeDashoffset: 0, duration: 1.1, stagger: 0.25 }, 0)    // draw N, then M
    .to(count, {
      v: 100, duration: LOAD, ease: 'none',
      onUpdate: () => { num.textContent = String(Math.round(count.v)).padStart(2, '0'); },
    }, 0)
    .to('.loader-bar span', { scaleX: 1, duration: LOAD, ease: 'none' }, 0)
    .addLabel('loaded', LOAD)
    .to('.loader-num', { yPercent: -105, duration: 0.6, ease: 'expo.in' }, 'loaded')  // number exits up through its mask
    .to('.loader-bar', { opacity: 0, duration: 0.3, ease: 'power1.out' }, 'loaded')
    .to('.loader-mark', { scale: 0.85, opacity: 0, duration: 0.45 }, 'loaded+=0.1')
    .to(loader, { yPercent: -100, duration: 0.9, ease: 'expo.inOut' }, 'loaded+=0.25') // panel slides up
    .addLabel('hero', '-=0.45')                                                      // panel half gone
    .to(chars, { yPercent: 0, rotate: 0, duration: 1.15, stagger: 0.035, ease: 'expo.out' }, 'hero')
    .to('.portrait-frame', { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'expo.inOut' }, 'hero')
    .to('.portrait-inner img', { scale: 1, duration: 1.8, ease: 'expo.out' }, 'hero+=0.2')
    .to('.portrait', { '--halo': 1, duration: 1.2, ease: 'power2.out' }, 'hero+=0.5')
    .to(copy, { y: 0, opacity: 1, duration: 0.9, stagger: 0.12, ease: 'power3.out' }, 'hero+=0.45')
    .add(() => {
      loader.style.display = 'none';
      root.classList.remove('intro-lock');
      introDone = true;
      smooth?.start(); // scrolling back on (Lenis was stopped while the panel was up)
      // intro-lock hid the scrollbar; it's back now, so the page is a few px narrower.
      // Re-measure every trigger (the Work pin's distance depends on the width).
      ScrollTrigger.refresh();
      // Hand the hero back to plain markup: no leftover clip layer, and the name becomes
      // one text node again (letters as separate boxes lose the font's kerning pairs).
      gsap.set('.portrait-frame', { clearProps: 'clipPath' });
      // Read the word from .sr-only (textContent of the whole span would be word + letters).
      // No .sr-only = applyLang() already replaced the text (language switched by keyboard
      // during the intro), so it is plain text in the new language: leave it alone.
      nameLines.forEach((el) => {
        const word = el.querySelector('.sr-only')?.textContent;
        if (word != null) el.textContent = word;
      });
    });

  /* ---------- Loading progress → the "loading" part of the timeline ----------
     Real readiness = 3 equal steps: fonts ready, window load (CSS, images, scripts),
     and the visible avatar decoded (so the hero never enters with an empty frame).
     Guard rails:
     - MIN: never shorter than ~1s, so the counter doesn't flash 00→100 on a warm cache
     - MAX: hard 3s timeout, so a slow/hanging request can never keep the panel up
     - any key press (e.g. Tab) skips straight to 100: keyboard users aren't kept waiting
       for content that's already in the DOM under the panel
     No extra loop: it runs on GSAP's ticker (the same frame clock as Lenis and
     ScrollTrigger) and removes itself, and its listener, when it's done. */
  const MIN = 1000, MAX = 3000; // ms
  const steps = [
    document.fonts.ready,
    document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true })),
    $<HTMLImageElement>(`.portrait-img[data-avatar="${lang}"]`).decode(),
  ];
  let ready = 0;
  steps.forEach((p) => p.catch(() => { /* a failed step still counts: never block on it */ })
    .finally(() => { ready += 1 / steps.length; }));

  const ac = new AbortController();
  let skip = false;
  addEventListener('keydown', () => { skip = true; }, { signal: ac.signal, once: true });

  const start = performance.now();
  let shown = 0; // what the counter shows, 0..1 (eases toward the goal)
  function drive(_time: number, deltaTime: number) {
    const t = performance.now() - start;
    const done = skip || t >= MAX || ready > 0.999;
    // While waiting for the next step, creep part of the way toward it, so the number
    // keeps moving instead of freezing on 33 or 66. It only reaches 100 when done.
    const goal = done ? 1 : ready + (1 - ready) * 0.5 * (1 - Math.exp(-t / 900));
    const capped = skip ? goal : Math.min(goal, t / MIN); // the minimum duration
    shown += (capped - shown) * Math.min(1, deltaTime / 90); // frame-rate independent easing
    if (done && capped >= 1 && shown > 0.995) {
      gsap.ticker.remove(drive);
      ac.abort();
      // 100: hand over to the exit + hero entrance. seek(…, false) runs the callbacks on
      // the way (play('loaded') alone would skip onUpdate and leave the counter on 99).
      tl.seek('loaded', false).play();
      return;
    }
    tl.time(shown * LOAD);
  }
  gsap.ticker.add(drive);
}

/** Split one line of the hero name into letter spans for the intro.
    Same accessibility pattern as splitWords: screen readers get the word once from
    .sr-only; the letters are aria-hidden so the name isn't spelled out. */
function splitChars(el: HTMLElement): HTMLElement[] {
  const text = el.textContent ?? '';
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = text;
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');
  const chars = Array.from(text, (ch) => {      // Array.from: by code point, so Ұ, Ү, Ә stay whole
    const s = document.createElement('span');
    s.className = 'char';
    s.textContent = ch;
    return s;
  });
  visual.append(...chars);
  el.replaceChildren(sr, visual);
  return chars;
}

function setupScrollAnimations() {
  /* ---------- 2) Portrait parallax ----------
     While the hero scrolls out of view, the image layer moves DOWN inside its
     frame (opposite to the page), so the photo seems to lag behind → depth.
     PARALLAX = % of the layer's own height. The layer is 112% of the frame, so
     ±4.5 → ±5% of the frame ≈ 10% total travel. Keep it ≤ ±5.3, or the bleed
     set in CSS (inset: -6%) runs out and an edge shows.
     Only transform is animated; the colour hover lift is pure CSS (style.css). */
  const PARALLAX = 4.5;
  gsap.fromTo('.portrait-inner', { yPercent: -PARALLAX }, {
    yPercent: PARALLAX, ease: 'none',  // 'none' = speed matches the scroll exactly
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',     // starts at page load (hero at the top)…
      end: 'bottom top',    // …ends when the hero has fully scrolled away
      scrub: true,          // progress follows the scrollbar, no delay
    },
  });
  // The name drifts up a little faster than the page → layered feel.
  gsap.to('.hero-copy', {
    yPercent: -12, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });

  /* ---------- 3) Marquee: constant drift + scroll-velocity boost ----------
     The tween runs forever at 1x. We control its timeScale:
     scrolling fast → up to 6x, scrolling up → runs backwards, then eases to 1x. */
  const marquee = gsap.to('.marquee-track', { xPercent: -50, duration: 40, ease: 'none', repeat: -1 });
  let dir = 1, boost = 1, current = 1;
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => {
      dir = self.direction; // 1 = down, -1 = up
      boost = 1 + Math.min(Math.abs(self.getVelocity()) / 250, 5);
    },
  });
  gsap.ticker.add(() => {
    boost += (1 - boost) * 0.05;          // boost decays back to 1
    const target = boost * dir;
    current += (target - current) * 0.1;  // smooth so direction flips don't snap
    marquee.timeScale(current);
  });

  /* ---------- 4) About read-along ---------- */
  buildAboutReveal();

  /* ---------- 5) Statement: big lines rise from their masks on enter ---------- */
  gsap.from('.statement .line > span', {
    yPercent: 110, duration: 1.1, stagger: 0.12, ease: 'expo.out',
    scrollTrigger: { trigger: '.statement', start: 'top 75%' },
  });

  // Section labels + contact: light fade-up on enter.
  // (Project rows have their own, bigger reveal on mouse devices: setupWork.)
  $$('.label, .contact-big').forEach((el) => {
    gsap.from(el, {
      y: 24, opacity: 0, duration: 0.8, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 90%' },
    });
  });
}
