import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class KycRetentionCleanupDto {
  /** Défaut : true (simulation). La suppression réelle doit être explicite. */
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3650)
  olderThanDays?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number;
}
