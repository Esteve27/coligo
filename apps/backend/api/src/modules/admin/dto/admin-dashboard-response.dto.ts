import { ApiProperty } from '@nestjs/swagger';

export class AdminUsersStatsDto {
  @ApiProperty({ example: 5 })
  total!: number;

  @ApiProperty({ example: 2 })
  senders!: number;

  @ApiProperty({ example: 2 })
  travelers!: number;

  @ApiProperty({ example: 1 })
  admins!: number;
}

export class AdminBookingsStatsDto {
  @ApiProperty({ example: 7 })
  total!: number;

  @ApiProperty({ example: 1 })
  pending!: number;

  @ApiProperty({ example: 0 })
  accepted!: number;

  @ApiProperty({ example: 5 })
  delivered!: number;

  @ApiProperty({ example: 1 })
  disputed!: number;

  @ApiProperty({ example: 4 })
  paid!: number;
}

export class AdminPaymentsStatsDto {
  @ApiProperty({ example: 4 })
  total!: number;

  @ApiProperty({ example: 4 })
  paid!: number;
}

export class AdminPayoutsStatsDto {
  @ApiProperty({ example: 2 })
  total!: number;

  @ApiProperty({ example: 2 })
  paid!: number;
}

export class AdminDisputesStatsDto {
  @ApiProperty({ example: 0 })
  open!: number;

  @ApiProperty({ example: 3 })
  resolved!: number;
}

export class AdminKycStatsDto {
  @ApiProperty({ example: 0 })
  pending!: number;

  @ApiProperty({ example: 1 })
  approved!: number;

  @ApiProperty({ example: 1 })
  rejected!: number;
}

export class AdminReviewsStatsDto {
  @ApiProperty({ example: 4 })
  total!: number;
}

export class AdminStatsResponseDto {
  @ApiProperty({ type: AdminUsersStatsDto })
  users!: AdminUsersStatsDto;

  @ApiProperty({ type: AdminBookingsStatsDto })
  bookings!: AdminBookingsStatsDto;

  @ApiProperty({ type: AdminPaymentsStatsDto })
  payments!: AdminPaymentsStatsDto;

  @ApiProperty({ type: AdminPayoutsStatsDto })
  payouts!: AdminPayoutsStatsDto;

  @ApiProperty({ type: AdminDisputesStatsDto })
  disputes!: AdminDisputesStatsDto;

  @ApiProperty({ type: AdminKycStatsDto })
  kyc!: AdminKycStatsDto;

  @ApiProperty({ type: AdminReviewsStatsDto })
  reviews!: AdminReviewsStatsDto;
}

export class AdminRevenueNotesDto {
  @ApiProperty({
    example: 'Somme des paiements payés par les expéditeurs.',
  })
  grossRevenue!: string;

  @ApiProperty({
    example: 'Somme des frais plateforme enregistrés dans les paiements payés.',
  })
  platformFees!: string;

  @ApiProperty({
    example: 'Somme des payouts déjà marqués comme payés.',
  })
  payoutsPaid!: string;

  @ApiProperty({
    example: 'Somme des payouts préparés mais pas encore payés.',
  })
  payoutsPayable!: string;
}

export class AdminRevenueResponseDto {
  @ApiProperty({ example: 'USD' })
  currency!: string;

  @ApiProperty({ example: 78.48 })
  totalGrossRevenueUsd!: number;

  @ApiProperty({ example: 15.86 })
  totalPlatformFeesUsd!: number;

  @ApiProperty({ example: 18.7 })
  totalTravelerPayoutsPaidUsd!: number;

  @ApiProperty({ example: 0 })
  totalTravelerPayoutsPayableUsd!: number;

  @ApiProperty({ example: 15.86 })
  estimatedNetPlatformRevenueUsd!: number;

  @ApiProperty({ type: AdminRevenueNotesDto })
  notes!: AdminRevenueNotesDto;
}

export class AdminActivityResponseDto {
  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
  })
  latestBookings!: Record<string, unknown>[];

  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
  })
  latestPayments!: Record<string, unknown>[];

  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
  })
  latestPayouts!: Record<string, unknown>[];

  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
  })
  latestDisputes!: Record<string, unknown>[];

  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
  })
  latestKyc!: Record<string, unknown>[];

  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
  })
  latestReviews!: Record<string, unknown>[];
}