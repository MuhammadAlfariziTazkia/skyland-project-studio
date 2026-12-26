import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';

/** Folded height in rem: about the title, the one-liner and the start of the first list. */
const FOLD_REM = 17;

interface Props {
  children: ComponentChildren;
  more: string;
  less: string;
}

/**
 * A long message shown folded: the first lines read normally, the last few fade and blur so it is plain there
 * is more, and a real button (not a text link) opens it. Content that already fits is never folded. The text
 * stays in the DOM while folded, so screen readers get all of it.
 */
export function Collapsible({ children, more, less }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(true);

  // Whether there is anything to fold, against the fixed folded height (never the current one, which is
  // mid-animation while opening or closing). Measured again when the content or the width changes.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const fold = FOLD_REM * parseFloat(getComputedStyle(document.documentElement).fontSize);
      setLong(el.scrollHeight > fold + 40);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, []);

  const toggle = () => {
    const el = box.current;
    if (!el) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!open) {
      // Animate to the content's height, then let it size itself so later changes are not clipped.
      el.style.maxHeight = `${el.scrollHeight}px`;
      const done = () => {
        if (el.classList.contains('is-open')) el.style.maxHeight = 'none';
      };
      if (still) done();
      else el.addEventListener('transitionend', done, { once: true });
      setOpen(true);
    } else {
      el.style.maxHeight = `${el.scrollHeight}px`;
      void el.offsetHeight;
      el.style.maxHeight = '';
      setOpen(false);
      // Folding a long text leaves the reader far below it: bring the top of the message back.
      const top = root.current?.closest('.msg')?.getBoundingClientRect().top ?? 0;
      if (top < 80) root.current?.closest('.msg')?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    }
  };

  return (
    <div ref={root} class={`clp ${open ? 'open' : ''} ${long ? '' : 'short'}`} style={{ '--clp-h': `${FOLD_REM}rem` }}>
      <div ref={box} id={id} class={`clp-box ${open ? 'is-open' : ''}`}>
        <div>{children}</div>
      </div>
      {long && !open && <div class="clp-fade" aria-hidden="true" />}
      {long && (
        <button type="button" class="clp-btn" aria-expanded={open} aria-controls={id} onClick={toggle}>
          {open ? less : more}
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      )}
    </div>
  );
}
