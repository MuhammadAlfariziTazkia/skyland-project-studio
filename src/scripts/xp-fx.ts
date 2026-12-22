// Experimental mode effects, fetched only while the mode is on (see ./theme.ts).
//  - Hero stage: entrance, pointer tilt (--tx/--ty) and scroll merge (--p) for src/components/xp/XpStage.astro.
//  - Tilt and spotlight on a short list of existing elements, found by selector so the components that own
//    them need no markup for it. If a selector stops matching, the effect quietly stops: nothing breaks.
//  - The WebGL horizon (./xp-horizon), when the device can afford it.
// Every listener hangs off one AbortController, so stop() leaves the page exactly as Light mode expects it.
import { ambientAllowed, mergeProgress } from '../lib/theme';

/** Elements that lean toward the pointer (max 3°). */
const TILT = ['#services .viewport', '#work .case .visual'];
/** Surfaces that catch a soft light under the pointer. */
const SPOT = ['.card', '#how .panel-wrap', '#services .viewport', '.xp-spot'];

const EASE_OUT = 'cubic-bezier(.16,1,.3,1)';

let ac: AbortController | null = null;
let raf = 0;
let horizon: { stop(): void } | null = null;

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

export function start(opts: { entrance: boolean }) {
  stop();
  ac = new AbortController();
  const signal = ac.signal;
  const stage = document.querySelector<HTMLElement>('[data-xp-stage]');
  const reduce = reduced();

  if (stage) stageFx(stage, signal, reduce, opts.entrance);
  if (!reduce && finePointer()) {
    tiltFx(signal);
    spotFx(signal);
  }

  const canvas = document.querySelector<HTMLCanvasElement>('[data-xp-horizon]');
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (
    canvas &&
    ambientAllowed({
      reducedMotion: reduce,
      saveData: !!nav.connection?.saveData,
      coarsePointer: matchMedia('(pointer: coarse)').matches,
      cores: navigator.hardwareConcurrency || 0,
    })
  ) {
    import('./xp-horizon')
      .then((m) => {
        if (signal.aborted) return;
        horizon = m.startHorizon(canvas, { still: reduce });
      })
      .catch(() => {});
  }
}

export function stop() {
  ac?.abort();
  ac = null;
  cancelAnimationFrame(raf);
  horizon?.stop();
  horizon = null;
  document.querySelectorAll<HTMLElement>(TILT.join(',')).forEach((el) => {
    el.style.removeProperty('--tx');
    el.style.removeProperty('--ty');
  });
}

// ── Hero stage ───────────────────────────────────────────────────────────────────────────────────────────────
function stageFx(stage: HTMLElement, signal: AbortSignal, reduce: boolean, entrance: boolean) {
  stage.style.setProperty('--p', '0');
  if (reduce) return; // a still composition: apart, facing the same way, nothing moving

  const sheets = [...stage.querySelectorAll<HTMLElement>('.xp-sheet')];
  const tags = [...stage.querySelectorAll<HTMLElement>('.xp-tag')];
  const r0 = stage.getBoundingClientRect();
  if (entrance && r0.bottom > 0 && r0.top < innerHeight) {
    // Built from the bottom up — wireframe, then design, then the live site — each dropping into place.
    sheets.forEach((el, i) =>
      el.animate(
        [{ opacity: 0, transform: 'translateZ(220px)' }, { opacity: 1, transform: 'none' }],
        { duration: 1100, delay: 250 + i * 140, easing: EASE_OUT, fill: 'backwards' },
      ),
    );
    tags.forEach((el, i) =>
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 900 + i * 140, easing: EASE_OUT, fill: 'backwards' }),
    );
    // One render pass sweeps the finished site, once.
    stage.querySelector<HTMLElement>('.xp-scan')?.animate(
      [{ top: '0%', opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.85 }, { top: '100%', opacity: 0 }],
      { duration: 1400, delay: 1500, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'backwards' },
    );
  }

  // Pointer tilt (±6°) eases toward its target; scroll merge is read fresh every frame it is needed.
  let tx = 0, ty = 0, gx = 0, gy = 0;
  let lastP = -1;
  const tick = () => {
    raf = 0;
    const r = stage.getBoundingClientRect();
    const header = 72;
    const p = mergeProgress(r.top, header, r.height * 0.85);
    if (Math.abs(p - lastP) > 0.001) {
      stage.style.setProperty('--p', p.toFixed(4));
      lastP = p;
    }
    tx += (gx - tx) * 0.08;
    ty += (gy - ty) * 0.08;
    stage.style.setProperty('--tx', `${tx.toFixed(3)}deg`);
    stage.style.setProperty('--ty', `${ty.toFixed(3)}deg`);
    if (Math.abs(gx - tx) > 0.01 || Math.abs(gy - ty) > 0.01) raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  addEventListener('scroll', kick, { passive: true, signal });
  addEventListener('resize', kick, { passive: true, signal });
  if (finePointer()) {
    const hero = stage.closest('section') ?? stage;
    hero.addEventListener('pointermove', (e) => {
      const ev = e as PointerEvent;
      gx = (ev.clientX / innerWidth - 0.5) * 12;
      gy = -(ev.clientY / innerHeight - 0.5) * 8;
      kick();
    }, { passive: true, signal });
    hero.addEventListener('pointerleave', () => { gx = 0; gy = 0; kick(); }, { passive: true, signal });
  }
  kick();
}

// ── Tilt ─────────────────────────────────────────────────────────────────────────────────────────────────────
function tiltFx(signal: AbortSignal) {
  for (const el of document.querySelectorAll<HTMLElement>(TILT.join(','))) {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--tx', `${(x * 6).toFixed(2)}deg`);
      el.style.setProperty('--ty', `${(-y * 6).toFixed(2)}deg`);
    }, { passive: true, signal });
    el.addEventListener('pointerleave', () => {
      el.style.setProperty('--tx', '0deg');
      el.style.setProperty('--ty', '0deg');
    }, { passive: true, signal });
  }
}

// ── Spotlight ────────────────────────────────────────────────────────────────────────────────────────────────
function spotFx(signal: AbortSignal) {
  const sel = SPOT.join(',');
  document.addEventListener('pointermove', (e) => {
    const el = (e.target as Element | null)?.closest?.<HTMLElement>(sel);
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${Math.round(e.clientX - r.left)}px`);
    el.style.setProperty('--my', `${Math.round(e.clientY - r.top)}px`);
  }, { passive: true, signal });
}
