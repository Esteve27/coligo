import 'package:flutter/material.dart';

void main() => runApp(const ColiGoApp());

class ColiGoApp extends StatelessWidget {
  const ColiGoApp({super.key});
  static const primary = Color(0xFF1565C0);
  static const secondary = Color(0xFF00B8D4);
  static const accent = Color(0xFFFF8F00);

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ColiGo',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        fontFamily: 'Inter',
        colorScheme: ColorScheme.fromSeed(seedColor: primary),
        scaffoldBackgroundColor: const Color(0xFFF7F9FC),
        useMaterial3: true,
      ),
      home: const ShellScreen(),
      routes: {
        '/onboarding': (_) => const StaticScreen(title: 'Onboarding', subtitle: 'Envoyer ou transporter des colis simplement.'),
        '/login': (_) => const StaticScreen(title: 'Connexion', subtitle: 'Accédez à votre compte ColiGo.'),
        '/register': (_) => const StaticScreen(title: 'Inscription', subtitle: 'Créez votre profil vérifié.'),
        '/matching': (_) => const StaticScreen(title: 'Matching', subtitle: 'Score de compatibilité sur 100.'),
        '/payment': (_) => const StaticScreen(title: 'Paiement', subtitle: 'Escrow MVP et Stripe Connect.'),
        '/delivery': (_) => const StaticScreen(title: 'Livraison', subtitle: 'QR Code, photo et signature.'),
      },
    );
  }
}

class ShellScreen extends StatefulWidget {
  const ShellScreen({super.key});
  @override State<ShellScreen> createState() => _ShellScreenState();
}

class _ShellScreenState extends State<ShellScreen> {
  int index = 0;
  final screens = const [
    HomeScreen(), ExploreScreen(), PublishScreen(), StaticScreen(title: 'Messages', subtitle: 'Messagerie sécurisée.'), ProfileScreen(),
  ];
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: screens[index],
      bottomNavigationBar: NavigationBar(
        selectedIndex: index,
        onDestinationSelected: (v) => setState(() => index = v),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Accueil'),
          NavigationDestination(icon: Icon(Icons.explore_outlined), label: 'Explorer'),
          NavigationDestination(icon: Icon(Icons.add_circle_outline), label: 'Publier'),
          NavigationDestination(icon: Icon(Icons.message_outlined), label: 'Messages'),
          NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profil'),
        ],
      ),
    );
  }
}

class HomeScreen extends StatelessWidget { const HomeScreen({super.key});
  @override Widget build(BuildContext context) => const PageFrame(title: 'ColiGo', child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    HeroCard(), SizedBox(height:16), FeatureTile(title:'Publier un colis', subtitle:'Canada, France, Belgique, Bénin, Sénégal, Cameroun, Côte d’Ivoire'),
    FeatureTile(title:'Publier un voyage', subtitle:'Transformez votre poids disponible en revenu'),
    FeatureTile(title:'SafeScan', subtitle:'Vidéo, photos et validation contrôlée'),
  ]));
}

class ExploreScreen extends StatelessWidget { const ExploreScreen({super.key});
  @override Widget build(BuildContext context) => const PageFrame(title:'Explorer', child: Column(children:[
    FeatureTile(title:'Montréal → Cotonou', subtitle:'12 kg disponibles · 18 juillet'),
    FeatureTile(title:'Paris → Dakar', subtitle:'8 kg disponibles · 22 juillet'),
    FeatureTile(title:'Bruxelles → Abidjan', subtitle:'10 kg disponibles · 24 juillet'),
  ]));
}

class PublishScreen extends StatelessWidget { const PublishScreen({super.key});
  @override Widget build(BuildContext context) => PageFrame(title:'Publier', child: Column(children:[
    PrimaryButton(label:'Publier un colis', onTap:(){}), const SizedBox(height:12), PrimaryButton(label:'Publier un voyage', onTap:(){}),
  ]));
}

class ProfileScreen extends StatelessWidget { const ProfileScreen({super.key});
  @override Widget build(BuildContext context) => const PageFrame(title:'Profil', child: Column(children:[
    FeatureTile(title:'Estève C.', subtitle:'Trust Score 82 · Niveau Or'),
    FeatureTile(title:'KYC', subtitle:'En attente de validation'),
    FeatureTile(title:'Wallet', subtitle:'Solde 0,00 USD'),
  ]));
}

class StaticScreen extends StatelessWidget { final String title; final String subtitle; const StaticScreen({super.key, required this.title, required this.subtitle});
  @override Widget build(BuildContext context) => PageFrame(title:title, child: FeatureTile(title:title, subtitle:subtitle));
}

class PageFrame extends StatelessWidget { final String title; final Widget child; const PageFrame({super.key, required this.title, required this.child});
  @override Widget build(BuildContext context) => SafeArea(child: Padding(padding: const EdgeInsets.all(20), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children:[Text(title, style: const TextStyle(fontSize:32,fontWeight:FontWeight.w800,color:ColiGoApp.primary)), const SizedBox(height:24), Expanded(child: SingleChildScrollView(child: child))])));
}

class HeroCard extends StatelessWidget { const HeroCard({super.key});
  @override Widget build(BuildContext context) => Container(padding: const EdgeInsets.all(24), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(28), boxShadow:[BoxShadow(color: Colors.black.withOpacity(.06), blurRadius: 30)]), child: const Column(crossAxisAlignment: CrossAxisAlignment.start, children:[Text('Transformez chaque voyage en opportunité de livraison.', style: TextStyle(fontSize:26,fontWeight:FontWeight.w900)), SizedBox(height:12), Text('Marketplace contrôlée avec KYC, escrow MVP, QR Code et assurance.', style: TextStyle(color: Colors.black54))]));
}

class FeatureTile extends StatelessWidget { final String title; final String subtitle; const FeatureTile({super.key, required this.title, required this.subtitle});
  @override Widget build(BuildContext context) => Container(margin: const EdgeInsets.only(bottom:12), padding: const EdgeInsets.all(18), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(22)), child: Row(children:[const Icon(Icons.check_circle_outline, color: ColiGoApp.primary), const SizedBox(width:12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children:[Text(title, style: const TextStyle(fontWeight:FontWeight.w800)), Text(subtitle, style: const TextStyle(color: Colors.black54))]))]));
}

class PrimaryButton extends StatelessWidget { final String label; final VoidCallback onTap; const PrimaryButton({super.key, required this.label, required this.onTap});
  @override Widget build(BuildContext context) => SizedBox(width: double.infinity, child: FilledButton(onPressed:onTap, style: FilledButton.styleFrom(backgroundColor: ColiGoApp.primary, padding: const EdgeInsets.all(16)), child: Text(label)));
}
