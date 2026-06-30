import { IsNotEmpty, IsUUID } from 'class-validator';

export class CreateMatchDto {
  @IsUUID()
  @IsNotEmpty()
  tripId!: string;

  @IsUUID()
  @IsNotEmpty()
  parcelId!: string;
}