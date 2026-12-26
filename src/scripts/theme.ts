// Light ↔ Experimental switch, the one-time invitation and the "switch back here" hint. Loaded on every page
// and kept small: the 3D and ambient effects live in ./xp-fx and are fetched only once Experimental is on.
// The first paint is already themed by the inline script in Base.astro; this file only reacts to the visitor.
import { HINT_KEY, INVITE_KEY, THEME_COLOR, THEME_KEY, shouldInvite, type Theme } from '../lib/theme';

type Fx = typeof import('./xp-fx');

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const toggles = [...document.querySelectorAll<HTMLButtonElement>('[data-xp-toggle]')];
const wrap = document.querySelector<HTMLElement>('[data-xp-wrap]');
const headerToggle = wrap?.querySelector<HTMLButtonElement>('[data-xp-toggle]') ?? null;
const live = wrap?.querySelector<HTMLElement>('[data-xp-live]') ?? null;

const store = {
  get(k: string): string | null {
    try { return localStorage.getItem(k); } catch { return null; }
  },
  set(k: string, v: string) {
    try { localStorage.setItem(k, v); } catch { /* private mode: the choice lasts for this page only */ }
  },
};

const current = (): Theme => (root.dataset.theme === 'xp' ? 'xp' : 'light');

function sync(theme: Theme) {
  for (const b of toggles) {
    b.setAttribute('aria-checked', String(theme === 'xp'));
    const tip = theme === 'xp' ? b.dataset.toLight : b.dataset.toXp;
    if (tip) b.title = tip;
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
}

function apply(theme: Theme, entrance = true) {
  // Reflow can move content by a full viewport. Keep the article or section under the reader.
  // Hit testing returns <html> inside a View Transition. Measure the actual sections instead.
  const line = Math.min(innerHeight / 3, 220);
  const anchor = [...document.querySelectorAll<HTMLElement>(
    'main > section, #work article.case, #work .concepts, #faq details, footer'
  )].reverse().find(el => {
    const rect = el.getBoundingClientRect();
    return rect.top <= line && rect.bottom >= line;
  });
  const before = anchor?.getBoundingClientRect().top;
  const scrolled = scrollY > 100;
  if (theme === 'xp') root.dataset.theme = 'xp';
  else delete root.dataset.theme;
  sync(theme);
  document.dispatchEvent(new Event('skyland-theme-change'));
  if (anchor && before !== undefined && scrolled && anchor.id !== 'top') {
    scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: 'instant' });
  } else if (anchor?.id === 'top' && scrolled && theme === 'light') {
    if (anchor.getBoundingClientRect().bottom < 100) scrollTo({ top: 0, behavior: 'instant' });
  }
  runFx(theme, entrance);
}

let fx: Promise<Fx> | null = null;
function runFx(theme: Theme, entrance: boolean) {
  if (theme === 'xp') {
    fx ??= import('./xp-fx');
    fx.then((m) => m.start({ entrance })).catch(() => { /* effects are decoration; the dark theme stands alone */ });
  } else {
    fx?.then((m) => m.stop()).catch(() => {});
  }
}

type VT = { ready: Promise<void>; finished: Promise<void> };
type DocVT = Document & { startViewTransition?: (cb: () => void) => VT };

function setTheme(next: Theme, origin: HTMLElement | null) {
  if (next === current()) return;
  store.set(THEME_KEY, next);
  const doc = document as DocVT;

  if (reduce.matches) {
    apply(next);
  } else if (doc.startViewTransition) {
    // A circle of the new look grows out of the switch, so the change is clearly caused by the press.
    const r = origin?.getBoundingClientRect();
    const x = r ? r.left + r.width / 2 : innerWidth - 40;
    const y = r ? r.top + r.height / 2 : 32;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('xp-vt');
    const vt = doc.startViewTransition(() => apply(next));
    vt.ready
      .then(() =>
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 650, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' },
        ),
      )
      .catch(() => {});
    vt.finished.finally(() => root.classList.remove('xp-vt'));
  } else {
    root.classList.add('xp-fade');
    apply(next);
    setTimeout(() => root.classList.remove('xp-fade'), 420);
  }

  if (next === 'xp' && store.get(HINT_KEY) === null) {
    store.set(HINT_KEY, '1');
    setTimeout(showHint, 900);
  }
}

// ── Popovers (invitation + hint) ─────────────────────────────────────────────────────────────────────────────
// Fixed, not absolute: on a phone the switch sits mid-header, and a card hung from it would run off the left
// edge. The card is pinned under the header at the right gutter and its arrow is moved to point at the switch.
function place(pop: HTMLElement) {
  if (!headerToggle) return;
  const r = headerToggle.getBoundingClientRect();
  const gutter = parseFloat(getComputedStyle(root).getPropertyValue('--gutter')) || 16;
  const right = Math.max(gutter, Math.min(innerWidth - r.right - 8, innerWidth - gutter - pop.offsetWidth));
  pop.style.top = `${Math.round(r.bottom + 12)}px`;
  pop.style.right = `${Math.round(right)}px`;
  const left = innerWidth - right - pop.offsetWidth;
  pop.style.setProperty('--ax', `${Math.round(r.left + r.width / 2 - left)}px`);
}

function open(pop: HTMLElement) {
  pop.hidden = false;
  place(pop);
  requestAnimationFrame(() => pop.classList.add('on'));
}

function close(pop: HTMLElement) {
  pop.classList.remove('on');
  setTimeout(() => { pop.hidden = true; }, reduce.matches ? 0 : 260);
}

const onResize = () => wrap?.querySelectorAll<HTMLElement>('.xp-pop:not([hidden])').forEach(place);
addEventListener('resize', onResize, { passive: true });

function showHint() {
  const hint = wrap?.querySelector<HTMLElement>('[data-xp-hint]');
  if (!hint || current() !== 'xp') return;
  open(hint);
  if (live) live.textContent = hint.textContent ?? '';
  const done = () => { clearTimeout(timer); document.removeEventListener('pointerdown', done); if (!hint.hidden) close(hint); };
  const timer = setTimeout(done, 4200);
  // Any press elsewhere means the visitor has moved on (opening the menu, say); the hint must not cover it.
  setTimeout(() => document.addEventListener('pointerdown', done), 0);
}

const invite = wrap?.querySelector<HTMLElement>('[data-xp-invite]') ?? null;
let inviteTimer = 0;

function hideInvite(reason: string) {
  if (!invite || invite.hidden) return;
  clearTimeout(inviteTimer);
  store.set(INVITE_KEY, reason);
  headerToggle?.classList.remove('xp-pulse');
  close(invite);
}

function showInvite() {
  if (!invite || current() === 'xp' || store.get(THEME_KEY) !== null) return;
  // Recorded on show, not on dismissal: a reload while the card is up must not bring it back.
  store.set(INVITE_KEY, 'shown');
  open(invite);
  headerToggle?.classList.add('xp-pulse');
  if (live) live.textContent = invite.querySelector('[data-xp-accept]')?.textContent?.trim() ?? '';
  inviteTimer = window.setTimeout(() => hideInvite('timeout'), 12000);
}

if (invite) {
  invite.querySelector('[data-xp-accept]')?.addEventListener('click', () => {
    hideInvite('accepted');
    setTheme('xp', headerToggle);
  });
  invite.querySelector('[data-xp-later]')?.addEventListener('click', () => hideInvite('dismissed'));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideInvite('dismissed'); });

  const eligible = shouldInvite({
    isHome: wrap?.dataset.invite === '1',
    theme: store.get(THEME_KEY),
    invite: store.get(INVITE_KEY),
    userAgent: navigator.userAgent,
  });
  if (eligible) {
    // Counted from when the visitor can actually see the page, so a background tab does not use it up.
    const arm = () => { inviteTimer = window.setTimeout(showInvite, 2800); };
    if (document.visibilityState === 'visible') arm();
    else document.addEventListener('visibilitychange', function once() {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', once);
      arm();
    });
  }
}

// ── Wiring ───────────────────────────────────────────────────────────────────────────────────────────────────
for (const b of toggles) {
  b.addEventListener('click', () => {
    hideInvite('toggled');
    setTheme(current() === 'xp' ? 'light' : 'xp', b.closest('[data-xp-wrap]') ? b : headerToggle);
  });
}

// Another tab changed the mode: follow it, without the reveal animation.
addEventListener('storage', (e) => {
  if (e.key !== THEME_KEY) return;
  const next: Theme = e.newValue === 'xp' ? 'xp' : 'light';
  if (next === current()) return;
  apply(next, false);
});

sync(current());
if (current() === 'xp') runFx('xp', true);
