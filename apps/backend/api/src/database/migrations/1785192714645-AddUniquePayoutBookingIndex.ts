import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Ajoute l'index unique `UQ_payout_transactions_booking` sur
 * `payout_transactions("bookingId")`.
 *
 * Contexte : cet index est la garantie ATOMIQUE contre le double versement
 * voyageur (un booking = au plus un payout). Il est créé automatiquement par
 * `synchronize` en dev/staging, mais la production tourne avec
 * `synchronize:false` : cette migration est donc indispensable pour l'appliquer
 * en production.
 *
 * Sécurité des données : la migration REFUSE de s'exécuter si des doublons
 * existent déjà. Elle ne fusionne ni ne supprime aucune donnée — la résolution
 * des doublons reste une décision humaine explicite.
 *
 * PostgreSQL : `CREATE UNIQUE INDEX IF NOT EXISTS` (≥ 9.5) et
 * `DROP INDEX IF EXISTS` sont supportés nativement.
 */
export class AddUniquePayoutBookingIndex1785192714645
  implements MigrationInterface
{
  name = 'AddUniquePayoutBookingIndex1785192714645';

  private readonly indexName = 'UQ_payout_transactions_booking';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1) Garde-fou : détecter les bookingId portant plusieurs payouts.
    const duplicates: Array<{ bookingId: string; count: string }> =
      await queryRunner.query(`
        SELECT "bookingId", COUNT(*) AS count
        FROM "payout_transactions"
        GROUP BY "bookingId"
        HAVING COUNT(*) > 1
      `);

    if (Array.isArray(duplicates) && duplicates.length > 0) {
      const sample = duplicates
        .slice(0, 10)
        .map((row) => `${row.bookingId} (${row.count})`)
        .join(', ');

      throw new Error(
        `Migration AddUniquePayoutBookingIndex interrompue : ` +
          `${duplicates.length} bookingId possèdent plusieurs payouts. ` +
          `L'index unique "${this.indexName}" ne peut pas être créé sans perte ` +
          `d'intégrité. Résolvez ces doublons MANUELLEMENT (aucune donnée n'est ` +
          `supprimée ou fusionnée automatiquement), puis rejouez la migration. ` +
          `Exemples: ${sample}.`,
      );
    }

    // 2) Créer l'index unique (idempotent : no-op s'il existe déjà, ex. créé par
    //    synchronize en dev/staging).
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "${this.indexName}"
      ON "payout_transactions" ("bookingId")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "${this.indexName}"`);
  }
}
