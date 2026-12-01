/**
 * Everything brand-specific lives here. Rename the product, change the
 * contact address or plug in a form endpoint without touching components.
 * The production origin is set with the SITE_URL environment variable
 * (see astro.config.mjs).
 */
export const site = {
  name: 'Tovar',
  /** Short positioning line, used in the footer, manifest and structured data. */
  tagline: 'The AI dispatcher for freight exchanges',
  /** Default <title> and social title (keep under ~60 characters). */
  title: 'AI Dispatcher for Freight Exchanges & TIMOCOM | Tovar',
  /** Default meta description (keep under ~155 characters). */
  description:
    'Tovar finds loads for your trucks on TIMOCOM, asks for missing prices from your own inbox, follows up and ranks every offer by real profit per km.',
  lang: 'en',
  locale: 'en_GB',
  /** Where pilot applications go. Shown as text too, since mailto links fail for some visitors. */
  email: 'pilot@tovar.eu',
  /**
   * Optional: POST endpoint for the pilot form (Formspree, Web3Forms, your own API…).
   * Set PUBLIC_FORM_ENDPOINT at build time. Without it the form prepares an email instead.
   */
  formEndpoint: (import.meta.env.PUBLIC_FORM_ENDPOINT as string | undefined) ?? '',
  /** Optional legal pages (Impressum / Datenschutz are mandatory in DE and AT). */
  legal: {
    imprint: '' as string,
    privacy: '' as string,
  },
  /** Optional profiles, added to structured data (sameAs) when filled in. */
  social: {
    linkedin: '' as string,
  },
  themeColor: { light: '#0b4ea2', dark: '#071c40' },
} as const;

export type Site = typeof site;
