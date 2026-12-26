import type { ChatStrings } from '../../i18n/chat';
import type { Locale } from '../../lib/schemas';

export type DirectReason = 'revise' | 'edit' | 'restart' | 'limit' | 'expired' | 'paused';
export interface DirectContext {
  title?: string;
  oneLiner?: string;
  pages?: string[];
  brief?: string;
}

interface Props {
  t: ChatStrings;
  locale: Locale;
  whatsapp: string;
  email: string;
  reason: DirectReason;
  context: DirectContext;
  /** For `restart`: when the AI consultant can be used again, already formatted. */
  date?: string;
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** The message the visitor sends: what was already worked out, ending where they type their change. */
function draft(t: ChatStrings['limits'], c: DirectContext, max: number): string {
  const lines = [t.greet, ''];
  if (c.title) {
    lines.push(`${t.planLabel}: ${c.title}`);
    if (c.oneLiner) lines.push(c.oneLiner);
    if (c.pages?.length) lines.push(`${t.pagesLabel}: ${c.pages.join(', ')}`);
  } else if (c.brief) {
    lines.push(`${t.briefLabel}: ${clip(c.brief, 500)}`);
  }
  lines.push('', t.changeLabel, '');
  return clip(lines.join('\n'), max);
}

/**
 * Where the AI consultant hands over to a person: a further PRD change, a second "Start over", a used-up
 * quota. WhatsApp leads (a revision is a conversation, and it is how Indonesian clients talk to a studio);
 * Japanese visitors, who rarely use WhatsApp, get email first. Both arrive pre-filled with the plan so far.
 */
export function DirectContact({ t, locale, whatsapp, email, reason, context, date = '' }: Props) {
  const l = t.limits;
  const why = reason === 'restart' ? l.why.restart(date) : l.why[reason];
  const wa = whatsapp && (
    <a class={`btn btn-sm ${locale === 'ja' ? 'btn-ghost' : 'btn-primary'}`} data-direct="wa" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(draft(l, context, 1200))}`} target="_blank" rel="noopener">
      {l.wa}
    </a>
  );
  const subject = l.subject(context.title || context.brief?.slice(0, 40) || 'Skyland');
  const mail = email && (
    <a class={`btn btn-sm ${locale === 'ja' ? 'btn-primary' : 'btn-ghost'}`} data-direct="email" href={`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(draft(l, context, 1500))}`}>
      {l.email}
    </a>
  );
  return (
    <div class="direct" data-direct-reason={reason}>
      <p>{why}</p>
      {(wa || mail) && (
        <>
          <div class="direct-btns">{locale === 'ja' ? [mail, wa] : [wa, mail]}</div>
          <p class="fine">{l.reply}</p>
        </>
      )}
    </div>
  );
}
