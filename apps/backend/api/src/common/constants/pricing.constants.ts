/**
 * Règles tarifaires officielles ColiTrip.
 *
 * L'expéditeur paie : (poids × PRICE_PER_KG_USD) + PLATFORM_FIXED_FEE_USD.
 * ColiTrip conserve  : la commission (PLATFORM_COMMISSION_RATE du transport) + les frais fixes.
 * Le voyageur reçoit : le transport moins la commission.
 *
 * La commission n'est jamais ajoutée au-dessus du prix : elle est prélevée
 * sur le transport payé par l'expéditeur.
 */
export const COLIGO_PRICING = {
  PLATFORM_FIXED_FEE_USD: 4.99,
  PRICE_PER_KG_USD: 6.99,
  PLATFORM_COMMISSION_RATE: 0.15,
} as const;

export function calculateColigoPrice(
  weightKg: number,
  pricePerKgUsd: number = COLIGO_PRICING.PRICE_PER_KG_USD,
) {
  const rate =
    Number.isFinite(pricePerKgUsd) && pricePerKgUsd > 0
      ? pricePerKgUsd
      : COLIGO_PRICING.PRICE_PER_KG_USD;

  const platformFixedFeeUsd = COLIGO_PRICING.PLATFORM_FIXED_FEE_USD;

  // Part transport, calculée au kilo : c'est l'assiette de la commission.
  const transportPriceUsd = Number((weightKg * rate).toFixed(2));

  const platformCommissionUsd = Number(
    (transportPriceUsd * COLIGO_PRICING.PLATFORM_COMMISSION_RATE).toFixed(2),
  );

  // Ce que ColiTrip conserve au total : commission + frais fixes.
  const platformFeeUsd = Number(
    (platformCommissionUsd + platformFixedFeeUsd).toFixed(2),
  );

  // Ce que l'expéditeur paie réellement.
  const senderTotalUsd = Number(
    (transportPriceUsd + platformFixedFeeUsd).toFixed(2),
  );

  // Ce qui reviendra au voyageur, une fois le versement traité.
  const travelerPayoutUsd = Number(
    (transportPriceUsd - platformCommissionUsd).toFixed(2),
  );

  return {
    platformFixedFeeUsd,
    transportPriceUsd,
    weightFeeUsd: transportPriceUsd,
    platformCommissionUsd,
    platformCommissionRate: COLIGO_PRICING.PLATFORM_COMMISSION_RATE,
    platformFeeUsd,
    senderTotalUsd,
    priceUsd: senderTotalUsd,
    travelerPayoutUsd,
  };
}
