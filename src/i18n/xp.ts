// UI strings for Experimental mode (src/components/xp/). Short and calm: the mode is an invitation, never a
// sales pitch. "Light" stays the name of the default look in every language so the two choices read as a pair.
import type { Locale } from '../lib/schemas';

export interface XpStrings {
  /** The switch's accessible name (screen-reader only; the header shows the track alone). */
  label: string;
  /** Row label in the mobile menu. */
  row: string;
  /** Accessible names for the icon-only button, describing what a press does. */
  toXp: string;
  toLight: string;
  /** One-time floating tip beside the header switch: pressing the text switches, the × dismisses. */
  invite: { tip: string; close: string };
  /** Shown once after the first switch, so nobody wonders how to get back. */
  hint: string;
  /** Accessible scene description and three positions on the project timeline. */
  scene: string;
  layers: [string, string, string];
}

const en: XpStrings = {
  label: 'Experimental',
  row: 'Experimental mode',
  toXp: 'Switch to Experimental mode',
  toLight: 'Switch back to Light mode',
  invite: { tip: 'Try Experimental mode!', close: 'Close' },
  hint: 'Experimental mode is on. Switch back to Light anytime, right here.',
  scene: 'A developer’s desk with a PC and mechanical keyboard. The screen changes from code to a live website.',
  layers: ['Code', 'Design', 'Live'],
};

const id: XpStrings = {
  label: 'Eksperimental',
  row: 'Mode eksperimental',
  toXp: 'Beralih ke mode eksperimental',
  toLight: 'Kembali ke mode Light',
  invite: { tip: 'Coba mode Eksperimental!', close: 'Tutup' },
  hint: 'Mode eksperimental aktif. Kembali ke Light kapan saja di sini.',
  scene: 'Meja kerja developer dengan PC dan keyboard mekanis. Tampilan monitor berubah dari kode ke hasil website.',
  layers: ['Kode', 'Desain', 'Live'],
};

const ja: XpStrings = {
  label: '実験モード',
  row: '実験モード',
  toXp: '実験モードに切り替える',
  toLight: 'ライトモードに戻す',
  invite: { tip: '実験モードを試してみて！', close: '閉じる' },
  hint: '実験モードがオンです。ここからいつでもライトに戻せます。',
  scene: '開発者のデスクにパソコンとメカニカルキーボード。画面がコードから完成したサイトに切り替わります。',
  layers: ['コード', 'デザイン', '公開'],
};

export const xpStrings: Record<Locale, XpStrings> = { en, id, ja };
