import { Readable } from 'stream';

export type PrivateStorageDriver = 'local' | 'azure';

/**
 * Contrat d'un stockage privé de fichiers sensibles.
 *
 * La `key` est un identifiant interne opaque (ex. `<userId>/<fileId>.<ext>`).
 * Elle n'est jamais renvoyée au client, ni transformée en URL publique.
 * Aucune méthode ne génère d'URL : la lecture passe toujours par un flux
 * proxifié par le backend authentifié.
 */
export interface PrivateStorageProvider {
  readonly driver: PrivateStorageDriver;

  save(key: string, content: Buffer): Promise<void>;

  createReadStream(key: string): Promise<Readable>;

  exists(key: string): Promise<boolean>;

  delete(key: string): Promise<void>;
}
