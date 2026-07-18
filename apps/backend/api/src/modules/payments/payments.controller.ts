import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  RawBodyRequest,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  AuthenticatedUser,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard';
import { ConfirmCheckoutSessionDto } from './dto/confirm-checkout-session.dto';
import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto';
import { InitiatePaymentDto } from './dto/initiate-payment.dto';
import { MarkPaymentPaidDto } from './dto/mark-payment-paid.dto';
import { PaymentsService } from './payments.service';

type CheckoutPlatform = 'web' | 'mobile';

/** `web` par défaut : un client existant qui n'envoie pas `platform` reste web. */
function resolvePlatform(value?: CheckoutPlatform): CheckoutPlatform {
  return value === 'mobile' ? 'mobile' : 'web';
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('webhook')
  @SkipThrottle()
  handleStripeWebhook(
    @Req() request: RawBodyRequest<any>,
    @Headers('stripe-signature') signature: string,
  ) {
    if (!signature) {
      throw new BadRequestException('Signature Stripe manquante.');
    }

    if (!request.rawBody) {
      throw new BadRequestException(
        'Corps brut Stripe manquant. Vérifie la configuration rawBody dans main.ts.',
      );
    }

    return this.paymentsService.handleStripeWebhook(
      request.rawBody,
      signature,
    );
  }

  @Post('bookings/:bookingId/initiate')
  @UseGuards(JwtAuthGuard)
  initiateBookingPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bookingId') bookingId: string,
    @Body() body: InitiatePaymentDto = {},
  ) {
    return this.paymentsService.initiateBookingPayment(
      bookingId,
      user,
      resolvePlatform(body?.platform),
    );
  }

  @Patch('bookings/:bookingId/refund')
  @UseGuards(JwtAuthGuard)
  refundBookingPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bookingId') bookingId: string,
  ) {
    return this.paymentsService.refundPaidBookingByBookingId(bookingId, user);
  }

  @Patch('bookings/:bookingId/release')
  @UseGuards(JwtAuthGuard)
  releaseBookingPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bookingId') bookingId: string,
  ) {
    return this.paymentsService.releasePaidBookingByBookingId(bookingId, user);
  }

  @Post('create-checkout-session')
  @UseGuards(JwtAuthGuard)
  createCheckoutSession(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateCheckoutSessionDto,
  ) {
    return this.paymentsService.initiateBookingPayment(
      body.bookingId,
      user,
      resolvePlatform(body.platform),
    );
  }

  @Post('confirm-checkout-session')
  @UseGuards(JwtAuthGuard)
  confirmCheckoutSession(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: ConfirmCheckoutSessionDto,
  ) {
    return this.paymentsService.confirmCheckoutSession(body.sessionId, user);
  }

  @Patch(':id/mark-paid')
  @UseGuards(JwtAuthGuard)
  markAsPaid(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: MarkPaymentPaidDto,
  ) {
    return this.paymentsService.markAsPaid(id, user, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.paymentsService.findAll(user);
  }

  @Get('me/wallet')
  @UseGuards(JwtAuthGuard)
  getMyWallet(@CurrentUser() user: AuthenticatedUser) {
    return this.paymentsService.getMyWallet(user);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.paymentsService.findOne(id, user);
  }
}