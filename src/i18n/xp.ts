// UI strings for Experimental mode (src/components/xp/). Short and calm: the mode is an invitation, never a
// sales pitch. "Light" stays the name of the default look in every language so the two choices read as a pair.
import type { Locale } from '../lib/schemas';

export interface XpStrings {
  /** Visible label beside the switch on desktop, and the switch's accessible name everywhere. */
  label: string;
  /** Row label in the mobile menu. */
  row: string;
  /** Accessible names for the icon-only button, describing what a press does. */
  toXp: string;
  toLight: string;
  invite: { kicker: string; title: string; body: string; accept: string; later: string };
  /** Shown once after the first switch, so nobody wonders how to get back. */
  hint: string;
  /** Labels on the exploded hero layers, back to front. */
  layers: [string, string, string];
}

const en: XpStrings = {
  label: 'Experimental',
  row: 'Experimental mode',
  toXp: 'Switch to Experimental mode',
  toLight: 'Switch back to Light mode',
  invite: {
    kicker: 'New',
    title: 'Experimental mode',
    body: 'See this site in 3D, after dark.',
    accept: 'Try it',
    later: 'Not now',
  },
  hint: 'Experimental mode is on. Switch back to Light anytime, right here.',
  layers: ['Wireframe', 'Design', 'Live'],
};

const id: XpStrings = {
  label: 'Eksperimental',
  row: 'Mode eksperimental',
  toXp: 'Beralih ke mode eksperimental',
  toLight: 'Kembali ke mode Light',
  invite: {
    kicker: 'Baru',
    title: 'Mode eksperimental',
    body: 'Lihat situs ini dalam 3D, versi gelapnya.',
    accept: 'Coba',
    later: 'Nanti saja',
  },
  hint: 'Mode eksperimental aktif. Kembali ke Light kapan saja di sini.',
  layers: ['Wireframe', 'Desain', 'Live'],
};

const ja: XpStrings = {
  label: '実験モード',
  row: '実験モード',
  toXp: '実験モードに切り替える',
  toLight: 'ライトモードに戻す',
  invite: {
    kicker: 'NEW',
    title: '実験モード',
    body: 'このサイトを3Dで。夜のもうひとつの姿です。',
    accept: '試してみる',
    later: 'あとで',
  },
  hint: '実験モードがオンです。ここからいつでもライトに戻せます。',
  layers: ['ワイヤー', 'デザイン', '公開'],
};

export const xpStrings: Record<Locale, XpStrings> = { en, id, ja };
