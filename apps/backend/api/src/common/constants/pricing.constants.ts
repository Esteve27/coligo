export const COLIGO_PRICING = {
  PLATFORM_FIXED_FEE_USD: 4.99,
  PRICE_PER_KG_USD: 6.99,
  PLATFORM_COMMISSION_RATE: 0.15,
} as const;

export function calculateColigoPrice(weightKg: number) {
  const platformFixedFeeUsd = COLIGO_PRICING.PLATFORM_FIXED_FEE_USD;
  const weightFeeUsd = Number(
    (weightKg * COLIGO_PRICING.PRICE_PER_KG_USD).toFixed(2),
  );
  const platformCommissionUsd = Number(
    (weightFeeUsd * COLIGO_PRICING.PLATFORM_COMMISSION_RATE).toFixed(2),
  );

  const platformFeeUsd = Number(
    (platformFixedFeeUsd + platformCommissionUsd).toFixed(2),
  );

  const travelerPayoutUsd = weightFeeUsd;

  const priceUsd = Number(
    (platformFixedFeeUsd + weightFeeUsd + platformCommissionUsd).toFixed(2),
  );

  return {
    platformFixedFeeUsd,
    weightFeeUsd,
    platformCommissionUsd,
    platformFeeUsd,
    travelerPayoutUsd,
    priceUsd,
  };
}