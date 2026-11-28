import { Injectable, NotFoundException } from '@nestjs/common';
import { createReadStream } from 'fs';
import { access, mkdir, unlink, writeFile } from 'fs/promises';
import { dirname, resolve, sep } from 'path';
import { Readable } from 'stream';
import {
  PrivateStorageDriver,
  PrivateStorageProvider,
} from './private-storage.types';

/**
 * Stockage privé sur disque local (développement).
 *
 * Les fichiers sont écrits en 0o600 dans un répertoire non servi publiquement.
 * La racine reprend KYC_STORAGE_DIR pour rester compatible avec les fichiers
 * KYC déjà présents. Toute clé est confinée à cette racine (anti path traversal).
 */
@Injectable()
export class LocalPrivateStorageProvider implements PrivateStorageProvider {
  readonly driver: PrivateStorageDriver = 'local';

  private get rootDir() {
    return (
      process.env.PRIVATE_STORAGE_DIR?.trim() ||
      process.env.KYC_STORAGE_DIR?.trim() ||
      resolve(process.cwd(), 'storage', 'kyc')
    );
  }

  async save(key: string, content: Buffer): Promise<void> {
    const absolutePath = this.resolveSafePath(key);

    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, content, { mode: 0o600 });
  }

  async createReadStream(key: string): Promise<Readable> {
    const absolutePath = this.resolveSafePath(key);

    try {
      await access(absolutePath);
    } catch {
      // On ne divulgue jamais le chemin, ni dans l'erreur ni dans les logs.
      throw new NotFoundException('Fichier introuvable.');
    }

    return createReadStream(absolutePath);
  }

  async exists(key: string): Promise<boolean> {
    try {
      await access(this.resolveSafePath(key));

      return true;
    } catch {
      return false;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await unlink(this.resolveSafePath(key));
    } catch {
      // Suppression idempotente : un fichier déjà absent n'est pas une erreur.
    }
  }

  /** Garantit qu'aucune clé résolue ne peut sortir du répertoire de stockage. */
  private resolveSafePath(key: string) {
    const root = resolve(this.rootDir);
    const absolutePath = resolve(root, key);

    if (absolutePath !== root && !absolutePath.startsWith(root + sep)) {
      throw new NotFoundException('Fichier introuvable.');
    }

    return absolutePath;
  }
}
