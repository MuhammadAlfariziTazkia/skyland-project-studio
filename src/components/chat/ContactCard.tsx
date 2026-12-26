import { useState } from 'preact/hooks';
import type { ChatStrings } from '../../i18n/chat';
import { ContactSchema } from '../../lib/schemas';

export interface ContactForm {
  name: string;
  email: string;
  whatsapp: string;
  company: string;
  notes: string;
  consent: boolean;
}

interface Props {
  t: ChatStrings;
  contact: ContactForm;
  onChange: (c: ContactForm) => void;
  privacyHref: string;
  total: string;
  busy: boolean;
  onBack: () => void;
  onSubmit: () => void;
}

type Field = 'name' | 'email' | 'whatsapp' | 'consent';

/** Name, email, WhatsApp and consent, validated with the same schema the server applies. */
export function ContactCard({ t, contact, onChange, privacyHref, total, busy, onBack, onSubmit }: Props) {
  const c = t.contact;
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const set = (patch: Partial<ContactForm>) => onChange({ ...contact, ...patch });
  const submit = (e: Event) => {
    e.preventDefault();
    const r = ContactSchema.safeParse(contact);
    if (!r.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of r.error.issues) {
        const f = issue.path[0] as Field;
        if (f in c.invalid) next[f] = c.invalid[f];
      }
      setErrors(next);
      return;
    }
    setErrors({});
    onSubmit();
  };
  const star = (
    <span class="req" aria-hidden="true">
      *
    </span>
  );
  const field = (key: 'name' | 'email' | 'whatsapp' | 'company', label: string, type = 'text', auto = '') => (
    <label>
      <span>
        {label}
        {key !== 'company' && star}
      </span>
      <input
        type={type}
        autoComplete={auto}
        value={contact[key]}
        aria-required={key !== 'company' ? 'true' : undefined}
        aria-invalid={key in errors ? 'true' : undefined}
        aria-describedby={key !== 'company' && errors[key] ? `ce-${key}` : undefined}
        maxLength={key === 'email' ? 120 : key === 'whatsapp' ? 20 : 100}
        onInput={(e) => set({ [key]: (e.target as HTMLInputElement).value })}
      />
      {key !== 'company' && errors[key] && (
        <span class="fe" id={`ce-${key}`}>
          {errors[key]}
        </span>
      )}
    </label>
  );
  return (
    <form class="contact" onSubmit={submit} noValidate>
      <p class="req-note">
        <span class="req" aria-hidden="true">
          *
        </span>{' '}
        {c.required}
      </p>
      <div class="grid2">
        {field('name', c.name, 'text', 'name')}
        {field('company', c.company, 'text', 'organization')}
        {field('email', c.email, 'email', 'email')}
        {field('whatsapp', c.whatsapp, 'tel', 'tel')}
      </div>
      <label>
        {c.notes}
        <textarea rows={2} maxLength={1000} value={contact.notes} onInput={(e) => set({ notes: (e.target as HTMLTextAreaElement).value })} />
      </label>
      <label class="consent">
        <input
          type="checkbox"
          checked={contact.consent}
          aria-required="true"
          aria-invalid={errors.consent ? 'true' : undefined}
          aria-describedby={errors.consent ? 'ce-consent' : undefined}
          onChange={(e) => set({ consent: (e.target as HTMLInputElement).checked })} />
        <span>
          {c.consentBefore}
          <a href={privacyHref} target="_blank" rel="noopener">
            {c.consentLink}
          </a>
          {c.consentAfter}
          {star}
          {errors.consent && (
            <>
              <br />
              <span class="fe" id="ce-consent">
                {errors.consent}
              </span>
            </>
          )}
        </span>
      </label>
      <p class="fine">
        {total && <b>{total} · </b>}
        {c.noCommit}
      </p>
      <div class="inv-actions">
        <button type="submit" class="btn btn-primary" disabled={busy}>
          {c.submit} →
        </button>
        <div class="row">
          <button type="button" class="link" onClick={onBack} disabled={busy}>
            ← {c.back}
          </button>
        </div>
      </div>
    </form>
  );
}
