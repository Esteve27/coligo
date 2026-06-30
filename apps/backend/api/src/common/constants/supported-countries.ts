export const SUPPORTED_COUNTRIES = [
  'Canada',
  'France',
  'Belgium',
  'Benin',
  'Senegal',
  'Cameroon',
  "Cote d'Ivoire",
  'Mali',
  'Togo',
  'Burkina Faso',
  'Niger',
  'Guinea',
  'United Kingdom',
  'Germany',
  'Italy',
] as const;

export type SupportedCountry = (typeof SUPPORTED_COUNTRIES)[number];

export function isSupportedCountry(country: string): country is SupportedCountry {
  return (SUPPORTED_COUNTRIES as readonly string[]).includes(country);
}