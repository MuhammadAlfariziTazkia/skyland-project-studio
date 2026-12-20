import { type Locale, type Region } from './schemas';
import { quote } from './pricing';
import { simplePlan } from './advisor';

// Café menu with WhatsApp ordering, the same bounded scope the guide offers.
export function demoQuote(locale: Locale, region: Region) {
  return quote(simplePlan('wa', 0, locale, region), { region, design: 'template', content: 'ready', timeline: 'normal', promoCode: '' }, locale);
}
