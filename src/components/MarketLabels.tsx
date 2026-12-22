import { useEffect } from 'preact/hooks';
import { useMarket } from './useMarket';
import { PRICING } from '../lib/pricing';
import type { Locale, Region } from '../lib/schemas';

// The Astro pages precompute all three labels. One island updates only text, so
// a language switch never changes the visitor's currency or available offers.
export function labels(format: (region: Region) => string) {
  return { ID: format('ID'), JP: format('JP'), GLOBAL: format('GLOBAL') };
}

export default function MarketLabels({ locale }: { locale: Locale }) {
  const region = useMarket(locale);
  useEffect(() => {
    for (const node of document.querySelectorAll<HTMLElement>('[data-market-label]')) {
      node.textContent = JSON.parse(node.dataset.marketLabel!)[region];
    }
    for (const node of document.querySelectorAll<HTMLElement>('[data-market-promo]')) {
      node.hidden = (PRICING.discount_policy.no_founding_markets as string[]).includes(region);
    }
  }, [region]);
  return null;
}
