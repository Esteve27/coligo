export const MVP_COUNTRIES = [
  'Canada', 'France', 'Belgique', 'Bénin', 'Sénégal', 'Cameroun', "Côte d'Ivoire",
] as const;

export type UserRole = 'SENDER' | 'TRAVELER' | 'RECIPIENT' | 'ADMIN';
export type KycStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type TrustLevel = 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM' | 'DIAMOND';
export type InsurancePlan = 'STANDARD' | 'PLUS' | 'PREMIUM' | 'ELITE';

export const PRICING = {
  fixedFeeUsd: 4.99,
  platformCommissionRate: 0.15,
  weightCommissionUsdPerKg: 6.99,
};
