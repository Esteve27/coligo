import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import {
  InsuranceLevel,
  ParcelEntity,
  ParcelStatus,
} from '../../database/entities/parcels.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { CreateParcelDto } from './dto/create-parcel.dto';
import { UpdateParcelDto } from './dto/update-parcel.dto';
import { AccountAccessService } from '../account-access/account-access.service';

const PROHIBITED_CONTENT_TERMS = [
  'arme',
  'armes',
  'pistolet',
  'fusil',
  'munition',
  'munitions',
  'couteau',
  'explosif',
  'explosifs',

  'drogue',
  'drogues',
  'cannabis',
  'cocaine',
  'cocaïne',
  'heroine',
  'héroïne',
  'mdma',
  'ecstasy',

  'alcool',
  'tabac',
  'cigarette',
  'cigarettes',
  'vape',

  'liquide inflammable',
  'produit inflammable',
  'produit dangereux',
  'produits dangereux',
  'poison',
  'toxique',

  'argent liquide',
  'cash',
  'billets',

  'faux document',
  'faux documents',
  'passeport falsifié',

  'animal',
  'animaux',

  'produit périssable',
  'produits périssables',

  'sang',
  'organe',
  'organes',

  'médicament',
  'médicaments',
  'medicament',
  'medicaments',
  'medicine',
  'medication',
  'pharmacie',
  'ordonnance',
  'comprimé',
  'comprimés',
  'pilule',
  'pilules',
  'sirop médical',
  'injection',
  'seringue',
  'vaccin',
];

@Injectable()
export class ParcelsService {
  constructor(
    @InjectRepository(ParcelEntity)
    private readonly parcelsRepository: Repository<ParcelEntity>,

    @InjectRepository(BookingEntity)
    private readonly bookingsRepository: Repository<BookingEntity>,

    private readonly accountAccessService: AccountAccessService,
  ) {}

  async create(dto: CreateParcelDto, userId: string, userRole: string) {
    await this.accountAccessService.assertCanCreateParcel(
      { id: userId, role: userRole },
      dto.senderId,
    );

    if (userRole !== 'admin' && userId !== dto.senderId) {
      throw new ForbiddenException(
        'Vous ne pouvez publier un colis que pour votre propre compte',
      );
    }

    this.validateParcelComplianceConfirmation(dto.complianceConfirmed);
    this.validateParcelContentSafety({
      title: dto.title,
      category: dto.category,
      description: dto.description,
      specialInstructions: dto.specialInstructions,
    });

    const parcelWeightKg = Number(dto.weightKg);

    if (!Number.isFinite(parcelWeightKg) || parcelWeightKg <= 0) {
      throw new BadRequestException('Le poids du colis est invalide.');
    }

    const existingParcel = await this.parcelsRepository.findOne({
      where: {
        senderId: dto.senderId,
        title: dto.title,
        category: dto.category,
        weightKg: parcelWeightKg,
        departureCountry: dto.departureCountry,
        departureCity: dto.departureCity,
        arrivalCountry: dto.arrivalCountry,
        arrivalCity: dto.arrivalCity,
        status: In([
          ParcelStatus.PUBLISHED,
          ParcelStatus.MATCHED,
          ParcelStatus.BOOKED,
          ParcelStatus.PICKED_UP,
          ParcelStatus.IN_TRANSIT,
          ParcelStatus.DISPUTED,
        ]),
      },
    });

    if (existingParcel) {
      throw new BadRequestException(
        'Un colis identique existe déjà. Supprimez l’ancien colis ou publiez un colis différent.',
      );
    }

    const parcel = this.parcelsRepository.create({
      senderId: dto.senderId,
      title: dto.title,
      category: dto.category,
      description: dto.description,
      weightKg: parcelWeightKg,

      declaredValueLocal: Number(dto.declaredValueLocal ?? 0),
      declaredValueCurrency: dto.declaredValueCurrency ?? 'USD',
      declaredValueUsd: Number(dto.declaredValueUsd ?? 0),
      paymentCurrency: dto.paymentCurrency ?? dto.declaredValueCurrency ?? 'USD',
      exchangeRateFromUsd: Number(dto.exchangeRateFromUsd ?? 1),

      departureCountry: dto.departureCountry,
      departureCity: dto.departureCity,
      arrivalCountry: dto.arrivalCountry,
      arrivalCity: dto.arrivalCity,

      recipientName: dto.recipientName,
      recipientPhone: dto.recipientPhone,

      insuranceLevel: dto.insuranceLevel ?? InsuranceLevel.NONE,
      photoUrls: dto.photoUrls ?? [],
      safeScanVideoUrl: dto.safeScanVideoUrl,
      specialInstructions: dto.specialInstructions,
      status: ParcelStatus.PUBLISHED,
    });

    return this.parcelsRepository.save(parcel);
  }

  async findAll(actor?: AuthenticatedUser) {
    const parcels = await this.parcelsRepository.find({
      relations: {
        sender: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });

    return parcels.map((parcel) => this.toVisibleParcel(parcel, actor));
  }

  async findOne(id: string, actor?: AuthenticatedUser) {
    const parcel = await this.parcelsRepository.findOne({
      where: { id },
      relations: {
        sender: true,
      },
    });

    if (!parcel) {
      throw new NotFoundException('Colis introuvable');
    }

    return this.toVisibleParcel(parcel, actor);
  }

  /** Identité publique de l'expéditeur : ni email, ni téléphone, ni adresse. */
  private toPublicSender(sender?: UserEntity | null) {
    if (!sender) return undefined;

    return {
      id: sender.id,
      firstName: sender.firstName,
      lastName: sender.lastName,
      country: sender.country,
      city: sender.city,
      trustScore: sender.trustScore,
      trustLevel: sender.trustLevel,
      isKycVerified: sender.isKycVerified,
    };
  }

  /**
   * Le nom et le téléphone du destinataire n'appartiennent qu'au propriétaire
   * du colis (et aux admins). Ils ne sont jamais exposés au marché.
   */
  private toVisibleParcel(parcel: ParcelEntity, actor?: AuthenticatedUser) {
    const isOwner = Boolean(actor?.id) && parcel.senderId === actor?.id;
    const isAdmin = actor?.role === 'admin';

    const visibleParcel = {
      ...parcel,
      sender: this.toPublicSender(parcel.sender),
    };

    if (isOwner || isAdmin) {
      return visibleParcel;
    }

    return {
      ...visibleParcel,
      recipientName: undefined,
      recipientPhone: undefined,
    };
  }

  async update(
    id: string,
    dto: UpdateParcelDto,
    userId: string,
    userRole: string,
  ) {
    const parcel = await this.findOne(id);

    await this.accountAccessService.assertCanModifyParcel({
      id: userId,
      role: userRole,
    });

    if (userRole !== 'admin' && userId !== parcel.senderId) {
      throw new ForbiddenException(
        'Vous ne pouvez modifier que vos propres colis',
      );
    }

    if (this.updateTouchesSensitiveContent(dto)) {
      await this.assertParcelCanBeUpdated(id);

      this.validateParcelComplianceConfirmation(dto.complianceConfirmed);
    }

    this.validateParcelContentSafety({
      title: dto.title ?? parcel.title,
      category: dto.category ?? parcel.category,
      description: dto.description ?? parcel.description,
      specialInstructions:
        dto.specialInstructions ?? parcel.specialInstructions,
    });

    Object.assign(parcel, this.stripRuntimeOnlyParcelFields(dto));

    return this.parcelsRepository.save(parcel);
  }

  async remove(id: string, userId: string, userRole: string) {
    const parcel = await this.findOne(id);
    
    await this.accountAccessService.assertCanModifyParcel({
      id: userId,
      role: userRole,
    });

    if (userRole !== 'admin' && userId !== parcel.senderId) {
      throw new ForbiddenException(
        'Vous ne pouvez supprimer que vos propres colis',
      );
    }

    await this.assertParcelCanBeDeleted(id);

    await this.parcelsRepository.delete(id);

    return {
      deleted: true,
      id,
    };
  }

  private validateParcelComplianceConfirmation(
    complianceConfirmed?: boolean,
  ) {
    if (complianceConfirmed !== true) {
      throw new BadRequestException(
        'Vous devez confirmer que le colis ne contient aucun objet interdit.',
      );
    }
  }

  private validateParcelContentSafety(content: {
    title?: string;
    category?: string;
    description?: string;
    specialInstructions?: string;
  }) {
    const searchableText = this.normalizeTextForSafetyCheck(
      [
        content.title,
        content.category,
        content.description,
        content.specialInstructions,
      ]
        .filter(Boolean)
        .join(' '),
    );

    if (!searchableText) {
      return;
    }

    const detectedTerm = PROHIBITED_CONTENT_TERMS.find((term) =>
      searchableText.includes(this.normalizeTextForSafetyCheck(term)),
    );

    if (detectedTerm) {
      throw new BadRequestException(
        `Ce colis semble contenir un article interdit ou sensible : "${detectedTerm}". Veuillez vérifier la politique de transport ColiTrip.`,
      );
    }
  }

  private normalizeTextForSafetyCheck(value: string) {
    return value
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .replace(/[’']/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  private updateTouchesSensitiveContent(dto: UpdateParcelDto) {
    return Boolean(
      dto.title !== undefined ||
        dto.category !== undefined ||
        dto.description !== undefined ||
        dto.specialInstructions !== undefined ||
        dto.weightKg !== undefined ||
        dto.declaredValueLocal !== undefined ||
        dto.declaredValueUsd !== undefined ||
        // Le trajet du colis (départ / arrivée) est aussi une donnée sensible :
        // le modifier après qu'une réservation active y est liée changerait
        // l'itinéraire sur lequel le voyageur s'est engagé. Il doit donc
        // déclencher le même blocage que les autres champs sensibles.
        dto.departureCountry !== undefined ||
        dto.departureCity !== undefined ||
        dto.arrivalCountry !== undefined ||
        dto.arrivalCity !== undefined,
    );
  }

  private stripRuntimeOnlyParcelFields(dto: UpdateParcelDto) {
    const { complianceConfirmed, ...parcelFields } = dto;

    return parcelFields;
  }

  private async assertParcelCanBeUpdated(parcelId: string) {
    const bookings = await this.bookingsRepository.find({
      where: {
        parcelId,
      },
    });

    const activeBooking = bookings.find(
      (booking) =>
        ![BookingStatus.CANCELLED].includes(booking.status) &&
        ![BookingPaymentStatus.REFUNDED].includes(booking.paymentStatus),
    );

    if (activeBooking) {
      throw new BadRequestException(
        'Ce colis ne peut pas être modifié car une réservation active y est associée.',
      );
    }
  }

  private async assertParcelCanBeDeleted(parcelId: string) {
    const bookings = await this.bookingsRepository.find({
      where: {
        parcelId,
      },
    });

    if (bookings.length === 0) {
      return;
    }

    const paidBooking = bookings.find(
      (booking) =>
        booking.status !== BookingStatus.CANCELLED &&
        [
          BookingPaymentStatus.PAID,
          BookingPaymentStatus.RELEASED,
        ].includes(booking.paymentStatus),
    );

    if (paidBooking) {
      throw new BadRequestException(
        'Ce colis ne peut pas être supprimé car une réservation payée y est associée.',
      );
    }

    const activeBooking = bookings.find(
      (booking) => ![BookingStatus.CANCELLED].includes(booking.status),
    );

    if (activeBooking) {
      throw new BadRequestException(
        'Ce colis est lié à une réservation active. Annulez d’abord la réservation avant de supprimer ce colis.',
      );
    }
  }
}