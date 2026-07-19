/// Requête de création de colis — mappe exactement le payload attendu par
/// `POST /parcels` (mêmes champs que le web). ⚠️ ValidationPipe stricte
/// (`forbidNonWhitelisted`) : n'envoyer que ces champs.
class CreateParcelRequest {
  const CreateParcelRequest({
    required this.senderId,
    required this.title,
    required this.category,
    required this.description,
    required this.weightKg,
    required this.declaredValueLocal,
    required this.declaredValueCurrency,
    required this.declaredValueUsd,
    required this.paymentCurrency,
    required this.exchangeRateFromUsd,
    required this.departureCountry,
    required this.departureCity,
    required this.arrivalCountry,
    required this.arrivalCity,
    required this.recipientName,
    required this.recipientPhone,
    this.complianceConfirmed = true,
  });

  final String senderId;
  final String title;
  final String category;
  final String description;
  final double weightKg;
  final double declaredValueLocal;
  final String declaredValueCurrency;
  final double declaredValueUsd;
  final String paymentCurrency;
  final double exchangeRateFromUsd;
  final String departureCountry;
  final String departureCity;
  final String arrivalCountry;
  final String arrivalCity;
  final String recipientName;
  final String recipientPhone;
  final bool complianceConfirmed;

  Map<String, dynamic> toJson() => {
        'senderId': senderId,
        'title': title,
        'category': category,
        'description': description,
        'weightKg': weightKg,
        'declaredValueLocal': declaredValueLocal,
        'declaredValueCurrency': declaredValueCurrency,
        'declaredValueUsd': declaredValueUsd,
        'paymentCurrency': paymentCurrency,
        'exchangeRateFromUsd': exchangeRateFromUsd,
        'departureCountry': departureCountry,
        'departureCity': departureCity,
        'arrivalCountry': arrivalCountry,
        'arrivalCity': arrivalCity,
        'recipientName': recipientName,
        'recipientPhone': recipientPhone,
        'complianceConfirmed': complianceConfirmed,
      };
}
