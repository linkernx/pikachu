/* Separate publisher website (Huzaif 2026-12-20): publishers enter
   through reseller.ribhlife.com, customers through ribhlife.com.
   Same app + database; the hostname decides which front door shows.
   Until DNS/Railway custom domain is live, the same landing is at
   ribhlife.com/reseller-portal so the entry works today. */
export const isResellerHost = () =>
  typeof window !== 'undefined' &&
  (window.location.hostname === 'reseller.ribhlife.com' ||
    window.location.hostname.startsWith('reseller.'));

export const CUSTOMER_ORIGIN = 'https://ribhlife.com';
export const RESELLER_ORIGIN = 'https://reseller.ribhlife.com';
