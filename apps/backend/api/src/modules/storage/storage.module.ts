import { Module } from '@nestjs/common';
import { AzureBlobPrivateStorageProvider } from './azure-blob-private-storage.provider';
import { LocalPrivateStorageProvider } from './local-private-storage.provider';
import { PrivateStorageService } from './private-storage.service';

@Module({
  providers: [
    LocalPrivateStorageProvider,
    AzureBlobPrivateStorageProvider,
    PrivateStorageService,
  ],
  exports: [PrivateStorageService],
})
export class StorageModule {}
