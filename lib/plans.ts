// What each plan costs, as the landing and /pro show it. The amount charged is the one in Stripe
// (STRIPE_* price ids): changing a price means changing it in both places.
// What each plan includes lives next to the code that enforces it: FREE_TIER_LIMITS (lib/subscription)
// and CLOUD_MAX_TRACKS (lib/audioCloud).
export const PLAN_PRICES = {
  monthly: 4.99,
  annual: 39.99,
  lifetime: 119,
} as const;

/** "4,99 €" / "€4.99"; whole amounts go without decimals. */
export const formatPrice = (amount: number, locale: string): string =>
  new Intl.NumberFormat(locale, {
    style: 'currency', currency: 'EUR',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
