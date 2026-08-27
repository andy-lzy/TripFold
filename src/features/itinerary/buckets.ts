/**
 * The part-of-day buckets, as a leaf module.
 *
 * Kept separate from item-display.ts because that module also pulls in the
 * theme (and therefore react-native) for its colour helpers. drag-model.ts is
 * pure domain logic and must stay importable without the UI stack — both so it
 * unit-tests cheaply and so the dependency direction stays honest.
 *
 * item-display.ts re-exports BUCKETS, so existing importers are unaffected.
 */
import type { Bucket } from '@/services/items';

/** Buckets in day order; null = "Anytime". */
export const BUCKETS: Bucket[] = ['morning', 'afternoon', 'evening'];
