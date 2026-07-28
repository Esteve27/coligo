/**
 * Politique de rétention des fichiers/données sensibles ColiTrip.
 *
 * Valeurs volontairement prudentes et configurables par variables
 * d'environnement. Aucune suppression n'est déclenchée automatiquement :
 * ces durées ne servent qu'à qualifier des candidats lors d'un nettoyage
 * explicite (dryRun par défaut).
 */

function positiveIntFromEnv(name: string, fallbackDays: number): number {
  const raw = process.env[name]?.trim();

  if (!raw) return fallbackDays;

  const value = Number(raw);

  if (!Number.isFinite(value) || value <= 0) {
    return fallbackDays;
  }

  return Math.floor(value);
}

export const RETENTION = {
  /**
   * Fichier KYC jamais soumis (uploadé puis abandonné) ou remplacé par une
   * soumission plus récente : non référencé par aucun dossier KYC.
   */
  get kycOrphanFileRetentionDays() {
    return positiveIntFromEnv('KYC_ORPHAN_FILE_RETENTION_DAYS', 30);
  },

  /**
   * Fichier d'un dossier KYC refusé : conservé un temps pour permettre un
   * recours et une re-soumission, puis éligible à suppression.
   */
  get kycRejectedFileRetentionDays() {
    return positiveIntFromEnv('KYC_REJECTED_FILE_RETENTION_DAYS', 90);
  },

  /**
   * Plancher de sécurité : un fichier plus récent que ce seuil n'est jamais
   * candidat, quelle que soit la durée demandée par l'appelant.
   */
  get kycMinimumFileAgeDays() {
    return positiveIntFromEnv('KYC_MINIMUM_FILE_AGE_DAYS', 7);
  },

  /** Nombre maximum de fichiers traités en un seul passage de nettoyage. */
  get maxCleanupBatch() {
    return positiveIntFromEnv('RETENTION_MAX_CLEANUP_BATCH', 200);
  },

  /**
   * La suppression réelle (non dryRun) n'est autorisée que si cet
   * interrupteur d'environnement est explicitement activé.
   */
  get maintenanceEnabled() {
    return process.env.ENABLE_RETENTION_MAINTENANCE?.trim() === 'true';
  },
} as const;

export function daysToMillis(days: number): number {
  return days * 24 * 60 * 60 * 1000;
}
