import { useEffect, useRef, useState } from 'preact/hooks';
import type { ChatStrings } from '../../i18n/chat';
import type { InterviewQuestion } from '../../lib/schemas';

interface Props {
  t: ChatStrings;
  question: InterviewQuestion;
  index: number;
  total: number;
  /** Starts the own-words field with the answer being changed. */
  initialText?: string;
  onPick: (option: number, auto?: boolean) => void;
  onOwn: (text: string) => void;
}

/**
 * One key question. The options read like quick replies, and a free-text field sits right under them, always
 * visible, so it is obvious that the visitor can answer in their own words when no option fits.
 */
export function QuestionCard({ t, question, index, total, initialText = '', onPick, onOwn }: Props) {
  const heading = useRef<HTMLParagraphElement>(null);
  const [own, setOwn] = useState(initialText);
  // Move focus to the new question so keyboard and screen-reader users land on it, without jumping the page.
  // The card is keyed by question id, so each question mounts fresh with its own text.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const rec = Math.max(0, question.options.findIndex((o) => o.recommended));
  const send = () => {
    const text = own.trim();
    if (text) onOwn(text);
  };
  return (
    <div class="q">
      {total > 1 && <span class="q-meta">{t.questionOf(index, total)}</span>}
      <p class="q-text" tabIndex={-1} ref={heading}>
        {question.text}
      </p>
      <div class="opts" role="group" aria-label={question.text}>
        {question.options.map((o, i) => (
          <button type="button" class={`opt ${o.recommended ? 'rec' : ''}`} onClick={() => onPick(i)}>
            <span class="txt">
              <b>
                {o.label}
                {o.recommended && <span class="badge">{t.recommended}</span>}
              </b>
              {o.hint && <span class="hint">{o.hint}</span>}
            </span>
          </button>
        ))}
      </div>
      <form
        class="own"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label class="own-label" for={`own-${question.id}`}>
          ✎ {t.ownHint}
        </label>
        <div class="own-row">
          <textarea
            id={`own-${question.id}`}
            rows={1}
            maxLength={400}
            placeholder={t.placeholder.answer}
            value={own}
            onInput={(e) => {
              const el = e.currentTarget;
              setOwn(el.value);
              el.style.height = 'auto';
              el.style.height = `${Math.min(140, el.scrollHeight)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
                e.preventDefault();
                send();
              }
            }}
          />
          <button type="submit" class="send" aria-label={t.ownSend} disabled={!own.trim()}>
            ↑
          </button>
        </div>
      </form>
      <div class="q-alt">
        <button type="button" class="chip-btn" onClick={() => onPick(rec, true)}>
          ✦ {t.chooseForMe}
        </button>
      </div>
    </div>
  );
}
