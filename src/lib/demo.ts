import type { Region } from './schemas';
import { entryPrice } from './scope';

// Café menu with WhatsApp ordering: the same small scope the chat would price for that answer.
export const demoPrice = (region: Region) => entryPrice('wa', region).price;
