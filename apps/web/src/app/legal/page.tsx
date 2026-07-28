'use client';

import AppNavbar from '../components/AppNavbar';
import { useLanguage } from '../../lib/useLanguage';

type LegalArticle = {
  number: number;
  title: string;
  body: string[];
};

function getLegalContent(isFrench: boolean) {
  if (isFrench) {
    return {
      eyebrow: 'Cadre contractuel ColiTrip',
      title: 'Conditions d’utilisation, confidentialité et règles de sécurité',
      intro:
        'Le présent cadre légal définit les règles applicables à l’utilisation de ColiTrip. Il précise le rôle de la plateforme, les responsabilités des expéditeurs et des voyageurs, les règles de sécurité, les obligations de conformité, le traitement des paiements, la gestion des litiges et l’usage des données personnelles.',
      notice:
        'ColiTrip agit comme plateforme d’intermédiation. Les utilisateurs demeurent responsables de leurs déclarations, de leurs décisions, du contenu des colis, de la conformité douanière et du respect des lois applicables.',
      updated: 'Version de travail — à faire valider par un professionnel du droit avant mise en production.',
      articles: [
        {
          number: 1,
          title: 'Objet du cadre légal',
          body: [
            'Les présentes conditions ont pour objet de définir les modalités d’accès et d’utilisation de la plateforme ColiTrip, ainsi que les droits et obligations des personnes qui publient un colis, proposent un trajet, réservent un service ou interagissent avec la plateforme.',
            'L’utilisation de ColiTrip implique l’acceptation du présent cadre légal, des règles de sécurité, des règles de paiement, des règles relatives aux articles interdits et de toute politique complémentaire applicable au service.',
          ],
        },
        {
          number: 2,
          title: 'Définitions',
          body: [
            'Le terme “Plateforme” désigne le service ColiTrip, incluant ses sites, applications, interfaces, outils de messagerie, fonctions de réservation, paiement, support, vérification, avis et administration.',
            'Le terme “Expéditeur” désigne l’utilisateur qui souhaite faire transporter un colis. Le terme “Voyageur” désigne l’utilisateur qui propose de transporter un colis dans le cadre d’un trajet déclaré. Le terme “Réservation” désigne l’accord conclu sur la plateforme entre un expéditeur et un voyageur.',
          ],
        },
        {
          number: 3,
          title: 'Rôle de ColiTrip',
          body: [
            'ColiTrip est une plateforme d’intermédiation permettant la mise en relation entre expéditeurs et voyageurs. ColiTrip facilite la publication d’annonces, la réservation, la messagerie, le paiement, le suivi, les avis, la modération et le support.',
            'ColiTrip n’est pas transporteur, commissionnaire de transport, transitaire, importateur, exportateur, vendeur, assureur, propriétaire ou dépositaire des colis transportés, sauf disposition contraire expressément prévue par écrit.',
          ],
        },
        {
          number: 4,
          title: 'Compte utilisateur et exactitude des informations',
          body: [
            'Chaque utilisateur s’engage à fournir des informations exactes, complètes et à jour lors de son inscription, de la publication d’un colis, de la publication d’un trajet ou de toute interaction avec la plateforme.',
            'L’utilisateur est responsable de la confidentialité de ses identifiants et de toute action réalisée depuis son compte. ColiTrip peut restreindre, suspendre ou fermer un compte en cas d’information inexacte, d’usage abusif, de fraude suspectée ou de non-respect des règles applicables.',
          ],
        },
        {
          number: 5,
          title: 'Vérification d’identité et conformité du profil',
          body: [
            'ColiTrip peut demander une vérification d’identité, des justificatifs ou toute information complémentaire permettant de renforcer la sécurité du service, prévenir la fraude, vérifier l’âge, confirmer l’identité ou respecter une obligation légale ou réglementaire.',
            'Certaines fonctionnalités, notamment la publication d’un trajet, l’acceptation de colis, l’encaissement de paiements ou l’accès à des montants à reverser, peuvent être limitées tant que la vérification demandée n’a pas été complétée ou validée.',
          ],
        },
        {
          number: 6,
          title: 'Responsabilité de l’expéditeur',
          body: [
            'L’expéditeur demeure seul responsable du contenu du colis, de sa description, de sa valeur déclarée, de son emballage, de sa légalité, de sa conformité douanière, des documents nécessaires et de l’exactitude des informations transmises au voyageur et à ColiTrip.',
            'L’expéditeur s’engage à ne pas publier, remettre ou tenter de faire transporter un article interdit, dangereux, frauduleux, non déclaré ou contraire aux lois applicables, aux règles de transport, aux exigences douanières ou aux conditions de la plateforme.',
          ],
        },
        {
          number: 7,
          title: 'Responsabilité du voyageur',
          body: [
            'Le voyageur demeure responsable de ce qu’il accepte de transporter. Il doit faire preuve de vigilance, vérifier la cohérence entre l’annonce et le colis remis, refuser tout colis douteux, ouvert, mal emballé, non conforme, incohérent, dangereux ou interdit.',
            'Le voyageur doit respecter les lois, règles douanières, fiscales, aéroportuaires, aériennes et réglementaires applicables dans les pays de départ, de transit et de destination. Il ne doit jamais accepter un colis dont il ne comprend pas le contenu ou les risques.',
          ],
        },
        {
          number: 8,
          title: 'Articles interdits et restrictions',
          body: [
            'Sont strictement interdits les armes, munitions, drogues, substances illicites, produits dangereux, matières inflammables ou toxiques, contrefaçons, espèces non déclarées, biens volés, documents frauduleux, produits soumis à autorisation spécifique et, plus généralement, tout article interdit par la loi, les compagnies de transport ou les autorités compétentes.',
            'ColiTrip peut retirer une annonce, bloquer une réservation, signaler une activité ou suspendre un compte lorsqu’un article semble interdit, risqué, frauduleux ou incompatible avec les règles de sécurité et de conformité.',
          ],
        },
        {
          number: 9,
          title: 'Réservation, messagerie et échanges entre utilisateurs',
          body: [
            'Les échanges liés à une réservation doivent rester dans les outils prévus par ColiTrip afin de conserver un historique utile en cas de suivi, contrôle, assistance, prévention de fraude ou litige.',
            'Le contournement de la plateforme, l’échange de coordonnées dans le but d’éviter les frais, la pression sur un autre utilisateur, les communications abusives ou les tentatives de paiement externe peuvent entraîner des restrictions, l’annulation d’une réservation, une suspension ou un bannissement.',
          ],
        },
        {
          number: 10,
          title: 'Paiement sécurisé, frais et commissions',
          body: [
            'Les paiements sont traités dans un flux contrôlé. Selon le statut de la réservation, les règles applicables et les informations disponibles, ColiTrip peut autoriser, retenir, libérer, rembourser, annuler ou bloquer un paiement.',
            'Les frais de service, commissions, frais fixes, frais au poids, frais de traitement et montants à reverser sont indiqués ou calculés selon les règles affichées dans la plateforme. Les utilisateurs reconnaissent que certains frais peuvent être non remboursables lorsque la loi applicable le permet.',
          ],
        },
        {
          number: 11,
          title: 'Douanes, fiscalité et obligations réglementaires',
          body: [
            'Les utilisateurs sont seuls responsables du respect des obligations douanières, fiscales, déclaratives, sanitaires, aériennes, administratives et réglementaires applicables au colis, au trajet et aux pays concernés.',
            'Une déclaration inexacte, incomplète ou trompeuse peut entraîner un refus de transport, une annulation, une retenue, une saisie, un signalement aux autorités, une suspension de compte ou toute autre mesure jugée nécessaire par ColiTrip.',
          ],
        },
        {
          number: 12,
          title: 'Livraison, preuve de remise et suivi',
          body: [
            'Les utilisateurs doivent coopérer afin de permettre le bon déroulement de la réservation, la prise en charge du colis, le transport, la remise finale et la confirmation des étapes importantes.',
            'ColiTrip peut s’appuyer sur les statuts, messages, preuves de remise, avis, informations de paiement, éléments transmis au support et données techniques disponibles pour analyser une situation, confirmer une étape ou traiter un différend.',
          ],
        },
        {
          number: 13,
          title: 'Litiges, support et coopération',
          body: [
            'En cas de désaccord, retard, non-remise, annulation, problème de paiement, colis endommagé ou suspicion de non-conformité, les utilisateurs doivent contacter le support ColiTrip et coopérer de bonne foi.',
            'ColiTrip peut demander des justificatifs, captures, messages, preuves de remise, documents d’identité, documents douaniers ou toute information utile. Le refus de coopérer peut limiter les possibilités d’analyse ou conduire à une décision fondée sur les éléments disponibles.',
          ],
        },
        {
          number: 14,
          title: 'Modération, restriction, suspension et bannissement',
          body: [
            'ColiTrip se réserve le droit de modérer un contenu, masquer une annonce, bloquer une réservation, restreindre une fonctionnalité, suspendre un compte, bannir un utilisateur, retenir un paiement ou signaler une activité en cas de fraude, tentative de contournement, fausse déclaration, comportement dangereux, harcèlement, abus, activité suspecte ou non-respect des règles.',
            'Ces mesures peuvent être temporaires ou définitives selon la gravité des faits, les antécédents du compte, les risques pour les autres utilisateurs, les exigences légales ou la protection de la plateforme.',
          ],
        },
        {
          number: 15,
          title: 'Avis, réputation et confiance',
          body: [
            'Les avis et notes publiés sur ColiTrip doivent refléter une expérience réelle, être formulés de manière loyale et ne pas contenir de propos diffamatoires, discriminatoires, menaçants, frauduleux ou contraires aux règles de la plateforme.',
            'ColiTrip peut modérer, masquer ou supprimer un avis en cas d’abus, de conflit manifeste, de contenu inapproprié, de tentative de manipulation ou de violation des règles de confiance.',
          ],
        },
        {
          number: 16,
          title: 'Données personnelles et confidentialité',
          body: [
            'ColiTrip traite les données nécessaires au fonctionnement du service, notamment les informations de compte, coordonnées, vérifications, annonces, trajets, réservations, messages, paiements, avis, support, sécurité et données techniques.',
            'Ces données sont utilisées pour fournir le service, sécuriser les réservations, traiter les paiements, prévenir la fraude, assurer le support, gérer les litiges, améliorer la plateforme et respecter les obligations légales. Certaines données peuvent être partagées avec des prestataires de paiement, de vérification, d’hébergement ou de support strictement nécessaires au service.',
          ],
        },
        {
          number: 17,
          title: 'Limitation de responsabilité et évolution des règles',
          body: [
            'Dans la limite autorisée par la loi applicable, ColiTrip ne peut être tenue responsable des fausses déclarations des utilisateurs, du contenu réel des colis, des décisions prises par les expéditeurs ou voyageurs, des retards imputables à des tiers, des contrôles douaniers, des saisies, des refus de transport ou du non-respect des lois par un utilisateur.',
            'ColiTrip peut mettre à jour le présent cadre légal afin de tenir compte de l’évolution du service, des risques, des obligations réglementaires, des moyens de paiement, des règles de sécurité ou des besoins opérationnels. Les utilisateurs sont invités à consulter régulièrement la version applicable.',
          ],
        },
      ] satisfies LegalArticle[],
    };
  }

  return {
    eyebrow: 'ColiTrip legal framework',
    title: 'Terms of use, privacy and safety rules',
    intro:
      'This legal framework defines the rules that apply to the use of ColiTrip. It sets out the role of the platform, the responsibilities of senders and travelers, safety rules, compliance obligations, payment processing, dispute handling and the use of personal data.',
    notice:
      'ColiTrip acts as an intermediary platform. Users remain responsible for their statements, decisions, parcel content, customs compliance and compliance with applicable laws.',
    updated: 'Working version — to be reviewed by a qualified legal professional before production use.',
    articles: [
      {
        number: 1,
        title: 'Purpose of this legal framework',
        body: [
          'These terms define the conditions for accessing and using the ColiTrip platform, as well as the rights and obligations of users who publish a parcel, offer a trip, book a service or interact through the platform.',
          'Using ColiTrip implies acceptance of this legal framework, the safety rules, payment rules, rules regarding prohibited items and any additional policy applicable to the service.',
        ],
      },
      {
        number: 2,
        title: 'Definitions',
        body: [
          '“Platform” means the ColiTrip service, including its websites, applications, interfaces, messaging tools, booking, payment, support, verification, review and administration features.',
          '“Sender” means the user who wishes to have a parcel carried. “Traveler” means the user who offers to carry a parcel as part of a declared trip. “Booking” means the arrangement concluded on the platform between a sender and a traveler.',
        ],
      },
      {
        number: 3,
        title: 'Role of ColiTrip',
        body: [
          'ColiTrip is an intermediary platform that connects senders and travelers. ColiTrip facilitates listings, bookings, messaging, payment, tracking, reviews, moderation and support.',
          'ColiTrip is not a carrier, freight forwarder, customs broker, importer, exporter, seller, insurer, owner or custodian of the transported parcels unless expressly stated otherwise in writing.',
        ],
      },
      {
        number: 4,
        title: 'User account and accuracy of information',
        body: [
          'Each user undertakes to provide accurate, complete and up-to-date information when registering, publishing a parcel, publishing a trip or interacting with the platform.',
          'The user is responsible for the confidentiality of their credentials and for any action performed from their account. ColiTrip may restrict, suspend or close an account in case of inaccurate information, misuse, suspected fraud or breach of applicable rules.',
        ],
      },
      {
        number: 5,
        title: 'Identity verification and profile compliance',
        body: [
          'ColiTrip may request identity verification, supporting documents or additional information to strengthen service security, prevent fraud, verify age, confirm identity or comply with a legal or regulatory obligation.',
          'Certain features, including publishing a trip, accepting parcels, receiving payments or accessing payout amounts, may be limited until the requested verification has been completed or approved.',
        ],
      },
      {
        number: 6,
        title: 'Sender responsibility',
        body: [
          'The sender remains solely responsible for the parcel content, description, declared value, packaging, legality, customs compliance, required documents and accuracy of the information provided to the traveler and to ColiTrip.',
          'The sender undertakes not to publish, hand over or attempt to have transported any prohibited, dangerous, fraudulent, undeclared or unlawful item, or any item that breaches transport rules, customs requirements or platform terms.',
        ],
      },
      {
        number: 7,
        title: 'Traveler responsibility',
        body: [
          'The traveler remains responsible for what they agree to carry. They must exercise vigilance, verify consistency between the listing and the parcel handed over, and refuse any suspicious, open, poorly packaged, non-compliant, inconsistent, dangerous or prohibited parcel.',
          'The traveler must comply with the laws and customs, tax, airport, airline and regulatory rules applicable in the countries of departure, transit and destination. They must never accept a parcel whose content or risks they do not understand.',
        ],
      },
      {
        number: 8,
        title: 'Prohibited items and restrictions',
        body: [
          'Weapons, ammunition, drugs, illegal substances, dangerous goods, flammable or toxic materials, counterfeits, undeclared cash, stolen goods, fraudulent documents, items requiring a specific authorization and, more generally, any item prohibited by law, carriers or competent authorities are strictly prohibited.',
          'ColiTrip may remove a listing, block a booking, report an activity or suspend an account when an item appears prohibited, risky, fraudulent or incompatible with safety and compliance rules.',
        ],
      },
      {
        number: 9,
        title: 'Booking, messaging and user exchanges',
        body: [
          'Exchanges related to a booking must remain within the tools provided by ColiTrip in order to keep a useful history for tracking, control, assistance, fraud prevention or dispute handling.',
          'Bypassing the platform, sharing contact details to avoid fees, pressuring another user, abusive communication or attempts to arrange external payment may lead to restrictions, booking cancellation, suspension or account ban.',
        ],
      },
      {
        number: 10,
        title: 'Secure payment, fees and commissions',
        body: [
          'Payments are processed through a controlled flow. Depending on the booking status, applicable rules and available information, ColiTrip may authorize, hold, release, refund, cancel or block a payment.',
          'Service fees, commissions, fixed fees, weight-based fees, processing fees and payout amounts are displayed or calculated according to the rules shown on the platform. Users acknowledge that some fees may be non-refundable where permitted by applicable law.',
        ],
      },
      {
        number: 11,
        title: 'Customs, tax and regulatory obligations',
        body: [
          'Users are solely responsible for complying with customs, tax, declaration, health, airline, administrative and regulatory obligations applicable to the parcel, the trip and the countries involved.',
          'An inaccurate, incomplete or misleading declaration may result in refusal of transport, cancellation, withholding, seizure, reporting to authorities, account suspension or any other measure deemed necessary by ColiTrip.',
        ],
      },
      {
        number: 12,
        title: 'Delivery, proof of handover and tracking',
        body: [
          'Users must cooperate to ensure the proper performance of the booking, parcel pickup, transport, final handover and confirmation of key steps.',
          'ColiTrip may rely on statuses, messages, proof of handover, reviews, payment information, elements provided to support and available technical data to analyze a situation, confirm a step or handle a dispute.',
        ],
      },
      {
        number: 13,
        title: 'Disputes, support and cooperation',
        body: [
          'In case of disagreement, delay, non-delivery, cancellation, payment issue, damaged parcel or suspected non-compliance, users must contact ColiTrip support and cooperate in good faith.',
          'ColiTrip may request supporting evidence, screenshots, messages, proof of handover, identity documents, customs documents or any useful information. Failure to cooperate may limit the ability to assess the situation or lead to a decision based on available evidence.',
        ],
      },
      {
        number: 14,
        title: 'Moderation, restriction, suspension and ban',
        body: [
          'ColiTrip reserves the right to moderate content, hide a listing, block a booking, restrict a feature, suspend an account, ban a user, hold a payment or report an activity in case of fraud, attempted circumvention, false declaration, dangerous behavior, harassment, abuse, suspicious activity or breach of the rules.',
          'These measures may be temporary or permanent depending on the seriousness of the facts, account history, risks to other users, legal requirements or protection of the platform.',
        ],
      },
      {
        number: 15,
        title: 'Reviews, reputation and trust',
        body: [
          'Reviews and ratings published on ColiTrip must reflect a real experience, be expressed fairly and must not include defamatory, discriminatory, threatening, fraudulent or prohibited content.',
          'ColiTrip may moderate, hide or delete a review in case of abuse, obvious conflict, inappropriate content, attempted manipulation or breach of trust rules.',
        ],
      },
      {
        number: 16,
        title: 'Personal data and privacy',
        body: [
          'ColiTrip processes data necessary for the operation of the service, including account information, contact details, verifications, listings, trips, bookings, messages, payments, reviews, support, safety and technical data.',
          'This data is used to provide the service, secure bookings, process payments, prevent fraud, provide support, manage disputes, improve the platform and comply with legal obligations. Some data may be shared with payment, verification, hosting or support providers strictly necessary to the service.',
        ],
      },
      {
        number: 17,
        title: 'Limitation of liability and changes to the rules',
        body: [
          'To the extent permitted by applicable law, ColiTrip cannot be held liable for users’ false declarations, the actual content of parcels, decisions made by senders or travelers, delays attributable to third parties, customs inspections, seizures, transport refusals or a user’s breach of applicable laws.',
          'ColiTrip may update this legal framework to reflect changes to the service, risks, regulatory obligations, payment methods, safety rules or operational needs. Users are invited to regularly consult the applicable version.',
        ],
      },
    ] satisfies LegalArticle[],
  };
}

export default function LegalHubPage() {
  const { language } = useLanguage();
  const isFrench = language === 'fr';
  const content = getLegalContent(isFrench);

  return (
    <main className="account-page legal-hub-page legal-document-page">
      <AppNavbar subtitle={isFrench ? 'Cadre légal' : 'Legal framework'} />

      <section className="legal-document-hero">
        <div>
          <span>{content.eyebrow}</span>
          <h1>{content.title}</h1>
          <p>{content.intro}</p>
        </div>

        <aside>
          <strong>{isFrench ? 'Note importante' : 'Important note'}</strong>
          <p>{content.notice}</p>
        </aside>
      </section>

      <section className="legal-document-notice">
        <p>{content.updated}</p>
      </section>

      <nav
        className="legal-document-toc"
        aria-label={isFrench ? 'Accès rapide par thème' : 'Quick access by topic'}
      >
        <span className="legal-toc-title">
          {isFrench ? 'Accès rapide' : 'Quick access'}
        </span>

        <div className="legal-toc-links">
          <a href="#article-1">
            {isFrench ? 'Conditions d’utilisation' : 'Terms of use'}
          </a>
          <a href="#article-16">
            {isFrench ? 'Confidentialité' : 'Privacy'}
          </a>
          <a href="#article-8">
            {isFrench ? 'Sécurité & objets interdits' : 'Safety & prohibited items'}
          </a>
          <a href="#article-10">
            {isFrench ? 'Paiements & litiges' : 'Payments & disputes'}
          </a>
          <a href="/support">
            {isFrench ? 'Contacter le support' : 'Contact support'}
          </a>
        </div>
      </nav>

      <section className="legal-document-list" aria-label={isFrench ? 'Articles du cadre légal' : 'Legal framework articles'}>
        {content.articles.map((article) => (
          <article
            className="legal-document-article"
            id={`article-${article.number}`}
            key={article.number}
          >
            <header>
              <span>{String(article.number).padStart(2, '0')}</span>
              <h2>
                {isFrench ? 'Article' : 'Article'} {article.number} — {article.title}
              </h2>
            </header>

            <div>
              {article.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
