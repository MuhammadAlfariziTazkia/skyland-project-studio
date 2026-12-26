import {
  GATE_LAND, TOUCH_FLICK, ambientAllowed, chaseProgress, easeInOutCubic, flickThreshold, gateDuration, isFlick,
  mergeProgress, wheelPx,
} from '../lib/theme';
import type { createStudio } from './xp-studio';

let active: AbortController | undefined;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

export function stop() {
  active?.abort();
  active = undefined;
}

export function start({ entrance }: { entrance: boolean }) {
  stop();
  if (document.documentElement.dataset.theme !== 'xp') return;
  active = new AbortController();
  const { signal } = active;
  reduce.addEventListener('change', () => start({ entrance: false }), { signal });
  const stage = document.querySelector<HTMLElement>('[data-xp-stage]');
  if (stage) stage.style.setProperty('--p', '0');
  if (reduce.matches) return;
  if (stage) stageFx(stage, signal, entrance);
  const cases = document.querySelectorAll<HTMLElement>('#work .case .visual');
  if (!cases.length) return;
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.14) continue;
        entry.target.classList.add('present');
        io.unobserve(entry.target);
      }
    },
    { threshold: 0.14 },
  );
  cases.forEach((el) => io.observe(el));
  signal.addEventListener('abort', () => {
    io.disconnect();
    cases.forEach((el) => el.classList.remove('present'));
  });
}

function stageFx(stage: HTMLElement, signal: AbortSignal, entrance: boolean) {
  const track = stage.parentElement!;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  const allow = ambientAllowed({
    reducedMotion: reduce.matches,
    saveData: !!nav.connection?.saveData,
    coarsePointer: matchMedia('(pointer: coarse)').matches,
    cores: navigator.hardwareConcurrency || 0,
  });
  const canvas = stage.querySelector<HTMLCanvasElement>('[data-xp-studio]')!;
  let studio: Awaited<ReturnType<typeof createStudio>>;
  let visible = false,
    requested = false,
    frame = 0,
    began = 0,
    // Progress on screen chases the scroll target, so a fast flick still plays the merge. NaN = jump to target.
    shown = NaN,
    last = 0;
  let x = 0,
    y = 0,
    targetX = 0,
    targetY = 0;
  const kick = () => {
    if (!frame && visible && !document.hidden && !signal.aborted) frame = requestAnimationFrame(render);
  };
  function render(now: number) {
    frame = 0;
    if (!visible || document.hidden || signal.aborted) return;
    const top = parseFloat(getComputedStyle(stage).top) || 0;
    const target = mergeProgress(track.getBoundingClientRect().top, top, track.clientHeight - stage.clientHeight);
    const p = (shown = Number.isNaN(shown) ? target : chaseProgress(shown, target, now - last));
    last = now;
    const t = entrance && began ? Math.min(1, Math.max(0, (now - began) / 1400)) : 1;
    const progress = p.toFixed(4);
    if (stage.style.getPropertyValue('--p') !== progress) stage.style.setProperty('--p', progress);
    x += (targetX - x) * 0.1;
    y += (targetY - y) * 0.1;
    studio?.draw(p, x, y, 1 - (1 - t) ** 3);
    if (t < 1 || p !== target || Math.abs(x - targetX) + Math.abs(y - targetY) > 0.002) kick();
  }
  const io = new IntersectionObserver(([item]) => {
    // Coming back into view (or after a reload mid-page) shows where the page is, without replaying.
    if (item.isIntersecting && !visible) shown = NaN;
    visible = item.isIntersecting;
    if (visible && allow && !requested) {
      requested = true;
      // Check the real canvas, so unsupported browsers don't pay for a renderer or a second context.
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
      if (!context) return kick();
      import('./xp-studio')
        .then((m) => (signal.aborted ? undefined : m.createStudio(stage, context, signal)))
        .then((fn) => {
          studio = fn;
          began = performance.now();
          kick();
        })
        .catch(() => {
          /* CSS scene remains available without a working GPU or network. */
        });
    }
    kick();
  });
  io.observe(stage);
  const resize = new ResizeObserver(kick);
  resize.observe(track);
  resize.observe(track.parentElement!);
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    io.disconnect();
    resize.disconnect();
    stage.style.removeProperty('--p');
  });
  addEventListener('scroll', kick, { passive: true, signal });
  document.addEventListener('visibilitychange', kick, { signal });
  flickGate(stage, track, signal);
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    track.parentElement!.addEventListener(
      'pointermove',
      (e) => {
        targetX = (e.clientX / innerWidth) * 2 - 1;
        targetY = 1 - (e.clientY / innerHeight) * 2;
        kick();
      },
      { passive: true, signal },
    );
    track.parentElement!.addEventListener(
      'pointerleave',
      () => {
        targetX = targetY = 0;
        kick();
      },
      { signal },
    );
  }
}

// Keys that scroll the page; Space and PageDown also start a glide inside the zone.
const SCROLL_KEYS = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']);
const OWN_KEYS = 'input, textarea, select, button, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="slider"], [role="switch"]';

/**
 * Slow scrolling scrubs the merge. A fast flick, wheel spin or swipe down inside the merge zone would skip it,
 * so the page glides to the finished website by itself (≤1s) while scroll input is held, then lets go.
 * Scrolling up is never held. A click, a link or any other scroll cancels the glide.
 */
function flickGate(stage: HTMLElement, track: HTMLElement, signal: AbortSignal) {
  const root = document.documentElement;
  const samples: { t: number; dy: number }[] = [];
  let touches: { t: number; y: number }[] = [];
  let gliding = 0,
    settleUntil = 0,
    lastWheel = 0,
    set = 0;
  const zone = () => {
    const travel = track.clientHeight - stage.clientHeight;
    const start = scrollY + track.getBoundingClientRect().top - (parseFloat(getComputedStyle(stage).top) || 0);
    const land = start + GATE_LAND * travel;
    return travel > 0 && scrollY < land - 4 ? { travel, land } : null;
  };
  const hold = (e: Event) => {
    if (e.cancelable) e.preventDefault();
  };
  const finish = () => {
    if (!gliding) return;
    cancelAnimationFrame(gliding);
    gliding = 0;
    root.classList.remove('xp-gate', 'xp-gate-touch');
    removeEventListener('touchmove', hold);
    settleUntil = performance.now() + 600;
  };
  const glide = (touch: boolean) => {
    const z = zone();
    if (!z || gliding) return;
    root.classList.add('xp-gate');
    // On touch, hiding overflow stops the momentum the finger just started.
    if (touch) root.classList.add('xp-gate-touch');
    addEventListener('touchmove', hold, { passive: false, signal });
    let from = NaN,
      t0 = 0,
      duration = 0;
    const step = (now: number) => {
      if (Number.isNaN(from)) {
        // Start from wherever the browser's own scroll animation got to.
        from = scrollY;
        t0 = now;
        duration = gateDuration(from, z.land, z.travel);
      } else if (Math.abs(scrollY - set) > 40) return finish();
      const k = Math.min(1, (now - t0) / duration);
      set = from + (z.land - from) * easeInOutCubic(k);
      scrollTo({ top: set, behavior: 'instant' });
      if (k < 1) gliding = requestAnimationFrame(step);
      else finish();
    };
    gliding = requestAnimationFrame(step);
  };
  addEventListener(
    'wheel',
    (e) => {
      const now = performance.now();
      const gap = now - lastWheel;
      lastWheel = now;
      if (gliding) return hold(e);
      // Swallow the tail of a trackpad's momentum after a glide, until the wheel goes quiet.
      if (now < settleUntil && gap < 150) return hold(e);
      settleUntil = 0;
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const dy = wheelPx(e.deltaY, e.deltaMode, innerHeight);
      samples.push({ t: now, dy });
      while (samples.length && now - samples[0].t > 200) samples.shift();
      if (dy <= 0) return;
      const z = zone();
      if (z && isFlick(samples, now, flickThreshold(z.travel))) {
        hold(e);
        samples.length = 0;
        glide(false);
      }
    },
    { passive: false, signal },
  );
  addEventListener('touchstart', (e) => {
    touches = [{ t: e.timeStamp, y: e.touches[0]?.clientY ?? 0 }];
  }, { passive: true, signal });
  addEventListener('touchmove', (e) => {
    touches.push({ t: e.timeStamp, y: e.touches[0]?.clientY ?? 0 });
    while (touches.length > 2 && e.timeStamp - touches[0].t > 80) touches.shift();
  }, { passive: true, signal });
  addEventListener('touchend', (e) => {
    const first = touches[0], last = touches.at(-1);
    touches = [];
    if (!first || !last || last.t <= first.t || e.timeStamp - last.t > 80) return;
    // Finger moving up scrolls the page down.
    if ((first.y - last.y) / (last.t - first.t) >= TOUCH_FLICK) glide(true);
  }, { passive: true, signal });
  addEventListener('keydown', (e) => {
    if (!SCROLL_KEYS.has(e.key) || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target instanceof Element && e.target.closest(OWN_KEYS)) return;
    if (gliding) return hold(e);
    if ((e.key === ' ' && !e.shiftKey) || e.key === 'PageDown') {
      if (!zone()) return;
      hold(e);
      glide(false);
    }
  }, { signal });
  addEventListener('pointerdown', finish, { passive: true, signal });
  signal.addEventListener('abort', finish);
}
