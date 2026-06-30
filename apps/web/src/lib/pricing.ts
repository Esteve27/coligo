export const DEFAULT_PRICE_PER_KG_USD = 9.99;
export const PLATFORM_FIXED_FEE_USD = 0;
export const PLATFORM_COMMISSION_RATE = 0.20;
export const PRICING_CURRENCY = 'USD';

export type ColigoPricingInput = {
  weightKg: number;
  pricePerKgUsd?: number | null;
};

export type ColigoPricingResult = {
  currency: 'USD';
  weightKg: number;
  pricePerKgUsd: number;
  transportPriceUsd: number;
  platformFixedFeeUsd: number;
  platformCommissionRate: number;
  platformCommissionUsd: number;
  platformFeeUsd: number;
  senderTotalUsd: number;
  travelerPayoutUsd: number;
};

function roundMoney(value: number) {
  return Number(value.toFixed(2));
}

export function getEffectivePricePerKgUsd(pricePerKgUsd?: number | null) {
  const value = Number(pricePerKgUsd ?? 0);

  if (!Number.isFinite(value) || value <= 0) {
    return DEFAULT_PRICE_PER_KG_USD;
  }

  return value;
}

export function computeColigoPricing(
  input: ColigoPricingInput,
): ColigoPricingResult {
  const weightKg = Number(input.weightKg || 0);
  const pricePerKgUsd = getEffectivePricePerKgUsd(input.pricePerKgUsd);

  const transportPriceUsd = weightKg * pricePerKgUsd;
  const platformFixedFeeUsd = PLATFORM_FIXED_FEE_USD;
  const platformCommissionUsd =
    transportPriceUsd * PLATFORM_COMMISSION_RATE;

  const platformFeeUsd = platformCommissionUsd + platformFixedFeeUsd;
  const senderTotalUsd = transportPriceUsd + platformFixedFeeUsd;
  const travelerPayoutUsd = transportPriceUsd - platformCommissionUsd;

  return {
    currency: PRICING_CURRENCY,
    weightKg,
    pricePerKgUsd: roundMoney(pricePerKgUsd),
    transportPriceUsd: roundMoney(transportPriceUsd),
    platformFixedFeeUsd: roundMoney(platformFixedFeeUsd),
    platformCommissionRate: PLATFORM_COMMISSION_RATE,
    platformCommissionUsd: roundMoney(platformCommissionUsd),
    platformFeeUsd: roundMoney(platformFeeUsd),
    senderTotalUsd: roundMoney(senderTotalUsd),
    travelerPayoutUsd: roundMoney(travelerPayoutUsd),
  };
}