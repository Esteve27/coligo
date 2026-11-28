import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Readable } from 'stream';
import {
  PrivateStorageDriver,
  PrivateStorageProvider,
} from './private-storage.types';

/**
 * Chargement paresseux du SDK Azure.
 *
 * Le spécificateur est typé `string` (non littéral) pour que TypeScript ne
 * tente pas de résoudre le module à la compilation : le backend compile même
 * quand @azure/storage-blob n'est pas encore installé. Le SDK n'est requis
 * qu'à l'exécution, et seulement si FILE_STORAGE_DRIVER=azure.
 */
async function loadAzureBlobSdk(): Promise<any> {
  const moduleName: string = '@azure/storage-blob';

  try {
    return await import(moduleName);
  } catch {
    throw new InternalServerErrorException(
      'Stockage cloud indisponible : le SDK @azure/storage-blob n’est pas installé.',
    );
  }
}

/**
 * Stockage privé sur Azure Blob Storage.
 *
 * - Conteneur privé (aucun accès anonyme).
 * - Aucune URL publique ni SAS token n'est généré ni exposé.
 * - La lecture renvoie un flux proxifié par le backend authentifié.
 * - La connection string n'apparaît jamais dans une réponse ni dans un log.
 */
@Injectable()
export class AzureBlobPrivateStorageProvider implements PrivateStorageProvider {
  readonly driver: PrivateStorageDriver = 'azure';

  private containerClientPromise?: Promise<unknown>;

  private getConfig() {
    const connectionString =
      process.env.AZURE_STORAGE_CONNECTION_STRING?.trim();
    const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME?.trim();

    if (!connectionString || !containerName) {
      // Message volontairement générique : ni compte, ni clé, ni chaîne.
      throw new InternalServerErrorException(
        'Stockage cloud non configuré. Vérifiez AZURE_STORAGE_CONNECTION_STRING et AZURE_STORAGE_CONTAINER_NAME.',
      );
    }

    return { connectionString, containerName };
  }

  private async getContainerClient(): Promise<any> {
    if (!this.containerClientPromise) {
      this.containerClientPromise = (async () => {
        const { connectionString, containerName } = this.getConfig();
        const sdk = await loadAzureBlobSdk();

        const serviceClient =
          sdk.BlobServiceClient.fromConnectionString(connectionString);
        const containerClient =
          serviceClient.getContainerClient(containerName);

        // Conteneur privé : aucun accès anonyme (pas d'option d'accès public).
        await containerClient.createIfNotExists();

        return containerClient;
      })().catch((error) => {
        // On ne mémorise pas un client en échec : la prochaine requête réessaie.
        this.containerClientPromise = undefined;
        throw error;
      });
    }

    return this.containerClientPromise;
  }

  async save(key: string, content: Buffer): Promise<void> {
    const containerClient = await this.getContainerClient();
    const blockBlobClient = containerClient.getBlockBlobClient(key);

    await blockBlobClient.uploadData(content);
  }

  async createReadStream(key: string): Promise<Readable> {
    const containerClient = await this.getContainerClient();
    const blockBlobClient = containerClient.getBlockBlobClient(key);

    try {
      const response = await blockBlobClient.download();

      if (!response.readableStreamBody) {
        throw new NotFoundException('Fichier introuvable.');
      }

      return response.readableStreamBody as Readable;
    } catch (error) {
      if (this.isBlobNotFound(error)) {
        throw new NotFoundException('Fichier introuvable.');
      }

      throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    const containerClient = await this.getContainerClient();

    return containerClient.getBlockBlobClient(key).exists();
  }

  async delete(key: string): Promise<void> {
    const containerClient = await this.getContainerClient();

    await containerClient
      .getBlockBlobClient(key)
      .deleteIfExists();
  }

  private isBlobNotFound(error: unknown): boolean {
    const statusCode = (error as { statusCode?: number })?.statusCode;
    const code = (error as { code?: string })?.code;

    return statusCode === 404 || code === 'BlobNotFound';
  }
}
