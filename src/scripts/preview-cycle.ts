// Both previews use the same clock. The reader's selection wins until they press play.
export function previewCycle(
  root: HTMLElement,
  preview: HTMLElement,
  duration: number,
  next: () => void,
  onRunning?: (running: boolean) => void,
) {
  const button = root.querySelector<HTMLButtonElement>('[data-playback]')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const clock = button
    .querySelector('[data-clock]')!
    .animate([{ strokeDashoffset: '1' }, { strokeDashoffset: '0' }], { duration, iterations: Infinity });
  clock.pause();
  let visible = false;
  let stopped = false;
  let running = false;
  let timer = 0;
  const sync = () => {
    button.hidden = motion.matches;
    button.classList.toggle('stopped', stopped);
    button.title = (stopped ? button.dataset.play : button.dataset.pause)!;
    button.setAttribute('aria-label', button.title);
    const run = visible && !motion.matches && !document.hidden && !stopped;
    root.classList.toggle('paused', !run);
    if (running === run) return;
    running = run;
    clearInterval(timer);
    clock.pause();
    clock.currentTime = 0;
    if (run) {
      clock.play();
      timer = window.setInterval(next, duration);
    }
    onRunning?.(run);
  };
  const pause = () => {
    stopped = true;
    sync();
  };
  button.addEventListener('click', () => {
    stopped = !stopped;
    sync();
  });
  root.addEventListener('focusin', (e) => {
    if (e.target instanceof Element && e.target.matches('[data-svc-tab],select,.detail a,[data-how-step]')) pause();
  });
  const threshold = onRunning ? 0.45 : 0.25;
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.intersectionRatio >= threshold;
      sync();
    },
    { threshold },
  ).observe(preview);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  sync();
  // restart(): the caller changed what is playing (e.g. a new card); start the clock over with it.
  const restart = () => {
    if (!running) return;
    clearInterval(timer);
    clock.currentTime = 0;
    timer = window.setInterval(next, duration);
  };
  return Object.assign(pause, { restart });
}
