import { COLIGO_PRICING, calculateColigoPrice } from './pricing.constants';

/**
 * Verrou de non-régression sur les règles tarifaires officielles (PHASE 90-A).
 *
 * Invariant financier fondamental : ce que paie l'expéditeur doit toujours être
 * exactement réparti entre ce que conserve la plateforme et ce que reçoit le
 * voyageur — aucun euro ne doit être créé ni perdu par arrondi.
 */
describe('calculateColigoPrice', () => {
  it('applique les tarifs officiels pour un colis de 2 kg', () => {
    const result = calculateColigoPrice(2, COLIGO_PRICING.PRICE_PER_KG_USD);

    expect(result.transportPriceUsd).toBe(13.98);
    expect(result.platformCommissionUsd).toBe(2.1);
    expect(result.platformFixedFeeUsd).toBe(4.99);
    expect(result.platformFeeUsd).toBe(7.09);
    expect(result.senderTotalUsd).toBe(18.97);
    expect(result.travelerPayoutUsd).toBe(11.88);
  });

  it('conserve l’invariant sender = plateforme + voyageur', () => {
    for (const weight of [0.5, 1, 2.35, 7, 12.75, 30]) {
      for (const rate of [3, 6.99, 9.5, 15]) {
        const r = calculateColigoPrice(weight, rate);
        const recomposed = Number(
          (r.platformFeeUsd + r.travelerPayoutUsd).toFixed(2),
        );

        expect(recomposed).toBe(r.senderTotalUsd);
      }
    }
  });

  it('retombe sur le tarif officiel si le prix au kilo est invalide', () => {
    const invalid = calculateColigoPrice(2, Number.NaN);
    const zero = calculateColigoPrice(2, 0);
    const negative = calculateColigoPrice(2, -5);
    const official = calculateColigoPrice(2, COLIGO_PRICING.PRICE_PER_KG_USD);

    expect(invalid.transportPriceUsd).toBe(official.transportPriceUsd);
    expect(zero.transportPriceUsd).toBe(official.transportPriceUsd);
    expect(negative.transportPriceUsd).toBe(official.transportPriceUsd);
  });

  it('n’attribue jamais un payout voyageur négatif', () => {
    const r = calculateColigoPrice(0.1, 6.99);

    expect(r.travelerPayoutUsd).toBeGreaterThanOrEqual(0);
    expect(r.platformCommissionUsd).toBeGreaterThanOrEqual(0);
  });
});
