import { Injectable, Logger } from '@nestjs/common';
import { Readable } from 'stream';
import { AzureBlobPrivateStorageProvider } from './azure-blob-private-storage.provider';
import { LocalPrivateStorageProvider } from './local-private-storage.provider';
import {
  PrivateStorageDriver,
  PrivateStorageProvider,
} from './private-storage.types';

/**
 * Point d'entrée unique du stockage privé.
 *
 * Le driver courant vient de FILE_STORAGE_DRIVER (local par défaut). Chaque
 * fichier mémorise le driver qui l'a écrit : un fichier local reste lisible
 * même après un passage en mode azure, et inversement.
 */
@Injectable()
export class PrivateStorageService {
  private readonly logger = new Logger(PrivateStorageService.name);

  constructor(
    private readonly localProvider: LocalPrivateStorageProvider,
    private readonly azureProvider: AzureBlobPrivateStorageProvider,
  ) {}

  /** Driver utilisé pour les nouveaux fichiers. */
  get activeDriver(): PrivateStorageDriver {
    return process.env.FILE_STORAGE_DRIVER?.trim() === 'azure'
      ? 'azure'
      : 'local';
  }

  private getProvider(driver: PrivateStorageDriver): PrivateStorageProvider {
    return driver === 'azure' ? this.azureProvider : this.localProvider;
  }

  /**
   * Écrit un fichier via le driver actif et renvoie le driver utilisé,
   * à conserver en base pour une relecture fiable.
   */
  async save(
    key: string,
    content: Buffer,
  ): Promise<{ driver: PrivateStorageDriver }> {
    const driver = this.activeDriver;

    await this.getProvider(driver).save(key, content);

    return { driver };
  }

  /**
   * Lit un fichier via le driver qui l'a écrit. Un driver absent (anciens
   * fichiers sans métadonnée) est traité comme local, seul mode historique.
   */
  async createReadStream(
    key: string,
    driver?: PrivateStorageDriver | null,
  ): Promise<Readable> {
    return this.getProvider(driver ?? 'local').createReadStream(key);
  }

  async exists(
    key: string,
    driver?: PrivateStorageDriver | null,
  ): Promise<boolean> {
    return this.getProvider(driver ?? 'local').exists(key);
  }

  async delete(
    key: string,
    driver?: PrivateStorageDriver | null,
  ): Promise<void> {
    await this.getProvider(driver ?? 'local').delete(key);
  }
}
