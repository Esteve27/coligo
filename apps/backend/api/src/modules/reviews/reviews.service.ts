import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import { NotificationType } from '../../database/entities/notifications.entity';
import { ReviewEntity, ReviewType } from '../../database/entities/reviews.entity';
import {
  TrustLevel,
  UserEntity,
} from '../../database/entities/users.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(ReviewEntity)
    private readonly reviewsRepository: Repository<ReviewEntity>,

    @InjectRepository(BookingEntity)
    private readonly bookingsRepository: Repository<BookingEntity>,

    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,

    private readonly notificationsService: NotificationsService,
  ) {}

  async create(dto: CreateReviewDto, user: AuthenticatedUser) {
    this.validateRating(dto.rating);

    const booking = await this.bookingsRepository.findOne({
      where: { id: dto.bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking introuvable');
    }

    this.validateBookingReviewable(booking);

    const reviewContext = this.resolveReviewContext(booking, user);

    const existingReview = await this.reviewsRepository.findOne({
      where: {
        bookingId: booking.id,
        reviewerId: user.id,
      },
    });

    if (existingReview) {
      throw new BadRequestException(
        'Vous avez déjà laissé un avis pour ce booking',
      );
    }

    const review = this.reviewsRepository.create({
      bookingId: booking.id,
      reviewerId: user.id,
      targetUserId: reviewContext.targetUserId,
      type: reviewContext.type,
      rating: dto.rating,
      comment: dto.comment,
    });

    const savedReview = await this.reviewsRepository.save(review);

    await this.recalculateUserTrustScore(reviewContext.targetUserId);

    await this.notificationsService.createForUser({
      userId: reviewContext.targetUserId,
      title: 'Nouvel avis reçu',
      message:
        reviewContext.type === ReviewType.SENDER_TO_TRAVELER
          ? `Vous avez reçu un avis de l’expéditeur avec une note de ${savedReview.rating}/5.`
          : `Vous avez reçu un avis du voyageur avec une note de ${savedReview.rating}/5.`,
      type: NotificationType.REVIEW,
      data: {
        reviewId: savedReview.id,
        bookingId: savedReview.bookingId,
        reviewerId: savedReview.reviewerId,
        targetUserId: savedReview.targetUserId,
        rating: savedReview.rating,
        reviewType: savedReview.type,
      },
    });

    return savedReview;
  }

  async findAll() {
    return this.reviewsRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findGivenByMe(user: AuthenticatedUser) {
    return this.reviewsRepository.find({
      where: {
        reviewerId: user.id,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async findForUser(userId: string) {
    return this.reviewsRepository.find({
      where: { targetUserId: userId },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string) {
    const review = await this.reviewsRepository.findOne({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException('Avis introuvable');
    }

    return review;
  }

  private validateRating(rating: number) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException(
        'La note doit être un nombre entier entre 1 et 5',
      );
    }
  }

  private validateBookingReviewable(booking: BookingEntity) {
    if (
      ![
        BookingPaymentStatus.PAID,
        BookingPaymentStatus.RELEASED,
      ].includes(booking.paymentStatus)
    ) {
      throw new BadRequestException(
        `Le booking doit être payé ou libéré avant de laisser un avis. Statut paiement actuel : ${booking.paymentStatus}`,
      );
    }

    if (booking.status !== BookingStatus.DELIVERED) {
      throw new BadRequestException(
        `Le booking doit être livré avant de laisser un avis. Statut actuel : ${booking.status}`,
      );
    }
  }

  private resolveReviewContext(booking: BookingEntity, user: AuthenticatedUser) {
    if (user.id === booking.senderId) {
      return {
        targetUserId: booking.travelerId,
        type: ReviewType.SENDER_TO_TRAVELER,
      };
    }

    if (user.id === booking.travelerId) {
      return {
        targetUserId: booking.senderId,
        type: ReviewType.TRAVELER_TO_SENDER,
      };
    }

    throw new BadRequestException(
      'Vous ne pouvez pas laisser un avis sur ce booking',
    );
  }

  private async recalculateUserTrustScore(userId: string) {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    const result = await this.reviewsRepository
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'averageRating')
      .addSelect('COUNT(review.id)', 'reviewCount')
      .where('review.targetUserId = :userId', { userId })
      .getRawOne<{
        averageRating: string | null;
        reviewCount: string;
      }>();

    const averageRating = Number(result?.averageRating ?? 0);
    const reviewCount = Number(result?.reviewCount ?? 0);

    if (reviewCount === 0) {
      return;
    }

    const trustScore = Math.round(averageRating * 20);

    user.trustScore = trustScore;
    user.trustLevel = this.resolveTrustLevel(trustScore);

    await this.usersRepository.save(user);
  }

  private resolveTrustLevel(trustScore: number) {
    if (trustScore >= 95) {
      return TrustLevel.DIAMOND;
    }

    if (trustScore >= 85) {
      return TrustLevel.PLATINUM;
    }

    if (trustScore >= 75) {
      return TrustLevel.GOLD;
    }

    if (trustScore >= 60) {
      return TrustLevel.SILVER;
    }

    return TrustLevel.BRONZE;
  }
}