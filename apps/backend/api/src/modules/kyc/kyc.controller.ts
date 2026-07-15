import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  AuthenticatedUser,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard';
import { KycRetentionCleanupDto } from './dto/kyc-retention-cleanup.dto';
import { ReviewKycDto } from './dto/review-kyc.dto';
import { SubmitKycDto } from './dto/submit-kyc.dto';
import { UploadKycFileDto } from './dto/upload-kyc-file.dto';
import {
  KYC_MAX_FILE_BYTES,
  type UploadedKycFile,
} from './kyc-storage.service';
import { KycRetentionService } from './kyc-retention.service';
import { KycService } from './kyc.service';

type HeaderResponse = {
  setHeader: (name: string, value: string | number | readonly string[]) => void;
};

@Controller('kyc')
@UseGuards(JwtAuthGuard)
export class KycController {
  constructor(
    private readonly kycService: KycService,
    private readonly kycRetentionService: KycRetentionService,
  ) {}

  /**
   * Maintenance admin : nettoyage prudent des fichiers KYC obsolètes.
   * dryRun par défaut ; la suppression réelle exige ENABLE_RETENTION_MAINTENANCE.
   * IMPORTANT : déclarée avant @Post('submit') et les routes ':id' génériques.
   */
  @Post('admin/retention/cleanup')
  runRetentionCleanup(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: KycRetentionCleanupDto,
  ) {
    return this.kycRetentionService.cleanup(dto, user);
  }

  @Post('uploads')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: KYC_MAX_FILE_BYTES },
    }),
  )
  uploadFile(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedKycFile,
    @Body() dto: UploadKycFileDto,
  ) {
    return this.kycService.uploadFile(user, dto, file);
  }

  @Post('submit')
  submit(@CurrentUser() user: AuthenticatedUser, @Body() dto: SubmitKycDto) {
    return this.kycService.submit(user, dto);
  }

  @Get('me')
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.kycService.findMine(user);
  }

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.kycService.findAll(user);
  }

  /**
   * Lecture privée d'un document KYC : propriétaire ou admin uniquement.
   * IMPORTANT : doit rester déclarée AVANT @Get(':id'), sinon ':id' capture 'files'.
   */
  @Get('files/:fileId')
  async downloadFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('fileId') fileId: string,
    @Res({ passthrough: true }) response: HeaderResponse,
  ) {
    const { record, stream } = await this.kycService.readFile(fileId, user);

    response.setHeader('Content-Type', record.mimeType);
    response.setHeader('Content-Length', String(record.sizeBytes));
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="kyc-${record.id}"`,
    );
    response.setHeader('Cache-Control', 'no-store, private');
    response.setHeader('X-Content-Type-Options', 'nosniff');

    return new StreamableFile(stream);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.kycService.findOne(id, user);
  }

  @Patch(':id/review')
  review(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ReviewKycDto,
  ) {
    return this.kycService.review(id, user, dto);
  }
}
