import { useState } from 'preact/hooks';
import type { ChatStrings } from '../../i18n/chat';
import { THEMES, themeSwatchHtml } from '../../lib/mockup/themes';
import { THEME_IDS, type Locale, type ThemeId } from '../../lib/schemas';

interface Props {
  t: ChatStrings;
  locale: Locale;
  recommended: ThemeId[];
  value: ThemeId | null;
  onPick: (id: ThemeId) => void;
}

/** Three styles picked for this business, the rest one tap away, so twelve choices never land at once. */
export function ThemeCards({ t, locale, recommended, value, onPick }: Props) {
  const top = [...new Set([...recommended, 'minimal', 'elegant', 'bento'] as ThemeId[])].slice(0, 3);
  const [more, setMore] = useState(!!value && !top.includes(value));
  const card = (id: ThemeId) => (
    <button type="button" role="radio" aria-checked={value === id} class="tcard" onClick={() => onPick(id)}>
      <div class="sw" dangerouslySetInnerHTML={{ __html: themeSwatchHtml(id) }} />
      <b>{THEMES[id].name[locale]}</b>
      <span>{THEMES[id].sub[locale]}</span>
    </button>
  );
  return (
    <div>
      <div class="themes" role="radiogroup">
        {top.map(card)}
      </div>
      {more && (
        <div class="themes more" role="radiogroup">
          {THEME_IDS.filter((id) => !top.includes(id)).map(card)}
        </div>
      )}
      <button type="button" class="link" onClick={() => setMore(!more)}>
        {more ? t.themeLess : t.themeMore}
      </button>
    </div>
  );
}
