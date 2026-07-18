import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  AuthenticatedUser,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard';
import { BookingsService } from './bookings.service';
import { ConfirmBookingCodeDto } from './dto/confirm-booking-code.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBookingDto) {
    return this.bookingsService.create(dto, user);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.bookingsService.findAll(user);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.bookingsService.findOneForUser(id, user);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateBookingDto,
  ) {
    return this.bookingsService.update(id, dto, user);
  }

  @Patch(':id/cancel')
  @UseGuards(JwtAuthGuard)
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.bookingsService.cancel(id, user);
  }

  @Patch(':id/cancel-with-refund')
  @UseGuards(JwtAuthGuard)
  cancelWithRefund(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.bookingsService.cancelWithRefund(id, user);
  }

  @Patch(':id/release-payment')
  @UseGuards(JwtAuthGuard)
  releasePayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.bookingsService.releasePayment(id, user);
  }

  @Patch(':id/confirm-pickup')
  @UseGuards(JwtAuthGuard)
  confirmPickup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: ConfirmBookingCodeDto,
  ) {
    return this.bookingsService.confirmPickup(id, body.code ?? '', user);
  }

  @Patch(':id/confirm-delivery')
  @UseGuards(JwtAuthGuard)
  confirmDelivery(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: ConfirmBookingCodeDto,
  ) {
    return this.bookingsService.confirmDelivery(id, body.code ?? '', user);
  }
}