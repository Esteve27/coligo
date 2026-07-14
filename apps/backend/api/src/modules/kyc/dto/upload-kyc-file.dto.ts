import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { KycFileKind } from '../../../database/entities/kyc-files.entity';

export class UploadKycFileDto {
  @ApiProperty({
    example: KycFileKind.DOCUMENT_FRONT,
    enum: KycFileKind,
  })
  @IsEnum(KycFileKind)
  kind!: KycFileKind;
}
