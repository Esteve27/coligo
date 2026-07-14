import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  AuthenticatedUser,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard';
import { CreateMatchDto } from './dto/create-match.dto';
import { MatchingService } from './matching.service';

@Controller('matching')
export class MatchingController {
  constructor(private readonly matchingService: MatchingService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateMatchDto) {
    return this.matchingService.create(dto, user);
  }

  @Get()
  findAll() {
    return this.matchingService.findAll();
  }

  @Get('parcel/:parcelId/suggestions')
  @UseGuards(JwtAuthGuard)
  suggestForParcel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('parcelId') parcelId: string,
  ) {
    return this.matchingService.suggestForParcel(parcelId, user);
  }

  @Get('trip/:tripId/suggestions')
  @UseGuards(JwtAuthGuard)
  suggestForTrip(
    @CurrentUser() user: AuthenticatedUser,
    @Param('tripId') tripId: string,
  ) {
    return this.matchingService.suggestForTrip(tripId, user);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.matchingService.findOne(id);
  }
}